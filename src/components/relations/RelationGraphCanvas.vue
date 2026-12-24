<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Minus, Plus } from '@element-plus/icons-vue';
import {
  RelationGraph,
  RGMiniView,
  type JsonLine,
  type RGJsonData,
  type RGLine,
  type RGNode,
  type RGOptions,
  type RelationGraphInstance,
} from '@relation-graph/vue';
import '@relation-graph/vue/style.css';

const props = defineProps<{
  options: RGOptions;
  data: RGJsonData;
  readonly?: boolean;
  emptyText?: string;
  /** 需要热更新到全部连线的样式补丁（仅更新连线，不重载数据、不重置节点位置） */
  lineStylePatch?: Partial<JsonLine> | null;
  /** 是否展示缩略图（MiniView） */
  miniView?: boolean;
  /** 是否显示缩放控件（默认 true） */
  showControls?: boolean;
  /** 自适应缩放上限倍数（默认 1，只缩不放） */
  maxFitScale?: number;
  /** 是否自动缩放适配组件宽高（默认 true） */
  fitToBox?: boolean;
  /** 画布无障碍说明标签 */
  ariaLabel?: string;
}>();

const emit = defineEmits<{
  ready: [instance: RelationGraphInstance];
  nodeExpand: [node: RGNode];
  nodeCollapse: [node: RGNode];
  nodeDragEnd: [node: RGNode];
}>();

const rootRef = ref<HTMLElement | null>(null);
let instance: RelationGraphInstance | null = null;
let ready = false;
let resizeObserver: ResizeObserver | null = null;
let resizeTimer: number | null = null;
let forceFitTimer: number | null = null;
let lastOptionsSnapshot = '';
let lastDataSnapshot = '';
let lastLinePatchSnapshot = '';
let lastLoadedNodeCount = -1;
let shouldFitOnForceFinish = true;
let syncing = false;
let syncQueued = false;

const hasData = computed(() => (props.data.nodes?.length ?? 0) > 0);

const resolvedOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  disableDragLine: true,
  debug: false,
  defaultExpandHolderPosition: 'hide',
  ...props.options,
  // 禁用滚轮缩放（含 Ctrl/Command + 滚轮），仅保留左上角按钮缩放；预览态禁用节点拖拽
  disableWheelEvent: true,
  wheelEventAction: 'none',
  disableDragNode: Boolean(props.readonly),
}));

function zoomBy(buff: number): void {
  instance?.zoom(buff);
}

// 捕获阶段拦截滚轮事件，阻止内部 RGCanvas 处理；不调用 preventDefault，让外层画布正常滚动
function handleWheelCapture(event: WheelEvent): void {
  event.stopPropagation();
}

type GraphViewportInstance = RelationGraphInstance & {
  getOptions?: () => {
    canvasZoom?: number;
    canvasOffset?: { x: number; y: number };
    viewSize?: { width: number; height: number };
  };
  getNodesRectBox?: () => { width: number; height: number };
  setZoom?: (finalZoom: number) => void;
  setCanvasOffset?: (x: number, y: number) => void;
};

const KEY_PAN_STEP = 40;

/**
 * relation-graph 的 zoomToFit 内部固定 Math.min(scaleX, scaleY, 1) 只缩不放。
 * 当 maxFitScale > 1 时，在 fitView 之后读取当前缩放与节点包围盒，
 * 若内容允许放得更大（且不超出可视区域），则放大到 min(maxFitScale, 适配比例)。
 */
