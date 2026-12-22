<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, ref } from 'vue';
import type { Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { v4 as uuidv4 } from 'uuid';
import { ElMessage } from 'element-plus';
import {
  Avatar,
  Box,
  Brush,
  Check,
  Collection,
  Connection,
  Document,
  EditPen,
  Folder,
  Grid,
  OfficeBuilding,
  Picture,
  Share,
  Timer,
  User,
  VideoCamera,
  View,
} from '@element-plus/icons-vue';
import {
  ComponentType,
  createDefaultComparisonBoardProps,
  createDefaultConnectionLineProps,
  createDefaultContainerProps,
  createDefaultEventOpinionGraphProps,
  createDefaultEventStreamProps,
  createDefaultFamilyTreeProps,
  createDefaultHandDrawnRelationGraphProps,
  createDefaultHorizontalHierarchyProps,
  createDefaultIconAggregationProps,
  createDefaultImageProps,
  createDefaultMindMapProps,
  createDefaultOrgRelationGraphProps,
  createDefaultProfileGroupGraphProps,
  createDefaultPersonMultiRelationProps,
  createDefaultPersonRelationGraphProps,
  createDefaultQRCodeProps,
  createDefaultRichTextProps,
  createDefaultSocialPostCardProps,
  createDefaultTableProps,
  createDefaultTextProps,
  createDefaultTimelineProps,
  createDefaultTreeRelationProps,
  createDefaultVideoProps,
} from '../types/article';
import type {
  Article,
  ComponentProps,
  ContainerProps,
  RichTextProps,
  TableProps,
  TableSelection,
} from '../types/article';
import { generateArticleId, getArticleById, saveArticle } from '../utils/storage';
import {
  computeAutoHeightUpdates,
  findParentComponent,
  getContainedComponents,
  getContainerEffectiveHeight,
  getTopLevelComponents,
  normalizeContainerHeight,
} from '../utils/layout';
import ComponentRenderer from '../components/bases/ComponentRenderer.vue';
import PropertyPanel from '../components/bases/PropertyPanel.vue';
import { COMPONENT_PREVIEW_MAP } from '../config/componentPreviews';

/** 新建文章时的默认创建者 */
const DEFAULT_CREATOR = '当前用户';

/** 左侧组件分类 */
type ComponentCategoryKey = 'basic' | 'relation' | 'extended';

interface ComponentCategoryItem {
  key: ComponentCategoryKey;
  label: string;
  icon: Component;
}

/** 左侧组件分类导航 */
const componentCategories: ComponentCategoryItem[] = [
  { key: 'basic', label: '基础组件', icon: Grid },
  { key: 'relation', label: '关系图', icon: Share },
  { key: 'extended', label: '扩展组件', icon: Box },
];

/** 当前选中的组件分类 */
const activeCategory = ref<ComponentCategoryKey>('basic');

/** 当前分类名称 */
const activeCategoryLabel = computed(
  () => componentCategories.find((category) => category.key === activeCategory.value)?.label ?? '',
);

/** 预览图加载失败记录（失败时回退为组件内置图标） */
const previewErrors = ref<Partial<Record<ComponentType, boolean>>>({});

function handlePreviewError(type: ComponentType): void {
  previewErrors.value[type] = true;
}

/** 组件库项 */
interface ComponentLibraryItem {
  type: ComponentType;
  label: string;
  icon: Component;
}

/** 二维码图标（@element-plus/icons-vue 未提供 QRCode 图标，使用本地 SVG 组件） */
const QrCodeIcon = () =>
  h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: '1em',
      height: '1em',
      fill: 'currentColor',
      'fill-rule': 'evenodd',
    },
    [
      h('path', {
        d: 'M3 3h8v8H3z M5 5v4h4V5z M13 3h8v8h-8z M15 5v4h4V5z M3 13h8v8H3z M5 15v4h4v-4z M13 13h3v3h-3z M18 13h3v3h-3z M13 18h3v3h-3z M18 18h3v3h-3z',
      }),
    ],
  );

/** 表格图标（@element-plus/icons-vue 未提供表格图标，使用本地 SVG 组件） */
const TableIcon = () =>
  h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: '1em',
      height: '1em',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    [
      h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 1 }),
      h('path', { d: 'M3 9h18M3 14.5h18M9 4v16M15 4v16' }),
    ],
  );

/** 左侧组件库 */
const componentLibrary: ComponentLibraryItem[] = [
  { type: ComponentType.Container, label: '页面容器', icon: Grid },
  { type: ComponentType.Text, label: '文本', icon: Document },
  { type: ComponentType.RichText, label: '富文本', icon: EditPen },
  { type: ComponentType.Table, label: '表格', icon: TableIcon },
  { type: ComponentType.Image, label: '图片', icon: Picture },
  { type: ComponentType.Video, label: '视频', icon: VideoCamera },
  { type: ComponentType.Timeline, label: '时间线', icon: Timer },
  { type: ComponentType.ConnectionLine, label: '连接线', icon: Connection },
  { type: ComponentType.QRCode, label: '二维码', icon: QrCodeIcon },
  { type: ComponentType.IconAggregation, label: '图标聚合', icon: Collection },
  { type: ComponentType.EventStream, label: '事件流', icon: Timer },
  { type: ComponentType.ComparisonBoard, label: '对照板', icon: TableIcon },
  { type: ComponentType.SocialPostCard, label: '社媒帖子卡片', icon: Document },
];

/** 关系图组件库 */
const relationGraphLibrary: ComponentLibraryItem[] = [
  { type: ComponentType.PersonRelationGraph, label: '人物关系图', icon: User },
  { type: ComponentType.PersonMultiRelation, label: '人物多重关系', icon: Avatar },
  { type: ComponentType.OrgRelationGraph, label: '企业组织关系', icon: OfficeBuilding },
  { type: ComponentType.HorizontalHierarchy, label: '水平层次关系', icon: Folder },
  { type: ComponentType.TreeRelation, label: '树形关系', icon: Share },
  { type: ComponentType.HandDrawnRelationGraph, label: '手绘风格关系图', icon: Brush },
  { type: ComponentType.FamilyTree, label: '家族谱系图', icon: Collection },
  { type: ComponentType.ProfileGroupGraph, label: '人物分组档案', icon: Avatar },
  { type: ComponentType.MindMap, label: '思维导图', icon: Share },
  { type: ComponentType.EventOpinionGraph, label: '事件观点关系图', icon: User },
];

