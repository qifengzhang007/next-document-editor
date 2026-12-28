<script setup lang="ts">
import { computed, h, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import type { Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { v4 as uuidv4 } from 'uuid';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Aim,
  ArrowDown,
  Avatar,
  Box,
  Brush,
  ChatDotRound,
  ChatLineSquare,
  Check,
  Collection,
  Connection,
  DataAnalysis,
  DataBoard,
  DataLine,
  Document,
  EditPen,
  Folder,
  Grid,
  Headset,
  Histogram,
  MagicStick,
  MapLocation,
  MoreFilled,
  Odometer,
  OfficeBuilding,
  Operation,
  Picture,
  PictureFilled,
  PieChart,
  Postcard,
  RefreshLeft,
  RefreshRight,
  Share,
  Tickets,
  Timer,
  TrendCharts,
  User,
  VideoCamera,
  View,
} from '@element-plus/icons-vue';
import {
  ArticleStatus,
  CURRENT_ARTICLE_SCHEMA_VERSION,
  ComponentType,
  DEFAULT_ARTICLE_PAGE_CHROME,
  PagePaperPreset,
  createDefaultAccordionProps,
  createDefaultAreaChartProps,
  createDefaultAudioProps,
  createDefaultBarChartProps,
  createDefaultCalloutProps,
  createDefaultCandlestickChartProps,
  createDefaultChatDialogProps,
  createDefaultCodeBlockProps,
  createDefaultComparisonBoardProps,
  createDefaultConnectionLineProps,
  createDefaultContainerProps,
  createDefaultCoverProps,
  createDefaultEventOpinionGraphProps,
  createDefaultEventStreamProps,
  createDefaultFamilyTreeProps,
  createDefaultGaugeChartProps,
  createDefaultHandDrawnRelationGraphProps,
  createDefaultHorizontalHierarchyProps,
  createDefaultIconAggregationProps,
  createDefaultImageGalleryProps,
  createDefaultImageProps,
  createDefaultLineChartProps,
  createDefaultMapRelationGraphProps,
  createDefaultMatrixChartProps,
  createDefaultMindMapProps,
  createDefaultNoteListProps,
  createDefaultOrgRelationGraphProps,
  createDefaultPictorialBarChartProps,
  createDefaultPieChartProps,
  createDefaultProfileCardProps,
  createDefaultProfileGroupGraphProps,
  createDefaultPersonMultiRelationProps,
  createDefaultPersonRelationGraphProps,
  createDefaultQRCodeProps,
  createDefaultRadarChartProps,
  createDefaultRichTextProps,
  createDefaultSectionHeadingProps,
  createDefaultSocialPostCardProps,
  createDefaultSourceListProps,
  createDefaultStatGridProps,
  createDefaultQuoteCardProps,
  createDefaultQuadrantBubbleChartProps,
  createDefaultGanttChartProps,
  createDefaultSankeyChartProps,
  createDefaultTableProps,
  createDefaultTextProps,
  createDefaultTimelineProps,
  createDefaultTocProps,
  createDefaultTreemapChartProps,
  createDefaultTreeRelationProps,
  createDefaultVideoProps,
} from '../types/article';
import type {
  Article,
  ArticlePage,
  ArticlePageChrome,
  ComponentProps,
  ContainerProps,
  EventStreamProps,
  NoteItem,
  NoteListProps,
  RichTextProps,
  SectionHeadingProps,
  SourceItem,
  SourceListProps,
  TableProps,
  TableSelection,
} from '../types/article';
import { StorageQuotaError, generateArticleId, getArticleById, saveArticle } from '../utils/storage';
import { normalizeArticle } from '../utils/articleValidation';
import {
  COVER_PAPER_LIMITS,
  PAGE_PAPER_PRESETS,
  clonePageWithNewIds,
  collectComponentSubtree,
  createArticlePage,
  createCoverPage,
  flattenPageComponents,
  getPageContentMinHeight,
  getPagePreviewWidth,
  remapClonedComponents,
  resolvePaperDimensions,
} from '../utils/articlePages';
import { buildStatusTransition, getArticleStatusMeta } from '../utils/articleWorkflow';
import type { WorkflowAction } from '../utils/articleWorkflow';
import { downloadJsonFile } from '../utils/fileDownload';
import {
  ARTICLE_DOCUMENT_COMPONENTS_KEY,
  ARTICLE_DOCUMENT_PAGES_KEY,
  ARTICLE_NAVIGATOR_KEY,
} from '../utils/articleContext';
import type { ArticleNavigationHost } from '../utils/articleContext';
import {
  ARTICLE_ROOT_KEY,
  AUTO_HEIGHT_COMPONENT_TYPES,
  computeAutoHeightUpdates,
  escapeSelectorValue,
  findContainerAtPoint,
  findContainerParent,
  getComponentLayoutHeight,
  getContainedComponents,
  getContainerEffectiveHeight,
  getDirectContainerChildren,
  getTopLevelComponents,
  isAutoHeightComponentType,
  isFlowPlacedChild,
  normalizeContainerHeight,
} from '../utils/layout';
import {
  CITATION_HOST_KEY,
  collectArticleSources,
  getSourceNumberMap,
  scrollAndFlash,
  syncCitationDom,
} from '../utils/citations';
import type { CitationHost } from '../utils/citations';
import {
  NOTE_HOST_KEY,
  collectArticleNotes,
  syncNoteDom,
} from '../utils/noteBadges';
import type { NoteHost } from '../utils/noteBadges';
import { collectDocumentAnchorMap, dispatchAnchorExpand } from '../utils/anchors';
import ComponentRenderer from '../components/bases/ComponentRenderer.vue';
import PropertyPanel from '../components/bases/PropertyPanel.vue';
import PageTabStrip from '../components/editor/PageTabStrip.vue';
import PageSettingsDialog from '../components/dialogs/PageSettingsDialog.vue';
import AiCreateImportDialog from '../components/dialogs/AiCreateImportDialog.vue';
import {
  buildNormalizedPagesForSave,
  collectAllAnchorIds,
  copyComponentSubtreeToPage,
  getDirectFlowChildren,
  getPageRootContainer,
  moveComponentSubtreeToPage,
  paginateAfterComponent,
  resolveDirectFlowTarget,
  splitPageByMeasuredGroups,
} from '../utils/editorPagination';
import type {
  FlowChildRectMeasurement,
  PageSettingsApplyPayload,
} from '../utils/editorPagination';
import { paginatePagesByPaperHeight } from '../utils/paperPagination';
import { COMPONENT_PREVIEW_MAP } from '../config/componentPreviews';

/** 新建文章时的默认创建者 */
const DEFAULT_CREATOR = '当前用户';

/** 左侧组件分类 */
type ComponentCategoryKey = 'basic' | 'chart' | 'relation' | 'extended';

interface ComponentCategoryItem {
  key: ComponentCategoryKey;
  label: string;
  icon: Component;
}

/** 左侧组件分类导航 */
const componentCategories: ComponentCategoryItem[] = [
  { key: 'basic', label: '基础组件', icon: Grid },
  { key: 'chart', label: '图表库', icon: TrendCharts },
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
  { type: ComponentType.ChatDialog, label: '聊天对话', icon: ChatDotRound },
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
  { type: ComponentType.ProfileCard, label: '主体档案卡', icon: User },
  { type: ComponentType.SectionHeading, label: '章节标题', icon: Document },
  { type: ComponentType.Toc, label: '目录', icon: Collection },
  { type: ComponentType.SourceList, label: '信源列表', icon: Collection },
  { type: ComponentType.NoteList, label: '推断/未核实说明', icon: ChatLineSquare },
  { type: ComponentType.StatGrid, label: '数字看板', icon: Grid },
  { type: ComponentType.QuoteCard, label: '引文卡片', icon: Document },
  { type: ComponentType.CodeBlock, label: '代码块', icon: Tickets },
  { type: ComponentType.Callout, label: '提示标注卡', icon: ChatLineSquare },
  { type: ComponentType.Accordion, label: '折叠面板', icon: Operation },
  { type: ComponentType.ImageGallery, label: '图片画廊', icon: PictureFilled },
  { type: ComponentType.Audio, label: '音频', icon: Headset },
  { type: ComponentType.Cover, label: '封面头图', icon: Postcard },
];

/** 图表库（13 种 ECharts 图表） */
const chartLibrary: ComponentLibraryItem[] = [
  { type: ComponentType.LineChart, label: '折线图', icon: TrendCharts },
  { type: ComponentType.BarChart, label: '柱状图', icon: Histogram },
  { type: ComponentType.AreaChart, label: '面积图', icon: DataLine },
  { type: ComponentType.CandlestickChart, label: 'K线图', icon: DataAnalysis },
  { type: ComponentType.TreemapChart, label: '矩形面积图', icon: Grid },
  { type: ComponentType.PieChart, label: '饼状图', icon: PieChart },
  { type: ComponentType.RadarChart, label: '雷达图', icon: Aim },
  { type: ComponentType.GaugeChart, label: '仪表盘', icon: Odometer },
  { type: ComponentType.MatrixChart, label: '矩阵坐标图', icon: DataBoard },
  { type: ComponentType.PictorialBarChart, label: '象形柱图', icon: Histogram },
  { type: ComponentType.QuadrantBubbleChart, label: '象限气泡图', icon: DataBoard },
  { type: ComponentType.GanttChart, label: '甘特路线图', icon: Timer },
  { type: ComponentType.SankeyChart, label: '桑基流向图', icon: Share },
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
  { type: ComponentType.MapRelationGraph, label: '地图组件', icon: MapLocation },
];

/** 组件库搜索关键词 */
const libraryKeyword = ref('');

/** 当前分类的完整组件库列表 */
const currentComponentLibrary = computed<ComponentLibraryItem[]>(() => {
  if (activeCategory.value === 'relation') return relationGraphLibrary;
  if (activeCategory.value === 'chart') return chartLibrary;
  return componentLibrary;
});

/** 当前分类展示的组件库列表（支持关键词过滤） */
const activeComponentLibrary = computed<ComponentLibraryItem[]>(() => {
  const keyword = libraryKeyword.value.trim().toLowerCase();
  if (!keyword) return currentComponentLibrary.value;
  return currentComponentLibrary.value.filter(
    (item) =>
      item.label.toLowerCase().includes(keyword) || item.type.toLowerCase().includes(keyword),
  );
});

/** 当前分类是否为组件库分类（基础组件 / 图表库 / 关系图） */
const isLibraryCategory = computed(
  () =>
    activeCategory.value === 'basic' ||
    activeCategory.value === 'chart' ||
    activeCategory.value === 'relation',
);

watch(activeCategory, () => {
  libraryKeyword.value = '';
});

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
  [ComponentType.ChatDialog]: createDefaultChatDialogProps,
  [ComponentType.EventOpinionGraph]: createDefaultEventOpinionGraphProps,
  [ComponentType.MapRelationGraph]: createDefaultMapRelationGraphProps,
  [ComponentType.ProfileCard]: createDefaultProfileCardProps,
  [ComponentType.SectionHeading]: createDefaultSectionHeadingProps,
  [ComponentType.Toc]: createDefaultTocProps,
  [ComponentType.SourceList]: createDefaultSourceListProps,
  [ComponentType.NoteList]: createDefaultNoteListProps,
  [ComponentType.StatGrid]: createDefaultStatGridProps,
  [ComponentType.QuoteCard]: createDefaultQuoteCardProps,
  [ComponentType.LineChart]: createDefaultLineChartProps,
  [ComponentType.BarChart]: createDefaultBarChartProps,
  [ComponentType.AreaChart]: createDefaultAreaChartProps,
  [ComponentType.CandlestickChart]: createDefaultCandlestickChartProps,
  [ComponentType.TreemapChart]: createDefaultTreemapChartProps,
  [ComponentType.PieChart]: createDefaultPieChartProps,
  [ComponentType.RadarChart]: createDefaultRadarChartProps,
  [ComponentType.GaugeChart]: createDefaultGaugeChartProps,
  [ComponentType.MatrixChart]: createDefaultMatrixChartProps,
  [ComponentType.PictorialBarChart]: createDefaultPictorialBarChartProps,
  [ComponentType.QuadrantBubbleChart]: createDefaultQuadrantBubbleChartProps,
  [ComponentType.GanttChart]: createDefaultGanttChartProps,
  [ComponentType.SankeyChart]: createDefaultSankeyChartProps,
  [ComponentType.CodeBlock]: createDefaultCodeBlockProps,
  [ComponentType.Callout]: createDefaultCalloutProps,
  [ComponentType.Accordion]: createDefaultAccordionProps,
  [ComponentType.ImageGallery]: createDefaultImageGalleryProps,
  [ComponentType.Audio]: createDefaultAudioProps,
  [ComponentType.Cover]: createDefaultCoverProps,
};

/** 遍历组件内嵌集合（RichText.embeds 或 ComparisonBoard cell.embeds） */
function forEachNestedEmbedOwner(
  list: ComponentProps[],
  visit: (ownerList: ComponentProps[], owner: ComponentProps) => void,
): void {
  for (const component of list) {
    if (!component) continue;
    if (component.type === ComponentType.RichText) {
      const embeds = (component as RichTextProps).embeds;
      if (Array.isArray(embeds)) visit(embeds, component);
    } else if (component.type === ComponentType.ComparisonBoard) {
      const board = component as unknown as {
        sections?: Array<{ rows?: Array<{ cells?: Record<string, { embeds?: ComponentProps[] } | undefined> }> }>;
      };
      for (const section of board.sections ?? []) {
        for (const row of section?.rows ?? []) {
          for (const cell of Object.values(row?.cells ?? {})) {
            if (cell && Array.isArray(cell.embeds)) visit(cell.embeds, component);
          }
        }
      }
    }
  }
}

/** 在顶层组件、富文本嵌入组件与对照板单元格内嵌图表中递归查找指定组件 */
function findComponentDeep(list: ComponentProps[], id: string): ComponentProps | undefined {
  if (!id || !Array.isArray(list)) {
    return undefined;
  }
  for (const component of list) {
    if (component.id === id) {
      return component;
    }
  }
  let found: ComponentProps | undefined;
  forEachNestedEmbedOwner(list, (ownerList) => {
    if (found) return;
    found = findComponentDeep(ownerList, id);
  });
  return found;
}

/** 递归替换顶层组件、富文本嵌入组件或对照板单元格内嵌图表 */
function replaceComponentDeep(list: ComponentProps[], updated: ComponentProps): boolean {
  if (!Array.isArray(list)) return false;
  const index = list.findIndex((item) => item.id === updated.id);
  if (index >= 0) {
    list[index] = updated;
    return true;
  }
  let replaced = false;
  forEachNestedEmbedOwner(list, (ownerList) => {
    if (replaced) return;
    replaced = replaceComponentDeep(ownerList, updated);
  });
  return replaced;
}

