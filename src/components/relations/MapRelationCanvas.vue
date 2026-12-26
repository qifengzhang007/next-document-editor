<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { Minus, Plus } from '@element-plus/icons-vue';
import {
  RGConnectTarget,
  RGJunctionPoint,
  RGLineShape,
  RGNodeShape,
  RelationGraph,
  type JsonNode,
  type RGFakeLine,
  type RGNode,
  type RGNodesRectBox,
  type RGOptions,
  type RelationGraphInstance,
} from '@relation-graph/vue';
import '@relation-graph/vue/style.css';
import type {
  MapConnectionLine,
  MapInfoCard,
  MapRegionAnchor,
  MapSourceType,
  RelationLineShape,
} from '../../types/article';
import { BUILTIN_CHINA_MAP, toProvinceShortName } from '../../utils/mapRelationGraph';
import MapAnchorView from './MapAnchorView.vue';
import MapCardView from './MapCardView.vue';
import { toRGLineShape } from './relationGraphOptions';

const props = defineProps<{
  anchors: MapRegionAnchor[];
  cards: MapInfoCard[];
  lines: MapConnectionLine[];
  mapSource: MapSourceType;
  mapImage: string;
  mapWidth: number;
  mapHeight: number;
  lineShape: RelationLineShape;
  lineColor: string;
  lineWidth: number;
  lineLabelColor: string;
  lineStartArrow?: boolean;
  lineEndArrow?: boolean;
  lineDashed?: boolean;
  anchorSize: number;
  anchorColor: string;
  showAnchorLabel: boolean;
  readonly?: boolean;
  showControls?: boolean;
  maxFitScale?: number;
  fitToBox?: boolean;
  ariaLabel?: string;
}>();

const emit = defineEmits<{
  anchorDragEnd: [anchorId: string, x: number, y: number];
  anchorAdd: [x: number, y: number, name: string];
  cardDragEnd: [cardId: string, x: number, y: number];
  lineConnect: [anchorId: string, cardId: string];
  cardCreate: [anchorId: string, x: number, y: number];
}>();

/** 卡片连接点（fake line 端点矩形由库按 host 元素测量） */
const CARD_JUNCTION_POINT = RGJunctionPoint.border;
/** 指针移动阈值（px），小于该值视为点击而非拖拽 */
const CLICK_MOVE_THRESHOLD = 4;
const KEY_PAN_STEP = 40;
const DEFAULT_ANCHOR_SIZE = 12;

const rootRef = ref<HTMLElement | null>(null);
const imageFailed = ref(false);
/** 拖线创建时的临时连线（视图坐标） */
const draftLine = ref<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
/** 卡片拖动中的本地坐标（松手后回写 props） */
const localCardPos = reactive<Record<string, { x: number; y: number }>>({});

let instance: RelationGraphInstance | null = null;
let ready = false;
let resizeObserver: ResizeObserver | null = null;
let resizeTimer: number | null = null;
let settleTimer: number | null = null;
let refreshFrame: number | null = null;
let syncing = false;
let syncQueued = false;
let lastAnchorsSnapshot = '';
let lastLinesSnapshot = '';
let lastOptionsSnapshot = '';
let lastAnchorCount = -1;
let lastAnchorKey = '';
let stopMapTracking: (() => void) | null = null;
let stopCardTracking: (() => void) | null = null;
let stopLineTracking: (() => void) | null = null;

const anchorMap = computed(() => {
  const map = new Map<string, MapRegionAnchor>();
  for (const anchor of props.anchors) {
    map.set(anchor.id, anchor);
  }
  return map;
});

const defaultAnchorSize = computed(() =>
  props.anchorSize > 0 ? props.anchorSize : DEFAULT_ANCHOR_SIZE,
);

const resolvedOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  disableDragLine: true,
  debug: false,
  defaultExpandHolderPosition: 'hide',
  defaultNodeShape: RGNodeShape.circle,
  defaultNodeWidth: defaultAnchorSize.value,
  defaultNodeHeight: defaultAnchorSize.value,
  defaultNodeBorderWidth: 0,
  defaultNodeColor: 'transparent',
  defaultNodeBorderColor: 'transparent',
  defaultLineShape: toRGLineShape(props.lineShape, RGLineShape.StandardStraight),
  defaultJunctionPoint: RGJunctionPoint.border,
  defaultLineTextOnPath: false,
  lineTextMaxLength: 100,
  defaultLineColor: props.lineColor || '#303133',
  defaultLineWidth: Math.max(1, props.lineWidth || 1),
  // 禁用滚轮缩放（含 Ctrl/Command + 滚轮），仅保留左上角按钮缩放
  disableWheelEvent: true,
  wheelEventAction: 'none',
  disableDragNode: Boolean(props.readonly),
  layout: { layoutName: 'fixed' },
}));