/** 当前分类展示的组件库列表 */
const activeComponentLibrary = computed<ComponentLibraryItem[]>(() =>
  activeCategory.value === 'relation' ? relationGraphLibrary : componentLibrary,
);

/** 当前分类是否为组件库分类（基础组件 / 关系图） */
const isLibraryCategory = computed(
  () => activeCategory.value === 'basic' || activeCategory.value === 'relation',
);

/** 组件类型对应的默认属性工厂函数 */
const componentFactories: Record<ComponentType, (id: string) => ComponentProps> = {
  [ComponentType.Container]: createDefaultContainerProps,
  [ComponentType.Text]: createDefaultTextProps,
  [ComponentType.Image]: createDefaultImageProps,
  [ComponentType.Video]: createDefaultVideoProps,
  [ComponentType.Timeline]: createDefaultTimelineProps,
  [ComponentType.ConnectionLine]: createDefaultConnectionLineProps,
  [ComponentType.QRCode]: createDefaultQRCodeProps,
  [ComponentType.IconAggregation]: createDefaultIconAggregationProps,
  [ComponentType.RichText]: createDefaultRichTextProps,
  [ComponentType.Table]: createDefaultTableProps,
  [ComponentType.PersonRelationGraph]: createDefaultPersonRelationGraphProps,
  [ComponentType.PersonMultiRelation]: createDefaultPersonMultiRelationProps,
  [ComponentType.OrgRelationGraph]: createDefaultOrgRelationGraphProps,
  [ComponentType.HorizontalHierarchy]: createDefaultHorizontalHierarchyProps,
  [ComponentType.TreeRelation]: createDefaultTreeRelationProps,
  [ComponentType.HandDrawnRelationGraph]: createDefaultHandDrawnRelationGraphProps,
  [ComponentType.FamilyTree]: createDefaultFamilyTreeProps,
  [ComponentType.ProfileGroupGraph]: createDefaultProfileGroupGraphProps,
  [ComponentType.MindMap]: createDefaultMindMapProps,
  [ComponentType.EventStream]: createDefaultEventStreamProps,
  [ComponentType.ComparisonBoard]: createDefaultComparisonBoardProps,
  [ComponentType.SocialPostCard]: createDefaultSocialPostCardProps,
  [ComponentType.EventOpinionGraph]: createDefaultEventOpinionGraphProps,
};