function applyMaxFitScale(): void {
  const maxFitScale = props.maxFitScale && props.maxFitScale > 0 ? props.maxFitScale : 1;
  if (!instance || maxFitScale <= 1 || props.fitToBox === false) {
    return;
  }
  const graph = instance as GraphViewportInstance;
  if (typeof graph.getOptions !== 'function' || typeof graph.setZoom !== 'function') {
    return;
  }
  const opts = graph.getOptions();
  const box = typeof graph.getNodesRectBox === 'function' ? graph.getNodesRectBox() : null;
  if (!opts || !box || box.width <= 0 || box.height <= 0) {
    return;
  }
  const viewWidth = opts.viewSize?.width || rootRef.value?.clientWidth || 0;
  const viewHeight = opts.viewSize?.height || rootRef.value?.clientHeight || 0;
  if (viewWidth <= 0 || viewHeight <= 0) {
    return;
  }
  const currentScale = (opts.canvasZoom ?? 100) / 100;
  // 与 zoomToFit 一致的单侧 50px 留白，确保放大后内容仍完整可见
  const padding = 50;
  const fitRatio = Math.min(
    viewWidth / (box.width + padding * 2),
    viewHeight / (box.height + padding * 2),
  );
  const target = Math.min(maxFitScale, fitRatio);
  if (target > currentScale + 0.001) {
    graph.setZoom(target * 100);
  }
}

function fitView(): void {
  if (!instance) {
    return;
  }
  // 预览/缩略图在 CSS transform: scale 下，库的 resetViewSize 取 getBoundingClientRect 会得到缩放后的宽高，
  // 导致 zoomToFit 与 setCanvasCenter 按缩小后的视口计算；这里改用未缩放的 clientWidth/clientHeight。
  const logicalWidth = rootRef.value?.clientWidth ?? 0;
  const logicalHeight = rootRef.value?.clientHeight ?? 0;
  if (logicalWidth > 0 && logicalHeight > 0) {
    instance.updateOptions({
      viewSize: { width: logicalWidth, height: logicalHeight },
    });
  }
  instance.moveToCenter();
  if (props.fitToBox === false) {
    return;
  }
  instance.zoomToFit();
  applyMaxFitScale();
}

function panBy(dx: number, dy: number): void {
  if (!instance) return;
  const graph = instance as GraphViewportInstance;
  if (typeof graph.getOptions !== 'function' || typeof graph.setCanvasOffset !== 'function') {
    return;
  }
  const offset = graph.getOptions()?.canvasOffset ?? { x: 0, y: 0 };
  graph.setCanvasOffset(offset.x + dx, offset.y + dy);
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
  if (target?.closest('button')) return;
  rootRef.value?.focus({ preventScroll: true });
}

/** 读取当前所有运行时节点的实际坐标（用于力导向布局后固化坐标） */
function getNodePositions(): Array<{ id: string; x: number; y: number }> {
  if (!instance) return [];
  const result: Array<{ id: string; x: number; y: number }> = [];
  for (const node of instance.getNodes()) {
    if (typeof node.x === 'number' && typeof node.y === 'number') {
      result.push({ id: node.id, x: Math.round(node.x), y: Math.round(node.y) });
    }
  }
  return result;
}

/** 将样式补丁热更新到当前已渲染的连线（不重建数据） */
function applyLineStylePatch(): void {
  if (!instance || !props.lineStylePatch) {
    return;
  }
  const patch = props.lineStylePatch;
  if (Object.keys(patch).length === 0) {
    return;
  }
  const lines = instance.getLines();
  for (const line of lines) {
    instance.updateLine(line.id, patch as Partial<RGLine>);
  }
}

type StoppableGraphInstance = RelationGraphInstance & {
  layoutor?: { stop?: () => void };
};

/**
 * 在替换数据前停止仍在运行的旧布局（如力导向动画）。
 * 否则库在数据替换后才会停止旧布局，并尝试更新已被删除的旧节点导致控制台报错。
 */
function stopActiveLayout(graph: RelationGraphInstance): void {
  const stoppable = graph as StoppableGraphInstance;
  const layoutor = stoppable.layoutor;
  if (layoutor && typeof layoutor.stop === 'function') {
    try {
      layoutor.stop();
    } catch {
      // 忽略停止旧布局时的异常
    }
    stoppable.layoutor = undefined;
  }
}