const basemapStyle = computed<CSSProperties>(() => ({
  position: 'absolute',
  left: '0px',
  top: '0px',
  width: `${props.mapWidth > 0 ? props.mapWidth : BUILTIN_CHINA_MAP.width}px`,
  height: `${props.mapHeight > 0 ? props.mapHeight : BUILTIN_CHINA_MAP.height}px`,
}));

/* ---------------- 锚点解析 ---------------- */

function resolveAnchorSize(anchor: MapRegionAnchor): number {
  const size = typeof anchor.size === 'number' && anchor.size > 0 ? anchor.size : props.anchorSize;
  return size > 0 ? size : DEFAULT_ANCHOR_SIZE;
}

function resolveAnchorColor(anchor: MapRegionAnchor): string {
  return anchor.color || props.anchorColor || '#d03050';
}

function resolveAnchorLabel(anchor: MapRegionAnchor): boolean {
  return props.showAnchorLabel !== false && anchor.showLabel !== false;
}

function getAnchorView(
  anchorId: string,
): { name: string; color: string; size: number; showLabel: boolean } | null {
  const anchor = anchorMap.value.get(anchorId);
  if (!anchor) {
    return null;
  }
  return {
    name: anchor.name,
    color: resolveAnchorColor(anchor),
    size: resolveAnchorSize(anchor),
    showLabel: resolveAnchorLabel(anchor),
  };
}

/* ---------------- 数据同步（增量） ---------------- */

/**
 * relation-graph 的节点 x/y 为节点框左上角，
 * 这里按「锚点坐标 = 圆点中心」换算，保证圆点中心精确落在锚点坐标上。
 */
function buildNodeJson(anchor: MapRegionAnchor): JsonNode {
  const size = resolveAnchorSize(anchor);
  return {
    id: anchor.id,
    text: '',
    x: anchor.x - size / 2,
    y: anchor.y - size / 2,
    width: size,
    height: size,
    fixed: true,
    nodeShape: RGNodeShape.circle,
    color: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    data: { ...anchor },
  };
}

function applyNodes(graph: RelationGraphInstance): void {
  const nextIds = new Set(props.anchors.map((anchor) => anchor.id));
  const toAdd: JsonNode[] = [];
  for (const anchor of props.anchors) {
    const size = resolveAnchorSize(anchor);
    const x = anchor.x - size / 2;
    const y = anchor.y - size / 2;
    const existing = graph.getNodeById(anchor.id);
    if (!existing) {
      toAdd.push(buildNodeJson(anchor));
      continue;
    }
    const patch: Partial<RGNode> = {};
    if (existing.width !== size) {
      patch.width = size;
    }
    if (existing.height !== size) {
      patch.height = size;
    }
    const data = { ...anchor };
    if (JSON.stringify(existing.data ?? {}) !== JSON.stringify(data)) {
      patch.data = data;
    }
    if (Object.keys(patch).length > 0) {
      graph.updateNode(anchor.id, patch);
    }
    // 位置仅在偏差超过 0.5px 时更新，避免拖拽回写后的浮点抖动
    if (Math.abs((existing.x ?? 0) - x) > 0.5 || Math.abs((existing.y ?? 0) - y) > 0.5) {
      graph.updateNodePosition(anchor.id, x, y);
    }
  }
  if (toAdd.length > 0) {
    graph.addNodes(toAdd);
  }
  for (const node of graph.getNodes()) {
    if (!nextIds.has(node.id)) {
      graph.removeNodeById(node.id);
    }
  }
}