/** 在顶层组件与富文本嵌入组件中递归查找指定组件 */
function findComponentDeep(list: ComponentProps[], id: string): ComponentProps | undefined {
  if (!id) {
    return undefined;
  }
  for (const component of list) {
    if (component.id === id) {
      return component;
    }
    if (component.type === ComponentType.RichText) {
      const found = findComponentDeep((component as RichTextProps).embeds, id);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/** 递归替换顶层组件或富文本嵌入组件 */
function replaceComponentDeep(list: ComponentProps[], updated: ComponentProps): boolean {
  const index = list.findIndex((item) => item.id === updated.id);
  if (index >= 0) {
    list[index] = updated;
    return true;
  }
  for (const component of list) {
    if (component.type === ComponentType.RichText) {
      if (replaceComponentDeep((component as RichTextProps).embeds, updated)) {
        return true;
      }
    }
  }
  return false;
}

/** 从富文本嵌入组件中递归移除指定组件，并同步移除正文中的锚点 */
function removeEmbedComponentDeep(list: ComponentProps[], id: string): boolean {
  for (const component of list) {
    if (component.type !== ComponentType.RichText) {
      continue;
    }
    const richText = component as RichTextProps;
    const embedIndex = richText.embeds.findIndex((embed) => embed.id === id);
    if (embedIndex >= 0) {
      richText.embeds.splice(embedIndex, 1);
      const wrapper = document.createElement('div');
      wrapper.innerHTML = richText.content;
      wrapper.querySelectorAll<HTMLElement>('.rich-text-embed-anchor').forEach((anchor) => {
        if (anchor.dataset.embedId === id) {
          anchor.remove();
        }
      });
      richText.content = wrapper.innerHTML;
      return true;
    }
    if (removeEmbedComponentDeep(richText.embeds, id)) {
      return true;
    }
  }
  return false;
}

/** 生成组件ID（组件名_UUID） */
function generateComponentId(type: ComponentType): string {
  return `${type}_${uuidv4()}`;
}

const route = useRoute();
const router = useRouter();

/** 点击左上角 Logo 返回文章列表（首页） */
function handleGoHome(): void {
  router.push('/');
}

/** 路由中的文章ID，存在则为编辑模式 */
const routeId = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id;
const existingArticle = routeId ? getArticleById(routeId) : undefined;

if (routeId && !existingArticle) {
  ElMessage.warning('未找到对应的文章，已按新建文章处理');
}

const articleTitle = ref(existingArticle?.title ?? '');
const articleId = ref(existingArticle?.id ?? '');
const components = ref<ComponentProps[]>(
  (existingArticle?.components ?? []).map((component) => {
    normalizeContainerHeight(component);
    return component;
  }),
);
const selectedComponentId = ref('');
const tableSelection = ref<TableSelection | null>(null);
const containerConfig = ref<ContainerProps>(
  existingArticle?.containerConfig ??
    createDefaultContainerProps(generateComponentId(ComponentType.Container)),
);

/** 画布 DOM 引用 */
/** 编辑区主体 DOM 引用（用于计算分割线拖拽时的可用宽度） */
const editorBodyRef = ref<HTMLElement | null>(null);

/** 画布 DOM 引用 */
const canvasRef = ref<HTMLElement | null>(null);

/** 标尺 / 滚动容器 DOM 引用 */
const rulerHRef = ref<HTMLElement | null>(null);
const rulerVRef = ref<HTMLElement | null>(null);
const canvasScrollRef = ref<HTMLElement | null>(null);

/** 参考线方向：horizontal 水平线（顶部标尺向下拖出）/ vertical 垂直线（左侧标尺向右拖出） */
type GuideOrientation = 'horizontal' | 'vertical';

interface GuideLine {
  id: string;
  orientation: GuideOrientation;
  position: number;
}

/** 已创建的参考线 */
const guides = ref<GuideLine[]>([]);
/** 正在从标尺拖出的临时参考线 */
const draftGuide = ref<GuideLine | null>(null);
/** 当前选中的参考线ID */
const selectedGuideId = ref('');

/** 标尺刻度配置（每 10px 小刻度，每 50px 显示数字） */
const RULER_STEP = 10;
const RULER_LABEL_STEP = 50;

/** 画布滚动偏移 */
const scrollLeft = ref(0);
const scrollTop = ref(0);
/** 画布尺寸 */
const canvasSize = ref({ width: 0, height: 0 });
/** 画布相对滚动容器内容区原点的偏移 */
const canvasOffset = ref({ left: 0, top: 0 });

let canvasResizeObserver: ResizeObserver | null = null;

/** 同步画布尺寸与偏移，用于标尺刻度与画布坐标对齐 */
function updateCanvasMetrics(): void {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  canvasSize.value = { width: canvas.clientWidth, height: canvas.clientHeight };
  const scrollEl = canvasScrollRef.value;
  if (scrollEl) {
    const scrollRect = scrollEl.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    canvasOffset.value = {
      left: canvasRect.left - scrollRect.left + scrollEl.scrollLeft,
      top: canvasRect.top - scrollRect.top + scrollEl.scrollTop,
    };
  }
}

/** 顶部水平标尺刻度 */
const horizontalTicks = computed(() => {
  const origin = canvasOffset.value.left - scrollLeft.value;
  const max = Math.max(2000, canvasSize.value.width + scrollLeft.value + 200);
  const ticks: Array<{ value: number; label: string; pos: number; major: boolean }> = [];
  for (let value = 0; value <= max; value += RULER_STEP) {
    const major = value % RULER_LABEL_STEP === 0;
    ticks.push({ value, label: major ? String(value) : '', pos: origin + value, major });
  }
  return ticks;
});

/** 左侧垂直标尺刻度 */
const verticalTicks = computed(() => {
  const origin = canvasOffset.value.top - scrollTop.value;
  const max = Math.max(2000, canvasSize.value.height + scrollTop.value + 200);
  const ticks: Array<{ value: number; label: string; pos: number; major: boolean }> = [];
  for (let value = 0; value <= max; value += RULER_STEP) {
    const major = value % RULER_LABEL_STEP === 0;
    ticks.push({ value, label: major ? String(value) : '', pos: origin + value, major });
  }
  return ticks;
});

/** 画布滚动时同步标尺刻度位置 */
function handleCanvasScroll(): void {
  const scrollEl = canvasScrollRef.value;
  if (!scrollEl) {
    return;
  }
  scrollLeft.value = scrollEl.scrollLeft;
  scrollTop.value = scrollEl.scrollTop;
}

function clampValue(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 左右两侧面板宽度约束（px） */
const LEFT_PANEL_MIN_WIDTH = 200;
const LEFT_PANEL_MAX_WIDTH = 460;
const RIGHT_PANEL_MIN_WIDTH = 300;
const RIGHT_PANEL_MAX_WIDTH = 560;
/** 中间画布区域最小宽度（px） */
const CANVAS_MIN_WIDTH = 360;
/** 左右两条分割线总宽度（px） */
const DIVIDER_TOTAL_WIDTH = 12;

/** 左侧工具区宽度 */
const leftPanelWidth = ref(264);
/** 右侧属性区宽度（原 300px 基础上增加 30px） */
const rightPanelWidth = ref(330);
/** 正在拖拽的分割线 */
const draggingDivider = ref<'' | 'left' | 'right'>('');

/** 拖动竖线分割线调整左右区域宽度 */
function startResizePanel(side: 'left' | 'right', event: MouseEvent): void {
  if (event.button !== 0) {
    return;
  }
  const bodyRect = editorBodyRef.value?.getBoundingClientRect();
  if (!bodyRect) {
    return;
  }
  const startX = event.clientX;
  const startLeft = leftPanelWidth.value;
  const startRight = rightPanelWidth.value;
  const maxTotal = bodyRect.width - CANVAS_MIN_WIDTH - DIVIDER_TOTAL_WIDTH;
  draggingDivider.value = side;

  const onMove = (moveEvent: MouseEvent): void => {
    const dx = moveEvent.clientX - startX;
    if (side === 'left') {
      const maxLeft = Math.max(
        LEFT_PANEL_MIN_WIDTH,
        Math.min(LEFT_PANEL_MAX_WIDTH, maxTotal - startRight),
      );
      leftPanelWidth.value = clampValue(startLeft + dx, LEFT_PANEL_MIN_WIDTH, maxLeft);
      return;
    }
    const maxRight = Math.max(
      RIGHT_PANEL_MIN_WIDTH,
      Math.min(RIGHT_PANEL_MAX_WIDTH, maxTotal - startLeft),
    );
    rightPanelWidth.value = clampValue(startRight - dx, RIGHT_PANEL_MIN_WIDTH, maxRight);
  };

  const onUp = (): void => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    document.body.style.userSelect = '';
    draggingDivider.value = '';
  };

  document.body.style.userSelect = 'none';
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

/** 计算鼠标位置对应的画布坐标（参考线位置） */
function getGuidePositionFromEvent(orientation: GuideOrientation, event: MouseEvent): number {
  const canvas = canvasRef.value;
  if (!canvas) {
    return 0;
  }
  const rect = canvas.getBoundingClientRect();
  if (orientation === 'horizontal') {
    return Math.round(clampValue(event.clientY - rect.top, 0, rect.height));
  }
  return Math.round(clampValue(event.clientX - rect.left, 0, rect.width));
}

/** 从标尺按下并拖动出参考线 */
function startGuideFromRuler(orientation: GuideOrientation, event: MouseEvent): void {
  const rulerEl = orientation === 'horizontal' ? rulerHRef.value : rulerVRef.value;
  if (!rulerEl || !canvasRef.value) {
    return;
  }
  selectedComponentId.value = '';
  tableSelection.value = null;
  selectedGuideId.value = '';
  draftGuide.value = {
    id: `guide_draft_${uuidv4()}`,
    orientation,
    position: getGuidePositionFromEvent(orientation, event),
  };

  const onMove = (moveEvent: MouseEvent): void => {
    if (!draftGuide.value) {
      return;
    }
    draftGuide.value.position = getGuidePositionFromEvent(orientation, moveEvent);
  };

  const onUp = (upEvent: MouseEvent): void => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    const rulerRect = rulerEl.getBoundingClientRect();
    // 需拖离标尺区域进入画布后才创建参考线
    const movedIntoCanvas =
      orientation === 'horizontal'
        ? upEvent.clientY > rulerRect.bottom
        : upEvent.clientX > rulerRect.right;
    if (draftGuide.value && movedIntoCanvas) {
      const newGuide: GuideLine = {
        id: `guide_${uuidv4()}`,
        orientation,
        position: draftGuide.value.position,
      };
      guides.value.push(newGuide);
      selectedGuideId.value = newGuide.id;
    }
    draftGuide.value = null;
  };

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

/** 选中参考线 */
function selectGuide(id: string): void {
  selectedGuideId.value = id;
  selectedComponentId.value = '';
  tableSelection.value = null;
}

/** 拖动已有参考线调整位置 */
function startMoveGuide(guide: GuideLine, event: MouseEvent): void {
  if (event.button !== 0) {
    return;
  }
  selectGuide(guide.id);
  const onMove = (moveEvent: MouseEvent): void => {
    guide.position = getGuidePositionFromEvent(guide.orientation, moveEvent);
  };
  const onUp = (): void => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
  };
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

/** 取消参考线选中 */
function clearGuideSelection(): void {
  selectedGuideId.value = '';
}

/** 参考线定位样式 */
function guideStyle(guide: GuideLine): Record<string, string> {
  return guide.orientation === 'horizontal'
    ? { top: `${guide.position}px` }
    : { left: `${guide.position}px` };
}

/** 选中参考线后按 Del / Backspace 删除 */
function handleGuideKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Delete' && event.key !== 'Backspace') {
    return;
  }
  if (!selectedGuideId.value) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return;
  }
  event.preventDefault();
  guides.value = guides.value.filter((guide) => guide.id !== selectedGuideId.value);
  selectedGuideId.value = '';
}

/** 新建文章时默认在中间画布区域放置一个铺满的页面容器 */
onMounted(() => {
  updateCanvasMetrics();
  if (canvasRef.value) {
    canvasResizeObserver = new ResizeObserver(() => updateCanvasMetrics());
    canvasResizeObserver.observe(canvasRef.value);
  }
  window.addEventListener('keydown', handleGuideKeydown);

  if (existingArticle || components.value.length > 0) {
    return;
  }
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  const canvasWidth = Math.round(canvas.clientWidth);
  const canvasHeight = Math.round(canvas.clientHeight);
  const container = createDefaultContainerProps(generateComponentId(ComponentType.Container));
  container.x = 0;
  container.y = 0;
  container.width = canvasWidth;
  container.height = 0;
  container.minWidth = canvasWidth;
  container.minHeight = canvasHeight;
  container.autoHeight = 0;
  components.value.push(container);
});

onBeforeUnmount(() => {
  canvasResizeObserver?.disconnect();
  canvasResizeObserver = null;
  window.removeEventListener('keydown', handleGuideKeydown);
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
});

/** 当前选中的组件（支持富文本内嵌组件） */
const selectedComponent = computed(() =>
  findComponentDeep(components.value, selectedComponentId.value),
);

/** 顶层渲染组件（子组件由容器组件内部嵌套渲染） */
const topLevelComponents = computed(() => getTopLevelComponents(components.value));

/** 拖拽/缩放开始时的容器有效高度快照，避免过程中重复累加自动扩展高度 */
let containerBaseline: Map<string, number> | null = null;

/** 记录各容器的当前有效高度 */
function captureContainerBaseline(): void {
  const baseline = new Map<string, number>();
  for (const component of components.value) {
    if (component.type === ComponentType.Container) {
      baseline.set(component.id, getContainerEffectiveHeight(component as ContainerProps));
    }
  }
  containerBaseline = baseline;
}

/** 应用容器的溢出扩展结果（嵌套容器依次向上扩展，直到高度稳定） */
function applyAutoHeightExpansions(baseline?: Map<string, number> | null): void {
  for (let pass = 0; pass <= components.value.length; pass++) {
    const updates = computeAutoHeightUpdates(components.value, baseline ?? undefined);
    if (updates.length === 0) {
      break;
    }
    for (const update of updates) {
      const container = components.value.find((item) => item.id === update.containerId);
      if (container && container.type === ComponentType.Container) {
        const containerProps = container as ContainerProps;
        if (containerProps.height > 0) {
          containerProps.height = update.height;
        } else {
          containerProps.autoHeight = update.height;
        }
      }
    }
  }
}

/** 拖拽/缩放开始 */
function handleInteractionStart(): void {
  captureContainerBaseline();
}

/** 拖拽/缩放结束 */
function handleInteractionEnd(): void {
  containerBaseline = null;
}

/** 正在拖拽的组件ID（传递给组件渲染器用于拖拽态样式） */
const draggingComponentId = ref('');

/** 拖拽会话信息 */
interface DragSession {
  id: string;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
}

let dragSession: DragSession | null = null;

/**
 * 开始拖拽组件：
 * 拖拽的鼠标移动/松开由编辑器统一监听并更新组件位置，
 * 这样拖动过程中组件跨容器切换渲染归属（实例销毁重建）时拖拽也不会中断。
 */
function handleDragStart(id: string, clientX: number, clientY: number): void {
  const component = components.value.find((item) => item.id === id);
  if (!component) {
    return;
  }
  handleInteractionStart();
  draggingComponentId.value = id;
  if (selectedComponentId.value !== id) {
    selectedComponentId.value = id;
    selectedGuideId.value = '';
    tableSelection.value = null;
  }
  dragSession = {
    id,
    startClientX: clientX,
    startClientY: clientY,
    startX: component.x,
    startY: component.y,
  };
  document.addEventListener('mousemove', handleDragMove);
  document.addEventListener('mouseup', handleDragEnd);
}

/** 拖拽移动中：父组件与包含的子组件同步移动 */
function handleDragMove(event: MouseEvent): void {
  if (!dragSession) {
    return;
  }
  const component = components.value.find((item) => item.id === dragSession?.id);
  if (!component) {
    return;
  }
  const dx = event.clientX - dragSession.startClientX;
  const dy = event.clientY - dragSession.startClientY;
  const newX = Math.max(0, dragSession.startX + dx);
  const newY = Math.max(0, dragSession.startY + dy);
  const actualDx = newX - component.x;
  const actualDy = newY - component.y;

  const moves: Array<{ id: string; x: number; y: number }> = [
    { id: component.id, x: newX, y: newY },
  ];
  for (const child of getContainedComponents(component, components.value)) {
    moves.push({
      id: child.id,
      x: Math.max(0, child.x + actualDx),
      y: Math.max(0, child.y + actualDy),
    });
  }
  handleMoveBatch(moves);
}

/** 结束拖拽 */
function handleDragEnd(): void {
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
  dragSession = null;
  draggingComponentId.value = '';
  handleInteractionEnd();
}

/** 开始拖拽组件库项 */
function onDragStart(event: DragEvent, componentType: ComponentType): void {
  const dataTransfer = event.dataTransfer;
  if (!dataTransfer) {
    return;
  }
  dataTransfer.setData('componentType', componentType);
  dataTransfer.effectAllowed = 'copy';
}

/** 放置组件到画布（按鼠标坐标定位） */
function onDrop(event: DragEvent): void {
  const componentType = event.dataTransfer?.getData('componentType') as ComponentType | undefined;
  if (!componentType) {
    return;
  }
  const factory = componentFactories[componentType];
  if (!factory) {
    return;
  }

  const newComponent = factory(generateComponentId(componentType));

  // 计算鼠标在画布中的相对坐标
  if (canvasRef.value) {
    const rect = canvasRef.value.getBoundingClientRect();
    const canvasPadding = 16;
    let x = event.clientX - rect.left - canvasPadding;
    let y = event.clientY - rect.top - canvasPadding;
    // 将组件中心对准鼠标位置
    x = Math.max(0, x - newComponent.width / 2);
    y = Math.max(0, y - 20); // 减去工具栏高度
    newComponent.x = Math.round(x);
    newComponent.y = Math.round(y);
  }

  // z-index = 父组件的 z-index + 1（如果没有父组件则为 1）
  const parent = findParentComponent(newComponent, components.value);
  newComponent.zIndex = parent ? parent.zIndex + 1 : 1;

  components.value.push(newComponent);
  applyAutoHeightExpansions();
  selectedComponentId.value = newComponent.id;
  tableSelection.value = null;
}

/** 选中画布中的组件 */
function selectComponent(id: string): void {
  if (selectedComponentId.value !== id) {
    tableSelection.value = null;
  }
  selectedComponentId.value = id;
  selectedGuideId.value = '';
}

/** 表格选中表头或单元格 */
function handleTableSelectTarget(id: string, target: TableSelection): void {
  selectedComponentId.value = id;
  selectedGuideId.value = '';
  tableSelection.value = target;
}

/** 表格行列变化后校正选中目标，避免索引越界 */
function normalizeTableSelection(table: TableProps): void {
  const selection = tableSelection.value;
  if (!selection) {
    return;
  }
  const columnIndex = Math.min(selection.columnIndex, table.columns.length - 1);
  if (columnIndex < 0) {
    tableSelection.value = null;
    return;
  }
  if (selection.kind === 'cell') {
    if (table.rows.length === 0 || selection.rowIndex >= table.rows.length) {
      tableSelection.value = { kind: 'header', columnIndex };
      return;
    }
    tableSelection.value = { kind: 'cell', rowIndex: selection.rowIndex, columnIndex };
    return;
  }
  tableSelection.value = { kind: 'header', columnIndex };
}

/** 删除组件 */
function handleDeleteComponent(id: string): void {
  const index = components.value.findIndex((c) => c.id === id);
  if (index >= 0) {
    components.value = components.value.filter((c) => c.id !== id);
  } else {
    removeEmbedComponentDeep(components.value, id);
  }
  if (selectedComponentId.value === id) {
    selectedComponentId.value = '';
    tableSelection.value = null;
  }
}

/** 移动组件位置 */
function handleMoveComponent(id: string, x: number, y: number): void {
  const component = components.value.find((c) => c.id === id);
  if (component) {
    component.x = x;
    component.y = y;
    applyAutoHeightExpansions(containerBaseline);
  }
}

/** 批量移动组件位置（父组件 + 子组件同步移动） */
function handleMoveBatch(moves: Array<{ id: string; x: number; y: number }>): void {
  for (const move of moves) {
    const component = components.value.find((c) => c.id === move.id);
    if (component) {
      component.x = move.x;
      component.y = move.y;
    }
  }
  applyAutoHeightExpansions(containerBaseline);
}

/** 调整组件尺寸 */
function handleResizeComponent(id: string, width: number, height: number): void {
  const component = components.value.find((c) => c.id === id);
  if (component) {
    component.width = width;
    component.height = height;
    normalizeContainerHeight(component);
    applyAutoHeightExpansions(containerBaseline);
  }
}

/** 属性面板/富文本内部变更组件属性（支持顶层组件与富文本嵌入组件） */
function handleComponentUpdate(updated: ComponentProps): void {
  normalizeContainerHeight(updated);
  if (replaceComponentDeep(components.value, updated)) {
    applyAutoHeightExpansions();
    if (
      selectedComponentId.value &&
      !findComponentDeep(components.value, selectedComponentId.value)
    ) {
      selectedComponentId.value = '';
      tableSelection.value = null;
    }
    if (selectedComponentId.value === updated.id && updated.type === ComponentType.Table) {
      normalizeTableSelection(updated as TableProps);
    }
  }
}

/** 支持自动高度的组件类型（测量结果回写 autoHeight） */
const AUTO_HEIGHT_TYPES: ComponentType[] = [
  ComponentType.RichText,
  ComponentType.Table,
  ComponentType.EventStream,
  ComponentType.ComparisonBoard,
  ComponentType.SocialPostCard,
  ComponentType.Timeline,
];

/** 自动高度组件内容高度变化，回写 autoHeight 供容器扩展与预览高度计算使用 */
function handleAutoHeight(id: string, height: number): void {
  const component = findComponentDeep(components.value, id);
  if (!component || !AUTO_HEIGHT_TYPES.includes(component.type)) {
    return;
  }
  const autoHeightComponent = component as ComponentProps & { autoHeight?: number };
  if (autoHeightComponent.autoHeight !== height) {
    autoHeightComponent.autoHeight = height;
    applyAutoHeightExpansions();
  }
}

/** 预览文章 */
function handlePreview(): void {
  if (!articleId.value) {
    ElMessage.warning('请先保存文章');
    return;
  }
  window.open(`/preview/${articleId.value}`, '_blank');
}

/** 保存文章（标题必填） */
function handleSave(): void {
  if (!articleTitle.value.trim()) {
    ElMessage.warning('请输入文章标题');
    return;
  }
  try {
    components.value.forEach((component) => normalizeContainerHeight(component));
    applyAutoHeightExpansions();
    const now = new Date().toISOString();
    const article: Article = {
      id: articleId.value || generateArticleId(),
      title: articleTitle.value.trim(),
      creator: existingArticle?.creator ?? DEFAULT_CREATOR,
      createdAt: existingArticle?.createdAt ?? now,
      updatedAt: now,
      containerConfig: containerConfig.value,
      components: components.value,
    };
    saveArticle(article);
    articleId.value = article.id;
    ElMessage.success('保存成功');
  } catch {
    ElMessage.error('保存失败');
  }
}
</script>

<template>
  <div class="article-editor">
    <header class="editor-header">
      <div class="header-brand" title="返回文章列表" @click="handleGoHome">
        <span class="brand-logo">N</span>
        <div class="brand-text">
          <span class="brand-title">Next Event Show</span>
          <span class="brand-subtitle">文章内容编排</span>
        </div>
      </div>
      <div class="header-center">
        <el-input
          v-model="articleTitle"
          class="title-input"
          placeholder="请输入文档标题"
          clearable
        />
      </div>
      <div class="header-actions">
        <el-button class="preview-button" :icon="View" @click="handlePreview">预览</el-button>
        <el-button class="save-button" type="primary" :icon="Check" @click="handleSave">保存</el-button>
      </div>
    </header>

    <div ref="editorBodyRef" class="editor-body">
      <aside class="component-sidebar" :style="{ width: `${leftPanelWidth}px` }">
        <nav class="category-nav">
          <button
            v-for="category in componentCategories"
            :key="category.key"
            type="button"
            class="category-item"
            :class="{ active: activeCategory === category.key }"
            @click="activeCategory = category.key"
          >
            <el-icon class="category-icon">
              <component :is="category.icon" />
            </el-icon>
            <span class="category-label">{{ category.label }}</span>
          </button>
        </nav>

        <div class="component-panel">
          <div class="panel-head">
            <span class="library-title">{{ activeCategoryLabel }}</span>
            <span v-if="isLibraryCategory" class="panel-count">
              {{ activeComponentLibrary.length }} 个
            </span>
          </div>

          <div v-if="isLibraryCategory" class="component-grid">
            <div
              v-for="item in activeComponentLibrary"
              :key="item.type"
              class="component-card"
              draggable="true"
              @dragstart="onDragStart($event, item.type)"
            >
              <div class="component-preview">
                <img
                  v-if="!previewErrors[item.type]"
                  class="component-preview-image"
                  :src="COMPONENT_PREVIEW_MAP[item.type]"
                  :alt="`${item.label}预览图`"
                  draggable="false"
                  @error="handlePreviewError(item.type)"
                />
                <el-icon v-else class="component-preview-fallback">
                  <component :is="item.icon" />
                </el-icon>
              </div>
              <div class="component-name">{{ item.label }}</div>
            </div>
          </div>

          <div v-else class="extended-empty">
            <div class="extended-empty-icon">
              <el-icon><Box /></el-icon>
            </div>
            <p class="extended-empty-title">暂无扩展组件</p>
            <p class="extended-empty-desc">后续可在此存放自定义开发的组件</p>
          </div>
        </div>
      </aside>

      <div
        class="resize-divider"
        :class="{ dragging: draggingDivider === 'left' }"
        title="拖动调整左侧工具区宽度"
        @mousedown.prevent="startResizePanel('left', $event)"
      />

      <main class="canvas-area">
        <div class="ruler-row">
          <div class="ruler-corner" />
          <div
            ref="rulerHRef"
            class="ruler ruler-h"
            title="按住并向下拖动，拖出水平参考线"
            @mousedown.prevent="startGuideFromRuler('horizontal', $event)"
          >
            <div
              v-for="tick in horizontalTicks"
              :key="tick.value"
              class="ruler-tick ruler-tick-h"
              :class="{ major: tick.major }"
              :style="{ left: `${tick.pos}px` }"
            >
              <span v-if="tick.label" class="ruler-label">{{ tick.label }}</span>
            </div>
          </div>
        </div>

        <div class="canvas-body">
          <div
            ref="rulerVRef"
            class="ruler ruler-v"
            title="按住并向右拖动，拖出垂直参考线"
            @mousedown.prevent="startGuideFromRuler('vertical', $event)"
          >
            <div
              v-for="tick in verticalTicks"
              :key="tick.value"
              class="ruler-tick ruler-tick-v"
              :class="{ major: tick.major }"
              :style="{ top: `${tick.pos}px` }"
            >
              <span v-if="tick.label" class="ruler-label">{{ tick.label }}</span>
            </div>
          </div>

          <div
            ref="canvasScrollRef"
            class="canvas-scroll"
            @scroll="handleCanvasScroll"
          >
            <div
              ref="canvasRef"
              class="canvas"
              @dragover.prevent
              @drop="onDrop"
              @mousedown.self="clearGuideSelection"
            >
              <div
                v-if="components.length === 0"
                class="canvas-empty"
                @mousedown="clearGuideSelection"
              >
                拖拽左侧组件到此处开始编排
              </div>
              <ComponentRenderer
                v-for="item in topLevelComponents"
                :key="item.id"
                :component="item"
                :selected-id="selectedComponentId"
                :all-components="components"
                :dragging-id="draggingComponentId"
                :table-selection="tableSelection"
                @select="selectComponent"
                @delete="handleDeleteComponent"
                @move="handleMoveComponent"
                @moveBatch="handleMoveBatch"
                @resize="handleResizeComponent"
                @update="handleComponentUpdate"
                @selectTableTarget="handleTableSelectTarget"
                @autoHeight="handleAutoHeight"
                @dragStart="handleDragStart"
                @resizeStart="handleInteractionStart"
                @resizeEnd="handleInteractionEnd"
              />

              <!-- 已创建的参考线 -->
              <div
                v-for="guide in guides"
                :key="guide.id"
                class="guide-line"
                :class="[guide.orientation, { selected: selectedGuideId === guide.id }]"
                :style="guideStyle(guide)"
                @mousedown.stop.prevent="startMoveGuide(guide, $event)"
              >
                <span v-if="selectedGuideId === guide.id" class="guide-value">
                  {{ guide.position }}px
                </span>
              </div>

              <!-- 正在拖出的临时参考线 -->
              <div
                v-if="draftGuide"
                class="guide-line draft"
                :class="draftGuide.orientation"
                :style="guideStyle(draftGuide)"
              >
                <span class="guide-value">{{ draftGuide.position }}px</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <div
        class="resize-divider"
        :class="{ dragging: draggingDivider === 'right' }"
        title="拖动调整右侧属性区宽度"
        @mousedown.prevent="startResizePanel('right', $event)"
      />

      <aside class="property-panel" :style="{ width: `${rightPanelWidth}px` }">
        <div class="panel-title">属性设置</div>
        <PropertyPanel
          :component="selectedComponent ?? null"
          :table-selection="tableSelection"
          @update="handleComponentUpdate"
        />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.article-editor {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  text-align: left;
  background-color: #f6f8fc;
}

/* ===== 顶部栏 ===== */
.editor-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 16px;
  height: 56px;
  padding: 0 20px;
  background-color: #fff;
  border-bottom: 1px solid #e8ebf2;
}