/** 从富文本 embeds 或对照板单元格 embeds 中递归移除指定组件（富文本嵌入同步移除正文锚点） */
function removeEmbedComponentDeep(list: ComponentProps[], id: string): boolean {
  if (!Array.isArray(list)) return false;
  for (const component of list) {
    if (!component) continue;
    if (component.type === ComponentType.ComparisonBoard) {
      const board = component as unknown as {
        sections?: Array<{ rows?: Array<{ cells?: Record<string, { embeds?: ComponentProps[] } | undefined> }> }>;
      };
      for (const section of board.sections ?? []) {
        for (const row of section?.rows ?? []) {
          for (const cell of Object.values(row?.cells ?? {})) {
            if (!cell || !Array.isArray(cell.embeds)) continue;
            const embedIndex = cell.embeds.findIndex((embed) => embed.id === id);
            if (embedIndex >= 0) {
              cell.embeds.splice(embedIndex, 1);
              return true;
            }
          }
        }
      }
    }
    if (component.type !== ComponentType.RichText) {
      continue;
    }
    const richText = component as RichTextProps;
    if (!Array.isArray(richText.embeds)) continue;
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

/** 初始化归一化文章（深拷贝 pages，避免污染预置对象与 localStorage 原对象） */
const normalizedExisting = existingArticle ? normalizeArticle(existingArticle) : null;
const createBlankPage = (): ArticlePage =>
  createArticlePage({
    paperPreset: PagePaperPreset.Custom,
    width: PAGE_PAPER_PRESETS.custom.width,
    minHeight: PAGE_PAPER_PRESETS.custom.height,
    title: '',
  });
const initialPages: ArticlePage[] = normalizedExisting
  ? (JSON.parse(JSON.stringify(normalizedExisting.pages)) as ArticlePage[])
  : [createBlankPage()];
if (initialPages.length === 0) {
  initialPages.push(createBlankPage());
}
for (const initialPage of initialPages) {
  initialPage.components.forEach((component) => normalizeContainerHeight(component));
}

const initialCover = normalizedExisting?.cover
  ? (JSON.parse(JSON.stringify(normalizedExisting.cover)) as ArticlePage)
  : null;
if (initialCover) {
  initialCover.components.forEach((component) => normalizeContainerHeight(component));
}

const pages = ref<ArticlePage[]>(initialPages);
const cover = ref<ArticlePage | null>(initialCover);
const activePageId = ref<string>(initialPages[0].id);
const lastBodyPageId = ref<string>(initialPages[0].id);
const activePage = computed<ArticlePage>(() => {
  if (cover.value && cover.value.id === activePageId.value) return cover.value;
  return pages.value.find((page) => page.id === activePageId.value) ?? pages.value[0];
});
const isCoverActive = computed(
  () => Boolean(cover.value && cover.value.id === activePageId.value),
);
const activePageIndex = computed(() => {
  const index = pages.value.findIndex((page) => page.id === activePage.value?.id);
  return index;
});
const allEditorPages = computed<ArticlePage[]>(() =>
  cover.value ? [cover.value, ...pages.value] : pages.value,
);
const activeLocationLabel = computed(() =>
  isCoverActive.value ? '封面图' : `第 ${activePageIndex.value + 1} 页`,
);
const activePageIndicatorText = computed(() =>
  isCoverActive.value
    ? '封面图（独立区域）'
    : `第 ${activePageIndex.value + 1} / ${pages.value.length} 页`,
);
const components = computed<ComponentProps[]>({
  get: () => activePage.value.components,
  set: (value) => {
    activePage.value.components = value;
  },
});
const containerConfig = computed<ContainerProps>({
  get: () => activePage.value.containerConfig,
  set: (value) => {
    activePage.value.containerConfig = value;
  },
});

const articleTitle = ref(normalizedExisting?.title ?? '');
const articleId = ref(normalizedExisting?.id ?? '');
const creator = ref(normalizedExisting?.creator ?? DEFAULT_CREATOR);
const createdAt = ref(normalizedExisting?.createdAt ?? new Date().toISOString());
const articleStatus = ref<ArticleStatus>(normalizedExisting?.status ?? ArticleStatus.Draft);
const reviewComment = ref(normalizedExisting?.reviewComment ?? '');
const submittedAt = ref<string | undefined>(normalizedExisting?.submittedAt);
const reviewedAt = ref<string | undefined>(normalizedExisting?.reviewedAt);
const publishedAt = ref<string | undefined>(normalizedExisting?.publishedAt);
const articleOrigin = ref<'manual' | 'ai' | undefined>(normalizedExisting?.origin);
const pageChrome = ref<ArticlePageChrome>({
  ...DEFAULT_ARTICLE_PAGE_CHROME,
  ...(normalizedExisting?.pageChrome ?? {}),
});

const selectedComponentId = ref('');
const tableSelection = ref<TableSelection | null>(null);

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
/** flow 根容器实测内容超出纸面 minHeight 的像素值 */
const flowOverflowPx = ref(0);

let canvasResizeObserver: ResizeObserver | null = null;

/** 当前页纸面基准高度（预设解析后的 minHeight） */
const paperBaseMinHeight = computed(() => {
  const root = getPageRootContainer(activePage.value);
  const paper = resolvePaperDimensions(
    activePage.value.paperPreset,
    activePage.value.orientation,
    {
      width: root?.width ?? containerConfig.value?.width,
      minHeight: root?.minHeight ?? containerConfig.value?.minHeight,
    },
    isCoverActive.value ? COVER_PAPER_LIMITS : undefined,
  );
  return paper.minHeight > 0 ? paper.minHeight : containerConfig.value?.minHeight || 1123;
});

/** 测量 flow 根容器高度是否超出纸面高度 */
function measureFlowOverflow(): void {
  const root = getPageRootContainer(activePage.value);
  if (!root || root.layoutMode !== 'flow') {
    flowOverflowPx.value = 0;
    return;
  }
  const wrapper = canvasRef.value?.querySelector<HTMLElement>(
    `[data-component-id="${escapeSelectorValue(root.id)}"]`,
  );
  const domHeight = wrapper ? wrapper.getBoundingClientRect().height : 0;
  const effectiveHeight = Math.max(domHeight, root.autoHeight ?? 0, paperBaseMinHeight.value);
  flowOverflowPx.value = Math.max(0, Math.round(effectiveHeight - paperBaseMinHeight.value));
}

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
  measureFlowOverflow();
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
/** 右侧属性区宽度 */
const rightPanelWidth = ref(300);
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

/** 初始化画布尺寸观察、历史快捷键与自动高度/引用同步（新页默认根容器已在 pages 初始化时创建） */
onMounted(() => {
  updateCanvasMetrics();
  if (typeof ResizeObserver !== 'undefined') {
    canvasResizeObserver = new ResizeObserver(() => updateCanvasMetrics());
    if (canvasRef.value) canvasResizeObserver.observe(canvasRef.value);
    if (canvasScrollRef.value) canvasResizeObserver.observe(canvasScrollRef.value);
  }
  window.addEventListener('keydown', handleGuideKeydown);
  window.addEventListener('keydown', handleUndoRedoKeydown);
  window.addEventListener('keydown', handleEditorShortcutKeydown);

  applyAutoHeightExpansions();
  nextTick(() => {
    applyAutoHeightExpansions();
    updateCanvasMetrics();
    syncAllCitations();
  });
});

onBeforeUnmount(() => {
  canvasResizeObserver?.disconnect();
  canvasResizeObserver = null;
  window.removeEventListener('keydown', handleGuideKeydown);
  window.removeEventListener('keydown', handleUndoRedoKeydown);
  window.removeEventListener('keydown', handleEditorShortcutKeydown);
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
});

/** 当前选中的组件（支持富文本内嵌组件） */
const selectedComponent = computed(() =>
  findComponentDeep(components.value, selectedComponentId.value),
);

/** 顶层渲染组件（子组件由容器组件内部嵌套渲染） */
const topLevelComponents = computed(() => getTopLevelComponents(components.value));

/** 是否存在顶层流式根容器（决定画布高度是否随文档流自然撑开） */
const hasFlowRoot = computed(() =>
  topLevelComponents.value.some(
    (item) => item.type === ComponentType.Container && (item as ContainerProps).layoutMode === 'flow',
  ),
);

/** 当前页顶层根容器 */
const activeRootContainer = computed<ContainerProps | undefined>(() =>
  getPageRootContainer(activePage.value),
);

const isActiveFlowRoot = computed(
  () => (activeRootContainer.value?.layoutMode ?? 'flow') === 'flow',
);

const activePaperMinHeight = computed(() =>
  Math.max(
    1,
    getPageContentMinHeight(
      activePage.value,
      isCoverActive.value ? COVER_PAPER_LIMITS : undefined,
    ),
  ),
);

const activePaperWidth = computed(() =>
  Math.max(1, getPagePreviewWidth(activePage.value)),
);

const paperGuideTopPx = computed(() =>
  isActiveFlowRoot.value && !isCoverActive.value
    ? 16 + paperBaseMinHeight.value
    : paperBaseMinHeight.value,
);

const activePaperBackground = computed(() => {
  const root = activeRootContainer.value;
  if (root?.backgroundColor && root.backgroundColor !== 'transparent') {
    return root.backgroundColor;
  }
  if (root?.theme?.paper) return root.theme.paper;
  return '#ffffff';
});

const pageHeaderPreviewText = computed(
  () => pageChrome.value.headerText.trim() || articleTitle.value.trim() || '未命名文档',
);

/** absolute 根页面超出纸高 minHeight 的非流内组件数量（粗略按数据几何提示，不修改坐标） */
const absoluteOverflowCount = computed(() => {
  const root = activeRootContainer.value;
  if (!root || root.layoutMode === 'flow') return 0;
  let count = 0;
  for (const item of components.value) {
    if (item.id === root.id) continue;
    if (isFlowPlacedChild(item, components.value)) continue;
    if (item.y + getComponentLayoutHeight(item) > paperBaseMinHeight.value + 4) {
      count++;
    }
  }
  return count;
});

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
  interactionSnapshot = takeHistorySnapshot();
}

/** 拖拽/缩放结束 */
function handleInteractionEnd(): void {
  containerBaseline = null;
  if (interactionSnapshot !== null) {
    const sessionStartSnapshot = interactionSnapshot;
    interactionSnapshot = null;
    pushHistorySnapshot(sessionStartSnapshot);
  }
}

/* ===== P2-5 Undo/Redo 撤销/重做（快照历史栈，上限 50 步） ===== */
const HISTORY_LIMIT = 50;
const pastSnapshots = ref<string[]>([]);
const futureSnapshots = ref<string[]>([]);
const canUndo = computed(() => pastSnapshots.value.length > 0);
const canRedo = computed(() => futureSnapshots.value.length > 0);
let interactionSnapshot: string | null = null;
let lastCoalesceKey = '';
let lastCoalesceTime = 0;

function takeHistorySnapshot(includeTitle = false): string {
  const base = {
    pages: pages.value,
    cover: cover.value,
    activePageId: activePageId.value,
  };
  return JSON.stringify(
    includeTitle ? { ...base, articleTitle: articleTitle.value } : base,
  );
}

function snapshotHasTitle(json: string): boolean {
  try {
    const data = JSON.parse(json) as { articleTitle?: unknown };
    return typeof data?.articleTitle === 'string';
  } catch {
    return false;
  }
}

function pushHistorySnapshot(snapshot?: string): void {
  interactionSnapshot = null;
  const current = takeHistorySnapshot();
  if (snapshot !== undefined) {
    if (snapshot === current) return;
    pastSnapshots.value.push(snapshot);
  } else {
    if (pastSnapshots.value[pastSnapshots.value.length - 1] === current) {
      futureSnapshots.value = [];
      return;
    }
    pastSnapshots.value.push(current);
  }
  if (pastSnapshots.value.length > HISTORY_LIMIT) {
    pastSnapshots.value.shift();
  }
  futureSnapshots.value = [];
  lastCoalesceKey = '';
}

/** 连续属性修改/打字合并历史点（默认 600ms 内同一来源合并为一步） */
function pushCoalescedHistory(key: string, windowMs = 600): void {
  const now = Date.now();
  if (key === lastCoalesceKey && now - lastCoalesceTime < windowMs) {
    lastCoalesceTime = now;
    return;
  }
  pushHistorySnapshot();
  lastCoalesceKey = key;
  lastCoalesceTime = Date.now();
}

function restoreSnapshot(json: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch {
    return;
  }

  let nextPages: ArticlePage[] = [];
  let nextActiveId = '';
  if (Array.isArray(parsed)) {
    // 兼容历史遗留的纯组件数组快照
    const basePage = createArticlePage({
      sourcePage: activePage.value,
      title: activePage.value.title,
    });
    basePage.components = parsed as ComponentProps[];
    const root = getPageRootContainer(basePage);
    if (root) basePage.containerConfig = JSON.parse(JSON.stringify(root)) as ContainerProps;
    nextPages = [basePage];
    nextActiveId = basePage.id;
  } else if (parsed && typeof parsed === 'object') {
    const record = parsed as {
      pages?: ArticlePage[];
      cover?: ArticlePage | null;
      activePageId?: string;
      articleTitle?: string;
    };
    if (Array.isArray(record.pages)) {
      nextPages = record.pages;
    }
    if ('cover' in record) {
      cover.value = record.cover
        ? (JSON.parse(JSON.stringify(record.cover)) as ArticlePage)
        : null;
    }
    nextActiveId = typeof record.activePageId === 'string' ? record.activePageId : '';
    if (typeof record.articleTitle === 'string') {
      articleTitle.value = record.articleTitle;
    }
  }

  if (nextPages.length === 0) {
    nextPages = [createBlankPage()];
  }

  pages.value = nextPages;
  activePageId.value =
    nextPages.some((page) => page.id === nextActiveId) || cover.value?.id === nextActiveId
      ? nextActiveId
      : nextPages[0].id;
  if (nextPages.some((page) => page.id === activePageId.value)) {
    lastBodyPageId.value = activePageId.value;
  }

  interactionSnapshot = null;
  lastCoalesceKey = '';
  lastCoalesceTime = 0;
  containerBaseline = null;
  selectedGuideId.value = '';
  draftGuide.value = null;
  if (
    selectedComponentId.value &&
    !findComponentDeep(components.value, selectedComponentId.value)
  ) {
    selectedComponentId.value = '';
    tableSelection.value = null;
  }
  applyAutoHeightExpansions();
  scheduleCitationSync();
  nextTick(() => updateCanvasMetrics());
}

function handleUndo(): void {
  if (!canUndo.value) return;
  const prev = pastSnapshots.value.pop() as string;
  futureSnapshots.value.push(takeHistorySnapshot(snapshotHasTitle(prev)));
  restoreSnapshot(prev);
}

function handleRedo(): void {
  if (!canRedo.value) return;
  const next = futureSnapshots.value.pop() as string;
  pastSnapshots.value.push(takeHistorySnapshot(snapshotHasTitle(next)));
  restoreSnapshot(next);
}

/** 快捷键撤销/重做；在文本输入框与富文本可编辑区内保留浏览器原生撤销 */
function handleUndoRedoKeydown(event: KeyboardEvent): void {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable ||
      Boolean(target.closest('[contenteditable="true"]')))
  ) {
    return;
  }
  event.preventDefault();
  if (key === 'y' || (key === 'z' && event.shiftKey)) {
    handleRedo();
  } else {
    handleUndo();
  }
}

/** 正在拖拽的组件ID（传递给组件渲染器用于拖拽态样式） */
const draggingComponentId = ref('');

/** 流内拖拽重排时的插入指示线（fixed 视口坐标，不改动布局） */
const flowInsertLine = ref<{ left: number; top: number; width: number; height: number } | null>(null);
/** 流内拖拽时组件相对初始位置的鼠标位移（通过 CSS 变量让被拖组件实时跟手） */
const flowDragDelta = ref({ dx: 0, dy: 0 });
let flowReorderTargetIndex = -1;

/** 拖拽会话信息 */
/** 流内/画布拖拽开始阈值（小于该位移视为纯点击，不触发移动或重排） */
const DRAG_START_THRESHOLD = 5;
/** 拖拽组件靠近参考线的自动吸附阈值（px） */
const GUIDE_SNAP_THRESHOLD = 10;

interface DragSession {
  id: string;
  kind: 'absolute' | 'flowReorder';
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  /** 拖拽开始时组件视觉左/上边缘相对画布原点的坐标 */
  startVisualLeft: number;
  startVisualTop: number;
  moved: boolean;
  startFlowIndex: number;
}

let dragSession: DragSession | null = null;

/** 查找与组件视觉位置距离小于阈值的最近参考线坐标 */
function findSnapGuidePosition(
  visualPosition: number,
  orientation: GuideOrientation,
): number | null {
  let closestPosition: number | null = null;
  let minDistance = GUIDE_SNAP_THRESHOLD;
  for (const guide of guides.value) {
    if (guide.orientation !== orientation) continue;
    const distance = Math.abs(visualPosition - guide.position);
    if (distance < minDistance) {
      minDistance = distance;
      closestPosition = guide.position;
    }
  }
  return closestPosition;
}

function getWrapperRectById(id: string): DOMRect | null {
  const root = canvasRef.value;
  if (!root) return null;
  const el = root.querySelector<HTMLElement>(`[data-component-id="${escapeSelectorValue(id)}"]`);
  return el ? el.getBoundingClientRect() : null;
}