/** 重建 fake line（锚点节点 → 卡片 DOM 端点），样式取组件默认 + 单条覆盖 */
function applyFakeLines(graph: RelationGraphInstance): void {
  graph.clearFakeLines();
  const anchorIds = new Set(props.anchors.map((anchor) => anchor.id));
  const cardIds = new Set(props.cards.map((card) => card.id));
  const defaultShape = toRGLineShape(props.lineShape, RGLineShape.StandardStraight);
  const fakeLines: RGFakeLine[] = [];
  for (const line of props.lines) {
    if (!anchorIds.has(line.anchorId) || !cardIds.has(line.cardId)) {
      continue;
    }
    const dashed = line.dashed ?? props.lineDashed ?? false;
    fakeLines.push({
      id: line.id,
      from: line.anchorId,
      to: line.cardId,
      fromType: 'node',
      toType: 'CanvasPoint',
      text: line.label ?? '',
      ...(line.color ? { color: line.color } : {}),
      ...(line.width && line.width > 0 ? { lineWidth: Math.max(1, Math.round(line.width)) } : {}),
      ...(dashed ? { dashType: 2 } : {}),
      ...(line.shape ? { lineShape: toRGLineShape(line.shape, defaultShape) } : {}),
      showStartArrow: line.startArrow ?? props.lineStartArrow ?? false,
      showEndArrow: line.endArrow ?? props.lineEndArrow ?? false,
      fontColor: props.lineLabelColor || '#606266',
      fromJunctionPoint: RGJunctionPoint.border,
      toJunctionPoint: RGJunctionPoint.border,
      data: { ...line },
    });
  }
  if (fakeLines.length > 0) {
    graph.addFakeLines(fakeLines);
  }
}

/** 首次加载后延时补一次端点几何与连线（等待卡片图片等异步内容稳定） */
function scheduleSettle(): void {
  if (settleTimer !== null) {
    window.clearTimeout(settleTimer);
  }
  settleTimer = window.setTimeout(() => {
    settleTimer = null;
    const graph = instance;
    if (!graph || !ready) {
      return;
    }
    graph.updateCanvasConnectTargetsPosition();
    applyFakeLines(graph);
    fitView();
  }, 260);
}

async function syncAll(initial = false): Promise<void> {
  const graph = instance;
  if (!graph || !ready) {
    return;
  }

  const anchorsSnapshot = JSON.stringify(props.anchors);
  const optionsSnapshot = JSON.stringify(resolvedOptions.value);
  const linesSnapshot = JSON.stringify([
    props.lines,
    props.lineShape,
    props.lineColor,
    props.lineWidth,
    props.lineLabelColor,
    props.lineStartArrow,
    props.lineEndArrow,
    props.lineDashed,
  ]);

  const anchorsChanged = initial || anchorsSnapshot !== lastAnchorsSnapshot;
  const optionsChanged = initial || optionsSnapshot !== lastOptionsSnapshot;
  const linesChanged = initial || anchorsChanged || linesSnapshot !== lastLinesSnapshot;

  lastAnchorsSnapshot = anchorsSnapshot;
  lastOptionsSnapshot = optionsSnapshot;
  lastLinesSnapshot = linesSnapshot;

  if (optionsChanged) {
    graph.updateOptions(resolvedOptions.value);
  }
  if (anchorsChanged) {
    applyNodes(graph);
  }

  await nextTick();
  if (instance !== graph) {
    return;
  }
  graph.updateCanvasConnectTargetsPosition();
  if (linesChanged) {
    applyFakeLines(graph);
  }

  const anchorCount = props.anchors.length;
  // 锚点数量或标识集合变化（如「恢复示例数据」会生成新标识）时重新适配视图
  const anchorKey = props.anchors.map((anchor) => anchor.id).join('|');
  const shouldFit =
    initial || anchorCount !== lastAnchorCount || anchorKey !== lastAnchorKey;
  lastAnchorCount = anchorCount;
  lastAnchorKey = anchorKey;
  if (shouldFit) {
    fitView();
  }
  if (initial) {
    scheduleSettle();
  }
}

/** 串行执行同步任务，避免快速变更时交叉 */
function requestSync(initial = false): void {
  if (syncing) {
    syncQueued = true;
    return;
  }
  syncing = true;
  void (async () => {
    try {
      let first = initial;
      do {
        syncQueued = false;
        await syncAll(first);
        first = false;
      } while (syncQueued);
    } finally {
      syncing = false;
    }
  })();
}