.header-brand {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.header-brand:hover .brand-title {
  color: #2f6bff;
}

.header-brand:hover .brand-logo {
  box-shadow: 0 6px 14px rgba(47, 107, 255, 0.38);
}

.brand-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.5px;
  color: #fff;
  background: linear-gradient(135deg, #2f6bff, #5b8cff);
  border-radius: 9px;
  box-shadow: 0 4px 10px rgba(47, 107, 255, 0.28);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: #1f2a44;
}

.brand-subtitle {
  font-size: 11px;
  color: #9099ad;
}

.header-center {
  flex: 1;
  display: flex;
  justify-content: center;
  min-width: 0;
}

.title-input {
  max-width: 420px;
  width: 100%;
}

.title-input :deep(.el-input__wrapper) {
  background-color: #f8faff;
  border-radius: 8px;
  box-shadow: 0 0 0 1px #e4e8f0 inset;
}

.title-input :deep(.el-input__wrapper.is-focus) {
  background-color: #fff;
  box-shadow: 0 0 0 1px #2f6bff inset;
}

.header-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
}

.header-actions :deep(.el-button) {
  height: 34px;
  font-weight: 500;
  border-radius: 8px;
}

.preview-button {
  --el-button-text-color: #2f6bff;
  --el-button-bg-color: #f4f7ff;
  --el-button-border-color: #c9d8ff;
  --el-button-hover-text-color: #2f6bff;
  --el-button-hover-bg-color: #e8efff;
  --el-button-hover-border-color: #2f6bff;
}