async function loadData(shouldFitView = true): Promise<void> {
  const graph = instance;
  if (!graph) {
    return;
  }
  const payload = JSON.parse(JSON.stringify(props.data)) as RGJsonData;
  try {
    stopActiveLayout(graph);
    await graph.setJsonData(payload);
    if (instance !== graph) {
      return;
    }
    // 初始数据存在 expanded=false 节点时，首次布局先建立父子关系再计算可见性并重新布局，
    // 否则折叠节点会在首帧被当作可见节点渲染。
    if (payload.nodes.some((node) => node.expanded === false)) {
      graph.updateNodesVisibleProperty();
      await graph.doLayout();
      if (instance !== graph) {
        return;
      }
    }
    applyLineStylePatch();
    await nextTick();
    if (shouldFitView) {
      fitView();
    }
    // 力导向布局完成时再次适配视图，避免节点仍在移动导致截断
    shouldFitOnForceFinish = shouldFitView;
    if (shouldFitView && resolvedOptions.value.layout?.layoutName === 'force') {
      if (forceFitTimer !== null) {
        window.clearTimeout(forceFitTimer);
      }
      forceFitTimer = window.setTimeout(() => {
        forceFitTimer = null;
        fitView();
      }, 600);
    }
  } catch {
    // 组件卸载或数据快速切换时忽略过期的布局任务
  }
}

/** 同步数据、配置与连线样式补丁 */
async function syncAll(initial = false): Promise<void> {
  if (!instance || !ready) {
    return;
  }
  const optionsSnapshot = JSON.stringify(resolvedOptions.value);
  const dataSnapshot = JSON.stringify(props.data);
  const patchSnapshot = JSON.stringify(props.lineStylePatch ?? null);

  const optionsChanged = initial || optionsSnapshot !== lastOptionsSnapshot;
  const dataChanged = initial || dataSnapshot !== lastDataSnapshot;
  const patchChanged = initial || patchSnapshot !== lastLinePatchSnapshot;

  const previousOptions = lastOptionsSnapshot
    ? (JSON.parse(lastOptionsSnapshot) as RGOptions)
    : null;
  lastOptionsSnapshot = optionsSnapshot;
  lastDataSnapshot = dataSnapshot;
  lastLinePatchSnapshot = patchSnapshot;

  if (dataChanged) {
    const nextNodeCount = props.data.nodes?.length ?? 0;
    const shouldFit =
      initial ||
      nextNodeCount !== lastLoadedNodeCount ||
      resolvedOptions.value.layout?.layoutName !== 'force';
    lastLoadedNodeCount = nextNodeCount;
    if (optionsChanged) {
      instance.updateOptions(resolvedOptions.value);
    }
    await loadData(shouldFit);
    return;
  }

  if (optionsChanged) {
    instance.updateOptions(resolvedOptions.value);
    const layoutChanged =
      JSON.stringify(resolvedOptions.value.layout ?? {}) !==
      JSON.stringify(previousOptions?.layout ?? {});
    if (layoutChanged) {
      await instance.doLayout();
      fitView();
    }
  }

  if (patchChanged) {
    applyLineStylePatch();
  }
}

/** 串行执行同步任务，避免数据快速变更时旧的布局异步任务与新的数据重置交叉 */
function requestSync(): void {
  if (syncing) {
    syncQueued = true;
    return;
  }
  syncing = true;
  void (async () => {
    try {
      do {
        syncQueued = false;
        await syncAll();
      } while (syncQueued);
    } finally {
      syncing = false;
    }
  })();
}

function handleReady(graphInstance: RelationGraphInstance): void {
  instance = graphInstance;
  ready = true;
  emit('ready', graphInstance);
  // 首次加载直接同步，后续变更走队列
  syncing = true;
  void (async () => {
    try {
      await syncAll(true);
      while (syncQueued) {
        syncQueued = false;
        await syncAll();
      }
    } finally {
      syncing = false;
    }
  })();
}

function handleNodeExpand(node: RGNode): void {
  emit('nodeExpand', node);
}