function handleReady(graphInstance: RelationGraphInstance): void {
  instance = graphInstance;
  ready = true;
  requestSync(true);
}

/* ---------------- 视图控制 ---------------- */

function zoomBy(buff: number): void {
  instance?.zoom(buff);
}

// 捕获阶段拦截滚轮事件，阻止内部 RGCanvas 处理；不调用 preventDefault，让外层画布正常滚动
function handleWheelCapture(event: WheelEvent): void {
  event.stopPropagation();
}

function getContentRectBox(): RGNodesRectBox | null {
  if (!instance) {
    return null;
  }
  const slotItems = instance.getCanvasSlotRectItems();
  const nodes = instance.getNodes();
  const box = instance.getNodesRectBox(slotItems.length > 0 ? [...slotItems, ...nodes] : nodes);
  return box && box.width > 0 && box.height > 0 ? box : null;
}

/** 与 zoomToFit 一致地允许放大到 maxFitScale（默认只缩不放） */
function applyMaxFitScale(): void {
  const maxFitScale = props.maxFitScale && props.maxFitScale > 0 ? props.maxFitScale : 1;
  if (!instance || maxFitScale <= 1 || props.fitToBox === false) {
    return;
  }
  const opts = instance.getOptions();
  const box = getContentRectBox();
  if (!opts || !box) {
    return;
  }
  const viewWidth = opts.viewSize?.width || rootRef.value?.clientWidth || 0;
  const viewHeight = opts.viewSize?.height || rootRef.value?.clientHeight || 0;
  if (viewWidth <= 0 || viewHeight <= 0) {
    return;
  }
  const currentScale = (opts.canvasZoom ?? 100) / 100;
  const padding = 50;
  const fitRatio = Math.min(
    viewWidth / (box.width + padding * 2),
    viewHeight / (box.height + padding * 2),
  );
  const target = Math.min(maxFitScale, fitRatio);
  if (target > currentScale + 0.001) {
    instance.setZoom(target * 100);
  }
}

function fitView(): void {
  if (!instance) {
    return;
  }
  instance.moveToCenter();
  if (props.fitToBox === false) {
    return;
  }
  instance.zoomToFit();
  applyMaxFitScale();
}

function panBy(dx: number, dy: number): void {
  if (!instance) {
    return;
  }
  const offset = instance.getOptions()?.canvasOffset ?? { x: 0, y: 0 };
  instance.setCanvasOffset(offset.x + dx, offset.y + dy);
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return;
  }
  switch (event.key) {
    case 'ArrowUp':
      event.preventDefault();
      panBy(0, KEY_PAN_STEP);
      break;
    case 'ArrowDown':
      event.preventDefault();
      panBy(0, -KEY_PAN_STEP);
      break;
    case 'ArrowLeft':
      event.preventDefault();
      panBy(KEY_PAN_STEP, 0);
      break;
    case 'ArrowRight':
      event.preventDefault();
      panBy(-KEY_PAN_STEP, 0);
      break;
    case '+':
    case '=':
      event.preventDefault();
      zoomBy(20);
      break;
    case '-':
    case '_':
      event.preventDefault();
      zoomBy(-20);
      break;
    case '0':
      event.preventDefault();
      fitView();
      break;
    default:
      break;
  }
}

function handleMouseDownFocus(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (target?.closest('button')) {
    return;
  }
  rootRef.value?.focus({ preventScroll: true });
}

/* ---------------- 指针交互（新增锚点 / 拖动卡片 / 拖线创建） ---------------- */

/** 统一挂载 window 级指针跟踪，返回清理函数 */
function trackPointer(
  onMove: (event: PointerEvent) => void,
  onEnd: (event: PointerEvent) => void,
  onCancel?: () => void,
): () => void {
  const handleMove = (event: Event): void => onMove(event as PointerEvent);
  const handleEnd = (event: Event): void => {
    cleanup();
    onEnd(event as PointerEvent);
  };
  const handleCancel = (): void => {
    cleanup();
    onCancel?.();
  };
  function cleanup(): void {
    window.removeEventListener('pointermove', handleMove);
    window.removeEventListener('pointerup', handleEnd);
    window.removeEventListener('pointercancel', handleCancel);
  }
  window.addEventListener('pointermove', handleMove);
  window.addEventListener('pointerup', handleEnd);
  window.addEventListener('pointercancel', handleCancel);
  return cleanup;
}