.save-button {
  --el-button-bg-color: #2f6bff;
  --el-button-border-color: #2f6bff;
  --el-button-hover-bg-color: #1f56e0;
  --el-button-hover-border-color: #1f56e0;
}

.editor-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* ===== 区域分割线 ===== */
.resize-divider {
  position: relative;
  flex-shrink: 0;
  width: 6px;
  cursor: col-resize;
  background-color: #fff;
  transition: background-color 0.15s;
}

.resize-divider::after {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  content: '';
  background-color: #e8ebf2;
  transform: translateX(-50%);
  transition:
    background-color 0.15s,
    width 0.15s;
}

.resize-divider:hover,
.resize-divider.dragging {
  background-color: #f3f7ff;
}

.resize-divider:hover::after,
.resize-divider.dragging::after {
  width: 2px;
  background-color: #2f6bff;
}

/* ===== 左侧：分类导航 + 组件库 ===== */
.component-sidebar {
  display: flex;
  flex-shrink: 0;
  min-width: 0;
  background-color: #fff;
}

.category-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
  width: 64px;
  padding: 10px 0;
  background-color: #fbfcff;
  border-right: 1px solid #eef1f7;
  box-sizing: border-box;
}

.category-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 12px 2px;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.2;
  color: #6b7488;
  cursor: pointer;
  background-color: transparent;
  border: none;
  transition:
    color 0.2s,
    background-color 0.2s;
}