/** 计算组件在全局 components 数组中对应指定父容器流内插入位置的数组下标 */
function computeFlowDropArrayIndex(
  container: ContainerProps,
  clientX: number,
  clientY: number,
  excludeIds?: Set<string>,
): { arrayIndex: number; flowIndex: number; flowSiblingIds: string[] } {
  const allSiblings = getDirectContainerChildren(container, components.value);
  const flowSiblings = allSiblings.filter(
    (item) => !excludeIds?.has(item.id) && (item.flowPlacement ?? 'flow') !== 'absolute',
  );
  const isHorizontal = (container.flowDirection ?? 'vertical') === 'horizontal';
  const pos = isHorizontal ? clientX : clientY;
  let flowIndex = flowSiblings.length;
  for (let i = 0; i < flowSiblings.length; i++) {
    const rect = getWrapperRectById(flowSiblings[i].id);
    if (!rect) continue;
    const mid = isHorizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
    if (pos < mid) {
      flowIndex = i;
      break;
    }
  }

  const arr = components.value;
  let arrayIndex = arr.length;
  if (flowIndex < flowSiblings.length) {
    const nextIdx = arr.findIndex((item) => item.id === flowSiblings[flowIndex].id);
    if (nextIdx >= 0) arrayIndex = nextIdx;
  } else if (flowSiblings.length > 0) {
    const lastIdx = arr.findIndex((item) => item.id === flowSiblings[flowSiblings.length - 1].id);
    if (lastIdx >= 0) arrayIndex = lastIdx + 1;
  } else if (allSiblings.length > 0) {
    const indices = allSiblings
      .map((item) => arr.findIndex((entry) => entry.id === item.id))
      .filter((idx) => idx >= 0);
    arrayIndex = indices.length > 0 ? Math.max(...indices) + 1 : arr.length;
  } else {
    const containerIdx = arr.findIndex((item) => item.id === container.id);
    arrayIndex = containerIdx >= 0 ? containerIdx + 1 : arr.length;
  }

  return { arrayIndex, flowIndex, flowSiblingIds: flowSiblings.map((item) => item.id) };
}

function handleDragStart(id: string, clientX: number, clientY: number): void {
  const component = components.value.find((item) => item.id === id);
  if (!component) {
    return;
  }
  const parent = findContainerParent(component, components.value);
  if (component.type === ComponentType.Container && (component as ContainerProps).layoutMode === 'flow' && !parent) {
    return; // 根级流式容器通过文档流定位，不直接拖动
  }
  const kind: DragSession['kind'] =
    parent && parent.layoutMode === 'flow' && (component.flowPlacement ?? 'flow') !== 'absolute'
      ? 'flowReorder'
      : 'absolute';
  const flowSiblings =
    kind === 'flowReorder' && parent
      ? getDirectContainerChildren(parent, components.value).filter(
          (item) => (item.flowPlacement ?? 'flow') !== 'absolute',
        )
      : [];
  handleInteractionStart();
  if (selectedComponentId.value !== id) {
    selectedComponentId.value = id;
    selectedGuideId.value = '';
    tableSelection.value = null;
  }
  flowReorderTargetIndex = -1;
  flowInsertLine.value = null;
  flowDragDelta.value = { dx: 0, dy: 0 };
  const canvasRect = canvasRef.value?.getBoundingClientRect();
  const wrapperRect = getWrapperRectById(id);
  dragSession = {
    id,
    kind,
    startClientX: clientX,
    startClientY: clientY,
    startX: component.x,
    startY: component.y,
    startVisualLeft:
      canvasRect && wrapperRect ? wrapperRect.left - canvasRect.left : component.x,
    startVisualTop:
      canvasRect && wrapperRect ? wrapperRect.top - canvasRect.top : component.y,
    moved: false,
    startFlowIndex: Math.max(
      0,
      flowSiblings.findIndex((item) => item.id === id),
    ),
  };
  document.addEventListener('mousemove', handleDragMove);
  document.addEventListener('mouseup', handleDragEnd);
}

/** 流内拖拽移动：组件实时跟随鼠标偏移，同时更新插入指示线与目标位置 */
function updateFlowReorderIndicator(clientX: number, clientY: number): void {
  if (!dragSession) return;
  let dx = clientX - dragSession.startClientX;
  let dy = clientY - dragSession.startClientY;
  const snapX = findSnapGuidePosition(dragSession.startVisualLeft + dx, 'vertical');
  const snapY = findSnapGuidePosition(dragSession.startVisualTop + dy, 'horizontal');
  if (snapX !== null) {
    dx = Math.round(snapX - dragSession.startVisualLeft);
  }
  if (snapY !== null) {
    dy = Math.round(snapY - dragSession.startVisualTop);
  }
  flowDragDelta.value = { dx, dy };
  if (!canvasRef.value) return;
  const component = components.value.find((item) => item.id === dragSession?.id);
  const parent = component ? findContainerParent(component, components.value) : null;
  if (!component || !parent || parent.layoutMode !== 'flow') return;

  const flowSiblingsAll = getDirectContainerChildren(parent, components.value).filter(
    (item) => (item.flowPlacement ?? 'flow') !== 'absolute',
  );
  const originalOrderMap = new Map(flowSiblingsAll.map((item, index) => [item.id, index]));
  const startOrderIndex = originalOrderMap.get(component.id) ?? 0;
  const siblings = flowSiblingsAll.filter((item) => item.id !== component.id);
  const isHorizontal = (parent.flowDirection ?? 'vertical') === 'horizontal';
  const pos = isHorizontal ? clientX : clientY;
  const gap = parent.flowGap ?? 24;
  const draggedRect = getWrapperRectById(component.id);
  const draggedEl = canvasRef.value.querySelector<HTMLElement>(
    `[data-component-id="${escapeSelectorValue(component.id)}"]`,
  );
  // 流式重排松手前仍保留原 DOM 占位：按“已移除被拖组件”的虚拟位置比较中点，避免高组件形成拖拽死区
  const draggedSize = isHorizontal
    ? (draggedEl?.offsetWidth || draggedRect?.width || 0)
    : (draggedEl?.offsetHeight || draggedRect?.height || 0);
  const shiftSize = draggedSize + gap;

  interface VirtualRect {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
    mid: number;
  }

  const virtualRects: VirtualRect[] = [];
  for (let i = 0; i < siblings.length; i++) {
    const rect = getWrapperRectById(siblings[i].id);
    if (!rect) continue;
    const originalIndex = originalOrderMap.get(siblings[i].id) ?? 0;
    const shift = originalIndex > startOrderIndex ? shiftSize : 0;
    const left = rect.left - (isHorizontal ? shift : 0);
    const top = rect.top - (isHorizontal ? 0 : shift);
    const width = rect.width;
    const height = rect.height;
    virtualRects.push({
      left,
      right: left + width,
      top,
      bottom: top + height,
      width,
      height,
      mid: isHorizontal ? left + width / 2 : top + height / 2,
    });
  }
  let insertIdx = virtualRects.length;
  for (let i = 0; i < virtualRects.length; i++) {
    if (pos < virtualRects[i].mid) {
      insertIdx = i;
      break;
    }
  }
  flowReorderTargetIndex = insertIdx;

  if (virtualRects.length === 0) {
    const containerEl = canvasRef.value.querySelector<HTMLElement>(
      `[data-component-id="${escapeSelectorValue(parent.id)}"]`,
    );
    const containerRect = containerEl?.getBoundingClientRect();
    const left = (containerRect?.left ?? clientX) + (parent.padding.left || 12);
    const top = (containerRect?.top ?? clientY) + (parent.padding.top || 12);
    const width = Math.max(80, (containerRect?.width ?? 300) - parent.padding.left - parent.padding.right - 24);
    flowInsertLine.value = isHorizontal
      ? { left, top, width: 4, height: 60 }
      : { left, top, width, height: 4 };
    return;
  }

  if (insertIdx === 0) {
    const first = virtualRects[0];
    flowInsertLine.value = isHorizontal
      ? { left: first.left - gap / 2 - 2, top: first.top, width: 4, height: first.height }
      : { left: first.left, top: first.top - gap / 2 - 2, width: first.width, height: 4 };
  } else {
    const prev = virtualRects[insertIdx - 1];
    const next = virtualRects[insertIdx];
    if (isHorizontal) {
      const lineLeft = next ? (prev.right + next.left) / 2 - 2 : prev.right + gap / 2 - 2;
      flowInsertLine.value = { left: lineLeft, top: prev.top, width: 4, height: prev.height };
    } else {
      const lineTop = next ? (prev.bottom + next.top) / 2 - 2 : prev.bottom + gap / 2 - 2;
      flowInsertLine.value = { left: prev.left, top: lineTop, width: prev.width, height: 4 };
    }
  }
}

function handleDragMove(event: MouseEvent): void {
  if (!dragSession) {
    return;
  }
  const dx = event.clientX - dragSession.startClientX;
  const dy = event.clientY - dragSession.startClientY;
  if (!dragSession.moved) {
    if (Math.hypot(dx, dy) < DRAG_START_THRESHOLD) {
      return;
    }
    dragSession.moved = true;
    draggingComponentId.value = dragSession.id;
  }
  if (dragSession.kind === 'flowReorder') {
    updateFlowReorderIndicator(event.clientX, event.clientY);
    return;
  }

  const component = components.value.find((item) => item.id === dragSession?.id);
  if (!component) {
    return;
  }
  let newX = Math.max(0, dragSession.startX + dx);
  let newY = Math.max(0, dragSession.startY + dy);
  const snapX = findSnapGuidePosition(
    dragSession.startVisualLeft + (newX - dragSession.startX),
    'vertical',
  );
  const snapY = findSnapGuidePosition(
    dragSession.startVisualTop + (newY - dragSession.startY),
    'horizontal',
  );
  if (snapX !== null) {
    newX = Math.round(dragSession.startX + (snapX - dragSession.startVisualLeft));
  }
  if (snapY !== null) {
    newY = Math.round(dragSession.startY + (snapY - dragSession.startVisualTop));
  }
  const actualDx = newX - component.x;
  const actualDy = newY - component.y;

  const moves: Array<{ id: string; x: number; y: number }> = [
    { id: component.id, x: newX, y: newY },
  ];
  for (const child of getContainedComponents(component, components.value)) {
    if (isFlowPlacedChild(child, components.value)) continue;
    moves.push({
      id: child.id,
      x: Math.max(0, child.x + actualDx),
      y: Math.max(0, child.y + actualDy),
    });
  }
  handleMoveBatch(moves);
}

function handleDragEnd(event: MouseEvent): void {
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);

  try {
    if (!dragSession || !dragSession.moved) return;
    handleDragMove(event);
    const component = components.value.find((item) => item.id === dragSession?.id);
    if (component && dragSession.kind === 'flowReorder') {
      const parent = findContainerParent(component, components.value);
      if (parent) {
        const flowSiblingsAll = getDirectContainerChildren(parent, components.value).filter(
          (item) => (item.flowPlacement ?? 'flow') !== 'absolute',
        );
        const remaining = flowSiblingsAll.filter((item) => item.id !== component.id);
        const originalIndex = flowSiblingsAll.findIndex((item) => item.id === component.id);
        const fallbackIndex =
          originalIndex >= 0
            ? Math.min(originalIndex, remaining.length)
            : Math.min(dragSession.startFlowIndex, remaining.length);
        const insertIndex =
          flowReorderTargetIndex >= 0
            ? Math.min(Math.max(0, flowReorderTargetIndex), remaining.length)
            : fallbackIndex;
        remaining.splice(insertIndex, 0, component);

        const slots = flowSiblingsAll
          .map((item) => components.value.findIndex((entry) => entry.id === item.id))
          .filter((idx) => idx >= 0)
          .sort((a, b) => a - b);
        const next = [...components.value];
        slots.forEach((slot, index) => {
          if (remaining[index]) next[slot] = remaining[index];
        });
        if (next.some((entry, index) => entry !== components.value[index])) {
          components.value = next;
        }
      }
    } else if (component) {
      const excludeIds = new Set<string>([
        component.id,
        ...getContainedComponents(component, components.value).map((child) => child.id),
      ]);
      const targetParent = findContainerAtPoint(
        { x: event.clientX, y: event.clientY },
        components.value,
        { excludeIds, rootElement: canvasRef.value },
      );
      if (targetParent) {
        component.parentId = targetParent.id;
        if (targetParent.layoutMode === 'flow' && component.flowPlacement === 'absolute') {
          // 保持局部悬浮属性；坐标相对局部内容盒由拖拽增量同步维护
        }
        component.zIndex = targetParent.zIndex + 1;
      } else {
        delete component.parentId;
        component.zIndex = 1;
      }
      applyAutoHeightExpansions();
    }
  } finally {
    flowInsertLine.value = null;
    flowDragDelta.value = { dx: 0, dy: 0 };
    flowReorderTargetIndex = -1;
    dragSession = null;
    draggingComponentId.value = '';
    handleInteractionEnd();
  }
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

/** 放置组件到画布（按鼠标落点命中容器并写入 parentId） */
function onDrop(event: DragEvent): void {
  const componentType = event.dataTransfer?.getData('componentType') as ComponentType | undefined;
  if (!componentType) {
    return;
  }
  const factory = componentFactories[componentType];
  if (!factory) {
    return;
  }

  pushHistorySnapshot();
  const newComponent = factory(generateComponentId(componentType));
  const targetContainer = findContainerAtPoint(
    { x: event.clientX, y: event.clientY },
    components.value,
    { rootElement: canvasRef.value },
  );

  if (canvasRef.value) {
    const rect = canvasRef.value.getBoundingClientRect();
    const canvasPadding = 16;
    let x = event.clientX - rect.left - canvasPadding - newComponent.width / 2;
    let y = event.clientY - rect.top - canvasPadding - 20;
    x = Math.max(0, x);
    y = Math.max(0, y);
    newComponent.x = Math.round(x);
    newComponent.y = Math.round(y);
  }

  if (targetContainer) {
    newComponent.parentId = targetContainer.id;
    newComponent.zIndex = targetContainer.zIndex + 1;
    if (targetContainer.layoutMode === 'flow') {
      newComponent.flowPlacement = 'flow';
      newComponent.margin = { top: 0, right: 0, bottom: 0, left: 0 };
      if (isAutoHeightComponentType(newComponent.type) || newComponent.type === ComponentType.Container) {
        newComponent.height = 0;
      }
      const { arrayIndex } = computeFlowDropArrayIndex(
        targetContainer,
        event.clientX,
        event.clientY,
      );
      const next = [...components.value];
      next.splice(arrayIndex, 0, newComponent);
      components.value = next;
    } else {
      components.value.push(newComponent);
    }
  } else {
    delete newComponent.parentId;
    newComponent.zIndex = 1;
    components.value.push(newComponent);
  }

  applyAutoHeightExpansions();
  selectedComponentId.value = newComponent.id;
  tableSelection.value = null;
}

/** 重排 flow 父容器内直接流内子组件顺序（仅替换同组槽位，不影响无关组件索引） */
function reorderFlowChild(id: string, action: 'up' | 'down' | 'top' | 'bottom'): void {
  const component = components.value.find((item) => item.id === id);
  const parent = component ? findContainerParent(component, components.value) : null;
  if (!component || !parent || parent.layoutMode !== 'flow') return;

  const flowSiblings = getDirectContainerChildren(parent, components.value).filter(
    (item) => (item.flowPlacement ?? 'flow') !== 'absolute',
  );
  const currentIndex = flowSiblings.findIndex((item) => item.id === id);
  if (currentIndex < 0) return;
  let targetIndex = currentIndex;
  if (action === 'up') targetIndex = Math.max(0, currentIndex - 1);
  else if (action === 'down') targetIndex = Math.min(flowSiblings.length - 1, currentIndex + 1);
  else if (action === 'top') targetIndex = 0;
  else if (action === 'bottom') targetIndex = flowSiblings.length - 1;
  if (targetIndex === currentIndex) return;
  pushHistorySnapshot();

  const reordered = [...flowSiblings];
  const [moved] = reordered.splice(currentIndex, 1);
  reordered.splice(targetIndex, 0, moved);

  const slots = flowSiblings
    .map((item) => components.value.findIndex((entry) => entry.id === item.id))
    .sort((a, b) => a - b);
  const next = [...components.value];
  slots.forEach((slot, index) => {
    next[slot] = reordered[index];
  });
  components.value = next;
}