function scheduleConnectTargetsRefresh(): void {
  if (refreshFrame !== null) {
    return;
  }
  refreshFrame = window.requestAnimationFrame(() => {
    refreshFrame = null;
    instance?.updateCanvasConnectTargetsPosition();
  });
}

function cardHostStyle(card: MapInfoCard): Record<string, string> {
  const position = localCardPos[card.id];
  return {
    position: 'absolute',
    left: `${position ? position.x : card.x}px`,
    top: `${position ? position.y : card.y}px`,
    width: `${card.width}px`,
  };
}

/** 点击底图新增锚点（指针移动小于阈值且非平移） */
function handleBasemapPointerDown(event: PointerEvent): void {
  if (props.readonly || !instance || event.button !== 0) {
    return;
  }
  const graph = instance;
  const startX = event.clientX;
  const startY = event.clientY;
  const target = event.target;
  let moved = false;
  stopMapTracking?.();
  stopMapTracking = trackPointer(
    (moveEvent) => {
      if (
        Math.abs(moveEvent.clientX - startX) + Math.abs(moveEvent.clientY - startY) >
        CLICK_MOVE_THRESHOLD
      ) {
        moved = true;
      }
    },
    (upEvent) => {
      stopMapTracking = null;
      if (moved || props.readonly || instance !== graph) {
        return;
      }
      if (
        Math.abs(upEvent.clientX - startX) + Math.abs(upEvent.clientY - startY) >
        CLICK_MOVE_THRESHOLD
      ) {
        return;
      }
      const point = graph.getCanvasXyByClientXy({ x: upEvent.clientX, y: upEvent.clientY });
      const element = target instanceof Element ? target : null;
      const provinceName = element?.closest('[data-name]')?.getAttribute('data-name') ?? '';
      emit(
        'anchorAdd',
        Math.round(point.x),
        Math.round(point.y),
        provinceName ? toProvinceShortName(provinceName) : '',
      );
    },
    () => {
      stopMapTracking = null;
    },
  );
}

/** 卡片拖动：本地实时移动，松手回写坐标 */
function handleCardPointerDown(event: PointerEvent, card: MapInfoCard): void {
  if (props.readonly || !instance || event.button !== 0) {
    return;
  }
  const graph = instance;
  const origin = localCardPos[card.id] ?? { x: card.x, y: card.y };
  const startCanvas = graph.getCanvasXyByClientXy({ x: event.clientX, y: event.clientY });
  const startX = event.clientX;
  const startY = event.clientY;
  let moved = false;
  event.preventDefault();
  stopCardTracking?.();
  stopCardTracking = trackPointer(
    (moveEvent) => {
      if (
        !moved &&
        Math.abs(moveEvent.clientX - startX) + Math.abs(moveEvent.clientY - startY) <= 3
      ) {
        return;
      }
      moved = true;
      const current = graph.getCanvasXyByClientXy({
        x: moveEvent.clientX,
        y: moveEvent.clientY,
      });
      localCardPos[card.id] = {
        x: Math.round(origin.x + (current.x - startCanvas.x)),
        y: Math.round(origin.y + (current.y - startCanvas.y)),
      };
      scheduleConnectTargetsRefresh();
    },
    () => {
      stopCardTracking = null;
      const position = localCardPos[card.id];
      if (!moved || !position || instance !== graph) {
        return;
      }
      graph.updateCanvasConnectTargetsPosition();
      emit('cardDragEnd', card.id, position.x, position.y);
    },
    () => {
      stopCardTracking = null;
    },
  );
}

function findCardIdAtPoint(clientX: number, clientY: number): string {
  const element = document.elementFromPoint(clientX, clientY);
  return element?.closest('[data-map-card-id]')?.getAttribute('data-map-card-id') ?? '';
}