.category-item:hover {
  color: #2f6bff;
  background-color: #f3f7ff;
}

.category-item.active {
  font-weight: 600;
  color: #2f6bff;
  background-color: #f3f7ff;
}

.category-item.active::after {
  position: absolute;
  top: 50%;
  right: 0;
  width: 3px;
  height: 28px;
  content: '';
  background-color: #2f6bff;
  border-radius: 3px 0 0 3px;
  transform: translateY(-50%);
}

.category-icon {
  font-size: 20px;
}

.category-label {
  white-space: nowrap;
  letter-spacing: 0.3px;
}

.component-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 10px;
  overflow-y: auto;
  background-color: #fff;
  box-sizing: border-box;
}

.panel-head {
  display: flex;
  flex-shrink: 0;
  align-items: baseline;
  justify-content: space-between;
  padding: 2px 2px 10px;
}

.library-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2a44;
}

.panel-count {
  font-size: 11px;
  color: #a3abbd;
}

.component-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  align-content: start;
}

.component-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  cursor: grab;
  user-select: none;
  background-color: #fff;
  border: 1px solid #e6e9f2;
  border-radius: 7px;
  transition:
    border-color 0.18s,
    box-shadow 0.18s,
    transform 0.18s;
}

.component-card:hover {
  border-color: #2f6bff;
  box-shadow: 0 6px 16px rgba(47, 107, 255, 0.16);
  transform: translateY(-1px);
}