/** 容器在 absolute 与 flow 之间互转 */
function convertContainerLayout(containerId: string, mode: 'absolute' | 'flow'): void {
  const container = components.value.find(
    (item) => item.id === containerId && item.type === ComponentType.Container,
  ) as ContainerProps | undefined;
  if (!container || (container.layoutMode ?? 'flow') === mode) return;
  pushHistorySnapshot();

  if (mode === 'flow') {
    const convertToFlow = (target: ContainerProps): void => {
      const children = [...getDirectContainerChildren(target, components.value)].sort(
        (a, b) => a.y - b.y || a.x - b.x,
      );
      target.layoutMode = 'flow';
      target.flowDirection = 'vertical';
      target.flowGap = target.flowGap ?? 24;
      target.flowStackOnNarrow = target.flowStackOnNarrow ?? true;
      target.height = 0;
      target.autoHeight = 0;

      for (const child of children) {
        child.parentId = target.id;
        child.flowPlacement = 'flow';
        child.margin = { ...child.margin, top: 0, bottom: 0 };
        if (isAutoHeightComponentType(child.type) || child.type === ComponentType.Container) {
          child.height = 0;
        }
      }
      // 将按视觉位置排好的子组件顺序写回原数组槽位
      const slots = children
        .map((child) => components.value.findIndex((entry) => entry.id === child.id))
        .filter((idx) => idx >= 0)
        .sort((a, b) => a - b);
      slots.forEach((slot, idx) => {
        components.value[slot] = children[idx];
      });

      for (const child of children) {
        if (child.type === ComponentType.Container) {
          convertToFlow(child as ContainerProps);
        }
      }
    };
    convertToFlow(container);
    components.value = [...components.value];
  } else {
    // 先一次性测量 DOM 再改数据，避免中途重排导致读数失真
    const allRelated = [container, ...getContainedComponents(container, components.value)];
    const rectMap = new Map<string, DOMRect>();
    const innerMap = new Map<string, DOMRect>();
    for (const item of allRelated) {
      const wrapper = canvasRef.value?.querySelector<HTMLElement>(
        `[data-component-id="${escapeSelectorValue(item.id)}"]`,
      );
      if (!wrapper) continue;
      rectMap.set(item.id, wrapper.getBoundingClientRect());
      if (item.type === ComponentType.Container) {
        const inner = Array.from(wrapper.children).find((el) =>
          el.classList.contains('container-component'),
        ) as HTMLElement | undefined;
        innerMap.set(item.id, (inner ?? wrapper).getBoundingClientRect());
      }
    }

    const convertToAbsolute = (target: ContainerProps): void => {
      const targetRect = rectMap.get(target.id);
      const innerRect = innerMap.get(target.id);
      target.layoutMode = 'absolute';
      const originGlobalX =
        target.x + target.margin.left + target.borderWidth + target.padding.left;
      const originGlobalY =
        target.y + target.margin.top + target.borderWidth + target.padding.top;

      for (const child of getDirectContainerChildren(target, components.value)) {
        const childRect = rectMap.get(child.id);
        child.parentId = target.id;
        delete child.flowPlacement;
        delete child.flowFullBleed;
        delete child.flowSticky;
        delete child.flowStickyTop;

        if (childRect) {
          // 优先按内容盒内偏移换算；若拿不到内容盒则退回相对画布左上角口径
          if (innerRect) {
            child.x = Math.round(originGlobalX + (childRect.left - innerRect.left));
            child.y = Math.round(originGlobalY + (childRect.top - innerRect.top));
          }
          if (isAutoHeightComponentType(child.type)) {
            (child as ComponentProps & { autoHeight?: number }).autoHeight = Math.max(
              20,
              Math.round(childRect.height),
            );
            child.height = 0;
          } else {
            child.height = Math.max(20, Math.round(childRect.height));
          }
        }
        if (child.type === ComponentType.Container) {
          convertToAbsolute(child as ContainerProps);
        }
      }

      target.height = targetRect
        ? Math.max(target.minHeight, Math.round(targetRect.height))
        : target.height > 0
          ? target.height
          : 600;
      normalizeContainerHeight(target);
    };
    convertToAbsolute(container);
    components.value = [...components.value];
  }
  applyAutoHeightExpansions();
  handleInteractionEnd();
}

/** 容器属性面板快捷插入流式预设（章节标题 / 横向分栏行） */
function appendFlowPreset(containerId: string, preset: 'sectionHeading' | 'flowRow'): void {
  const container = components.value.find(
    (item) => item.id === containerId && item.type === ComponentType.Container,
  ) as ContainerProps | undefined;
  if (!container) return;

  pushHistorySnapshot();
  let created: ComponentProps;
  if (preset === 'sectionHeading') {
    const heading = createDefaultSectionHeadingProps(generateComponentId(ComponentType.SectionHeading));
    const count = components.value.filter(
      (item) =>
        item.type === ComponentType.SectionHeading &&
        item.parentId === container.id,
    ).length;
    heading.index = String(count + 1).padStart(2, '0');
    heading.englishLabel = `SECTION ${heading.index}`;
    heading.title = `新章节 ${heading.index}`;
    const usedAnchors = collectAllAnchorIds(allEditorPages.value);
    const anchorPrefix = isCoverActive.value ? 'cover' : `sec-${activePageIndex.value + 1}`;
    let uniqueAnchor = `${anchorPrefix}-${uuidv4().replace(/-/g, '').slice(0, 8)}`;
    while (usedAnchors.has(uniqueAnchor)) {
      uniqueAnchor = `${anchorPrefix}-${uuidv4().replace(/-/g, '').slice(0, 8)}`;
    }
    heading.anchorId = uniqueAnchor;
    heading.parentId = container.id;
    heading.flowPlacement = 'flow';
    heading.height = 0;
    heading.width = container.width > 0 ? container.width : 800;
    created = heading;
  } else {
    const row = createDefaultContainerProps(generateComponentId(ComponentType.Container));
    row.name = '横向分栏行';
    row.layoutMode = 'flow';
    row.flowDirection = 'horizontal';
    row.flowGap = 24;
    row.flowStackOnNarrow = true;
    row.parentId = container.id;
    row.flowPlacement = 'flow';
    row.height = 0;
    row.minHeight = 120;
    row.minWidth = 0;
    row.width = 100;
    row.padding = { top: 0, right: 0, bottom: 0, left: 0 };
    row.borderWidth = 0;
    row.backgroundColor = 'transparent';
    created = row;
  }

  const siblings = getDirectContainerChildren(container, components.value);
  const arr = components.value;
  if (siblings.length > 0) {
    const indices = siblings.map((item) => arr.findIndex((entry) => entry.id === item.id)).filter((i) => i >= 0);
    const insertAt = Math.max(...indices) + 1;
    arr.splice(insertAt, 0, created);
  } else {
    const containerIndex = arr.findIndex((item) => item.id === container.id);
    arr.splice(containerIndex >= 0 ? containerIndex + 1 : arr.length, 0, created);
  }
  selectedComponentId.value = created.id;
  tableSelection.value = null;
}

/** 选中画布中的组件 */
/** 选中后横向微调滚动，确保靠右的工具条（名称标签与删除按钮）位于画布可视区内 */
function ensureComponentToolbarHorizontallyVisible(id: string): void {
  nextTick(() => {
    window.setTimeout(() => {
      if (dragSession) return;
      const scroller = canvasScrollRef.value;
      const root = canvasRef.value;
      if (!scroller || !root) return;
      const wrap = root.querySelector<HTMLElement>(
        `[data-component-id="${escapeSelectorValue(id)}"]`,
      );
      const toolbar = wrap?.querySelector<HTMLElement>(':scope > .component-toolbar');
      if (!toolbar) return;
      const sRect = scroller.getBoundingClientRect();
      const tRect = toolbar.getBoundingClientRect();
      const margin = 12;
      if (tRect.right > sRect.right - margin) {
        scroller.scrollLeft += tRect.right - (sRect.right - margin);
      } else if (tRect.left < sRect.left + margin) {
        scroller.scrollLeft -= sRect.left + margin - tRect.left;
      }
    }, 0);
  });
}

function selectComponent(id: string): void {
  if (selectedComponentId.value !== id) {
    tableSelection.value = null;
  }
  selectedComponentId.value = id;
  selectedGuideId.value = '';
  ensureComponentToolbarHorizontallyVisible(id);
}

/** 表格选中表头或单元格 */
function handleTableSelectTarget(id: string, target: TableSelection): void {
  selectedComponentId.value = id;
  selectedGuideId.value = '';
  tableSelection.value = target;
  ensureComponentToolbarHorizontallyVisible(id);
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

/** 删除组件（容器连同 parentId 后代一次性删除） */
function handleDeleteComponent(id: string): void {
  pushHistorySnapshot();
  const target = components.value.find((c) => c.id === id);
  if (target) {
    const idsToDelete = new Set<string>([
      id,
      ...getContainedComponents(target, components.value).map((child) => child.id),
    ]);
    components.value = components.value.filter((c) => !idsToDelete.has(c.id));
  } else {
    removeEmbedComponentDeep(components.value, id);
  }
  if (
    selectedComponentId.value &&
    !findComponentDeep(components.value, selectedComponentId.value)
  ) {
    selectedComponentId.value = '';
    tableSelection.value = null;
  }
  applyAutoHeightExpansions();
  scheduleCitationSync();
}

/** 组件剪贴板（仅内部复制粘贴，保存原始子树与落点信息） */
interface ComponentClipboardPayload {
  components: ComponentProps[];
  rootId: string;
  parentId?: string;
  isFlow: boolean;
}

const componentClipboard = ref<ComponentClipboardPayload | null>(null);

/** 复制当前选中的顶层组件子树（富文本内嵌组件暂不支持） */
function copySelectedComponent(): void {
  const id = selectedComponentId.value;
  if (!id) return;
  const root = components.value.find((item) => item.id === id);
  if (!root) {
    if (findComponentDeep(components.value, id)) {
      ElMessage.warning('富文本内嵌组件暂不支持复制粘贴');
    }
    return;
  }
  const subtree = collectComponentSubtree(root.id, components.value).map(
    (item) => JSON.parse(JSON.stringify(item)) as ComponentProps,
  );
  if (subtree.length === 0) return;
  componentClipboard.value = {
    components: subtree,
    rootId: root.id,
    parentId: root.parentId,
    isFlow: isFlowPlacedChild(root, components.value),
  };
  ElMessage.success('已复制组件');
}

/** 将剪贴板组件粘贴到当前页面（优先原父容器，其次当前页根容器） */
function pasteCopiedComponent(): void {
  const clip = componentClipboard.value;
  if (!clip) return;
  const rootContainer = activeRootContainer.value;
  const originalParentId = clip.parentId;
  const parentExists =
    Boolean(originalParentId) &&
    components.value.some(
      (item) => item.id === originalParentId && item.type === ComponentType.Container,
    );
  const targetParentId = parentExists ? (originalParentId as string) : rootContainer?.id;
  if (!targetParentId) {
    ElMessage.warning('当前页面缺少可用容器，无法粘贴');
    return;
  }
  const targetParent = components.value.find(
    (item) => item.id === targetParentId,
  ) as ContainerProps | undefined;
  const pasted = remapClonedComponents(clip.components, targetParentId).components;
  if (pasted.length === 0) return;
  const pastedRoot = pasted.find((item) => item.parentId === targetParentId) ?? pasted[0];
  const useFlow = clip.isFlow || targetParent?.layoutMode === 'flow';
  if (useFlow) {
    pastedRoot.flowPlacement = 'flow';
  } else {
    pastedRoot.flowPlacement = 'absolute';
    pastedRoot.x = Math.round((pastedRoot.x ?? 0) + 24);
    pastedRoot.y = Math.round((pastedRoot.y ?? 0) + 24);
  }
  pushHistorySnapshot();
  const arr = components.value;
  let insertAt = arr.length;
  const originalIndex = arr.findIndex((item) => item.id === clip.rootId);
  if (originalIndex >= 0) {
    const originalIds = new Set(
      collectComponentSubtree(clip.rootId, arr).map((item) => item.id),
    );
    let lastIndex = originalIndex;
    arr.forEach((item, index) => {
      if (originalIds.has(item.id)) lastIndex = Math.max(lastIndex, index);
    });
    insertAt = lastIndex + 1;
  } else {
    let lastChildIndex = -1;
    arr.forEach((item, index) => {
      if (item.parentId === targetParentId) lastChildIndex = Math.max(lastChildIndex, index);
    });
    if (lastChildIndex >= 0) insertAt = lastChildIndex + 1;
  }
  arr.splice(insertAt, 0, ...pasted);
  selectedComponentId.value = pastedRoot.id;
  selectedGuideId.value = '';
  tableSelection.value = null;
  applyAutoHeightExpansions();
  scheduleCitationSync();
  ElMessage.success('已粘贴组件');
}

function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable ||
    Boolean(target.closest('[contenteditable="true"]'))
  );
}

/** 编辑器通用快捷键：删除选中组件、复制/粘贴组件、保存、预览 */
function handleEditorShortcutKeydown(event: KeyboardEvent): void {
  if (isEditableShortcutTarget(event.target)) return;
  if (selectedGuideId.value) return;
  const key = event.key.toLowerCase();
  const mod = event.ctrlKey || event.metaKey;
  if (!mod && (event.key === 'Delete' || event.key === 'Backspace')) {
    if (!selectedComponentId.value) return;
    event.preventDefault();
    handleDeleteComponent(selectedComponentId.value);
    return;
  }
  if (!mod || event.altKey) return;
  if (key === 's') {
    event.preventDefault();
    void handleSave();
    return;
  }
  if (key === 'c') {
    if (!selectedComponentId.value) return;
    event.preventDefault();
    copySelectedComponent();
    return;
  }
  if (key === 'v') {
    if (!componentClipboard.value) return;
    event.preventDefault();
    pasteCopiedComponent();
    return;
  }
  if (key === 'p') {
    event.preventDefault();
    handlePreview();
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
    const isFlowContainerChild =
      findContainerParent(component, components.value)?.layoutMode === 'flow';
    if (component.type === ComponentType.Container) {
      if ((component as ContainerProps).layoutMode !== 'flow') {
        component.height = height;
        normalizeContainerHeight(component);
      } else {
        component.height = 0;
        (component as ContainerProps).minHeight = height;
      }
    } else if (!isFlowContainerChild || !isAutoHeightComponentType(component.type)) {
      component.height = height;
    }
    applyAutoHeightExpansions(containerBaseline);
  }
}

/** 属性面板/富文本内部变更组件属性（支持顶层组件与富文本嵌入组件） */
function handleComponentUpdate(updated: ComponentProps): void {
  pushCoalescedHistory(`update:${updated.id}`);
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
    scheduleCitationSync();
  }
}

/** 自动高度组件内容高度变化，回写 autoHeight（flow 容器同步回写实测高度） */
function handleAutoHeight(id: string, height: number): void {
  const component = findComponentDeep(components.value, id);
  if (!component) {
    return;
  }
  if (component.type === ComponentType.Container) {
    const container = component as ContainerProps;
    if (container.layoutMode === 'flow' && Math.abs((container.autoHeight ?? 0) - height) >= 1) {
      container.autoHeight = height;
    }
    return;
  }
  if (!AUTO_HEIGHT_COMPONENT_TYPES.includes(component.type)) {
    return;
  }
  const autoHeightComponent = component as ComponentProps & { autoHeight?: number };
  if (autoHeightComponent.autoHeight !== height) {
    autoHeightComponent.autoHeight = height;
    applyAutoHeightExpansions();
  }
}

/** 文章根 DOM（目录/引用跳转作用域） */
const articleRootRef = ref<HTMLElement | null>(null);
provide(ARTICLE_ROOT_KEY, articleRootRef);

/** 同步已渲染 DOM 中的引用编号与断链状态（按全篇页序计算信源编号） */
function syncAllCitations(): void {
  const allFlat = flattenPageComponents(allEditorPages.value);
  const numberMap = getSourceNumberMap(allFlat);
  const validIds = new Set(numberMap.keys());
  syncCitationDom(articleRootRef.value, numberMap, validIds);
  syncNoteDom(articleRootRef.value, collectArticleNotes(allFlat));
}

function scheduleCitationSync(): void {
  nextTick(() => syncAllCitations());
}

function clearEditorTransientState(): void {
  selectedComponentId.value = '';
  tableSelection.value = null;
  selectedGuideId.value = '';
  draftGuide.value = null;
  guides.value = [];
  lastCoalesceKey = '';
  lastCoalesceTime = 0;
  containerBaseline = null;
  interactionSnapshot = null;
  flowInsertLine.value = null;
  flowDragDelta.value = { dx: 0, dy: 0 };
}

/** 内部切页（不压入历史，清理跨页交互残留并回滚到画布顶部） */
function performPageSwitch(id: string, options?: { force?: boolean }): void {
  const isBodyPage = pages.value.some((page) => page.id === id);
  if (!isBodyPage && cover.value?.id !== id) return;
  if (!options?.force && id === activePageId.value) return;
  clearEditorTransientState();
  activePageId.value = id;
  if (isBodyPage) lastBodyPageId.value = id;
  nextTick(() => {
    const scrollEl = canvasScrollRef.value;
    if (scrollEl) {
      scrollEl.scrollTo({ top: 0, left: 0 });
    }
    scrollLeft.value = 0;
    scrollTop.value = 0;
    updateCanvasMetrics();
    applyAutoHeightExpansions();
    scheduleCitationSync();
  });
}