function handleNodeCollapse(node: RGNode): void {
  emit('nodeCollapse', node);
}

function handleNodeDragEnd(node: RGNode): void {
  emit('nodeDragEnd', node);
}

function handleForceLayoutFinish(): void {
  if (!shouldFitOnForceFinish) {
    return;
  }
  if (forceFitTimer !== null) {
    window.clearTimeout(forceFitTimer);
    forceFitTimer = null;
  }
  fitView();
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
  [resolvedOptions, () => props.data, () => props.lineStylePatch],
  () => {
    requestSync();
  },
  { deep: true, flush: 'post' },
);

watch(
  () => [props.maxFitScale, props.fitToBox],
  () => {
    if (ready) {
      fitView();
    }
  },
);

watch(hasData, (value) => {
  if (!value) {
    ready = false;
    instance = null;
    lastOptionsSnapshot = '';
    lastDataSnapshot = '';
    lastLinePatchSnapshot = '';
    lastLoadedNodeCount = -1;
  }
});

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
  if (forceFitTimer !== null) {
    window.clearTimeout(forceFitTimer);
    forceFitTimer = null;
  }
  // RelationGraph 组件自身会在卸载时销毁实例，这里释放运行时引用
  instance = null;
  ready = false;
});

defineExpose({
  fitView,
  getNodePositions,
});
</script>

<template>
  <div
    ref="rootRef"
    class="relation-graph-canvas relation-no-drag"
    :class="{ 'is-readonly': readonly }"
    role="application"
    :aria-label="ariaLabel || '关系图画布'"
    tabindex="0"
    @wheel.capture="handleWheelCapture"
    @keydown="handleKeydown"
    @mousedown="handleMouseDownFocus"
  >
    <div v-if="!hasData" class="relation-graph-empty">
      {{ emptyText || '暂无关系图数据，请在右侧属性面板添加节点或恢复示例数据' }}
    </div>
    <RelationGraph
      v-else
      :options="resolvedOptions"
      @on-ready="handleReady"
      @on-node-expand="handleNodeExpand"
      @on-node-collapse="handleNodeCollapse"
      @on-node-drag-end="handleNodeDragEnd"
      @on-force-layout-finish="handleForceLayoutFinish"
    >
      <template #node="slotProps">
        <slot
          name="node"
          v-bind="slotProps"
        >
          <span class="relation-graph-default-node">{{ slotProps.node.text }}</span>
        </slot>
      </template>
      <template #view>
        <RGMiniView
          v-if="miniView"
          position="br"
          width="150px"
          height="100px"
        />
      </template>
    </RelationGraph>
    <div
      v-if="hasData && showControls !== false"
      class="relation-zoom-controls relation-no-drag"
      @mousedown.stop
      @click.stop
    >
      <button
        type="button"
        class="relation-zoom-btn"
        title="放大"
        aria-label="放大关系图"
        @click="zoomBy(20)"
      >
        <el-icon><Plus /></el-icon>
      </button>
      <button
        type="button"
        class="relation-zoom-btn"
        title="缩小"
        aria-label="缩小关系图"
        @click="zoomBy(-20)"
      >
        <el-icon><Minus /></el-icon>
      </button>
    </div>
  </div>
</template>

<style scoped>
.relation-graph-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.relation-graph-canvas:focus:not(:focus-visible) {
  outline: none;
}

.relation-graph-canvas:focus-visible {
  outline: 2px solid var(--article-accent, #409eff);
  outline-offset: -2px;
}

.relation-graph-canvas :deep(.relation-graph) {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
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
  transition: color 0.2s, border-color 0.2s;
}

.relation-zoom-btn:hover {
  color: var(--article-accent, #409eff);
  border-color: var(--article-accent, #409eff);
}

.relation-graph-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 200px;
  padding: 16px;
  color: #909399;
  font-size: 13px;
  text-align: center;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  box-sizing: border-box;
}

.relation-graph-default-node {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 13px;
  color: #303133;
}
</style>