.component-card:active {
  cursor: grabbing;
  transform: translateY(0);
}

.component-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60px;
  padding: 6px;
  background-color: #f5f8ff;
  box-sizing: border-box;
}

.component-preview-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  pointer-events: none;
  user-select: none;
  object-fit: contain;
}

.component-preview-fallback {
  font-size: 28px;
  color: #2f6bff;
}

.component-name {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  padding: 0 4px;
  overflow: hidden;
  font-size: 12px;
  color: #7b8497;
  white-space: nowrap;
  text-overflow: ellipsis;
  background-color: #f4f6fa;
  border-top: 1px solid #eef1f7;
  transition:
    color 0.18s,
    background-color 0.18s;
}

.component-card:hover .component-name {
  color: #2f6bff;
  background-color: #eef3ff;
}

.extended-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-top: 4px;
  padding: 48px 8px;
  text-align: center;
  background-color: #fafcff;
  border: 1px dashed #d9e1f2;
  border-radius: 10px;
}

.extended-empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: 10px;
  font-size: 22px;
  color: #2f6bff;
  background-color: #eef3ff;
  border-radius: 12px;
}

.extended-empty-title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: #3b4660;
}

.extended-empty-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #9099ad;
}

/* ===== 中间：标尺 + 画布 ===== */
.canvas-area {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background-color: #f6f8fc;
}