/** 页签点击切页（拖拽过程中忽略切页） */
function switchActivePage(id: string): void {
  if (draggingComponentId.value) return;
  performPageSwitch(id);
}

function waitForDoubleRaf(): Promise<void> {
  if (typeof requestAnimationFrame !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

async function switchPageForNavigation(pageId: string): Promise<void> {
  if (activePageId.value !== pageId) {
    performPageSwitch(pageId, { force: true });
  }
  await nextTick();
  await waitForDoubleRaf();
}

function querySourceElement(sourceId: string): HTMLElement | null {
  return (
    articleRootRef.value?.querySelector<HTMLElement>(
      `[data-source-id="${escapeSelectorValue(sourceId)}"]`,
    ) ?? null
  );
}

async function navigateToSourceImpl(sourceId: string): Promise<void> {
  if (!sourceId) return;
  const localEl = querySourceElement(sourceId);
  if (localEl) {
    scrollAndFlash(localEl, { block: 'center' });
    return;
  }
  const targetPage = allEditorPages.value.find((page) =>
    page.components.some(
      (item) =>
        item.type === ComponentType.SourceList &&
        ((item as SourceListProps).items ?? []).some((source) => source.id === sourceId),
    ),
  );
  if (!targetPage) return;
  await switchPageForNavigation(targetPage.id);
  const targetEl = querySourceElement(sourceId);
  if (targetEl) {
    scrollAndFlash(targetEl, { block: 'center' });
  }
}

function findAnchorPageIndex(anchorId: string): number {
  if (!anchorId) return -1;
  const mapped = collectDocumentAnchorMap(pages.value).get(anchorId);
  if (mapped && mapped.pageIndex >= 0 && mapped.pageIndex < pages.value.length) {
    return mapped.pageIndex;
  }
  return pages.value.findIndex((page) =>
    page.components.some((item) => {
      if (item.type === ComponentType.SectionHeading) {
        return (item as SectionHeadingProps).anchorId === anchorId;
      }
      if (item.type === ComponentType.EventStream) {
        return ((item as EventStreamProps).items ?? []).some(
          (entry) => entry.anchorId === anchorId,
        );
      }
      if (item.type === ComponentType.RichText) {
        const html = (item as RichTextProps).content || '';
        return html.includes(`id="${anchorId}"`) || html.includes(`id='${anchorId}'`);
      }
      return false;
    }),
  );
}

async function navigateToAnchorImpl(anchorId: string): Promise<void> {
  let cleanId = (anchorId || '').replace(/^#/, '').trim();
  try {
    cleanId = decodeURIComponent(cleanId);
  } catch {
    // 保留原始字符串
  }
  if (!cleanId) return;
  const pageIndex = findAnchorPageIndex(cleanId);
  if (pageIndex >= 0 && pages.value[pageIndex].id !== activePageId.value) {
    await switchPageForNavigation(pages.value[pageIndex].id);
  } else {
    await nextTick();
    await waitForDoubleRaf();
  }
  dispatchAnchorExpand(cleanId);
  await nextTick();
  await waitForDoubleRaf();
  const target = articleRootRef.value?.querySelector<HTMLElement>(
    `#${escapeSelectorValue(cleanId)}`,
  );
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

async function navigateToCitationImpl(sourceId: string): Promise<void> {
  if (!sourceId) return;
  const escapedPattern = sourceId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const citePattern = new RegExp(`data-cite-id\\s*=\\s*["']${escapedPattern}["']`, 'i');
  const pageIndex = pages.value.findIndex((page) =>
    page.components.some(
      (item) =>
        item.type === ComponentType.RichText &&
        citePattern.test((item as RichTextProps).content || ''),
    ),
  );
  if (pageIndex >= 0 && pages.value[pageIndex].id !== activePageId.value) {
    await switchPageForNavigation(pages.value[pageIndex].id);
  } else {
    await nextTick();
    await waitForDoubleRaf();
  }
  const target =
    articleRootRef.value?.querySelector<HTMLElement>(
      `sup[data-cite-id="${escapeSelectorValue(sourceId)}"]`,
    ) ??
    articleRootRef.value?.querySelector<HTMLElement>(
      `[data-cite-id="${escapeSelectorValue(sourceId)}"]`,
    );
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  } else {
    ElMessage.info('未找到引用该信源的正文位置');
  }
}

async function navigateToNoteImpl(noteId: string): Promise<void> {
  if (!noteId) return;
  const targetPage = pages.value.find((page) =>
    page.components.some(
      (item) =>
        item.type === ComponentType.NoteList &&
        ((item as NoteListProps).items ?? []).some((note) => note.id === noteId),
    ),
  );
  if (targetPage && targetPage.id !== activePageId.value) {
    await switchPageForNavigation(targetPage.id);
  } else {
    await nextTick();
    await waitForDoubleRaf();
  }
  const target = articleRootRef.value?.querySelector<HTMLElement>(
    `[data-note-item-id="${escapeSelectorValue(noteId)}"]`,
  );
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  } else {
    ElMessage.info('未找到对应的推断/未核实说明条目');
  }
}

async function navigateToNoteReferenceImpl(noteId: string): Promise<void> {
  if (!noteId) return;
  const escapedPattern = noteId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const notePattern = new RegExp(`data-note-id\\s*=\\s*["']${escapedPattern}["']`, 'i');
  const hasNoteInComponents = (list: ComponentProps[]): boolean =>
    list.some(
      (item) =>
        item.type === ComponentType.RichText &&
        (notePattern.test((item as RichTextProps).content || '') ||
          hasNoteInComponents((item as RichTextProps).embeds ?? [])),
    );
  const pageIndex = pages.value.findIndex((page) => hasNoteInComponents(page.components));
  if (pageIndex >= 0 && pages.value[pageIndex].id !== activePageId.value) {
    await switchPageForNavigation(pages.value[pageIndex].id);
  } else {
    await nextTick();
    await waitForDoubleRaf();
  }
  syncAllCitations();
  const escaped = escapeSelectorValue(noteId);
  const target =
    articleRootRef.value?.querySelector<HTMLElement>(`sup[data-note-id="${escaped}"]`) ??
    articleRootRef.value?.querySelector<HTMLElement>(`.rich-text-note[data-note-id="${escaped}"]`);
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  } else {
    ElMessage.info('正文暂未引用该说明');
  }
}

/** 捕获阶段处理引用/说明上标点击（绕过富文本/外壳的 click.stop，支持跨页定位） */
function handleRootCaptureClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target || typeof target.closest !== 'function') return;
  const citeEl = target.closest<HTMLElement>('sup[data-cite-id], .rich-text-cite[data-cite-id]');
  if (citeEl) {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = citeEl.dataset.citeId ?? '';
    if (!sourceId || citeEl.classList.contains('is-dangling')) return;
    void navigateToSourceImpl(sourceId);
    return;
  }
  const noteEl = target.closest<HTMLElement>('sup[data-note-id], .rich-text-note[data-note-id]');
  if (noteEl) {
    event.preventDefault();
    event.stopPropagation();
    const noteId = noteEl.dataset.noteId ?? '';
    if (!noteId || noteEl.classList.contains('is-dangling')) return;
    void navigateToNoteImpl(noteId);
    return;
  }
  const hashLink = target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (hashLink) {
    const rawHref = hashLink.getAttribute('href') ?? '';
    const cleanHash = rawHref.slice(1).trim();
    if (!cleanHash) return;
    event.preventDefault();
    event.stopPropagation();
    void navigateToAnchorImpl(cleanHash);
  }
}

const citationHost: CitationHost = {
  getSources(): SourceItem[] {
    return collectArticleSources(flattenPageComponents(allEditorPages.value)).map(
      (entry) => entry.source,
    );
  },
  ensureSource(draft: Omit<SourceItem, 'id'> & { id?: string }): string {
    const existing = draft.id
      ? collectArticleSources(flattenPageComponents(allEditorPages.value)).find(
          (entry) => entry.source.id === draft.id,
        )
      : undefined;
    if (existing) {
      return existing.source.id;
    }
    const newItem: SourceItem = {
      id: `source_${uuidv4()}`,
      title: draft.title,
      publisher: draft.publisher,
      date: draft.date,
      url: draft.url,
      type: draft.type,
      verificationStatus: draft.verificationStatus,
      note: draft.note ?? '',
    };

    let firstSourceList: SourceListProps | undefined;
    for (const page of allEditorPages.value) {
      const found = page.components.find(
        (item) => item.type === ComponentType.SourceList,
      ) as SourceListProps | undefined;
      if (found) {
        firstSourceList = found;
        break;
      }
    }

    if (firstSourceList) {
      if (!Array.isArray(firstSourceList.items)) {
        firstSourceList.items = [];
      }
      firstSourceList.items.push(newItem);
      scheduleCitationSync();
      return newItem.id;
    }

    // 全篇无信源列表时，在当前激活页根 flow 容器末尾创建并提示所在页
    const created = createDefaultSourceListProps(generateComponentId(ComponentType.SourceList));
    created.title = '参考来源';
    created.items = [newItem];
    created.height = 0;
    created.autoHeight = 0;
    const mainFlow = getTopLevelComponents(components.value).find(
      (item): item is ContainerProps =>
        item.type === ComponentType.Container && (item as ContainerProps).layoutMode === 'flow',
    );
    if (mainFlow) {
      created.parentId = mainFlow.id;
      created.flowPlacement = 'flow';
      created.margin = { ...created.margin, top: 0, bottom: 0 };
      const innerWidth = mainFlow.width - mainFlow.padding.left - mainFlow.padding.right;
      created.width = innerWidth > 0 ? innerWidth : mainFlow.width;
    } else {
      const maxBottom = components.value.reduce(
        (max, item) => Math.max(max, item.y + getComponentLayoutHeight(item)),
        0,
      );
      created.x = 40;
      created.y = maxBottom + 24;
    }
    components.value = [...components.value, created];
    applyAutoHeightExpansions();
    scheduleCitationSync();
    ElMessage.info(`已在${activeLocationLabel.value}创建信源列表`);
    return newItem.id;
  },
};
provide(CITATION_HOST_KEY, citationHost);

const noteHost: NoteHost = {
  getNotes(): NoteItem[] {
    return collectArticleNotes(flattenPageComponents(allEditorPages.value));
  },
  ensureNote(draft: Omit<NoteItem, 'id'> & { id?: string }): string {
    const allNotes = collectArticleNotes(flattenPageComponents(allEditorPages.value));
    const existing = draft.id ? allNotes.find((note) => note.id === draft.id) : undefined;
    if (existing) {
      return existing.id;
    }

    pushHistorySnapshot();
    lastCoalesceKey = '';

    const newItem: NoteItem = {
      id: draft.id && !allNotes.some((note) => note.id === draft.id) ? draft.id : `note_${uuidv4()}`,
      kind: draft.kind === 'inference' ? 'inference' : 'unverified',
      content: draft.content ?? '',
    };
    if (draft.label && draft.label.trim()) newItem.label = draft.label.trim();
    if (draft.sourceId && draft.sourceId.trim()) newItem.sourceId = draft.sourceId.trim();

    let firstNoteList: NoteListProps | undefined;
    let ownerPage: ArticlePage | undefined;
    for (const page of allEditorPages.value) {
      const found = page.components.find(
        (item) => item.type === ComponentType.NoteList,
      ) as NoteListProps | undefined;
      if (found) {
        firstNoteList = found;
        ownerPage = page;
        break;
      }
    }

    if (firstNoteList) {
      if (!Array.isArray(firstNoteList.items)) {
        firstNoteList.items = [];
      }
      firstNoteList.items.push(newItem);
      applyAutoHeightExpansions();
      scheduleCitationSync();
      if (ownerPage && ownerPage.id !== activePage.value.id) {
        const ownerIndex = pages.value.findIndex((page) => page.id === ownerPage?.id);
        const ownerLabel =
          ownerIndex >= 0 ? `第 ${ownerIndex + 1} 页` : '封面图';
        ElMessage.info(`说明已追加到${ownerLabel}的推断/未核实说明列表`);
      }
      return newItem.id;
    }

    const created = createDefaultNoteListProps(generateComponentId(ComponentType.NoteList));
    created.title = '推断与未核实说明';
    created.items = [newItem];
    created.height = 0;
    created.autoHeight = 0;
    const mainFlow = getTopLevelComponents(components.value).find(
      (item): item is ContainerProps =>
        item.type === ComponentType.Container && (item as ContainerProps).layoutMode === 'flow',
    );
    if (mainFlow) {
      created.parentId = mainFlow.id;
      created.flowPlacement = 'flow';
      created.margin = { ...created.margin, top: 0, bottom: 0 };
      const innerWidth = mainFlow.width - mainFlow.padding.left - mainFlow.padding.right;
      created.width = innerWidth > 0 ? innerWidth : mainFlow.width;
    } else {
      const maxBottom = components.value.reduce(
        (max, item) => Math.max(max, item.y + getComponentLayoutHeight(item)),
        0,
      );
      created.x = 40;
      created.y = maxBottom + 24;
    }
    components.value = [...components.value, created];
    applyAutoHeightExpansions();
    scheduleCitationSync();
    ElMessage.info(`已在${activeLocationLabel.value}创建推断/未核实说明列表`);
    return newItem.id;
  },
};
provide(NOTE_HOST_KEY, noteHost);

const documentComponents = computed(() => flattenPageComponents(allEditorPages.value));
const documentPages = computed(() => pages.value);
provide(ARTICLE_DOCUMENT_COMPONENTS_KEY, documentComponents);
provide(ARTICLE_DOCUMENT_PAGES_KEY, documentPages);

const navigationHost: ArticleNavigationHost = {
  navigateToPage(pageId: string): void {
    performPageSwitch(pageId);
  },
  navigateToAnchor(anchorId: string): Promise<void> {
    return navigateToAnchorImpl(anchorId);
  },
  navigateToSource(sourceId: string): Promise<void> {
    return navigateToSourceImpl(sourceId);
  },
  navigateToCitation(sourceId: string): Promise<void> {
    return navigateToCitationImpl(sourceId);
  },
  navigateToNote(noteId: string): Promise<void> {
    return navigateToNoteImpl(noteId);
  },
  navigateToNoteReference(noteId: string): Promise<void> {
    return navigateToNoteReferenceImpl(noteId);
  },
};
provide(ARTICLE_NAVIGATOR_KEY, navigationHost);

onMounted(() => {
  nextTick(() => syncAllCitations());
});

/** 预览文章 */
function handlePreview(): void {
  if (!articleId.value) {
    ElMessage.warning('请先保存文章');
    return;
  }
  window.open(`/preview/${articleId.value}`, '_blank');
}

function syncMetaFromArticle(article: Article): void {
  articleId.value = article.id;
  articleStatus.value = article.status;
  reviewComment.value = article.reviewComment ?? '';
  submittedAt.value = article.submittedAt;
  reviewedAt.value = article.reviewedAt;
  publishedAt.value = article.publishedAt;
  articleOrigin.value = article.origin;
  creator.value = article.creator || creator.value;
  createdAt.value = article.createdAt || createdAt.value;
}

/** 构造规范 v2 文档草稿（纯构造、不持久化，遍历全部 pages 规整高度与全篇引用编号） */
function buildCurrentArticleDraft(): Article {
  const normalized = buildNormalizedPagesForSave(allEditorPages.value);
  const draftCover = cover.value ? normalized[0] : undefined;
  const draftPages = cover.value ? normalized.slice(1) : normalized;
  const now = new Date().toISOString();
  const draft: Article = {
    schemaVersion: CURRENT_ARTICLE_SCHEMA_VERSION,
    id: articleId.value || generateArticleId(),
    title: articleTitle.value.trim(),
    creator: creator.value || DEFAULT_CREATOR,
    createdAt: createdAt.value || now,
    updatedAt: now,
    pages: draftPages,
    status: articleStatus.value,
    reviewComment: reviewComment.value,
    pageChrome: { ...pageChrome.value },
  };
  if (draftCover) draft.cover = draftCover;
  if (submittedAt.value) draft.submittedAt = submittedAt.value;
  if (reviewedAt.value) draft.reviewedAt = reviewedAt.value;
  if (publishedAt.value) draft.publishedAt = publishedAt.value;
  if (articleOrigin.value) draft.origin = articleOrigin.value;
  return draft;
}

function buildCurrentArticleDraftSafe(): Article | null {
  try {
    return buildCurrentArticleDraft();
  } catch {
    return null;
  }
}

/** 构造规范草稿并写入 localStorage；保存本身不改变工作流状态 */
function buildAndPersistArticle(): Article {
  const draft = buildCurrentArticleDraft();
  saveArticle(draft);
  syncMetaFromArticle(draft);
  scheduleCitationSync();
  return draft;
}