/** 从锚点手柄拖出连线：命中卡片则连线，落在空白处则新建卡片并连线 */
function handleLineDragStart(event: PointerEvent, anchorId: string): void {
  if (props.readonly || !instance) {
    return;
  }
  const graph = instance;
  const anchor = anchorMap.value.get(anchorId);
  if (!anchor) {
    return;
  }
  const startView = graph.getViewXyByCanvasXy({ x: anchor.x, y: anchor.y });
  const pointerView = graph.getViewXyByClientXy({ x: event.clientX, y: event.clientY });
  draftLine.value = { x1: startView.x, y1: startView.y, x2: pointerView.x, y2: pointerView.y };
  event.preventDefault();
  stopLineTracking?.();
  stopLineTracking = trackPointer(
    (moveEvent) => {
      const view = graph.getViewXyByClientXy({ x: moveEvent.clientX, y: moveEvent.clientY });
      draftLine.value = { x1: startView.x, y1: startView.y, x2: view.x, y2: view.y };
    },
    (upEvent) => {
      stopLineTracking = null;
      draftLine.value = null;
      if (props.readonly || instance !== graph) {
        return;
      }
      const cardId = findCardIdAtPoint(upEvent.clientX, upEvent.clientY);
      if (cardId) {
        emit('lineConnect', anchorId, cardId);
        return;
      }
      const point = graph.getCanvasXyByClientXy({ x: upEvent.clientX, y: upEvent.clientY });
      emit('cardCreate', anchorId, Math.round(point.x), Math.round(point.y));
    },
    () => {
      stopLineTracking = null;
      draftLine.value = null;
    },
  );
}

/** 锚点拖动结束：节点 x/y 为左上角，换算回锚点中心坐标 */
function handleNodeDragEnd(node: RGNode): void {
  if (props.readonly) {
    return;
  }
  const anchor = anchorMap.value.get(node.id);
  if (!anchor || typeof node.x !== 'number' || typeof node.y !== 'number') {
    return;
  }
  const size = resolveAnchorSize(anchor);
  const width = typeof node.width === 'number' && node.width > 0 ? node.width : size;
  const height = typeof node.height === 'number' && node.height > 0 ? node.height : size;
  emit('anchorDragEnd', node.id, Math.round(node.x + width / 2), Math.round(node.y + height / 2));
}

function handleImageError(): void {
  imageFailed.value = true;
}

function handleResize(): void {
  if (resizeTimer !== null) {
    window.clearTimeout(resizeTimer);
  }
  resizeTimer = window.setTimeout(() => {
    resizeTimer = null;
    fitView();
  }, 120);
}

watch(
  [() => props.anchors, () => props.cards, () => props.lines, resolvedOptions],
  () => {
    requestSync();
  },
  { deep: true, flush: 'post' },
);

watch(
  [() => props.mapSource, () => props.mapImage],
  () => {
    imageFailed.value = false;
  },
);

// 卡片拖动结束后，props 坐标与本地坐标一致时释放本地覆盖，避免遮挡后续属性面板的坐标修改
watch(
  () => props.cards,
  (cards) => {
    for (const id of Object.keys(localCardPos)) {
      const card = cards.find((item) => item.id === id);
      const position = localCardPos[id];
      if (!card || !position) {
        delete localCardPos[id];
        continue;
      }
      if (Math.abs(card.x - position.x) <= 1 && Math.abs(card.y - position.y) <= 1) {
        delete localCardPos[id];
      }
    }
  },
  { deep: true },
);