.ruler-row {
  display: flex;
  flex-shrink: 0;
  height: 26px;
}

.ruler-corner {
  flex-shrink: 0;
  width: 30px;
  background-color: #fff;
  border-right: 1px solid #e8ebf2;
  border-bottom: 1px solid #e8ebf2;
  box-sizing: border-box;
}

.ruler {
  position: relative;
  overflow: hidden;
  user-select: none;
  background-color: #fff;
}

.ruler-h {
  flex: 1;
  height: 26px;
  cursor: row-resize;
  border-bottom: 1px solid #e8ebf2;
}

.ruler-v {
  flex-shrink: 0;
  width: 30px;
  cursor: col-resize;
  border-right: 1px solid #e8ebf2;
}

.ruler-tick {
  position: absolute;
  pointer-events: none;
}

.ruler-tick-h {
  top: 0;
  width: 1px;
  height: 7px;
  background-color: #c4cad8;
}

.ruler-tick-h.major {
  height: 11px;
  background-color: #a9b1c2;
}

.ruler-tick-h .ruler-label {
  position: absolute;
  top: 11px;
  left: 50%;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 10px;
  line-height: 1;
  color: #8a92a6;
  white-space: nowrap;
  transform: translateX(-50%);
}

.ruler-tick-v {
  left: 0;
  width: 7px;
  height: 1px;
  background-color: #c4cad8;
}

.ruler-tick-v.major {
  width: 11px;
  background-color: #a9b1c2;
}

.ruler-tick-v .ruler-label {
  position: absolute;
  top: 50%;
  left: 12px;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 9px;
  line-height: 1;
  color: #8a92a6;
  white-space: nowrap;
  transform: translateY(-50%);
}

.canvas-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.canvas-scroll {
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 25px;
  overflow: auto;
  background-color: #f6f8fc;
  background-image: radial-gradient(#dfe7f7 1px, transparent 1px);
  background-size: 16px 16px;
  box-sizing: border-box;
}

.canvas {
  position: relative;
  height: 100%;
  min-height: 400px;
  padding: 16px;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 14px rgba(31, 42, 68, 0.08);
  box-sizing: border-box;
}

.canvas-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 560px;
  font-size: 14px;
  color: #909399;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
}

/* ===== 参考线 ===== */
.guide-line {
  position: absolute;
  z-index: 20000;
  background-color: #2f6bff;
}

.guide-line.horizontal {
  right: 0;
  left: 0;
  height: 1px;
  cursor: row-resize;
}

.guide-line.vertical {
  top: 0;
  bottom: 0;
  width: 1px;
  cursor: col-resize;
}

.guide-line::before {
  position: absolute;
  content: '';
}

.guide-line.horizontal::before {
  top: -3px;
  right: 0;
  bottom: -3px;
  left: 0;
}

.guide-line.vertical::before {
  top: 0;
  right: -3px;
  bottom: 0;
  left: -3px;
}

.guide-line:hover {
  background-color: #5b8cff;
}

.guide-line.selected {
  background-color: #ff5a5f;
  box-shadow: 0 0 0 1px rgba(255, 90, 95, 0.25);
}

.guide-line.draft {
  background-color: #5b8cff;
  opacity: 0.85;
}

.guide-value {
  position: absolute;
  padding: 2px 6px;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 10px;
  line-height: 1.2;
  color: #fff;
  white-space: nowrap;
  pointer-events: none;
  background-color: #2f6bff;
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(47, 107, 255, 0.3);
}

.guide-line.selected .guide-value {
  background-color: #ff5a5f;
  box-shadow: 0 2px 6px rgba(255, 90, 95, 0.3);
}

.guide-line.horizontal .guide-value {
  top: 4px;
  left: 8px;
}

.guide-line.vertical .guide-value {
  top: 8px;
  left: 6px;
}

/* ===== 右侧属性面板 ===== */
.property-panel {
  flex-shrink: 0;
  min-width: 0;
  padding: 12px 16px;
  overflow-y: auto;
  background-color: #fff;
  box-sizing: border-box;
}

.panel-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}
</style>