/** 导出当前文档为 v2 JSON（可传入指定草稿用于配额异常时备份待保存内容） */
function handleExportJson(draftOverride?: Article): void {
  const draft = draftOverride ?? buildCurrentArticleDraftSafe();
  if (!draft) {
    ElMessage.error('当前文档数据整理失败，无法导出');
    return;
  }
  const baseName = (draft.title || 'article').replace(/[\\/:*?"<>|]/g, '_');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-');
  downloadJsonFile(draft, `${baseName}_${stamp}.json`);
}

/** 统一处理保存/状态流转异常；存储配额不足时提供一键导出 JSON 备份 */
async function handleStorageSaveError(
  error: unknown,
  exportDraft?: Article,
  actionLabel = '保存',
): Promise<void> {
  if (error instanceof StorageQuotaError) {
    try {
      await ElMessageBox.confirm(
        '本地存储空间不足，建议先导出 JSON 备份。可点击「立即导出备份」下载当前文档。',
        '本地存储空间不足',
        {
          confirmButtonText: '立即导出备份',
          cancelButtonText: '稍后处理',
          type: 'warning',
        },
      );
      handleExportJson(exportDraft);
    } catch {
      // 用户取消导出备份
    }
    return;
  }
  const detail = error instanceof Error && error.message ? `：${error.message}` : '';
  ElMessage.error(`${actionLabel}失败${detail}`);
}

/** 收集全篇重复的章节 anchorId（保存时提示，不拦截保存） */
function collectDuplicateAnchorIds(): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const page of allEditorPages.value) {
    for (const item of page.components) {
      if (item.type !== ComponentType.SectionHeading) continue;
      const anchor = (item as SectionHeadingProps).anchorId?.trim();
      if (!anchor) continue;
      if (seen.has(anchor)) duplicates.add(anchor);
      else seen.add(anchor);
    }
  }
  return [...duplicates];
}

/** 手动保存文章（标题必填） */
async function handleSave(): Promise<void> {
  if (!articleTitle.value.trim()) {
    ElMessage.warning('请输入文章标题');
    return;
  }
  try {
    buildAndPersistArticle();
    const duplicateAnchors = collectDuplicateAnchorIds();
    if (duplicateAnchors.length > 0) {
      ElMessage.success('保存成功');
      ElMessage.warning(`存在重复的章节锚点 ID，可能影响目录跳转：${duplicateAnchors.slice(0, 3).join('、')}`);
    } else {
      ElMessage.success('保存成功');
    }
  } catch (error) {
    await handleStorageSaveError(error, buildCurrentArticleDraftSafe() ?? undefined, '保存');
  }
}

/* ===== 本地审核发布工作流 ===== */
const statusMeta = computed(() => getArticleStatusMeta(articleStatus.value));
const PUBLISHED_LOCAL_NOTICE = '本地模式不做发布快照，保存修改会直接更新预览内容；如需重新送审请先撤回发布';
const statusTagTitle = computed(() => {
  if (articleStatus.value === ArticleStatus.Published) return PUBLISHED_LOCAL_NOTICE;
  if (articleStatus.value === ArticleStatus.PendingReview) return '待审核：可通过并发布、驳回为草稿或撤回送审';
  return reviewComment.value ? `草稿 · 上次审核意见：${reviewComment.value}` : '草稿：可提交审核';
});

const headerHintText = computed(() => {
  if (articleStatus.value === ArticleStatus.Published) return PUBLISHED_LOCAL_NOTICE;
  if (articleStatus.value === ArticleStatus.Draft && reviewComment.value.trim()) {
    return `上次审核意见：${reviewComment.value.trim()}`;
  }
  return '';
});

const isReviewCommentHint = computed(
  () => articleStatus.value === ArticleStatus.Draft && Boolean(reviewComment.value.trim()),
);

async function handleWorkflowAction(action: WorkflowAction): Promise<void> {
  if (action === 'submit' && !articleTitle.value.trim()) {
    ElMessage.warning('请输入文章标题后再提交审核');
    return;
  }

  let reviewCommentInput: string | undefined;
  if (action === 'reject') {
    try {
      const { value } = await ElMessageBox.prompt('请输入驳回意见（必填）', '驳回为草稿', {
        confirmButtonText: '确认驳回',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: '请说明需要修改的内容',
        inputValidator: (val: string) =>
          Boolean(val && val.trim().length > 0) || '驳回意见不能为空',
      });
      reviewCommentInput = String(value ?? '').trim();
    } catch {
      return;
    }
  }

  if (action === 'unpublish') {
    try {
      await ElMessageBox.confirm(
        '撤回后文档将回到草稿状态，不再以「已发布」标识展示。确定撤回发布吗？',
        '撤回发布',
        {
          confirmButtonText: '撤回发布',
          cancelButtonText: '取消',
          type: 'warning',
        },
      );
    } catch {
      return;
    }
  }

  let draftForExport: Article | undefined;
  try {
    const draft = buildCurrentArticleDraft();
    draftForExport = draft;
    const next = buildStatusTransition(draft, action, reviewCommentInput);
    saveArticle(next);
    syncMetaFromArticle(next);
    ElMessage.success(`操作成功，当前状态：${getArticleStatusMeta(next.status).label}`);
  } catch (error) {
    if (error instanceof StorageQuotaError) {
      await handleStorageSaveError(error, draftForExport, '状态保存');
    } else {
      const message = error instanceof Error && error.message ? error.message : '状态操作失败';
      ElMessage.error(message);
    }
  }
}

/* ===== AI 创作 / 导入集成 ===== */
const aiDialogVisible = ref(false);
const aiCurrentArticle = ref<Article | null>(null);

function openAiDialog(): void {
  aiCurrentArticle.value = buildCurrentArticleDraftSafe();
  aiDialogVisible.value = true;
}

function handleAiImported(article: Article): void {
  const label = getArticleStatusMeta(article?.status).label;
  ElMessage.success(`新文档已导入并保存到列表（当前状态：${label}）`);
}

function handleAppliedToCanvas(payload: {
  title: string;
  pages: ArticlePage[];
  cover?: ArticlePage;
}): void {
  if (!payload || !Array.isArray(payload.pages) || payload.pages.length === 0) {
    ElMessage.warning('导入内容没有可用页面，未应用到画布');
    return;
  }
  pushHistorySnapshot(takeHistorySnapshot(true));
  const clonedPages = JSON.parse(JSON.stringify(payload.pages)) as ArticlePage[];
  for (const page of clonedPages) {
    page.components.forEach((item) => normalizeContainerHeight(item));
    const root = getPageRootContainer(page);
    if (root) page.containerConfig = JSON.parse(JSON.stringify(root)) as ContainerProps;
  }
  if (payload.cover) {
    const clonedCover = JSON.parse(JSON.stringify(payload.cover)) as ArticlePage;
    clonedCover.components.forEach((item) => normalizeContainerHeight(item));
    cover.value = clonedCover;
  }
  pages.value = clonedPages;
  articleTitle.value = payload.title ?? '';
  performPageSwitch(pages.value[0].id, { force: true });
  applyAutoHeightExpansions();
  scheduleCitationSync();
  ElMessage.success('已应用到当前画布，点击保存后写入本地');
}

function handleMoreMenuCommand(command: string): void {
  if (command === 'export-json') {
    handleExportJson();
  } else if (command === 'ai-import') {
    openAiDialog();
  }
}

/* ===== 页面管理（页签条交互） ===== */
const pageSettingsVisible = ref(false);
const settingsPageId = ref('');
const settingsPageIsCover = ref(false);

const settingsTargetPage = computed<ArticlePage>(
  () =>
    (cover.value && cover.value.id === settingsPageId.value ? cover.value : undefined) ??
    pages.value.find((page) => page.id === settingsPageId.value) ??
    activePage.value,
);

function addPage(): void {
  if (draggingComponentId.value) return;
  pushHistorySnapshot();
  const fallbackBody =
    pages.value.find((page) => page.id === lastBodyPageId.value) ??
    pages.value[pages.value.length - 1] ??
    pages.value[0];
  const bodySource = isCoverActive.value ? fallbackBody : activePage.value;
  const sourceRoot = getPageRootContainer(bodySource);
  const sourcePage = sourceRoot
    ? { ...bodySource, containerConfig: sourceRoot }
    : bodySource;
  const nextPage = createArticlePage({
    sourcePage,
    paperPreset: PagePaperPreset.Custom,
    width: PAGE_PAPER_PRESETS.custom.width,
    minHeight: PAGE_PAPER_PRESETS.custom.height,
    title: '',
  });
  const insertIndex = isCoverActive.value ? pages.value.length : activePageIndex.value + 1;
  const nextPages = pages.value.slice();
  nextPages.splice(insertIndex, 0, nextPage);
  pages.value = nextPages;
  performPageSwitch(nextPage.id);
  scheduleCitationSync();
  ElMessage.success(`已新增第 ${insertIndex + 1} 页`);
}

function duplicatePage(pageId: string): void {
  const index = pages.value.findIndex((page) => page.id === pageId);
  if (index < 0) return;
  pushHistorySnapshot();
  const cloned = clonePageWithNewIds(pages.value[index], '');
  const nextPages = pages.value.slice();
  nextPages.splice(index + 1, 0, cloned);
  pages.value = nextPages;
  performPageSwitch(cloned.id, { force: cloned.id !== activePageId.value });
  scheduleCitationSync();
  ElMessage.success('已复制当前页');
}

function renamePage(pageId: string, title: string): void {
  const target = pages.value.find((page) => page.id === pageId);
  if (!target || target.title === title) return;
  pushHistorySnapshot();
  target.title = title;
}

function movePage(pageId: string, direction: -1 | 1): void {
  const index = pages.value.findIndex((page) => page.id === pageId);
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= pages.value.length) return;
  pushHistorySnapshot();
  const nextPages = pages.value.slice();
  const temp = nextPages[index];
  nextPages[index] = nextPages[targetIndex];
  nextPages[targetIndex] = temp;
  pages.value = nextPages;
  lastCoalesceKey = '';
  lastCoalesceTime = 0;
}

function deletePage(pageId: string): void {
  if (pages.value.length <= 1) {
    ElMessage.warning('文档至少保留一页');
    return;
  }
  const index = pages.value.findIndex((page) => page.id === pageId);
  if (index < 0) return;
  pushHistorySnapshot();
  const wasActive = activePageId.value === pageId;
  const nextPages = pages.value.filter((page) => page.id !== pageId);
  pages.value = nextPages;
  const activeStillExists =
    nextPages.some((page) => page.id === activePageId.value) ||
    cover.value?.id === activePageId.value;
  if (wasActive || !activeStillExists) {
    const neighbor = nextPages[Math.min(index, nextPages.length - 1)];
    performPageSwitch(neighbor.id, { force: true });
  }
  scheduleCitationSync();
}

async function handleCreateCover(): Promise<void> {
  if (draggingComponentId.value) return;
  if (cover.value) {
    try {
      await ElMessageBox.confirm(
        '当前文档已有封面图。可继续编辑现有封面，或重新创建 320×540 竖屏空白封面（重新创建后可通过撤销恢复）。',
        '封面图已存在',
        {
          confirmButtonText: '重新创建空白封面',
          cancelButtonText: '继续编辑现有封面',
          type: 'info',
          distinguishCancelAndClose: true,
        },
      );
    } catch (action) {
      if (action === 'cancel' && cover.value) {
        switchActivePage(cover.value.id);
      }
      return;
    }
  }

  pushHistorySnapshot();
  const sourceRoot =
    getPageRootContainer(
      pages.value.find((page) => page.id === lastBodyPageId.value) ?? pages.value[0],
    ) ?? activeRootContainer.value;
  const nextCover = createCoverPage(sourceRoot);
  cover.value = nextCover;
  performPageSwitch(nextCover.id, { force: true });
  scheduleCitationSync();
  ElMessage.success('已新建封面图（默认竖屏 320×540）');
}

function handleDeleteCover(): void {
  if (!cover.value) return;
  pushHistorySnapshot();
  const deletedCoverId = cover.value.id;
  const fallbackId = pages.value.some((page) => page.id === lastBodyPageId.value)
    ? lastBodyPageId.value
    : pages.value[0].id;
  cover.value = null;
  if (activePageId.value === deletedCoverId || !pages.value.some((p) => p.id === activePageId.value)) {
    performPageSwitch(fallbackId, { force: true });
  }
  scheduleCitationSync();
  ElMessage.success('已删除封面图，可通过撤销恢复');
}

function openPageSettings(pageId?: string): void {
  const targetExists = (id: string): boolean =>
    pages.value.some((page) => page.id === id) || cover.value?.id === id;
  const fallbackId = activePageId.value;
  const targetId = pageId && targetExists(pageId) ? pageId : fallbackId;
  if (targetId !== activePageId.value) {
    switchActivePage(targetId);
  }
  settingsPageId.value = targetId;
  settingsPageIsCover.value = cover.value?.id === targetId;
  pageSettingsVisible.value = true;
}

function deepCloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function handleApplyPageSettings(payload: PageSettingsApplyPayload): void {
  pushHistorySnapshot();

  const targetPageId = settingsTargetPage.value.id;
  const targetIsCover = settingsPageIsCover.value && cover.value?.id === targetPageId;
  const dims = resolvePaperDimensions(
    payload.paperPreset,
    payload.orientation,
    {
      width: payload.width,
      minHeight: payload.minHeight,
    },
    targetIsCover ? COVER_PAPER_LIMITS : undefined,
  );

  if (targetIsCover && cover.value) {
    const nextCover = deepCloneValue(cover.value);
    nextCover.title = payload.title;
    nextCover.paperPreset = payload.paperPreset;
    nextCover.orientation = payload.orientation;
    const root = getPageRootContainer(nextCover) ?? deepCloneValue(nextCover.containerConfig);
    root.width = dims.width;
    root.minWidth = dims.width;
    root.minHeight = dims.minHeight;
    root.terminal = payload.paperPreset === PagePaperPreset.Mobile ? 'mobile' : 'pc';
    normalizeContainerHeight(root);
    nextCover.containerConfig = deepCloneValue(root);
    if (!nextCover.components.some((item) => item.id === root.id)) {
      nextCover.components.unshift(root);
    }
    cover.value = nextCover;
    applyAutoHeightExpansions();
    scheduleCitationSync();
    nextTick(() => {
      updateCanvasMetrics();
      applyAutoHeightExpansions();
    });
    ElMessage.success('封面图设置已应用');
    return;
  }
  const themeSourceRoot =
    getPageRootContainer(settingsTargetPage.value) ?? activeRootContainer.value;
  const themeCopy = themeSourceRoot?.theme ? deepCloneValue(themeSourceRoot.theme) : undefined;
  const backgroundCopy = themeSourceRoot?.backgroundColor;
  const chrome = {
    showHeader: payload.chrome.showHeader,
    headerText: payload.chrome.headerText ?? '',
    showFooter: payload.chrome.showFooter,
    showPageNumber: payload.chrome.showPageNumber,
  };

  const paperTargetIds = new Set<string>(
    (payload.applyToAllPaper ? pages.value : pages.value.filter((p) => p.id === targetPageId)).map(
      (page) => page.id,
    ),
  );
  const touchedPageIds = new Set<string>([targetPageId]);

  for (const page of pages.value) {
    if (page.id === targetPageId) {
      page.title = payload.title;
    }
    if (!paperTargetIds.has(page.id)) continue;
    page.paperPreset = payload.paperPreset;
    page.orientation = payload.orientation;
    const root = getPageRootContainer(page);
    if (root) {
      root.width = dims.width;
      root.minWidth = dims.width;
      root.minHeight = dims.minHeight;
      root.terminal = payload.paperPreset === PagePaperPreset.Mobile ? 'mobile' : 'pc';
      normalizeContainerHeight(root);
      touchedPageIds.add(page.id);
    }
  }

  if (payload.applyThemeToAll) {
    for (const page of pages.value) {
      const root = getPageRootContainer(page);
      if (!root) continue;
      if (themeCopy) root.theme = deepCloneValue(themeCopy);
      if (backgroundCopy && backgroundCopy !== 'transparent') {
        root.backgroundColor = backgroundCopy;
      }
      touchedPageIds.add(page.id);
    }
  }

  // 页眉页脚是文档级共享配置：同步文档 pageChrome，并在启用时为所有页保留安全上下内边距
  pageChrome.value = { ...chrome };
  if (chrome.showHeader || chrome.showFooter) {
    for (const page of pages.value) {
      const root = getPageRootContainer(page);
      if (!root) continue;
      if (chrome.showHeader) {
        root.padding.top = Math.max(root.padding?.top ?? 0, 48);
      }
      if (chrome.showFooter) {
        root.padding.bottom = Math.max(root.padding?.bottom ?? 0, 48);
      }
      touchedPageIds.add(page.id);
    }
  }

  for (const page of pages.value) {
    if (!touchedPageIds.has(page.id)) continue;
    const root = getPageRootContainer(page);
    if (root) {
      normalizeContainerHeight(root);
      page.containerConfig = deepCloneValue(root);
    }
  }

  applyAutoHeightExpansions();
  scheduleCitationSync();
  nextTick(() => {
    updateCanvasMetrics();
    applyAutoHeightExpansions();
  });
  ElMessage.success('页面设置已应用');
}