onMounted(() => {
  if (rootRef.value) {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (resizeTimer !== null) {
    window.clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  if (settleTimer !== null) {
    window.clearTimeout(settleTimer);
    settleTimer = null;
  }
  if (refreshFrame !== null) {
    window.cancelAnimationFrame(refreshFrame);
    refreshFrame = null;
  }
  stopMapTracking?.();
  stopMapTracking = null;
  stopCardTracking?.();
  stopCardTracking = null;
  stopLineTracking?.();
  stopLineTracking = null;
  draftLine.value = null;
  // RelationGraph 组件自身会在卸载时销毁实例，这里释放运行时引用
  instance = null;
  ready = false;
});

defineExpose({
  fitView,
});
</script>

<template>
  <div
    ref="rootRef"
    class="map-relation-canvas relation-no-drag"
    :class="{ 'is-readonly': readonly }"
    role="application"
    :aria-label="ariaLabel || '地图组件画布'"
    tabindex="0"
    @wheel.capture="handleWheelCapture"
    @keydown="handleKeydown"
    @mousedown="handleMouseDownFocus"
  >
    <RelationGraph
      :options="resolvedOptions"
      @on-ready="handleReady"
      @on-node-drag-end="handleNodeDragEnd"
    >
      <template #canvas>
        <div
          class="map-basemap"
          :class="{ 'is-editable': !readonly }"
          :style="basemapStyle"
          @pointerdown="handleBasemapPointerDown"
        >
          <div
            v-if="mapSource === 'builtin-china'"
            class="map-basemap-svg"
            v-html="BUILTIN_CHINA_MAP.raw"
          />
          <img
            v-else-if="mapImage && !imageFailed"
            class="map-basemap-img"
            :src="mapImage"
            alt=""
            draggable="false"
            @error="handleImageError"
          />
          <div v-else class="map-basemap-placeholder">
            {{ mapImage ? '底图加载失败，锚点、卡片与连线仍按坐标渲染' : '未设置自定义底图，锚点、卡片与连线仍按坐标渲染' }}
          </div>
        </div>
        <RGConnectTarget
          v-for="card in cards"
          :key="card.id"
          class="map-card-host"
          :target-id="card.id"
          :junction-point="CARD_JUNCTION_POINT"
          :disable-drag="true"
          :disable-drop="true"
          :data-map-card-id="card.id"
          :style="cardHostStyle(card)"
        >
          <MapCardView
            :card="card"
            @pointerdown="handleCardPointerDown($event, card)"
            @touchstart.stop
          />
        </RGConnectTarget>
      </template>
      <template #node="{ node }">
        <MapAnchorView
          v-if="getAnchorView(node.id)"
          :name="getAnchorView(node.id)?.name ?? ''"
          :color="getAnchorView(node.id)?.color ?? ''"
          :size="getAnchorView(node.id)?.size ?? DEFAULT_ANCHOR_SIZE"
          :show-label="getAnchorView(node.id)?.showLabel ?? false"
          :editable="!readonly"
          @line-drag-start="handleLineDragStart($event, node.id)"
        />
      </template>
    </RelationGraph>
    <svg v-if="draftLine" class="map-draft-overlay">
      <line
        :x1="draftLine.x1"
        :y1="draftLine.y1"
        :x2="draftLine.x2"
        :y2="draftLine.y2"
        :stroke="lineColor || '#303133'"
        stroke-width="2"
        stroke-dasharray="5 4"
      />
    </svg>
    <div
      v-if="showControls !== false"
      class="relation-zoom-controls relation-no-drag"
      @mousedown.stop
      @click.stop
    >
      <button
        type="button"
        class="relation-zoom-btn"
        title="放大"
        aria-label="放大地图"
        @click="zoomBy(20)"
      >
        <el-icon><Plus /></el-icon>
      </button>
      <button
        type="button"
        class="relation-zoom-btn"
        title="缩小"
        aria-label="缩小地图"
        @click="zoomBy(-20)"
      >
        <el-icon><Minus /></el-icon>
      </button>
    </div>
  </div>
</template>

<style scoped>
.map-relation-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.map-relation-canvas:focus:not(:focus-visible) {
  outline: none;
}

.map-relation-canvas:focus-visible {
  outline: 2px solid var(--article-accent, #409eff);
  outline-offset: -2px;
}

.map-relation-canvas :deep(.relation-graph) {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.map-basemap {
  position: absolute;
  top: 0;
  left: 0;
}

.map-basemap.is-editable {
  pointer-events: auto;
  cursor: crosshair;
}

.map-basemap-svg,
.map-basemap-img {
  display: block;
  width: 100%;
  height: 100%;
}

.map-basemap-svg :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.map-basemap-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 12px;
  font-size: 13px;
  color: #909399;
  text-align: center;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
}

.map-card-host {
  box-sizing: border-box;
}

/* 只读态卡片不拦截指针，保证在卡片上按下也能平移画布 */
.map-relation-canvas.is-readonly :deep(.map-card-host) {
  pointer-events: none;
}

.map-draft-overlay {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 998;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.relation-zoom-controls {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 999;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.relation-zoom-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  font-size: 16px;
  color: #303133;
  cursor: pointer;
  background-color: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--article-line, #dcdfe6);
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(31, 42, 68, 0.12);
  transition:
    color 0.2s,
    border-color 0.2s;
}

.relation-zoom-btn:hover {
  color: var(--article-accent, #409eff);
  border-color: var(--article-accent, #409eff);
}
</style>