/* ===== 分页辅助与跨页组件操作 ===== */
const paginationTargetResolution = computed(() =>
  resolveDirectFlowTarget(
    selectedComponentId.value,
    activeRootContainer.value,
    components.value,
  ),
);

const canPaginateAfterSelected = computed(
  () =>
    !isCoverActive.value &&
    isActiveFlowRoot.value &&
    Boolean(paginationTargetResolution.value.target) &&
    paginationTargetResolution.value.hasNextFlowSibling,
);

const paginateButtonTip = computed(() => {
  if (isCoverActive.value) return '封面图为独立单区域，不支持分页操作';
  if (!isActiveFlowRoot.value) return '仅流式（flow）根容器支持此分页操作';
  if (!paginationTargetResolution.value.target) {
    return paginationTargetResolution.value.reason || '请先选中流式子组件';
  }
  if (!paginationTargetResolution.value.hasNextFlowSibling) {
    return '当前组件之后没有其他流式子组件';
  }
  return '把当前组件之后的所有直接流内子组件迁移到新页';
});

const canAutoSplitCurrentPage = computed(() => {
  if (isCoverActive.value) return false;
  const root = activeRootContainer.value;
  if (!root || root.layoutMode !== 'flow') return false;
  return getDirectFlowChildren(root, components.value).length >= 2;
});

function handlePaginateAfterSelected(): void {
  if (isCoverActive.value) {
    ElMessage.warning('封面图不支持分页');
    return;
  }
  if (!canPaginateAfterSelected.value) {
    ElMessage.warning(paginateButtonTip.value);
    return;
  }
  const result = paginateAfterComponent({
    page: activePage.value,
    selectedComponentId: selectedComponentId.value,
  });
  if (!result.ok) {
    ElMessage.warning(result.reason);
    return;
  }

  pushHistorySnapshot();
  const index = activePageIndex.value;
  const nextPages = pages.value.slice();
  nextPages.splice(index, 1, result.updatedPage, result.newPage);
  pages.value = nextPages;
  performPageSwitch(result.newPage.id, { force: true });
  applyAutoHeightExpansions();
  scheduleCitationSync();

  let message = `已在当前组件后分页，移动 ${result.movedRootCount} 个流式模块到新页`;
  if (result.keptAbsoluteCount > 0) {
    message += `；已保留 ${result.keptAbsoluteCount} 个局部悬浮组件在原页`;
  }
  ElMessage.success(message);
}

function collectActiveFlowChildMeasurements(rootId: string, root: ContainerProps): FlowChildRectMeasurement[] {
  const canvas = canvasRef.value;
  const flowChildren = getDirectFlowChildren(root, components.value);
  if (!canvas) return [];

  const flowIds = new Set(flowChildren.map((item) => item.id));
  let orderedIds = flowChildren.map((item) => item.id);
  const rootWrapper = canvas.querySelector<HTMLElement>(
    `[data-component-id="${escapeSelectorValue(rootId)}"]`,
  );
  const flowContentEl = rootWrapper?.querySelector<HTMLElement>('.flow-content');
  if (flowContentEl) {
    const domIds = Array.from(flowContentEl.children)
      .map((el) => el.getAttribute('data-component-id') ?? '')
      .filter((id) => flowIds.has(id));
    if (domIds.length === flowChildren.length) {
      orderedIds = domIds;
    }
  }

  return orderedIds.map((id) => {
    const el = canvas.querySelector<HTMLElement>(
      `[data-component-id="${escapeSelectorValue(id)}"]`,
    );
    if (el) {
      const rect = el.getBoundingClientRect();
      return { id, top: rect.top, bottom: rect.bottom };
    }
    const fallback = flowChildren.find((item) => item.id === id);
    const top = fallback?.y ?? 0;
    const height = fallback ? getComponentLayoutHeight(fallback) : 100;
    return { id, top, bottom: top + height };
  });
}

function handleAutoSplitCurrentPage(): void {
  if (isCoverActive.value) {
    ElMessage.warning('封面图不支持按纸高拆分');
    return;
  }
  const root = activeRootContainer.value;
  if (!root || root.layoutMode !== 'flow') {
    ElMessage.warning('仅流式（flow）根容器支持按纸高自动拆分');
    return;
  }
  if (getDirectFlowChildren(root, components.value).length < 2) {
    ElMessage.warning('流式直接子组件不足 2 个，无法自动拆分本页');
    return;
  }
  if (!canvasRef.value) {
    ElMessage.warning('画布尚未渲染完成，请稍后重试');
    return;
  }

  const paper = resolvePaperDimensions(
    activePage.value.paperPreset,
    activePage.value.orientation,
    {
      width: containerConfig.value?.width,
      minHeight: containerConfig.value?.minHeight,
    },
  );
  const paperMinHeight = paper.minHeight || containerConfig.value?.minHeight || 1123;
  const usableHeight = Math.max(
    100,
    paperMinHeight - (root.padding?.top ?? 0) - (root.padding?.bottom ?? 0),
  );
  const measurements = collectActiveFlowChildMeasurements(root.id, root);

  const result = splitPageByMeasuredGroups({
    page: activePage.value,
    measurements,
    usableHeight,
  });
  if (!result.ok) {
    if (result.code === 'no-split') {
      ElMessage.info(result.reason);
    } else {
      ElMessage.warning(result.reason);
    }
    return;
  }

  const currentIndex = activePageIndex.value;
  pushHistorySnapshot();
  const nextPages = pages.value.slice();
  nextPages.splice(currentIndex, 1, ...result.pages);
  pages.value = nextPages;
  performPageSwitch(result.pages[0].id, { force: true });
  applyAutoHeightExpansions();
  scheduleCitationSync();

  let message = `已按纸高将本页拆分为 ${result.pages.length} 页`;
  if (result.oversizedCount > 0) {
    message += `，其中 ${result.oversizedCount} 个超高组件各自独占一页`;
  }
  if (result.keptAbsoluteCount > 0) {
    message += `；已保留 ${result.keptAbsoluteCount} 个局部悬浮组件在原页`;
  }
  ElMessage.success(message);
}

/** 按纸高估算拆分全部超页流式页（纯数据估算，一步撤销，保留原 DOM 实测入口） */
function handleAutoSplitAllOverflowPages(): void {
  const prevActivePageId = activePageId.value;
  const result = paginatePagesByPaperHeight(pages.value, { chrome: pageChrome.value });
  if (result.splitSourcePages === 0 || result.pageCount === result.originalPageCount) {
    ElMessage.info('所有流式页面均在纸高可用范围内（或无需拆分），未新增页面');
    return;
  }

  pushHistorySnapshot();
  pages.value = result.pages;
  const nextActiveId =
    cover.value && cover.value.id === prevActivePageId
      ? cover.value.id
      : result.pages.some((page) => page.id === prevActivePageId)
        ? prevActivePageId
        : result.pages[0].id;
  performPageSwitch(nextActiveId, { force: true });
  applyAutoHeightExpansions();
  scheduleCitationSync();

  let message = `已按纸高估算将 ${result.splitSourcePages} 个超页源页拆分，总页数 ${result.originalPageCount} → ${result.pageCount} 页`;
  if (result.oversizedCount > 0) {
    message += `；${result.oversizedCount} 个超大组件各自独占一页`;
  }
  if (result.keptAbsoluteCount > 0) {
    message += `；${result.keptAbsoluteCount} 个局部悬浮组件保留在原第 1 页`;
  }
  ElMessage.success(message);
}

const crossPageTargetId = ref('');

watch(activePageId, () => {
  crossPageTargetId.value = '';
});

const crossPageTargetOptions = computed(() => {
  const bodyOptions = pages.value
    .map((page, index) => ({ page, index }))
    .filter((entry) => entry.page.id !== activePageId.value)
    .map((entry) => ({
      value: entry.page.id,
      label: `第 ${entry.index + 1} 页 · ${entry.page.title || '未命名页面'}`,
    }));
  if (cover.value && cover.value.id !== activePageId.value) {
    return [{ value: cover.value.id, label: '封面图' }, ...bodyOptions];
  }
  return bodyOptions;
});

const crossPageBlockReason = computed(() => {
  const selected = selectedComponent.value;
  if (!selected || !selectedComponentId.value) {
    return '选中非根组件后，可移动或复制到其他页面或封面图';
  }
  const inCurrentPageList = components.value.some((item) => item.id === selectedComponentId.value);
  if (!inCurrentPageList) {
    return '嵌入组件（富文本内嵌或对照板内嵌图表）不支持跨页移动 / 复制，请移动/复制宿主组件整体';
  }
  const root = activeRootContainer.value;
  if (
    (root && selected.id === root.id) ||
    (containerConfig.value && selected.id === containerConfig.value.id)
  ) {
    return '页面根容器请使用页签菜单（如「复制当前页」）管理';
  }
  return '';
});

const canCrossPageSelected = computed(
  () => crossPageBlockReason.value === '' && Boolean(selectedComponentId.value),
);

function findTargetPageById(targetId: string): { page: ArticlePage } | null {
  if (!targetId || targetId === activePageId.value) return null;
  if (cover.value?.id === targetId) return { page: cover.value };
  const target = pages.value.find((page) => page.id === targetId);
  return target ? { page: target } : null;
}

function replaceEditorPage(updated: ArticlePage): void {
  if (cover.value?.id === updated.id) {
    cover.value = updated;
    return;
  }
  const index = pages.value.findIndex((page) => page.id === updated.id);
  if (index < 0) return;
  const nextPages = pages.value.slice();
  nextPages[index] = updated;
  pages.value = nextPages;
}

function getEditorPageLabel(page: ArticlePage): string {
  if (cover.value?.id === page.id) return '封面图';
  const index = pages.value.findIndex((item) => item.id === page.id);
  return index >= 0 ? `第 ${index + 1} 页` : '目标页';
}

function handleMoveSelectedToPage(): void {
  const targetEntry = findTargetPageById(crossPageTargetId.value);
  if (!canCrossPageSelected.value || !targetEntry) {
    ElMessage.warning('请选择要移动到的目标页面');
    return;
  }
  const result = moveComponentSubtreeToPage({
    sourcePage: activePage.value,
    targetPage: targetEntry.page,
    componentId: selectedComponentId.value,
  });
  if (!result.ok) {
    ElMessage.warning(result.reason);
    return;
  }

  const movedId = selectedComponentId.value;
  pushHistorySnapshot();
  replaceEditorPage(result.sourcePage);
  replaceEditorPage(result.targetPage);
  crossPageTargetId.value = '';
  performPageSwitch(result.targetPage.id, { force: true });
  selectedComponentId.value = movedId;
  applyAutoHeightExpansions();
  scheduleCitationSync();

  void (async () => {
    await nextTick();
    await waitForDoubleRaf();
    const wrapper = canvasRef.value?.querySelector<HTMLElement>(
      `[data-component-id="${escapeSelectorValue(movedId)}"]`,
    );
    wrapper?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  })();

  ElMessage.success(`已移动到${getEditorPageLabel(result.targetPage)}`);
}

function handleCopySelectedToPage(): void {
  const targetEntry = findTargetPageById(crossPageTargetId.value);
  if (!canCrossPageSelected.value || !targetEntry) {
    ElMessage.warning('请选择要复制到的目标页面');
    return;
  }
  const result = copyComponentSubtreeToPage({
    sourcePage: activePage.value,
    targetPage: targetEntry.page,
    componentId: selectedComponentId.value,
  });
  if (!result.ok) {
    ElMessage.warning(result.reason);
    return;
  }

  pushHistorySnapshot();
  replaceEditorPage(result.targetPage);
  scheduleCitationSync();
  ElMessage.success(`已复制到${getEditorPageLabel(result.targetPage)}`);
}

/* ===== P2-6 自动保存（右上角勾选开启，默认不勾选，默认间隔 10 秒） ===== */
const autoSaveEnabled = ref(false);
const autoSaveSeconds = ref(10);
const lastAutoSaveTime = ref('');
const autoSaveError = ref(false);
const autoSaveErrorText = ref('');
let autoSaveTimer: ReturnType<typeof setInterval> | null = null;

const autoSaveStatusText = computed(() => {
  if (!autoSaveEnabled.value) return '';
  if (autoSaveError.value) return autoSaveErrorText.value || '自动保存失败';
  return lastAutoSaveTime.value ? `已存 ${lastAutoSaveTime.value}` : '自动保存中';
});

function performAutoSave(): void {
  if (!autoSaveEnabled.value) return;
  if (!articleTitle.value.trim()) {
    autoSaveError.value = true;
    autoSaveErrorText.value = '标题为空未保存';
    return;
  }
  try {
    buildAndPersistArticle();
    autoSaveError.value = false;
    autoSaveErrorText.value = '';
    lastAutoSaveTime.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  } catch (error) {
    autoSaveError.value = true;
    autoSaveErrorText.value =
      error instanceof StorageQuotaError ? '存储空间不足' : '自动保存失败';
  }
}

function restartAutoSaveTimer(): void {
  if (autoSaveTimer !== null) {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
  }
  if (!autoSaveEnabled.value) {
    return;
  }
  const seconds = Math.min(3600, Math.max(5, Number(autoSaveSeconds.value) || 10));
  autoSaveTimer = setInterval(() => {
    if (!document.hidden) {
      performAutoSave();
    }
  }, seconds * 1000);
}

watch([autoSaveEnabled, autoSaveSeconds], () => {
  if (autoSaveEnabled.value && (Number(autoSaveSeconds.value) < 5 || !autoSaveSeconds.value)) {
    autoSaveSeconds.value = 10;
  }
  restartAutoSaveTimer();
});

onBeforeUnmount(() => {
  if (autoSaveTimer !== null) {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
  }
});
</script>

<template>
  <div ref="articleRootRef" class="article-editor" @click.capture="handleRootCaptureClick">
    <header class="editor-header">
      <div class="header-brand" title="返回文章列表" @click="handleGoHome">
        <span class="brand-logo">N</span>
        <div class="brand-text">
          <span class="brand-title">NextDocCreator</span>
          <span class="brand-subtitle">下一代文档创作系统</span>
        </div>
      </div>
      <div class="header-center">
        <el-input
          v-model="articleTitle"
          class="title-input"
          size="small"
          placeholder="请输入文档标题"
          clearable
        />
        <div
          v-if="headerHintText"
          class="header-hint"
          :class="{ 'is-review-comment': isReviewCommentHint }"
          :title="headerHintText"
        >
          {{ headerHintText }}
        </div>
      </div>
      <div class="header-actions">
        <div class="undo-redo-group" title="撤销/重做（快捷键 Ctrl+Z / Ctrl+Shift+Z）">
          <el-button
            class="undo-btn"
            size="small"
            :icon="RefreshLeft"
            :disabled="!canUndo"
            title="撤销 (Ctrl+Z)"
            aria-label="撤销"
            @click="handleUndo"
          />
          <el-button
            class="redo-btn"
            size="small"
            :icon="RefreshRight"
            :disabled="!canRedo"
            title="重做 (Ctrl+Shift+Z)"
            aria-label="重做"
            @click="handleRedo"
          />
        </div>
        <div class="autosave-control" title="勾选后按设定秒数间隔自动保存全部页面；默认不勾选">
          <el-checkbox v-model="autoSaveEnabled" size="small" class="autosave-checkbox">
            自动保存
          </el-checkbox>
          <span class="autosave-unit-label">每</span>
          <el-input-number
            v-model="autoSaveSeconds"
            size="small"
            :min="5"
            :max="3600"
            :step="5"
            :controls="false"
            class="autosave-seconds-input"
            aria-label="自动保存间隔秒数"
          />
          <span class="autosave-unit-label">秒</span>
          <span
            v-if="autoSaveEnabled"
            class="autosave-status"
            :class="{ 'is-error': autoSaveError }"
            :title="
              autoSaveError
                ? autoSaveErrorText
                : lastAutoSaveTime
                  ? `上次自动保存时间：${lastAutoSaveTime}`
                  : '已开启自动保存'
            "
          >
            {{ autoSaveStatusText }}
          </span>
        </div>

        <el-tooltip :content="statusTagTitle" placement="bottom">
          <el-tag
            class="article-status-tag"
            :type="statusMeta.tagType"
            size="small"
            effect="light"
            data-testid="editor-status-tag"
          >
            {{ statusMeta.label }}
          </el-tag>
        </el-tooltip>

        <el-button
          v-if="articleStatus === ArticleStatus.Draft"
          size="small"
          class="workflow-action-btn"
          @click="handleWorkflowAction('submit')"
        >
          提交审核
        </el-button>
        <div v-else-if="articleStatus === ArticleStatus.PendingReview" class="workflow-split-group">
          <el-button size="small" class="workflow-action-btn" @click="handleWorkflowAction('publish')">
            通过并发布
          </el-button>
          <el-dropdown
            trigger="click"
            placement="bottom-end"
            @command="(cmd: string) => handleWorkflowAction(cmd as WorkflowAction)"
          >
            <el-button
              size="small"
              class="workflow-dropdown-trigger"
              aria-label="更多审核操作"
              title="更多审核操作"
            >
              <el-icon><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="reject">驳回为草稿</el-dropdown-item>
                <el-dropdown-item command="withdraw-review">撤回送审</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
        <el-dropdown
          v-else-if="articleStatus === ArticleStatus.Published"
          trigger="click"
          placement="bottom-end"
          @command="(cmd: string) => handleWorkflowAction(cmd as WorkflowAction)"
        >
          <el-button size="small" class="workflow-action-btn">
            已发布操作<el-icon class="el-icon--right"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="unpublish">撤回发布</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button
          class="ai-import-button"
          size="small"
          :icon="MagicStick"
          data-testid="editor-ai-import-btn"
          title="AI 创作 / 导入"
          @click="openAiDialog"
        >
          AI 创作
        </el-button>

        <el-dropdown trigger="click" placement="bottom-end" @command="handleMoreMenuCommand">
          <el-button
            size="small"
            class="more-menu-button"
            aria-label="更多操作"
            title="更多操作（导出 JSON 等）"
          >
            <el-icon><MoreFilled /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="export-json">导出 JSON 备份</el-dropdown-item>
              <el-dropdown-item command="ai-import">AI 创作 / 导入 JSON</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button class="preview-button" size="small" :icon="View" @click="handlePreview">预览</el-button>
        <el-button class="save-button" size="small" type="primary" :icon="Check" @click="handleSave">
          保存
        </el-button>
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

          <div v-if="isLibraryCategory" class="library-search">
            <el-input
              v-model="libraryKeyword"
              size="small"
              clearable
              placeholder="搜索组件名称"
            />
          </div>

          <div v-if="isLibraryCategory && activeComponentLibrary.length > 0" class="component-grid">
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

          <div v-else-if="isLibraryCategory" class="library-empty">
            未找到匹配组件，请尝试其他关键词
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
        <PageTabStrip
          :pages="pages"
          :cover="cover"
          :active-page-id="activePageId"
          @select="switchActivePage"
          @add="addPage"
          @create-cover="handleCreateCover"
          @remove-cover="handleDeleteCover"
          @rename="renamePage"
          @duplicate="duplicatePage"
          @move="movePage"
          @remove="deletePage"
          @settings="openPageSettings"
        />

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
              :class="{ 'has-flow-root': hasFlowRoot, 'is-cover-canvas': isCoverActive }"
              :data-testid="isCoverActive ? 'cover-canvas' : 'page-canvas'"
              :style="{
                '--flow-drag-dx': `${flowDragDelta.dx}px`,
                '--flow-drag-dy': `${flowDragDelta.dy}px`,
                width: `${activePaperWidth}px`,
                minWidth: `${activePaperWidth}px`,
                minHeight: `${activePaperMinHeight}px`,
                height: 'auto',
                boxSizing: 'border-box',
                backgroundColor: activePaperBackground,
              } as Record<string, string>"
              @dragover.prevent
              @drop="onDrop"
              @mousedown.self="clearGuideSelection"
            >
              <div v-if="!isCoverActive && pageChrome.showHeader" class="canvas-page-header export-hide">
                {{ pageHeaderPreviewText }}
              </div>
              <div v-if="!isCoverActive && pageChrome.showFooter" class="canvas-page-footer export-hide">
                <span v-if="pageChrome.showPageNumber">
                  第 {{ activePageIndex + 1 }} / {{ pages.length }} 页
                </span>
              </div>

              <div
                class="paper-height-guide export-hide"
                :class="{ 'is-overflow': flowOverflowPx > 0 || absoluteOverflowCount > 0 }"
                :style="{ top: `${paperGuideTopPx}px` }"
              >
                <div class="paper-height-label">
                  <span>
                    <template v-if="isCoverActive">
                      {{ activePaperWidth }} × {{ paperBaseMinHeight }}px
                      <template v-if="flowOverflowPx > 0 || absoluteOverflowCount > 0">
                        · 内容超出封面边界
                      </template>
                    </template>
                    <template v-else-if="flowOverflowPx > 0 && isActiveFlowRoot">
                      内容超出纸面约 {{ flowOverflowPx }} px，预览将加高本页
                    </template>
                    <template v-else>纸面高度 {{ paperBaseMinHeight }}px</template>
                    <template v-if="!isCoverActive && absoluteOverflowCount > 0">
                      · {{ absoluteOverflowCount }} 个组件超出纸高
                    </template>
                  </span>
                  <button
                    v-if="!isCoverActive && flowOverflowPx > 0 && isActiveFlowRoot"
                    type="button"
                    class="paper-split-btn"
                    @mousedown.stop
                    @click.stop="handleAutoSplitCurrentPage"
                  >
                    自动按纸高拆分
                  </button>
                </div>
              </div>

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
                :all-components="documentComponents"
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

        <div class="page-tools-card export-hide">
          <div class="page-tools-head">
            <span class="page-tools-title">页面工具</span>
            <span class="page-tools-sub">{{ activePageIndicatorText }}</span>
          </div>

          <div v-if="isCoverActive" class="cover-tools-summary">
            <div class="cover-tools-size">{{ activePaperWidth }} × {{ paperBaseMinHeight }} px</div>
            <div class="cover-tools-desc">独立封面编辑区，与正文 pages 分开保存</div>
            <el-button size="small" class="cover-settings-btn" @click="openPageSettings()">
              调整封面尺寸
            </el-button>
          </div>

          <template v-if="!isCoverActive">
          <div class="page-tools-section-title">分页辅助</div>
          <el-tooltip :content="paginateButtonTip" placement="top" :show-after="200">
            <span class="tool-btn-wrap">
              <el-button
                size="small"
                class="pagination-after-btn"
                :disabled="!canPaginateAfterSelected"
                @click="handlePaginateAfterSelected"
              >
                在当前组件后分页
              </el-button>
            </span>
          </el-tooltip>
          <el-button
            size="small"
            class="auto-split-page-btn"
            :disabled="!canAutoSplitCurrentPage"
            title="按纸高实测位置将流式子组件整组分配到多页"
            @click="handleAutoSplitCurrentPage"
          >
            按纸高自动拆分本页
          </el-button>
          <el-button
            size="small"
            class="auto-split-all-pages-btn"
            title="按纸张估算高度将全部超页纵向流式页整组件拆分（保留业务组件 ID，一步可撤销）"
            @click="handleAutoSplitAllOverflowPages"
          >
            按纸高拆分全部超页（估算）
          </el-button>
          </template>

          <div class="page-tools-section-title">跨页移动 / 复制</div>
          <template v-if="canCrossPageSelected">
            <el-select
              v-model="crossPageTargetId"
              size="small"
              placeholder="选择目标页面"
              class="cross-page-select"
            >
              <el-option
                v-for="option in crossPageTargetOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <div class="cross-page-actions">
              <el-button
                size="small"
                class="cross-page-move-btn"
                :disabled="!crossPageTargetId"
                @click="handleMoveSelectedToPage"
              >
                移动到此页
              </el-button>
              <el-button
                size="small"
                class="cross-page-copy-btn"
                :disabled="!crossPageTargetId"
                @click="handleCopySelectedToPage"
              >
                复制到此页
              </el-button>
            </div>
          </template>
          <div v-else class="cross-page-hint">{{ crossPageBlockReason }}</div>
        </div>

        <PropertyPanel
          class="property-panel-host"
          :component="selectedComponent ?? null"
          :table-selection="tableSelection"
          :all-components="documentComponents"
          @update="handleComponentUpdate"
          @reorder="reorderFlowChild"
          @convert-layout="convertContainerLayout"
          @append-flow-preset="appendFlowPreset"
        />
      </aside>
    </div>

    <!-- 流内拖拽重排插入指示线 -->
    <div
      v-if="flowInsertLine"
      class="flow-insert-indicator export-hide"
      :style="{
        left: `${flowInsertLine.left}px`,
        top: `${flowInsertLine.top}px`,
        width: `${flowInsertLine.width}px`,
        height: `${flowInsertLine.height}px`,
      }"
    />

    <PageSettingsDialog
      v-model="pageSettingsVisible"
      :page="settingsTargetPage"
      :total-pages="pages.length"
      :chrome="pageChrome"
      :is-cover="settingsPageIsCover"
      @apply="handleApplyPageSettings"
    />

    <AiCreateImportDialog
      v-model="aiDialogVisible"
      in-editor
      :current-article="aiCurrentArticle"
      @imported="handleAiImported"
      @applied-to-canvas="handleAppliedToCanvas"
    />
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
  gap: 10px;
  height: 56px;
  padding: 0 14px;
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
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 120px;
  gap: 2px;
}

.title-input {
  max-width: 460px;
  width: 100%;
  min-width: 120px;
}

.header-hint {
  max-width: min(560px, 100%);
  overflow: hidden;
  font-size: 11px;
  line-height: 14px;
  color: #64748b;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.header-hint.is-review-comment {
  color: #b45309;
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
  gap: 6px;
}

.undo-redo-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.undo-redo-group :deep(.el-button) {
  width: 32px;
  height: 32px;
  padding: 0;
  margin: 0;
}

.autosave-control {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 4px 10px;
  font-size: 12px;
  color: #4b5563;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  height: 36px;
  box-sizing: border-box;
}

.autosave-control :deep(.el-checkbox) {
  margin-right: 4px;
  height: auto;
}

.autosave-control :deep(.el-checkbox__label) {
  font-size: 12px;
  padding-left: 5px;
}

.autosave-unit-label {
  color: #6b7280;
  white-space: nowrap;
}

.autosave-seconds-input {
  width: 48px;
}

.autosave-seconds-input :deep(.el-input__inner) {
  text-align: center;
  padding: 0 4px;
}

.autosave-status {
  margin-left: 6px;
  padding-left: 6px;
  border-left: 1px solid #e2e8f0;
  color: #15803d;
  font-size: 11px;
  white-space: nowrap;
}

.autosave-status.is-error {
  color: #dc2626;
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

.article-status-tag {
  flex-shrink: 0;
  margin: 0 2px;
}

.workflow-action-btn {
  white-space: nowrap;
}

.workflow-split-group {
  display: inline-flex;
  align-items: center;
}

.workflow-split-group :deep(.el-button) {
  margin-left: 0;
}

.workflow-split-group .workflow-action-btn {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.workflow-dropdown-trigger {
  width: 28px;
  min-width: 28px;
  padding: 0 !important;
  margin-left: -1px !important;
  border-top-left-radius: 0 !important;
  border-bottom-left-radius: 0 !important;
}

.ai-import-button {
  white-space: nowrap;
}

.more-menu-button {
  width: 32px;
  min-width: 32px;
  padding: 0 !important;
}

@media (max-width: 1360px) {
  .brand-text {
    display: none;
  }

  .autosave-unit-label {
    display: none;
  }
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

.library-search {
  flex-shrink: 0;
  margin-bottom: 8px;
}

.library-empty {
  padding: 28px 8px;
  font-size: 12px;
  line-height: 1.6;
  color: #a3abbd;
  text-align: center;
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
  padding: 25px 12px;
  overflow: auto;
  background-color: #f6f8fc;
  background-image: radial-gradient(#dfe7f7 1px, transparent 1px);
  background-size: 16px 16px;
  box-sizing: border-box;
}

.canvas {
  position: relative;
  height: 100%;
  margin: 0 auto;
  min-height: 400px;
  padding: 16px 0;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 14px rgba(31, 42, 68, 0.08);
  box-sizing: border-box;
}

.canvas.has-flow-root {
  height: auto;
  min-height: 100%;
}

.canvas.is-cover-canvas {
  min-height: 540px;
  padding: 0;
  border-radius: 4px;
}

.canvas.is-cover-canvas .canvas-empty {
  min-height: 540px;
  padding: 0 12px;
  font-size: 12px;
  text-align: center;
}

.flow-insert-indicator {
  position: fixed;
  z-index: 30000;
  pointer-events: none;
  background-color: #2f6bff;
  border-radius: 2px;
  box-shadow: 0 0 0 2px rgba(47, 107, 255, 0.2);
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
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-width: 0;
  min-height: 0;
  padding: 12px 14px 10px;
  overflow: hidden;
  background-color: #fff;
  box-sizing: border-box;
}

.panel-title {
  flex-shrink: 0;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.property-panel-host {
  flex: 1;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
  box-sizing: border-box;
}

.page-tools-card {
  flex-shrink: 0;
  margin-bottom: 10px;
  padding: 8px 10px;
  background-color: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-sizing: border-box;
}

.page-tools-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.page-tools-title {
  font-size: 12px;
  font-weight: 600;
  color: #1f2937;
}

.page-tools-sub {
  font-size: 11px;
  color: #6b7280;
}

.page-tools-section-title {
  margin: 6px 0 5px;
  font-size: 11px;
  color: #6b7280;
}

.cover-tools-summary {
  margin: 8px 0 10px;
  padding: 8px;
  background: #eef4ff;
  border-radius: 6px;
}

.cover-tools-size {
  font-size: 14px;
  font-weight: 600;
  color: #2f6bff;
}

.cover-tools-desc {
  margin: 4px 0 8px;
  font-size: 11px;
  line-height: 1.4;
  color: #64748b;
}

.tool-btn-wrap {
  display: block;
  width: 100%;
}

.page-tools-card :deep(.el-button) {
  width: 100%;
  margin-left: 0;
  border-radius: 6px;
}

.pagination-after-btn,
.auto-split-page-btn {
  margin-bottom: 4px !important;
}

.cross-page-select {
  width: 100%;
  margin-bottom: 6px;
}

.cross-page-actions {
  display: flex;
  gap: 6px;
}

.cross-page-actions :deep(.el-button) {
  flex: 1;
  width: auto;
}

.cross-page-hint {
  font-size: 11px;
  line-height: 1.45;
  color: #9099ad;
}

.canvas-page-header {
  position: absolute;
  top: 14px;
  right: 56px;
  left: 56px;
  z-index: 10;
  display: flex;
  align-items: center;
  height: 26px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(71, 85, 105, 0.8);
  white-space: nowrap;
  text-overflow: ellipsis;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  pointer-events: none;
}

.canvas-page-footer {
  position: absolute;
  right: 56px;
  bottom: 10px;
  left: 56px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 24px;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(71, 85, 105, 0.8);
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  pointer-events: none;
}

.paper-height-guide {
  position: absolute;
  right: 0;
  left: 0;
  z-index: 15000;
  border-top: 1px dashed rgba(245, 158, 11, 0.9);
  pointer-events: none;
}

.paper-height-label {
  position: absolute;
  top: -26px;
  right: 24px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 48px);
  padding: 2px 8px;
  font-size: 11px;
  line-height: 18px;
  color: #92400e;
  white-space: nowrap;
  background: rgba(255, 251, 235, 0.94);
  border: 1px solid #fcd34d;
  border-radius: 4px;
  pointer-events: none;
  box-sizing: border-box;
}

.paper-split-btn {
  flex-shrink: 0;
  height: 20px;
  padding: 0 7px;
  font-family: inherit;
  font-size: 11px;
  line-height: 18px;
  color: #fff;
  cursor: pointer;
  background-color: #d97706;
  border: none;
  border-radius: 3px;
  pointer-events: auto;
}

.paper-split-btn:hover {
  background-color: #b45309;
}
</style>
