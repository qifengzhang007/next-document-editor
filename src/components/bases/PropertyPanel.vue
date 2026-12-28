<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue';
import { v4 as uuidv4 } from 'uuid';
import { ElMessage } from 'element-plus';
import MediaUrlPicker from './MediaUrlPicker.vue';
import QuadrantBubbleChartFields from '../editor/QuadrantBubbleChartFields.vue';
import GanttChartFields from '../editor/GanttChartFields.vue';
import SankeyChartFields from '../editor/SankeyChartFields.vue';
import {
  ComponentType,
  DEFAULT_CONTAINER_THEME,
  DEFAULT_ORG_LEVEL_COLORS,
  DEFAULT_TABLE_BODY_ROW_HEIGHT,
  DEFAULT_TIMELINE_LOGO_BORDER_RADIUS,
  DEFAULT_TIMELINE_LOGO_HEIGHT,
  DEFAULT_TIMELINE_LOGO_WIDTH,
  DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS,
  DEFAULT_TIMELINE_MEDIA_HEIGHT,
  DEFAULT_TIMELINE_MEDIA_WIDTH,
  MAX_COMPARISON_COLUMNS,
  RELATION_GRAPH_TYPES,
  CHART_PROPS_COMPONENT_TYPES,
  createDefaultChatDialogProps,
  createDefaultEventOpinionGraphProps,
  createDefaultFamilyTreeProps,
  createDefaultHandDrawnRelationGraphProps,
  createDefaultHorizontalHierarchyProps,
  createDefaultMindMapProps,
  createDefaultOrgRelationGraphProps,
  createDefaultPersonMultiRelationProps,
  createDefaultPersonRelationGraphProps,
  createDefaultProfileGroupGraphProps,
  createDefaultTreeRelationProps,
} from '../../types/article';
import type {
  AccordionProps,
  AudioProps,
  BaseComponentProps,
  BoxSpacing,
  CalloutProps,
  ChatDialogMessage,
  ChatDialogProps,
  ChartProps,
  CodeBlockProps,
  CoverProps,
  ImageGalleryProps,
  ComparisonBoardProps,
  ComponentProps,
  ConnectionLineProps,
  ContainerProps,
  ContainerThemeTokens,
  GanttChartProps,
  QuadrantBubbleChartProps,
  SankeyChartProps,
  ThemeColorKey,
  ProfileCardProps,
  ProfileFieldItem,
  SectionHeadingProps,
  SourceItem,
  SourceListProps,
  SourceType,
  TocProps,
  VerificationStatus,
  EventOpinionGraphProps,
  EventStreamProps,
  FamilyTreeProps,
  HandDrawnRelationGraphProps,
  HorizontalHierarchyProps,
  IconAggregationProps,
  ImageProps,
  MapRelationGraphProps,
  MapSourceType,
  MindMapProps,
  NoteItem,
  NoteListProps,
  OrgRelationGraphProps,
  PersonMultiRelationProps,
  PersonRelationGraphProps,
  ProfileGroupGraphProps,
  QRCodeProps,
  RelationGraphBaseProps,
  RelationGraphComponentProps,
  RelationGraphGroup,
  RelationGraphNode,
  RelationLineKind,
  RelationLineShape,
  RelationNodeShape,
  RichTextEmbedLayout,
  SocialPostMetrics,
  SocialPostCardProps,
  TableCell,
  TableColumn,
  TableProps,
  TableSelection,
  TextProps,
  TimelineMediaPosition,
  TimelineNode,
  TimelineNodeStatus,
  TimelineProps,
  TimelineTrack,
  StatGridProps,
  StatItem,
  QuoteCardProps,
  ComparisonColumn,
  TreeRelationProps,
  VideoProps,
} from '../../types/article';
import type { RelationNodeFieldRow, RelationNodeExtraBadge } from '../../types/article';
import {
  TIMELINE_SCENE_PRESETS,
  applyTimelineScenePreset,
} from '../../utils/timeline';
import type { TimelineScenePresetKey } from '../../utils/timeline';
import { ALL_THEME_PRESETS, withDefaultTypography } from '../../utils/themePresets';
import type { VisualStylePreset } from '../../utils/themePresets';
import {
  createBracketMindMapSample,
  createFactionPersonSample,
  createPortraitGroupSample,
  createRoyalLineageSample,
} from '../../utils/relationGraph';
import {
  BUILTIN_CHINA_MAP,
  createDefaultMapAnchor,
  createDefaultMapCard,
  createDefaultMapLine,
  createDefaultMapTextBlock,
  createMapRelationGraphSample,
} from '../../utils/mapRelationGraph';
import { AUTO_HEIGHT_COMPONENT_TYPES, collectOutlineHeadings, findContainerParent } from '../../utils/layout';
import { resolveStatTrend } from '../../utils/statGrid';
import { createDefaultPropsForComponentType } from '../../utils/articlePages';
import { sanitizeRichTextHtml } from '../../utils/articleValidation';
import { ARTICLE_DOCUMENT_PAGES_KEY } from '../../utils/articleContext';
import { collectDocumentAnchorMap } from '../../utils/anchors';
import {
  adjustSpansForColumnInsert,
  adjustSpansForColumnRemove,
  adjustSpansForRowInsert,
  adjustSpansForRowRemove,
  getTableSpanMatrix,
  mergeAdjacentSameColumnValues,
  mergeTableCellDirection,
  unmergeTableCell,
} from '../../utils/tableSpan';

const props = defineProps<{
  component: ComponentProps | null; // null 表示未选中
  tableSelection?: TableSelection | null; // 表格当前选中的表头或单元格
  allComponents?: ComponentProps[]; // 当前文章全部组件（用于判断父容器布局模式）
}>();

const emit = defineEmits<{
  update: [component: ComponentProps];
  reorder: [id: string, action: 'up' | 'down' | 'top' | 'bottom'];
  convertLayout: [containerId: string, mode: 'absolute' | 'flow'];
  appendFlowPreset: [containerId: string, preset: 'sectionHeading' | 'flowRow'];
}>();

/** 本地编辑副本（组件属性的深拷贝） */
const localComponent = ref<ComponentProps | null>(null);

/** 当前展开的折叠面板分组（手风琴模式，同一时间只展开一个分组），默认展开基础属性 */
const activeName = ref('base');

/** 四方向定义（外边距、内边距共用） */
const spacingDirections: Array<{ key: keyof BoxSpacing; label: string }> = [
  { key: 'top', label: '上' },
  { key: 'right', label: '右' },
  { key: 'bottom', label: '下' },
  { key: 'left', label: '左' },
];

/** 深拷贝组件属性（属性均为纯数据，使用 JSON 序列化） */
function cloneComponent(source: ComponentProps): ComponentProps {
  return JSON.parse(JSON.stringify(source)) as ComponentProps;
}

watch(
  () => props.component,
  (value) => {
    localComponent.value = value ? cloneComponent(value) : null;
  },
  { immediate: true, deep: true },
);

/** 组件类型 */
const componentType = computed(() => localComponent.value?.type);

/**
 * 各类型属性视图：ComponentProps 为联合类型，
 * 模板中按 type 分支展示，因此这里按分支做类型断言。
 */
const baseProps = computed(() => localComponent.value as BaseComponentProps);
const containerProps = computed(() => localComponent.value as ContainerProps);
const textProps = computed(() => localComponent.value as TextProps);
const imageProps = computed(() => localComponent.value as ImageProps);
const videoProps = computed(() => localComponent.value as VideoProps);
const timelineProps = computed(() => localComponent.value as TimelineProps);
const connectionLineProps = computed(() => localComponent.value as ConnectionLineProps);
const qrCodeProps = computed(() => localComponent.value as QRCodeProps);
const iconAggregationProps = computed(() => localComponent.value as IconAggregationProps);
const tableProps = computed(() => localComponent.value as TableProps);
const eventStreamProps = computed(() => localComponent.value as EventStreamProps);
const comparisonBoardProps = computed(() => localComponent.value as ComparisonBoardProps);
const socialPostCardProps = computed(() => localComponent.value as SocialPostCardProps);
const chatDialogProps = computed(() => localComponent.value as ChatDialogProps);
const profileCardProps = computed(() => localComponent.value as ProfileCardProps);
const sectionHeadingProps = computed(() => localComponent.value as SectionHeadingProps);
const tocProps = computed(() => localComponent.value as TocProps);
const sourceListProps = computed(() => localComponent.value as SourceListProps);
const noteListProps = computed(() => localComponent.value as NoteListProps);
const statGridProps = computed(() => localComponent.value as StatGridProps);
const quoteCardProps = computed(() => localComponent.value as QuoteCardProps);
const chartProps = computed(() => localComponent.value as ChartProps);
const quadrantBubbleChartProps = computed(() => localComponent.value as QuadrantBubbleChartProps);
const ganttChartProps = computed(() => localComponent.value as GanttChartProps);
const sankeyChartProps = computed(() => localComponent.value as SankeyChartProps);
const codeBlockProps = computed(() => localComponent.value as CodeBlockProps);
const calloutProps = computed(() => localComponent.value as CalloutProps);
const accordionProps = computed(() => localComponent.value as AccordionProps);
const imageGalleryProps = computed(() => localComponent.value as ImageGalleryProps);
const audioProps = computed(() => localComponent.value as AudioProps);
const coverProps = computed(() => localComponent.value as CoverProps);
const isChartComponent = computed(() =>
  Boolean(componentType.value && (CHART_PROPS_COMPONENT_TYPES as string[]).includes(componentType.value)),
);

/** 可选信源列表（供时间线节点 sourceId 下拉选择） */
const availableSourceOptions = computed<SourceItem[]>(() => {
  const result: SourceItem[] = [];
  const seen = new Set<string>();
  for (const comp of props.allComponents ?? []) {
    if (comp.type !== ComponentType.SourceList) continue;
    for (const item of (comp as SourceListProps).items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
  }
  return result;
});

/** 参与通用节点/连线编辑的关系图属性（地图组件数据模型不同，排除在外） */
type GenericRelationGraphProps = Exclude<RelationGraphComponentProps, MapRelationGraphProps>;

/** 关系图组件属性视图（6 个关系图组件共用节点/连线编辑；地图组件走独立「地图属性」分组） */
const relationGraphProps = computed<GenericRelationGraphProps | null>(() => {
  if (
    !localComponent.value ||
    localComponent.value.type === ComponentType.MapRelationGraph ||
    !RELATION_GRAPH_TYPES.includes(localComponent.value.type)
  ) {
    return null;
  }
  return localComponent.value as GenericRelationGraphProps;
});
const personRelationGraphProps = computed(() => localComponent.value as PersonRelationGraphProps);
const personMultiRelationProps = computed(() => localComponent.value as PersonMultiRelationProps);
const orgRelationGraphProps = computed(() => localComponent.value as OrgRelationGraphProps);
const horizontalHierarchyProps = computed(() => localComponent.value as HorizontalHierarchyProps);
const treeRelationProps = computed(() => localComponent.value as TreeRelationProps);
const handDrawnRelationGraphProps = computed(
  () => localComponent.value as HandDrawnRelationGraphProps,
);
const familyTreeProps = computed(() => localComponent.value as FamilyTreeProps);
const profileGroupGraphProps = computed(() => localComponent.value as ProfileGroupGraphProps);
const mindMapProps = computed(() => localComponent.value as MindMapProps);
const eventOpinionGraphProps = computed(() => localComponent.value as EventOpinionGraphProps);
const isRelationGraphComponent = computed(() => Boolean(relationGraphProps.value));
/** 地图组件属性视图（底图 + 锚点 + 图文卡片 + 锚点到卡片连线） */
const mapRelationGraphProps = computed<MapRelationGraphProps | null>(() =>
  componentType.value === ComponentType.MapRelationGraph
    ? (localComponent.value as MapRelationGraphProps)
    : null,
);
const isMapRelationGraphComponent = computed(() => Boolean(mapRelationGraphProps.value));
/** 树形/水平层次已支持富节点渲染，全部关系图组件均开放节点形态与多字段编辑 */
const supportsRichNodeFields = computed(() => true);
/** 仅人物关系类力导向/树形布局支持固定坐标 */
const supportsNodeCoordinates = computed(
  () =>
    componentType.value === ComponentType.PersonRelationGraph ||
    componentType.value === ComponentType.PersonMultiRelation,
);
/** 家族谱系图、人物分组档案图、思维导图、事件观点关系图由专用布局绘制连线，不使用连线形状覆盖 */
const supportsCustomLineShape = computed(
  () =>
    componentType.value !== ComponentType.FamilyTree &&
    componentType.value !== ComponentType.ProfileGroupGraph &&
    componentType.value !== ComponentType.MindMap &&
    componentType.value !== ComponentType.EventOpinionGraph,
);

/** 节点未单独设置宽高时，使用当前组件类型的默认尺寸 */
const defaultNodeWidth = computed(() => {
  switch (componentType.value) {
    case ComponentType.PersonRelationGraph:
      return 76;
    case ComponentType.PersonMultiRelation:
      return 72;
    case ComponentType.OrgRelationGraph:
      return orgRelationGraphProps.value.cardWidth || 180;
    case ComponentType.HorizontalHierarchy:
      return horizontalHierarchyProps.value.nodeWidth || 200;
    case ComponentType.TreeRelation:
      return treeRelationProps.value.nodeWidth || 150;
    case ComponentType.HandDrawnRelationGraph:
      return handDrawnRelationGraphProps.value.nodeWidth || 160;
    case ComponentType.FamilyTree:
      return familyTreeProps.value.nodeWidth || 150;
    case ComponentType.ProfileGroupGraph:
      return profileGroupGraphProps.value.nodeWidth || 200;
    case ComponentType.MindMap:
      return mindMapProps.value.nodeWidth || 170;
    case ComponentType.EventOpinionGraph:
      return eventOpinionGraphProps.value.nodeWidth || 200;
    default:
      return 80;
  }
});

const defaultNodeHeight = computed(() => {
  switch (componentType.value) {
    case ComponentType.PersonRelationGraph:
      return 76;
    case ComponentType.PersonMultiRelation:
      return 72;
    case ComponentType.OrgRelationGraph:
      return 86;
    case ComponentType.HorizontalHierarchy:
      return horizontalHierarchyProps.value.nodeHeight || 36;
    case ComponentType.TreeRelation:
      return treeRelationProps.value.nodeHeight || 40;
    case ComponentType.HandDrawnRelationGraph:
      return handDrawnRelationGraphProps.value.nodeHeight || 92;
    case ComponentType.FamilyTree:
      return familyTreeProps.value.nodeHeight || 96;
    case ComponentType.ProfileGroupGraph:
      return profileGroupGraphProps.value.nodeHeight || 150;
    case ComponentType.MindMap:
      return mindMapProps.value.nodeHeight || 56;
    case ComponentType.EventOpinionGraph:
      return eventOpinionGraphProps.value.nodeHeight || 104;
    default:
      return 40;
  }
});

/** 当前选中的表格单元格（未选中正文单元格时为 null） */
const selectedTableCell = computed<TableCell | null>(() => {
  if (componentType.value !== ComponentType.Table) {
    return null;
  }
  const selection = props.tableSelection;
  if (!selection || selection.kind !== 'cell') {
    return null;
  }
  const table = tableProps.value as TableProps | null;
  if (!table?.rows || !table.columns) return null;
  const anchor = getTableSpanMatrix(table.rows, table.columns.length).matrix[selection.rowIndex]?.[
    selection.columnIndex
  ];
  if (anchor) return anchor.cell;
  return table.rows[selection.rowIndex]?.cells?.[selection.columnIndex] ?? null;
});

const isTableCellSelected = computed(() => props.tableSelection?.kind === 'cell');

const currentMergeColumnIndex = computed(() => {
  const sel = props.tableSelection;
  const colCount = Math.max(1, tableProps.value?.columns?.length ?? 1);
  if (sel && (sel.kind === 'cell' || sel.kind === 'header')) {
    return Math.max(0, Math.min(sel.columnIndex, colCount - 1));
  }
  return 0;
});

/** 当前表格选中对象提示文字 */
const selectedTableLabel = computed(() => {
  if (componentType.value !== ComponentType.Table) {
    return '';
  }
  const selection = props.tableSelection;
  if (!selection) {
    return '未选中表头或单元格';
  }
  if (selection.kind === 'header') {
    return `已选中表头（第 ${selection.columnIndex + 1} 列）`;
  }
  return `已选中第 ${selection.rowIndex + 1} 行第 ${selection.columnIndex + 1} 列单元格`;
});

/** 富文本嵌入组件的混排布局配置（非嵌入组件为 null） */
const embedLayout = computed(() => baseProps.value?.richTextLayout ?? null);

/** 数值输入框清空时回退为 0 */
function toNumber(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 颜色选择器清空时回退为空字符串 */
function toText(value: string | null | undefined): string {
  return typeof value === 'string' ? value : '';
}

function toBoolean(value: boolean | string | number): boolean {
  return Boolean(value);
}

function toSliderNumber(value: number | number[]): number {
  return Array.isArray(value) ? toNumber(value[0]) : value;
}

/** 应用变更：深拷贝本地副本并通知父组件 */
function commit(mutator: (draft: ComponentProps) => void): void {
  if (!localComponent.value) {
    return;
  }
  const draft = cloneComponent(localComponent.value);
  mutator(draft);
  localComponent.value = draft;
  emit('update', cloneComponent(draft));
}

/** 更新基础属性（所有组件共有） */
function setBaseField<K extends keyof BaseComponentProps>(key: K, value: BaseComponentProps[K]): void {
  commit((draft) => {
    (draft as BaseComponentProps)[key] = value;
  });
}

/** 更新外边距、内边距 */
function setSpacingField(group: 'margin' | 'padding', direction: keyof BoxSpacing, value: number): void {
  commit((draft) => {
    (draft as BaseComponentProps)[group][direction] = value;
  });
}

/** 生成指定组件类型的属性更新函数 */
function createFieldSetter<T extends ComponentProps>() {
  return <K extends keyof T>(key: K, value: T[K]): void => {
    commit((draft) => {
      (draft as T)[key] = value;
    });
  };
}

const setContainerField = createFieldSetter<ContainerProps>();
const setTextField = createFieldSetter<TextProps>();
const setImageField = createFieldSetter<ImageProps>();
const setVideoField = createFieldSetter<VideoProps>();
const setTimelineField = createFieldSetter<TimelineProps>();
const setConnectionLineField = createFieldSetter<ConnectionLineProps>();
const setQRCodeField = createFieldSetter<QRCodeProps>();
const setIconAggregationField = createFieldSetter<IconAggregationProps>();

/** 图标聚合开启名称标签时同步切为自适应高度，避免固定小高度裁切标签 */
function handleIconShowLabelChange(value: boolean | string | number): void {
  const enabled = Boolean(value);
  commit((draft) => {
    const iconAgg = draft as IconAggregationProps;
    iconAgg.showLabel = enabled;
    if (enabled) {
      iconAgg.height = 0;
      iconAgg.autoHeight = 0;
    }
  });
}
const setTableField = createFieldSetter<TableProps>();
const setStatGridField = createFieldSetter<StatGridProps>();
const setQuoteCardField = createFieldSetter<QuoteCardProps>();
const setChartField = createFieldSetter<ChartProps>();

function handleStructuredChartPatch(patch: Record<string, unknown>): void {
  commit((draft) => {
    Object.assign(draft, patch);
  });
}
const setCodeBlockField = createFieldSetter<CodeBlockProps>();
const setCalloutField = createFieldSetter<CalloutProps>();
const setAccordionField = createFieldSetter<AccordionProps>();
const setImageGalleryField = createFieldSetter<ImageGalleryProps>();
const setAudioField = createFieldSetter<AudioProps>();
const setCoverField = createFieldSetter<CoverProps>();

/** 将多行文本解析为字符串列表（优先按行，单行时兼容逗号分隔） */
function parseTextList(value: string): string[] {
  const lines = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return (lines[0] ?? '')
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return lines;
}

/** 将文本解析为数字列表（支持空格、逗号、换行分隔） */
function parseNumberList(value: string): number[] {
  return value
    .split(/[\s,，]+/)
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item));
}

/** 图表类目文本 */
function getChartCategoriesText(): string {
  return (chartProps.value.categories ?? []).join('\n');
}

function setChartCategoriesText(value: string): void {
  commit((draft) => {
    (draft as ChartProps).categories = parseTextList(value);
  });
}

function getChartYCategoriesText(): string {
  return (chartProps.value.yCategories ?? []).join('\n');
}

function setChartYCategoriesText(value: string): void {
  commit((draft) => {
    (draft as ChartProps).yCategories = parseTextList(value);
  });
}

function getChartSeriesDataText(index: number): string {
  const series = chartProps.value.series?.[index];
  return (series?.data ?? []).join(', ');
}

function setChartSeriesDataText(index: number, value: string): void {
  commit((draft) => {
    const chart = draft as ChartProps;
    if (!chart.series[index]) return;
    chart.series[index].data = parseNumberList(value);
  });
}

function addChartSeries(): void {
  commit((draft) => {
    const chart = draft as ChartProps;
    chart.series.push({
      id: `series_${uuidv4()}`,
      name: `系列 ${chart.series.length + 1}`,
      data: chart.categories.map(() => 0),
    });
  });
}

function removeChartSeries(index: number): void {
  commit((draft) => {
    const chart = draft as ChartProps;
    if (chart.series.length <= 1) return;
    chart.series.splice(index, 1);
  });
}

function getChartOhlcText(): string {
  return (chartProps.value.ohlc ?? []).map((row) => row.join(', ')).join('\n');
}

function setChartOhlcText(value: string): void {
  commit((draft) => {
    const chart = draft as ChartProps;
    chart.ohlc = value
      .split(/\r?\n/)
      .map((line) => parseNumberList(line))
      .filter((row) => row.length >= 4)
      .map((row) => row.slice(0, 4));
  });
}

function addAccordionItem(): void {
  commit((draft) => {
    const accordion = draft as AccordionProps;
    accordion.items.push({
      id: `acc_${uuidv4()}`,
      title: `新条目 ${accordion.items.length + 1}`,
      content: '请填写条目内容',
    });
  });
}

function removeAccordionItem(index: number): void {
  commit((draft) => {
    const accordion = draft as AccordionProps;
    accordion.items.splice(index, 1);
  });
}

function updateAccordionItem(index: number, field: 'title' | 'content', value: string): void {
  commit((draft) => {
    const item = (draft as AccordionProps).items[index];
    if (!item) return;
    item[field] = value;
  });
}

function sanitizeAnchorInput(value: string): string {
  return (value ?? '').replace(/[^A-Za-z0-9_-]/g, '');
}

const injectedDocumentPages = inject(ARTICLE_DOCUMENT_PAGES_KEY, undefined);

const availableDocumentAnchors = computed<string[]>(() => {
  if (injectedDocumentPages?.value) {
    return Array.from(collectDocumentAnchorMap(injectedDocumentPages.value).keys());
  }
  const result = new Set<string>();
  for (const comp of props.allComponents ?? []) {
    const topAnchor = (comp as { anchorId?: string }).anchorId;
    if (typeof topAnchor === 'string' && topAnchor.trim()) result.add(topAnchor.trim());
    if ('items' in comp && Array.isArray((comp as { items?: unknown }).items)) {
      for (const entry of (comp as { items: Array<{ anchorId?: string }> }).items) {
        if (entry?.anchorId) result.add(entry.anchorId);
      }
    }
    if ('groups' in comp && Array.isArray((comp as { groups?: unknown }).groups)) {
      for (const group of (comp as { groups: Array<{ anchorId?: string }> }).groups) {
        if (group?.anchorId) result.add(group.anchorId);
      }
    }
    if (comp.type === ComponentType.RichText) {
      for (const h of collectOutlineHeadings([comp], 3, true)) result.add(h.anchorId);
    }
  }
  return Array.from(result);
});

function getRelatedAnchorOptions(item: AccordionProps['items'][number]): string[] {
  const selfAnchor = item.anchorId?.trim();
  return availableDocumentAnchors.value.filter((anchor) => anchor !== selfAnchor);
}

function addAccordionGroup(): void {
  commit((draft) => {
    const accordion = draft as AccordionProps;
    if (!Array.isArray(accordion.groups)) accordion.groups = [];
    accordion.groups.push({
      id: `accgroup_${uuidv4()}`,
      title: `分组 ${accordion.groups.length + 1}`,
    });
  });
}

function removeAccordionGroup(index: number): void {
  commit((draft) => {
    const accordion = draft as AccordionProps;
    if (!accordion.groups || !accordion.groups[index]) return;
    const removedId = accordion.groups[index].id;
    accordion.groups.splice(index, 1);
    for (const item of accordion.items) {
      if (item.groupId === removedId) delete item.groupId;
    }
  });
}

function moveAccordionGroup(index: number, offset: -1 | 1): void {
  commit((draft) => {
    const groups = (draft as AccordionProps).groups;
    if (!groups) return;
    const target = index + offset;
    if (target < 0 || target >= groups.length) return;
    const [moved] = groups.splice(index, 1);
    groups.splice(target, 0, moved);
  });
}

function updateAccordionGroup(index: number, field: 'title' | 'anchorId', value: string): void {
  commit((draft) => {
    const group = (draft as AccordionProps).groups?.[index];
    if (!group) return;
    if (field === 'anchorId') {
      const clean = sanitizeAnchorInput(value);
      if (clean) group.anchorId = clean;
      else delete group.anchorId;
    } else {
      group.title = value;
    }
  });
}

function updateAccordionItemGroup(index: number, groupId: string): void {
  commit((draft) => {
    const item = (draft as AccordionProps).items[index];
    if (!item) return;
    if (groupId) item.groupId = groupId;
    else delete item.groupId;
  });
}

function updateAccordionItemAnchor(index: number, value: string): void {
  commit((draft) => {
    const item = (draft as AccordionProps).items[index];
    if (!item) return;
    const clean = sanitizeAnchorInput(value);
    if (clean) item.anchorId = clean;
    else delete item.anchorId;
  });
}

function updateAccordionItemRelatedAnchors(index: number, value: string[]): void {
  commit((draft) => {
    const item = (draft as AccordionProps).items[index];
    if (!item) return;
    const list = Array.from(new Set((value ?? []).map((entry) => entry.trim()).filter(Boolean)));
    if (list.length > 0) item.relatedAnchors = list;
    else delete item.relatedAnchors;
  });
}

function addGalleryItem(): void {
  commit((draft) => {
    const gallery = draft as ImageGalleryProps;
    gallery.items.push({
      id: `img_${uuidv4()}`,
      src: '',
      caption: `图片 ${gallery.items.length + 1}`,
      credit: '',
      sourceUrl: '',
    });
  });
}

function removeGalleryItem(index: number): void {
  commit((draft) => {
    const gallery = draft as ImageGalleryProps;
    gallery.items.splice(index, 1);
  });
}

function updateGalleryItem(
  index: number,
  field: 'src' | 'caption' | 'credit' | 'sourceUrl',
  value: string,
): void {
  commit((draft) => {
    const item = (draft as ImageGalleryProps).items[index];
    if (!item) return;
    item[field] = value;
  });
}
const setEventStreamField = createFieldSetter<EventStreamProps>();
const setComparisonBoardField = createFieldSetter<ComparisonBoardProps>();
const setSocialPostCardField = createFieldSetter<SocialPostCardProps>();
const setChatDialogField = createFieldSetter<ChatDialogProps>();

function addChatDialogMessage(role: ChatDialogMessage['role'] = 'assistant'): void {
  commit((draft) => {
    const chat = draft as ChatDialogProps;
    if (!Array.isArray(chat.messages)) chat.messages = [];
    chat.messages.push({
      id: `msg_${uuidv4()}`,
      role,
      type: 'text',
      senderName: role === 'system' ? '' : role === 'user' ? '我' : '对方',
      avatar: '',
      avatarColor: role === 'user' ? '#2f6bff' : '#5b7cfa',
      content: role === 'system' ? '系统提示' : '请输入对话内容',
      time: '',
    });
  });
}

function removeChatDialogMessage(index: number): void {
  commit((draft) => {
    (draft as ChatDialogProps).messages?.splice(index, 1);
  });
}

function moveChatDialogMessage(index: number, offset: number): void {
  commit((draft) => {
    const list = (draft as ChatDialogProps).messages;
    if (!Array.isArray(list)) return;
    const target = index + offset;
    if (target < 0 || target >= list.length) return;
    const [item] = list.splice(index, 1);
    if (item) list.splice(target, 0, item);
  });
}

function updateChatDialogMessage<K extends keyof ChatDialogMessage>(
  index: number,
  field: K,
  value: ChatDialogMessage[K],
): void {
  commit((draft) => {
    const item = (draft as ChatDialogProps).messages?.[index];
    if (item) item[field] = value;
  });
}

function resetChatDialogMessages(): void {
  const sample = createDefaultChatDialogProps(`chat_${uuidv4()}`).messages;
  commit((draft) => {
    (draft as ChatDialogProps).messages = JSON.parse(JSON.stringify(sample)) as ChatDialogMessage[];
  });
}
const setPersonRelationGraphField = createFieldSetter<PersonRelationGraphProps>();
const setPersonMultiRelationField = createFieldSetter<PersonMultiRelationProps>();
const setOrgRelationGraphField = createFieldSetter<OrgRelationGraphProps>();
const setHorizontalHierarchyField = createFieldSetter<HorizontalHierarchyProps>();
const setTreeRelationField = createFieldSetter<TreeRelationProps>();
const setHandDrawnRelationGraphField = createFieldSetter<HandDrawnRelationGraphProps>();
const setFamilyTreeField = createFieldSetter<FamilyTreeProps>();
const setProfileGroupGraphField = createFieldSetter<ProfileGroupGraphProps>();
const setMindMapField = createFieldSetter<MindMapProps>();
const setEventOpinionGraphField = createFieldSetter<EventOpinionGraphProps>();

/** 更新富文本嵌入组件的混排布局配置 */
function setEmbedLayoutField<K extends keyof RichTextEmbedLayout>(
  key: K,
  value: RichTextEmbedLayout[K],
): void {
  commit((draft) => {
    const base = draft as BaseComponentProps;
    base.richTextLayout = {
      wrapMode: 'avoid',
      floatSide: 'left',
      blockAlign: 'left',
      ...(base.richTextLayout ?? {}),
      [key]: value,
    };
  });
}

function setWrapMode(value: string | number | boolean | undefined): void {
  setEmbedLayoutField('wrapMode', value === 'around' ? 'around' : 'avoid');
}

function setFloatSide(value: string | number | boolean | undefined): void {
  setEmbedLayoutField('floatSide', value === 'right' ? 'right' : 'left');
}

function setBlockAlign(value: string | number | boolean | undefined): void {
  setEmbedLayoutField(
    'blockAlign',
    value === 'center' ? 'center' : value === 'right' ? 'right' : 'left',
  );
}

/** 固定选项的属性（单选、下拉） */
function setTerminal(value: string | number | boolean | undefined): void {
  setContainerField('terminal', value === 'mobile' ? 'mobile' : 'pc');
}

function setPcRatio(value: string): void {
  setContainerField('pcRatio', value as ContainerProps['pcRatio']);
}

function setContainerBackgroundImageMode(value: string): void {
  setContainerField('backgroundImageMode', value as ContainerProps['backgroundImageMode']);
}

function setCoverBackgroundImageMode(value: string): void {
  setCoverField('backgroundImageMode', value as CoverProps['backgroundImageMode']);
}

function setTextAlign(value: string | number | boolean | undefined): void {
  setTextField('textAlign', value as TextProps['textAlign']);
}

function setObjectFit(value: string): void {
  setImageField('objectFit', value as ImageProps['objectFit']);
}

function setNodeShape(value: string): void {
  setTimelineField('nodeShape', value as TimelineProps['nodeShape']);
}

function setTimelineSortOrder(value: string | number | boolean | undefined): void {
  setTimelineField('sortOrder', value === 'desc' ? 'desc' : 'asc');
}

function setTimelineOrientation(value: string | number | boolean | undefined): void {
  setTimelineField('orientation', value === 'horizontal' ? 'horizontal' : 'vertical');
}

/** 设置关系图类组件公共属性 */
function setRelationBaseField<K extends keyof RelationGraphBaseProps>(
  key: K,
  value: RelationGraphBaseProps[K],
): void {
  commit((draft) => {
    (draft as RelationGraphBaseProps)[key] = value;
  });
}

function setRelationDefaultShape(value: string): void {
  setRelationBaseField('defaultNodeShape', value as RelationNodeShape);
}

function setRelationLayoutMode(value: string | number | boolean | undefined): void {
  setRelationBaseField('layoutMode', value === 'fixed' ? 'fixed' : 'auto');
}

function setRelationBaseFlag(
  field: 'lineStartArrow' | 'lineEndArrow' | 'lineDashed',
  value: boolean | string | number,
): void {
  setRelationBaseField(field, Boolean(value));
}

function setRelationFitToBox(value: boolean | string | number): void {
  setRelationBaseField('fitToBox', Boolean(value));
}

function setArrowStyle(value: string): void {
  setConnectionLineField('arrowStyle', value as ConnectionLineProps['arrowStyle']);
}

function setDirection(value: string | number | boolean | undefined): void {
  const direction: ConnectionLineProps['direction'] = value === 'horizontal' ? 'horizontal' : 'vertical';
  commit((draft) => {
    const line = draft as ConnectionLineProps;
    line.direction = direction;
    // 方向切换时自动调整盒子宽高，避免水平线画在窄竖盒里
    if (direction === 'horizontal' && line.width < line.height) {
      line.width = Math.max(140, line.height);
      line.height = 24;
    } else if (direction === 'vertical' && line.height < line.width) {
      line.height = Math.max(100, line.width);
      line.width = 24;
    }
  });
}

/** 连接线有效线粗（优先独立 lineWidth，兼容旧数据 width<=12 存线粗） */
const connectionLineStrokeWidth = computed(() => {
  const line = connectionLineProps.value;
  if (typeof line.lineWidth === 'number' && line.lineWidth > 0) return line.lineWidth;
  return line.width > 0 && line.width <= 12 ? line.width : 2;
});

/** 设置时间线组件级可选字符串字段（空串删除字段以回退默认） */
function setTimelineOptionalString(
  field: 'cardTextColor' | 'cardVariant' | 'lineStyle' | 'timePosition' | 'headerTitle' | 'headerSubtitle',
  value: string,
): void {
  commit((draft) => {
    const tl = draft as TimelineProps;
    if (value) {
      (tl as unknown as Record<string, unknown>)[field] = value;
    } else {
      delete (tl as unknown as Record<string, unknown>)[field];
    }
  });
}

/** 设置时间线组件级可选数值字段 */
function setTimelineOptionalNumber(
  field: 'cardBorderWidth' | 'titleFontSize' | 'titleFontWeight' | 'descFontSize' | 'connectorTickLength',
  value: number | undefined,
): void {
  commit((draft) => {
    const tl = draft as TimelineProps;
    if (typeof value === 'number' && Number.isFinite(value)) {
      (tl as unknown as Record<string, unknown>)[field] = value;
    } else {
      delete (tl as unknown as Record<string, unknown>)[field];
    }
  });
}

/** 应用时间线场景版式预设（不修改已有节点文本） */
function applyTimelinePreset(preset: TimelineScenePresetKey): void {
  commit((draft) => {
    applyTimelineScenePreset(draft as TimelineProps, preset);
  });
}

/** 时间线节点可选文本/颜色覆盖（空串清除节点级覆盖） */
function setTimelineNodeOptionalText(
  nodeId: string,
  field: 'sortTime' | 'nodeColor' | 'cardBackgroundColor' | 'cardBorderColor',
  value: string,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) return;
    if (value.trim() !== '') {
      (node as unknown as Record<string, unknown>)[field] = value;
    } else {
      delete (node as unknown as Record<string, unknown>)[field];
    }
  });
}

/** 时间线节点卡片圆角/边框宽度可选覆盖（清空回退全局） */
function setTimelineNodeOptionalNumber(
  nodeId: string,
  field: 'cardBorderRadius' | 'cardBorderWidth',
  value: number | undefined,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) return;
    if (typeof value === 'number' && Number.isFinite(value)) {
      node[field] = value;
    } else {
      delete node[field];
    }
  });
}

function setOverlapRatio(value: number | number[]): void {
  setIconAggregationField('overlapRatio', toSliderNumber(value));
}

function setTableColumnField<K extends keyof TableColumn>(
  columnIndex: number,
  field: K,
  value: TableColumn[K],
): void {
  commit((draft) => {
    const col = (draft as TableProps).columns[columnIndex];
    if (col) {
      col[field] = value;
    }
  });
}

function createBlankTableCell(): TableCell {
  return {
    id: `cell_${uuidv4()}`,
    title: '',
    subtitle: '',
    iconUrl: '',
    titleColor: '',
    subtitleColor: '',
  };
}

function addTableColumn(): void {
  commit((draft) => {
    const table = draft as TableProps;
    const oldColumnCount = table.columns.length;
    table.columns.push({ id: `column_${uuidv4()}`, title: `列 ${table.columns.length + 1}`, width: 1 });
    table.rows = adjustSpansForColumnInsert(table.rows, oldColumnCount, oldColumnCount, () => createBlankTableCell());
  });
}

function removeTableColumn(columnIndex: number): void {
  commit((draft) => {
    const table = draft as TableProps;
    if (table.columns.length <= 1 || !table.columns[columnIndex]) return;
    const oldColumnCount = table.columns.length;
    table.columns.splice(columnIndex, 1);
    table.rows = adjustSpansForColumnRemove(table.rows, oldColumnCount, columnIndex);
  });
}

function addTableRow(): void {
  commit((draft) => {
    const table = draft as TableProps;
    const newRow = {
      id: `row_${uuidv4()}`,
      cells: table.columns.map(() => createBlankTableCell()),
    };
    table.rows = adjustSpansForRowInsert(table.rows, table.columns.length, table.rows.length, newRow).rows;
  });
}

function removeTableRow(rowIndex?: number): void {
  const targetIndex = rowIndex ?? (props.tableSelection?.kind === 'cell' ? props.tableSelection.rowIndex : -1);
  commit((draft) => {
    const table = draft as TableProps;
    if (targetIndex < 0 || targetIndex >= table.rows.length) return;
    table.rows = adjustSpansForRowRemove(table.rows, table.columns.length, targetIndex);
  });
}

function findSelectedAnchorCoordsInDraft(table: TableProps): { rowIndex: number; columnIndex: number } | null {
  const selection = props.tableSelection;
  if (!selection || selection.kind !== 'cell') return null;
  const anchor = getTableSpanMatrix(table.rows, table.columns.length).matrix[selection.rowIndex]?.[
    selection.columnIndex
  ];
  if (anchor) return { rowIndex: anchor.rowIndex, columnIndex: anchor.columnIndex };
  return { rowIndex: selection.rowIndex, columnIndex: selection.columnIndex };
}

function setSelectedTableCellField(field: 'note' | 'source' | 'sourceUrl', value: string): void {
  if (!props.tableSelection || props.tableSelection.kind !== 'cell') return;
  commit((draft) => {
    const table = draft as TableProps;
    const coords = findSelectedAnchorCoordsInDraft(table);
    if (!coords) return;
    const cell = table.rows[coords.rowIndex]?.cells[coords.columnIndex];
    if (cell) {
      cell[field] = value;
    }
  });
}

/** 更新选中单元格的颜色覆盖（空字符串表示沿用全局） */
function setSelectedTableCellColor(field: 'titleColor' | 'subtitleColor', value: string): void {
  if (!props.tableSelection || props.tableSelection.kind !== 'cell') {
    return;
  }
  commit((draft) => {
    const table = draft as TableProps;
    const coords = findSelectedAnchorCoordsInDraft(table);
    if (!coords) return;
    const cell = table.rows[coords.rowIndex]?.cells[coords.columnIndex];
    if (cell) {
      cell[field] = value;
    }
  });
}

function mergeSelectedTableCell(direction: 'down' | 'right'): void {
  const selection = props.tableSelection;
  if (!selection || selection.kind !== 'cell') {
    ElMessage.info('请先点击表格中的一个单元格');
    return;
  }
  const result = mergeTableCellDirection(
    tableProps.value.rows,
    tableProps.value.columns.length,
    selection.rowIndex,
    selection.columnIndex,
    direction,
  );
  if (!result.changed) {
    ElMessage.info('已达表格边界或相邻存在其他合并区域，无法继续扩展');
    return;
  }
  commit((draft) => {
    (draft as TableProps).rows = result.rows;
  });
}

function unmergeSelectedTableCell(): void {
  const selection = props.tableSelection;
  if (!selection || selection.kind !== 'cell') {
    ElMessage.info('请先点击表格中的一个单元格');
    return;
  }
  commit((draft) => {
    const table = draft as TableProps;
    table.rows = unmergeTableCell(table.rows, selection.rowIndex, selection.columnIndex);
  });
}

function mergeCurrentColumnSameValues(): void {
  const colIndex = currentMergeColumnIndex.value;
  const currentRows = tableProps.value.rows;
  const nextRows = mergeAdjacentSameColumnValues(currentRows, colIndex, tableProps.value.columns.length);
  if (JSON.stringify(nextRows) === JSON.stringify(currentRows)) {
    ElMessage.info(`第 ${colIndex + 1} 列没有可合并的相邻相同非空文本`);
    return;
  }
  commit((draft) => {
    (draft as TableProps).rows = nextRows;
  });
  ElMessage.success(`已完成第 ${colIndex + 1} 列相邻相同文本合并`);
}

/** 时间线节点：属性面板按原始添加顺序展示，避免修改时间时节点跳动；时间排序仅作用于画布渲染 */
const timelineNodeList = computed(() => timelineProps.value?.nodes ?? []);

type TimelineNodeField =
  | 'time'
  | 'title'
  | 'description'
  | 'imageUrl'
  | 'badge'
  | 'badgeColor'
  | 'timeColor'
  | 'titleColor'
  | 'descriptionColor'
  | 'mediaUrl'
  | 'sourceId'
  | 'detail';

function setTimelineNodeStatus(nodeId: string, value: string): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) return;
    if (!value) {
      delete node.status;
    } else {
      node.status = value as TimelineNodeStatus;
    }
  });
}

/** 按节点ID更新字段（节点展示顺序受排序影响，不能用列表索引定位原节点） */
function setTimelineNodeField(nodeId: string, field: TimelineNodeField, value: string): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (node) {
      node[field] = value;
    }
  });
}

/** 解析标题logo数值属性（兼容历史数据中的字符串），无法解析时返回默认值 */
function toLogoNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value.replace('%', '').trim());
    return Number.isFinite(num) ? num : fallback;
  }
  return fallback;
}

/** 设置时间线节点标题logo的宽度、高度与圆角 */
/** 获取节点在当前方向下的有效位置（未单独设置或方向不匹配时使用默认位置） */
function getTimelineNodePosition(node: TimelineNode): 'left' | 'right' | 'top' | 'bottom' {
  const isHorizontal = (timelineProps.value.orientation ?? 'vertical') === 'horizontal';
  const pos = node.position;
  if (isHorizontal) {
    return pos === 'top' ? 'top' : 'bottom';
  }
  return pos === 'left' ? 'left' : 'right';
}

function setTimelineNodeContentAlign(
  nodeId: string,
  value: string | number | boolean | undefined,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    node.contentAlign = value === 'center' ? 'center' : value === 'right' ? 'right' : 'left';
  });
}

function setTimelineNodePosition(
  nodeId: string,
  value: string | number | boolean | undefined,
): void {
  commit((draft) => {
    const draftTimeline = draft as TimelineProps;
    const node = draftTimeline.nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const isHorizontal = (draftTimeline.orientation ?? 'vertical') === 'horizontal';
    if (isHorizontal) {
      node.position = value === 'top' ? 'top' : 'bottom';
    } else {
      node.position = value === 'left' ? 'left' : 'right';
    }
  });
}

function setTimelineNodeLogoNumber(
  nodeId: string,
  field: 'imageWidth' | 'imageHeight' | 'imageBorderRadius',
  value: number | undefined,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const num = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : undefined;
    if (field === 'imageBorderRadius') {
      node.imageBorderRadius = Math.min(100, Math.max(0, num ?? DEFAULT_TIMELINE_LOGO_BORDER_RADIUS));
      return;
    }
    if (num && num > 0) {
      node[field] = Math.max(8, num);
    } else {
      delete node[field];
    }
  });
}

const timelineTracks = computed<TimelineTrack[]>(() => timelineProps.value?.tracks ?? []);
const isTimelineMultiTrack = computed(() => timelineTracks.value.length >= 2);

function addTimelineTrack(): void {
  commit((draft) => {
    const timeline = draft as TimelineProps;
    if (!Array.isArray(timeline.tracks)) timeline.tracks = [];
    timeline.tracks.push({
      id: `track_${uuidv4()}`,
      name: `轨道 ${timeline.tracks.length + 1}`,
      color: '',
    });
  });
}

function removeTimelineTrack(index: number): void {
  commit((draft) => {
    const timeline = draft as TimelineProps;
    if (!timeline.tracks || !timeline.tracks[index]) return;
    const removedId = timeline.tracks[index].id;
    timeline.tracks.splice(index, 1);
    const firstRemainingId = timeline.tracks[0]?.id || '';
    for (const node of timeline.nodes) {
      if (node.trackId !== removedId) continue;
      if (firstRemainingId) node.trackId = firstRemainingId;
      else delete node.trackId;
    }
  });
}

function moveTimelineTrack(index: number, offset: -1 | 1): void {
  commit((draft) => {
    const tracks = (draft as TimelineProps).tracks;
    if (!tracks) return;
    const target = index + offset;
    if (target < 0 || target >= tracks.length) return;
    const [moved] = tracks.splice(index, 1);
    tracks.splice(target, 0, moved);
  });
}

function setTimelineTrackField(index: number, field: 'name' | 'color', value: string): void {
  commit((draft) => {
    const track = (draft as TimelineProps).tracks?.[index];
    if (!track) return;
    if (field === 'name') track.name = value;
    else track.color = value;
  });
}

function setTimelineNodeTrack(nodeId: string, value: string): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) return;
    if (value) node.trackId = value;
    else delete node.trackId;
  });
}

function addTimelineNode(): void {
  commit((draft) => {
    (draft as TimelineProps).nodes.push({
      id: `node_${uuidv4()}`,
      time: '',
      title: '',
      description: '',
      imageUrl: '',
      imageWidth: DEFAULT_TIMELINE_LOGO_WIDTH,
      imageHeight: DEFAULT_TIMELINE_LOGO_HEIGHT,
      imageBorderRadius: DEFAULT_TIMELINE_LOGO_BORDER_RADIUS,
      badge: '',
      badgeColor: '',
      timeColor: '',
      titleColor: '',
      descriptionColor: '',
      mediaUrl: '',
      mediaWidth: DEFAULT_TIMELINE_MEDIA_WIDTH,
      mediaHeight: DEFAULT_TIMELINE_MEDIA_HEIGHT,
      mediaPosition: 'bottom',
      mediaBorderRadius: DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS,
    });
  });
}

/** 设置时间线节点配图位置 */
function setTimelineNodeMediaPosition(
  nodeId: string,
  value: string | number | boolean | undefined,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const position: TimelineMediaPosition =
      value === 'top' || value === 'left' || value === 'right' ? value : 'bottom';
    node.mediaPosition = position;
  });
}

/** 设置时间线节点配图数值属性（宽高与圆角） */
function setTimelineNodeMediaNumber(
  nodeId: string,
  field: 'mediaWidth' | 'mediaHeight' | 'mediaBorderRadius',
  value: number | undefined,
): void {
  commit((draft) => {
    const node = (draft as TimelineProps).nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const num = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : undefined;
    if (field === 'mediaBorderRadius') {
      node.mediaBorderRadius = Math.max(0, num ?? DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS);
      return;
    }
    if (num && num > 0) {
      node[field] = Math.max(16, num);
    } else {
      delete node[field];
    }
  });
}

/** 解析配图数值属性（兼容字符串），无法解析时返回默认值 */
function toMediaNumber(value: unknown, fallback: number): number {
  return toLogoNumber(value, fallback);
}

function removeTimelineNode(nodeId: string): void {
  commit((draft) => {
    const nodes = (draft as TimelineProps).nodes;
    const index = nodes.findIndex((item) => item.id === nodeId);
    if (index >= 0) {
      nodes.splice(index, 1);
    }
  });
}

/** 图标列表 */
type IconField =
  | 'name'
  | 'src'
  | 'link'
  | 'bgColor'
  | 'textColor'
  | 'badge'
  | 'badgeColor'
  | 'hoverText';

function setIconField(index: number, field: IconField, value: string): void {
  commit((draft) => {
    const icon = (draft as IconAggregationProps).icons[index];
    if (icon) {
      icon[field] = value;
    }
  });
}

/** 设置图标角标位置 */
function setIconBadgePosition(index: number, value: string): void {
  commit((draft) => {
    const icon = (draft as IconAggregationProps).icons[index];
    if (!icon) {
      return;
    }
    icon.badgePosition =
      value === 'top-left' ||
      value === 'bottom-right' ||
      value === 'bottom-left' ||
      value === 'bottom'
        ? value
        : 'top-right';
  });
}

function addIcon(): void {
  commit((draft) => {
    (draft as IconAggregationProps).icons.push({
      id: `icon_${uuidv4()}`,
      name: '',
      src: '',
      link: '',
      bgColor: '#409eff',
      textColor: '#ffffff',
      badge: '',
      badgeColor: '#1f2d3d',
      badgePosition: 'top-right',
      hoverText: '',
    });
  });
}

function removeIcon(index: number): void {
  commit((draft) => {
    (draft as IconAggregationProps).icons.splice(index, 1);
  });
}

/** 上移、下移图标 */
function moveIcon(index: number, offset: -1 | 1): void {
  commit((draft) => {
    const icons = (draft as IconAggregationProps).icons;
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= icons.length) {
      return;
    }
    const moved = icons[index];
    icons.splice(index, 1);
    icons.splice(targetIndex, 0, moved);
  });
}

/** 关系图节点可编辑字段 */
type RelationGraphNodeField =
  | 'text'
  | 'color'
  | 'borderColor'
  | 'icon'
  | 'description'
  | 'subtitle'
  | 'badge'
  | 'badgeColor'
  | 'fontColor'
  | 'level'
  | 'groupId';

function setRelationGraphNodeField(
  index: number,
  field: RelationGraphNodeField,
  value: string | number,
): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    const node = graph.nodes[index];
    if (!node) {
      return;
    }
    if (field === 'level') {
      node.level = Math.max(0, Math.round(toNumber(Number(value))));
      return;
    }
    node[field] = String(value ?? '');
  });
}

/** 设置节点形态 */
function setRelationGraphNodeShape(index: number, value: string): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (node) {
      node.shape = value as RelationNodeShape;
    }
  });
}

/** 设置节点标签（使用中英文逗号分隔） */
function setRelationGraphNodeTags(index: number, value: string): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) {
      return;
    }
    node.tags = value
      .split(/[，,]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  });
}

/** 设置节点固定坐标 */
function setRelationGraphNodePosition(
  index: number,
  field: 'x' | 'y',
  value: number | undefined,
): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) {
      return;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      node[field] = Math.round(value);
    } else {
      delete node[field];
    }
  });
}

/** 设置单个节点的自定义宽高 */
function setRelationGraphNodeSize(
  index: number,
  field: 'width' | 'height',
  value: number | undefined,
): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    const node = graph.nodes[index];
    if (!node) {
      return;
    }
    const size = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
    if (size > 0) {
      node[field] = Math.max(field === 'width' ? 20 : 16, size);
    } else {
      delete node[field];
    }
  });
}

function addRelationGraphNode(): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    let groupId = '';
    if (draft.type === ComponentType.TreeRelation) {
      groupId = (draft as TreeRelationProps).groups?.[0]?.id ?? '';
    } else if (draft.type === ComponentType.ProfileGroupGraph) {
      groupId = (draft as ProfileGroupGraphProps).groups?.[0]?.id ?? '';
    }
    graph.nodes.push({
      id: `node_${uuidv4()}`,
      text: `新节点 ${graph.nodes.length + 1}`,
      color: '#2f6bff',
      borderColor: '#ffffff',
      icon: '',
      description: '',
      subtitle: '',
      tags: [],
      badge: '',
      badgeColor: '',
      fontColor: '',
      shape: 'auto',
      level: 0,
      groupId,
      data: {},
    });
  });
}

function removeRelationGraphNode(index: number): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    const node = graph.nodes[index];
    if (!node) {
      return;
    }
    graph.nodes.splice(index, 1);
    const remainingIds = new Set(graph.nodes.map((item) => item.id));
    graph.lines = graph.lines.filter(
      (line) =>
        remainingIds.has(line.from) &&
        remainingIds.has(line.to) &&
        line.from !== node.id &&
        line.to !== node.id,
    );
    if (draft.type === ComponentType.TreeRelation) {
      const tree = draft as TreeRelationProps;
      for (const group of tree.groups ?? []) {
        if (group.rootNodeId === node.id) {
          group.rootNodeId = tree.nodes.find((item) => item.groupId === group.id)?.id ?? '';
        }
      }
    }
  });
}

/** 关系图连线可编辑字段 */
type RelationGraphLineField = 'from' | 'to' | 'text' | 'color' | 'labelBgColor';

function setRelationGraphLineField(
  index: number,
  field: RelationGraphLineField,
  value: string,
): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    const line = graph.lines[index];
    if (!line) {
      return;
    }
    line[field] = String(value ?? '');
  });
}

/** 设置连线宽度覆盖 */
function setRelationGraphLineWidth(index: number, value: number | undefined): void {
  commit((draft) => {
    const line = (draft as GenericRelationGraphProps).lines[index];
    if (!line) {
      return;
    }
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      line.width = Math.round(value);
    } else {
      delete line.width;
    }
  });
}

/** 设置连线布尔覆盖（虚线、箭头） */
function setRelationGraphLineFlag(
  index: number,
  field: 'dashed' | 'startArrow' | 'endArrow',
  value: boolean | string | number,
): void {
  commit((draft) => {
    const line = (draft as GenericRelationGraphProps).lines[index];
    if (line) {
      line[field] = Boolean(value);
    }
  });
}

/** 设置连线形状覆盖（空字符串表示沿用组件默认形状） */
function setRelationGraphLineShape(index: number, value: string): void {
  commit((draft) => {
    const line = (draft as GenericRelationGraphProps).lines[index];
    if (!line) {
      return;
    }
    if (!value) {
      delete line.shape;
    } else {
      line.shape = value as RelationLineShape;
    }
  });
}

/** 设置连线业务类型 */
function setRelationGraphLineKind(index: number, value: string): void {
  commit((draft) => {
    const line = (draft as GenericRelationGraphProps).lines[index];
    if (line) {
      line.kind = value as RelationLineKind;
    }
  });
}

function addRelationGraphLine(): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    if (graph.nodes.length === 0) {
      return;
    }
    const from = graph.nodes[0].id;
    const to = graph.nodes[1]?.id ?? graph.nodes[0].id;
    graph.lines.push({
      id: `line_${uuidv4()}`,
      from,
      to,
      text: '',
      color: '',
      fontColor: '',
      kind: 'default',
      data: {},
    });
  });
}

function removeRelationGraphLine(index: number): void {
  commit((draft) => {
    const graph = draft as GenericRelationGraphProps;
    graph.lines.splice(index, 1);
  });
}

/** 关系图分组可编辑字段 */
type RelationGraphGroupField = 'title' | 'rootNodeId' | 'color';

function getGroupsDraft(draft: ComponentProps): RelationGraphGroup[] | undefined {
  if (draft.type === ComponentType.TreeRelation) {
    return (draft as TreeRelationProps).groups;
  }
  if (draft.type === ComponentType.ProfileGroupGraph) {
    return (draft as ProfileGroupGraphProps).groups;
  }
  return undefined;
}

function setRelationGraphGroupField(
  index: number,
  field: RelationGraphGroupField,
  value: string,
): void {
  commit((draft) => {
    const group = getGroupsDraft(draft)?.[index];
    if (group) {
      group[field] = String(value ?? '');
    }
  });
}

/** 新增人物分组 */
function addProfileGroup(): void {
  commit((draft) => {
    const groups = (draft as ProfileGroupGraphProps).groups;
    if (!groups) {
      return;
    }
    groups.push({
      id: `group_${uuidv4()}`,
      title: `分组 ${groups.length + 1}`,
      rootNodeId: '',
      color: '#a61b1b',
    });
  });
}

/** 删除人物分组（保留节点，仅清空其分组归属） */
function removeProfileGroup(index: number): void {
  commit((draft) => {
    const profile = draft as ProfileGroupGraphProps;
    const group = profile.groups?.[index];
    if (!group) {
      return;
    }
    profile.groups.splice(index, 1);
    for (const node of profile.nodes) {
      if (node.groupId === group.id) {
        node.groupId = '';
      }
    }
  });
}

/** 设置关系节点可选数值字段（清空时删除字段回退各形态默认） */
function setRelationNodeOptionalNumber(
  index: number,
  field: keyof RelationGraphNode,
  value: number | undefined,
): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    if (typeof value === 'number' && Number.isFinite(value)) {
      (node as unknown as Record<string, unknown>)[field] = value;
    } else {
      delete (node as unknown as Record<string, unknown>)[field];
    }
  });
}

/** 设置关系节点可选字符串/枚举字段（空串删除字段） */
function setRelationNodeOptionalString(
  index: number,
  field: keyof RelationGraphNode,
  value: string,
): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    if (value) {
      (node as unknown as Record<string, unknown>)[field] = value;
    } else {
      delete (node as unknown as Record<string, unknown>)[field];
    }
  });
}

function formatRelationNodeFields(fields?: RelationNodeFieldRow[]): string {
  return (fields ?? [])
    .map((f) => (f.icon ? `${f.icon}|${f.text}` : f.text))
    .join('\n');
}

/** 编辑节点附加信息行：每行一条，支持“图标|文字”写法 */
function setRelationNodeFieldsText(index: number, value: string): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    const rows: RelationNodeFieldRow[] = value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const sep = line.indexOf('|');
        if (sep > -1 && sep <= 8) {
          return { icon: line.slice(0, sep).trim(), text: line.slice(sep + 1).trim() };
        }
        return { text: line };
      })
      .filter((row) => row.text);
    if (rows.length > 0) {
      node.fields = rows;
    } else {
      delete node.fields;
    }
  });
}

function formatRelationNodeExtraBadges(badges?: RelationNodeExtraBadge[]): string {
  return (badges ?? [])
    .map((b) => (b.color ? `${b.text}|${b.color}` : b.text))
    .join('，');
}

/** 编辑节点附加彩色徽标（逗号分隔，每项支持 文字#颜色） */
function setRelationNodeBadgesText(index: number, value: string): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    const list: RelationNodeExtraBadge[] = value
      .split(/[，,]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const hashIdx = part.lastIndexOf('#');
        if (hashIdx > 0) {
          return { text: part.slice(0, hashIdx).trim(), color: `#${part.slice(hashIdx + 1)}` };
        }
        return { text: part };
      })
      .filter((b) => b.text);
    if (list.length > 0) {
      node.badges = list;
    } else {
      delete node.badges;
    }
  });
}

/** 设置 avatarStack 多头像 URL 列表（每行或逗号分隔） */
function setRelationNodeAvatarsText(index: number, value: string): void {
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    const list = value
      .split(/[\n,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length > 0) {
      node.avatars = list;
    } else {
      delete node.avatars;
    }
  });
}

/** 设置连线标签水平/垂直偏移（自定义布局画布生效） */
function setRelationLineOffset(
  index: number,
  field: 'labelOffsetX' | 'labelOffsetY',
  value: number | undefined,
): void {
  commit((draft) => {
    const line = (draft as GenericRelationGraphProps).lines[index];
    if (!line) return;
    if (typeof value === 'number' && Number.isFinite(value)) {
      line[field] = value;
    } else {
      delete line[field];
    }
  });
}

/** 当前组件可用的场景关系示例 */
const relationScenePresets = computed<Array<{ key: string; label: string }>>(() => {
  switch (componentType.value) {
    case ComponentType.FamilyTree:
      return [{ key: 'royal', label: '帝王世系示例（圆像光环+婚姻线十字汇流）' }];
    case ComponentType.PersonRelationGraph:
      return [{ key: 'faction', label: '朝堂势力群像（立绘/贴纸/字段/叠像）' }];
    case ComponentType.ProfileGroupGraph:
      return [{ key: 'portraitGroup', label: '群像立绘分栏（丝带+分组换行+多列）' }];
    case ComponentType.MindMap:
      return [{ key: 'bracketMind', label: '括号大纲导图（指定左右分支）' }];
    default:
      return [];
  }
});

function applyRelationScenePreset(key: string): void {
  commit((draft) => {
    if (key === 'royal' && draft.type === ComponentType.FamilyTree) {
      const family = draft as FamilyTreeProps;
      const sample = createRoyalLineageSample();
      family.nodes = sample.nodes;
      family.lines = sample.lines;
      family.defaultNodeShape = 'circle';
      family.nodeWidth = 76;
      family.nodeHeight = 64;
      family.verticalGap = 88;
      family.horizontalGap = 36;
      family.spouseGap = 24;
      family.lineColor = '#8b7355';
      family.lineWidth = 1.5;
      family.spouseBusOrigin = 'marriageLine';
      family.spouseJunctionSymbol = 'cross';
      family.backgroundColor = '#fdfbf7';
      family.boxBorderRadius = 12;
      return;
    }
    if (key === 'faction' && draft.type === ComponentType.PersonRelationGraph) {
      const person = draft as PersonRelationGraphProps;
      const sample = createFactionPersonSample();
      person.nodes = sample.nodes;
      person.lines = sample.lines;
      person.layoutMode = 'fixed';
      person.lineShape = 'curve';
      person.lineColor = '#8fa3c7';
      person.lineFontColor = '#4a5568';
      person.lineWidth = 1.5;
      person.boxBorderRadius = 10;
      person.backgroundColor = '#f8fafc';
      return;
    }
    if (key === 'portraitGroup' && draft.type === ComponentType.ProfileGroupGraph) {
      const profile = draft as ProfileGroupGraphProps;
      const sample = createPortraitGroupSample();
      profile.nodes = sample.nodes;
      profile.lines = sample.lines;
      profile.groups = sample.groups;
      profile.columnsPerRow = 3;
      profile.memberColumns = 2;
      profile.headerStyle = 'ribbon';
      profile.nodeWidth = 172;
      profile.nodeHeight = 210;
      profile.groupGap = 26;
      profile.verticalGap = 14;
      profile.fitToBox = true;
      return;
    }
    if (key === 'bracketMind' && draft.type === ComponentType.MindMap) {
      const mindMap = draft as MindMapProps;
      const sample = createBracketMindMapSample();
      mindMap.nodes = sample.nodes;
      mindMap.lines = sample.lines;
      mindMap.rootId = sample.rootId;
      mindMap.direction = 'both';
      mindMap.branchLineStyle = 'bracket';
      mindMap.showSectionFrame = false;
      mindMap.levelGap = 64;
      mindMap.branchGap = 16;
      mindMap.lineWidth = 1.5;
      return;
    }
  });
}

/** 将关系图节点与连线恢复为内置示例数据（保留组件位置尺寸与样式配置） */
function restoreRelationGraphSample(): void {
  commit((draft) => {
    if (draft.type === ComponentType.TreeRelation) {
      const sample = createDefaultTreeRelationProps(draft.id);
      const tree = draft as TreeRelationProps;
      tree.nodes = sample.nodes;
      tree.lines = sample.lines;
      tree.groups = sample.groups;
      return;
    }
    if (draft.type === ComponentType.HandDrawnRelationGraph) {
      const sample = createDefaultHandDrawnRelationGraphProps(draft.id);
      const handDrawn = draft as HandDrawnRelationGraphProps;
      handDrawn.nodes = sample.nodes;
      handDrawn.lines = sample.lines;
      return;
    }
    if (draft.type === ComponentType.FamilyTree) {
      const sample = createDefaultFamilyTreeProps(draft.id);
      const familyTree = draft as FamilyTreeProps;
      familyTree.nodes = sample.nodes;
      familyTree.lines = sample.lines;
      return;
    }
    if (draft.type === ComponentType.ProfileGroupGraph) {
      const sample = createDefaultProfileGroupGraphProps(draft.id);
      const profile = draft as ProfileGroupGraphProps;
      profile.nodes = sample.nodes;
      profile.lines = sample.lines;
      profile.groups = sample.groups;
      return;
    }
    if (draft.type === ComponentType.MindMap) {
      const sample = createDefaultMindMapProps(draft.id);
      const mindMap = draft as MindMapProps;
      mindMap.nodes = sample.nodes;
      mindMap.lines = sample.lines;
      mindMap.rootId = sample.rootId;
      return;
    }
    if (draft.type === ComponentType.EventOpinionGraph) {
      const sample = createDefaultEventOpinionGraphProps(draft.id);
      const opinion = draft as EventOpinionGraphProps;
      opinion.nodes = sample.nodes;
      opinion.lines = sample.lines;
      opinion.rootId = sample.rootId;
      return;
    }
    const sample =
      draft.type === ComponentType.PersonRelationGraph
        ? createDefaultPersonRelationGraphProps(draft.id)
        : draft.type === ComponentType.PersonMultiRelation
          ? createDefaultPersonMultiRelationProps(draft.id)
          : draft.type === ComponentType.OrgRelationGraph
            ? createDefaultOrgRelationGraphProps(draft.id)
            : createDefaultHorizontalHierarchyProps(draft.id);
    (draft as GenericRelationGraphProps).nodes = sample.nodes;
    (draft as GenericRelationGraphProps).lines = sample.lines;
  });
}

function setPersonGraphLineShape(value: string | number | boolean | undefined): void {
  const lineShape: RelationLineShape =
    value === 'straight' ? 'straight' : value === 'orthogonal' ? 'orthogonal' : 'curve';
  if (componentType.value === ComponentType.PersonRelationGraph) {
    setPersonRelationGraphField('lineShape', lineShape);
  } else if (componentType.value === ComponentType.PersonMultiRelation) {
    setPersonMultiRelationField('lineShape', lineShape);
  }
}

function setPersonGraphJunctionPoint(value: string): void {
  setPersonRelationGraphField(
    'junctionPoint',
    value as PersonRelationGraphProps['junctionPoint'],
  );
}

function setRelationLabelOnPath(value: boolean | string | number): void {
  const labelOnPath = Boolean(value);
  if (componentType.value === ComponentType.PersonRelationGraph) {
    setPersonRelationGraphField('labelOnPath', labelOnPath);
  } else if (componentType.value === ComponentType.PersonMultiRelation) {
    setPersonMultiRelationField('labelOnPath', labelOnPath);
  } else if (componentType.value === ComponentType.HandDrawnRelationGraph) {
    setHandDrawnRelationGraphField('labelOnPath', labelOnPath);
  }
}

function setOrgLineShape(value: string): void {
  setOrgRelationGraphField('lineShape', value as OrgRelationGraphProps['lineShape']);
}

function setHandDrawnBorderStyle(value: string): void {
  setHandDrawnRelationGraphField('borderStyle', value as HandDrawnRelationGraphProps['borderStyle']);
}

function setHandDrawnTexture(value: string): void {
  setHandDrawnRelationGraphField('texture', value as HandDrawnRelationGraphProps['texture']);
}

function setOrgExpandLevel(value: number | undefined): void {
  setOrgRelationGraphField('expandLevel', Math.min(4, Math.max(1, Math.round(toNumber(value)))));
}

function setOrgLevelColor(index: number, value: string | null): void {
  const current = [...(orgRelationGraphProps.value.levelColors ?? [])];
  if (current.length === 0) {
    current.push(...DEFAULT_ORG_LEVEL_COLORS);
  }
  current[index] = toText(value) || '#2f6bff';
  setOrgRelationGraphField('levelColors', current);
}

/* -------------------------------------------------------------------------- */
/*                              地图组件属性更新                               */
/* -------------------------------------------------------------------------- */

/** 卡片文本段常用中文字体（取值为 CSS font-family 字符串） */
const MAP_FONT_FAMILY_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '微软雅黑 / 苹方（默认）', value: 'Microsoft YaHei, PingFang SC, sans-serif' },
  { label: '苹方', value: 'PingFang SC, Microsoft YaHei, sans-serif' },
  { label: '宋体', value: 'SimSun, Songti SC, serif' },
  { label: '黑体', value: 'SimHei, Heiti SC, sans-serif' },
  { label: '楷体', value: 'KaiTi, Kaiti SC, STKaiti, serif' },
  { label: '仿宋', value: 'FangSong, STFangsong, serif' },
  { label: '系统无衬线', value: 'sans-serif' },
  { label: '系统衬线', value: 'serif' },
];

const setMapField = createFieldSetter<MapRelationGraphProps>();

/** 切换底图来源（切回内置地图时清空自定义底图并还原内置画布尺寸） */
function setMapSource(value: string | number | boolean | undefined): void {
  const source: MapSourceType = value === 'custom' ? 'custom' : 'builtin-china';
  commit((draft) => {
    const map = draft as MapRelationGraphProps;
    map.mapSource = source;
    if (source === 'builtin-china') {
      map.mapImage = '';
      map.mapWidth = BUILTIN_CHINA_MAP.width;
      map.mapHeight = BUILTIN_CHINA_MAP.height;
    }
  });
}

/** 设置底图宽度、高度（画布坐标系） */
function setMapSize(field: 'mapWidth' | 'mapHeight', value: number | undefined): void {
  setMapField(field, Math.min(8000, Math.max(100, Math.round(toNumber(value)))));
}

/** 设置组件级连线默认形状 */
function setMapLineShape(value: string | number | boolean | undefined): void {
  const lineShape: RelationLineShape =
    value === 'curve' ? 'curve' : value === 'orthogonal' ? 'orthogonal' : 'straight';
  setMapField('lineShape', lineShape);
}

/** 区域锚点文本字段 */
type MapAnchorTextField = 'name' | 'color';

function setMapAnchorText(index: number, field: MapAnchorTextField, value: string): void {
  commit((draft) => {
    const anchor = (draft as MapRelationGraphProps).anchors[index];
    if (anchor) {
      anchor[field] = String(value ?? '');
    }
  });
}

/** 设置锚点坐标（相对底图左上角） */
function setMapAnchorPosition(index: number, field: 'x' | 'y', value: number | undefined): void {
  commit((draft) => {
    const anchor = (draft as MapRelationGraphProps).anchors[index];
    if (anchor) {
      anchor[field] = Math.round(toNumber(value));
    }
  });
}

/** 设置锚点直径覆盖（清空时删除字段，沿用组件级默认） */
function setMapAnchorSize(index: number, value: number | undefined): void {
  commit((draft) => {
    const anchor = (draft as MapRelationGraphProps).anchors[index];
    if (!anchor) {
      return;
    }
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      anchor.size = Math.round(value);
    } else {
      delete anchor.size;
    }
  });
}

function setMapAnchorShowLabel(index: number, value: boolean | string | number): void {
  commit((draft) => {
    const anchor = (draft as MapRelationGraphProps).anchors[index];
    if (anchor) {
      anchor.showLabel = Boolean(value);
    }
  });
}

function addMapAnchor(): void {
  commit((draft) => {
    (draft as MapRelationGraphProps).anchors.push(createDefaultMapAnchor());
  });
}

/** 删除锚点（同时移除引用该锚点的连线） */
function removeMapAnchor(index: number): void {
  commit((draft) => {
    const map = draft as MapRelationGraphProps;
    const anchor = map.anchors[index];
    if (!anchor) {
      return;
    }
    map.anchors.splice(index, 1);
    map.lines = map.lines.filter((line) => line.anchorId !== anchor.id);
  });
}

/** 卡片数值字段 */
type MapCardNumberField = 'x' | 'y' | 'width' | 'borderWidth' | 'borderRadius' | 'padding';

function setMapCardNumber(
  index: number,
  field: MapCardNumberField,
  value: number | undefined,
): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (!card) {
      return;
    }
    const num = Math.round(toNumber(value));
    card[field] =
      field === 'x' || field === 'y' ? num : Math.max(field === 'width' ? 40 : 0, num);
  });
}

/** 卡片颜色字段 */
type MapCardColorField = 'backgroundColor' | 'borderColor';

function setMapCardColor(index: number, field: MapCardColorField, value: string): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (card) {
      card[field] = toText(value);
    }
  });
}

function addMapCard(): void {
  commit((draft) => {
    (draft as MapRelationGraphProps).cards.push(createDefaultMapCard());
  });
}

/** 删除卡片（同时移除引用该卡片的连线） */
function removeMapCard(index: number): void {
  commit((draft) => {
    const map = draft as MapRelationGraphProps;
    const card = map.cards[index];
    if (!card) {
      return;
    }
    map.cards.splice(index, 1);
    map.lines = map.lines.filter((line) => line.cardId !== card.id);
  });
}

/** 为卡片添加图片（初始地址为空，需继续选择本地图片或填写 URL） */
function addMapCardImage(index: number): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (!card) {
      return;
    }
    card.image = {
      url: '',
      width: 120,
      height: 80,
      borderRadius: 6,
      position: 'top',
      fit: 'cover',
    };
  });
}

/** 移除卡片图片（image 置为 null 表示无图） */
function removeMapCardImage(index: number): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (card) {
      card.image = null;
    }
  });
}

function setMapCardImageUrl(index: number, value: string): void {
  commit((draft) => {
    const image = (draft as MapRelationGraphProps).cards[index]?.image;
    if (image) {
      image.url = String(value ?? '');
    }
  });
}

function setMapCardImageNumber(
  index: number,
  field: 'width' | 'height' | 'borderRadius',
  value: number | undefined,
): void {
  commit((draft) => {
    const image = (draft as MapRelationGraphProps).cards[index]?.image;
    if (!image) {
      return;
    }
    image[field] = Math.max(field === 'borderRadius' ? 0 : 1, Math.round(toNumber(value)));
  });
}

function setMapCardImagePosition(index: number, value: string): void {
  commit((draft) => {
    const image = (draft as MapRelationGraphProps).cards[index]?.image;
    if (image) {
      image.position = value === 'left' || value === 'right' ? value : 'top';
    }
  });
}

function setMapCardImageFit(index: number, value: string): void {
  commit((draft) => {
    const image = (draft as MapRelationGraphProps).cards[index]?.image;
    if (image) {
      image.fit = value === 'contain' ? 'contain' : 'cover';
    }
  });
}

/** 卡片文本段文本字段 */
type MapCardBlockTextField = 'text' | 'color';

function setMapCardBlockText(
  index: number,
  blockIndex: number,
  field: MapCardBlockTextField,
  value: string,
): void {
  commit((draft) => {
    const block = (draft as MapRelationGraphProps).cards[index]?.blocks[blockIndex];
    if (block) {
      block[field] = String(value ?? '');
    }
  });
}

function setMapCardBlockFontFamily(index: number, blockIndex: number, value: string): void {
  commit((draft) => {
    const block = (draft as MapRelationGraphProps).cards[index]?.blocks[blockIndex];
    if (block) {
      block.fontFamily = value || MAP_FONT_FAMILY_OPTIONS[0].value;
    }
  });
}

function setMapCardBlockNumber(
  index: number,
  blockIndex: number,
  field: 'fontSize' | 'lineHeight',
  value: number | undefined,
): void {
  commit((draft) => {
    const block = (draft as MapRelationGraphProps).cards[index]?.blocks[blockIndex];
    if (!block) {
      return;
    }
    if (field === 'fontSize') {
      block.fontSize = Math.min(96, Math.max(8, Math.round(toNumber(value))));
    } else {
      block.lineHeight = Math.min(3, Math.max(1, Math.round(toNumber(value) * 10) / 10));
    }
  });
}

function setMapCardBlockAlign(index: number, blockIndex: number, value: string): void {
  commit((draft) => {
    const block = (draft as MapRelationGraphProps).cards[index]?.blocks[blockIndex];
    if (block) {
      block.align = value === 'center' || value === 'right' ? value : 'left';
    }
  });
}

function setMapCardBlockFlag(
  index: number,
  blockIndex: number,
  field: 'bold' | 'italic' | 'underline',
  value: boolean | string | number,
): void {
  commit((draft) => {
    const block = (draft as MapRelationGraphProps).cards[index]?.blocks[blockIndex];
    if (block) {
      block[field] = Boolean(value);
    }
  });
}

function addMapCardBlock(index: number): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (!card) {
      return;
    }
    card.blocks.push(createDefaultMapTextBlock({ text: `文本段 ${card.blocks.length + 1}` }));
  });
}

function removeMapCardBlock(index: number, blockIndex: number): void {
  commit((draft) => {
    const card = (draft as MapRelationGraphProps).cards[index];
    if (card) {
      card.blocks.splice(blockIndex, 1);
    }
  });
}

/** 上移、下移卡片文本段 */
function moveMapCardBlock(index: number, blockIndex: number, offset: -1 | 1): void {
  commit((draft) => {
    const blocks = (draft as MapRelationGraphProps).cards[index]?.blocks;
    if (!blocks) {
      return;
    }
    const targetIndex = blockIndex + offset;
    if (targetIndex < 0 || targetIndex >= blocks.length) {
      return;
    }
    const moved = blocks[blockIndex];
    blocks.splice(blockIndex, 1);
    blocks.splice(targetIndex, 0, moved);
  });
}

/** 地图连线文本字段 */
type MapLineTextField = 'anchorId' | 'cardId' | 'label' | 'color';

function setMapLineText(index: number, field: MapLineTextField, value: string): void {
  commit((draft) => {
    const line = (draft as MapRelationGraphProps).lines[index];
    if (line) {
      line[field] = String(value ?? '');
    }
  });
}

/** 设置连线粗细覆盖（清空时删除字段，沿用组件级默认） */
function setMapLineWidth(index: number, value: number | undefined): void {
  commit((draft) => {
    const line = (draft as MapRelationGraphProps).lines[index];
    if (!line) {
      return;
    }
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      line.width = Math.round(value);
    } else {
      delete line.width;
    }
  });
}

/** 设置连线形状覆盖（空字符串表示沿用组件默认形状） */
function setMapLineShapeOverride(index: number, value: string): void {
  commit((draft) => {
    const line = (draft as MapRelationGraphProps).lines[index];
    if (!line) {
      return;
    }
    if (value === 'straight' || value === 'curve' || value === 'orthogonal') {
      line.shape = value;
    } else {
      delete line.shape;
    }
  });
}

/** 设置连线布尔覆盖（空字符串表示沿用组件默认） */
function setMapLineFlag(
  index: number,
  field: 'dashed' | 'startArrow' | 'endArrow',
  value: string,
): void {
  commit((draft) => {
    const line = (draft as MapRelationGraphProps).lines[index];
    if (!line) {
      return;
    }
    if (value === 'true') {
      line[field] = true;
    } else if (value === 'false') {
      line[field] = false;
    } else {
      delete line[field];
    }
  });
}

/** 连线布尔覆盖的展示值（未设置时为空字符串，表示沿用组件默认） */
function mapLineFlagValue(value: boolean | undefined): string {
  return value === true ? 'true' : value === false ? 'false' : '';
}

/** 新增连线（默认取第一个锚点与第一张卡片） */
function addMapLine(): void {
  commit((draft) => {
    const map = draft as MapRelationGraphProps;
    const anchor = map.anchors[0];
    const card = map.cards[0];
    if (!anchor || !card) {
      return;
    }
    map.lines.push(createDefaultMapLine(anchor.id, card.id));
  });
}

function removeMapLine(index: number): void {
  commit((draft) => {
    (draft as MapRelationGraphProps).lines.splice(index, 1);
  });
}

/** 连线起点可选锚点 */
const mapAnchorOptions = computed(() =>
  (mapRelationGraphProps.value?.anchors ?? []).map((anchor, index) => ({
    id: anchor.id,
    label: anchor.name || `锚点 ${index + 1}`,
  })),
);

/** 连线终点可选卡片（取首个非空文本段作为名称） */
const mapCardOptions = computed(() =>
  (mapRelationGraphProps.value?.cards ?? []).map((card, index) => ({
    id: card.id,
    label: card.blocks.find((block) => block.text.trim())?.text.trim() || `卡片 ${index + 1}`,
  })),
);

/** 新增连线前置条件：至少一个锚点与一张卡片 */
const canAddMapLine = computed(() =>
  Boolean(mapRelationGraphProps.value?.anchors.length && mapRelationGraphProps.value?.cards.length),
);

/** 将底图、锚点、卡片与连线恢复为内置示例数据（保留组件位置尺寸与样式配置） */
function restoreMapSample(): void {
  commit((draft) => {
    if (draft.type !== ComponentType.MapRelationGraph) {
      return;
    }
    const map = draft as MapRelationGraphProps;
    const sample = createMapRelationGraphSample();
    map.mapSource = 'builtin-china';
    map.mapImage = '';
    map.mapWidth = BUILTIN_CHINA_MAP.width;
    map.mapHeight = BUILTIN_CHINA_MAP.height;
    map.anchors = sample.anchors;
    map.cards = sample.cards;
    map.lines = sample.lines;
  });
}

/* -------------------------------------------------------------------------- */
/*                            事件流组件属性更新                               */
/* -------------------------------------------------------------------------- */

type EventStreamItemField =
  | 'time'
  | 'title'
  | 'description'
  | 'categoryId'
  | 'badge'
  | 'badgeColor'
  | 'imageUrl'
  | 'sourceName'
  | 'sourceAvatar'
  | 'sourceText'
  | 'sortTime'
  | 'mediaPosition'
  | 'detail'
  | 'sourceUrl'
  | 'anchorId';

/** 更新事件流条目字段 */
function setEventStreamItemField(
  index: number,
  field: EventStreamItemField,
  value: string,
): void {
  commit((draft) => {
    const item = (draft as EventStreamProps).items[index];
    if (!item) {
      return;
    }
    (item as unknown as Record<string, string>)[field] = value;
  });
}

function addEventStreamItem(): void {
  commit((draft) => {
    const stream = draft as EventStreamProps;
    stream.items.push({
      id: `item_${uuidv4()}`,
      time: '',
      title: `新事件 ${stream.items.length + 1}`,
      description: '',
      categoryId: '',
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    });
  });
}

function removeEventStreamItem(index: number): void {
  commit((draft) => {
    (draft as EventStreamProps).items.splice(index, 1);
  });
}

function setEventStreamCategoryName(index: number, value: string): void {
  commit((draft) => {
    const category = (draft as EventStreamProps).categories[index];
    if (category) {
      category.name = value;
    }
  });
}

function addEventStreamCategory(): void {
  commit((draft) => {
    const stream = draft as EventStreamProps;
    stream.categories.push({
      id: `category_${uuidv4()}`,
      name: `分类 ${stream.categories.length + 1}`,
    });
  });
}

function removeEventStreamCategory(index: number): void {
  commit((draft) => {
    const stream = draft as EventStreamProps;
    const removed = stream.categories[index];
    if (!removed) {
      return;
    }
    stream.categories.splice(index, 1);
    for (const item of stream.items) {
      if (item.categoryId === removed.id) {
        item.categoryId = '';
      }
    }
    if (stream.activeCategoryId === removed.id) {
      stream.activeCategoryId = '';
    }
  });
}

/** 设置事件流排序方式 */
function setEventStreamSortOrder(value: string | number | boolean | undefined): void {
  setEventStreamField('sortOrder', value === 'asc' ? 'asc' : 'desc');
}

/* -------------------------------------------------------------------------- */
/*                            对照板组件属性更新                               */
/* -------------------------------------------------------------------------- */

function setComparisonSectionTitle(index: number, value: string): void {
  commit((draft) => {
    const section = (draft as ComparisonBoardProps).sections[index];
    if (section) {
      section.title = value;
    }
  });
}

function setComparisonSectionColor(index: number, value: string | null): void {
  commit((draft) => {
    const section = (draft as ComparisonBoardProps).sections[index];
    if (!section) return;
    if (value) {
      section.color = value;
    } else {
      delete section.color;
    }
  });
}

function addComparisonSection(): void {
  commit((draft) => {
    const board = draft as ComparisonBoardProps;
    board.sections.push({
      id: `section_${uuidv4()}`,
      title: `分区 ${board.sections.length + 1}`,
      rows: [],
    });
  });
}

function removeComparisonSection(index: number): void {
  commit((draft) => {
    (draft as ComparisonBoardProps).sections.splice(index, 1);
  });
}

function addComparisonColumn(): void {
  commit((draft) => {
    const board = draft as ComparisonBoardProps;
    if (board.columns.length >= MAX_COMPARISON_COLUMNS) return;
    const col: ComparisonColumn = {
      id: `col_${uuidv4()}`,
      title: `方案 ${board.columns.length + 1}`,
      width: 1,
      color: '#4b5563',
      bgColor: '#f8fafc',
      textColor: '#1f2937',
    };
    board.columns.push(col);
    for (const section of board.sections) {
      for (const row of section.rows) {
        row.cells[col.id] = { title: '', subtitle: '', logos: [] };
      }
    }
  });
}

function removeComparisonColumn(columnIndex: number): void {
  commit((draft) => {
    const board = draft as ComparisonBoardProps;
    if (board.columns.length <= 2) return;
    const removed = board.columns[columnIndex];
    board.columns.splice(columnIndex, 1);
    for (const section of board.sections) {
      for (const row of section.rows) {
        if (removed) delete row.cells[removed.id];
        if (removed && row.highlightColumnId === removed.id) {
          row.highlightColumnId = '';
        }
      }
    }
  });
}

function setComparisonColumnField<K extends keyof ComparisonColumn>(
  columnIndex: number,
  field: K,
  value: ComparisonColumn[K],
): void {
  commit((draft) => {
    const col = (draft as ComparisonBoardProps).columns[columnIndex];
    if (col) {
      col[field] = value;
    }
  });
}

function setComparisonRowMeta(
  sectionIndex: number,
  rowIndex: number,
  field: 'source' | 'highlightColumnId',
  value: string,
): void {
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (row) {
      row[field] = value;
    }
  });
}

function setComparisonCellText(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  field: 'title' | 'subtitle',
  value: string,
): void {
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!row) return;
    const cell = row.cells[colId] ?? { title: '' };
    cell[field] = value;
    row.cells[colId] = cell;
  });
}

const CELL_CHART_OPTIONS: Array<{ label: string; type: ComponentType }> = [
  { label: '折线图', type: ComponentType.LineChart },
  { label: '柱状图', type: ComponentType.BarChart },
  { label: '面积图', type: ComponentType.AreaChart },
  { label: 'K线图', type: ComponentType.CandlestickChart },
  { label: '矩形面积图', type: ComponentType.TreemapChart },
  { label: '饼状图', type: ComponentType.PieChart },
  { label: '雷达图', type: ComponentType.RadarChart },
  { label: '仪表盘', type: ComponentType.GaugeChart },
  { label: '矩阵坐标图', type: ComponentType.MatrixChart },
  { label: '象形柱图', type: ComponentType.PictorialBarChart },
];

const cellEmbedTypeDrafts = ref<Record<string, string>>({});
const cellRichTextareas = new Map<string, HTMLTextAreaElement>();

function comparisonCellUiKey(sectionIndex: number, rowIndex: number, colId: string): string {
  return `${sectionIndex}:${rowIndex}:${colId}`;
}

function getCellEmbedTypeDraft(sectionIndex: number, rowIndex: number, colId: string): ComponentType {
  const raw = cellEmbedTypeDrafts.value[comparisonCellUiKey(sectionIndex, rowIndex, colId)];
  const found = CELL_CHART_OPTIONS.find((opt) => opt.type === raw);
  return found ? found.type : ComponentType.LineChart;
}

function setCellEmbedTypeDraft(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  value: string,
): void {
  cellEmbedTypeDrafts.value[comparisonCellUiKey(sectionIndex, rowIndex, colId)] = value;
}

function getCellChartLabel(type: ComponentType): string {
  return CELL_CHART_OPTIONS.find((opt) => opt.type === type)?.label ?? type;
}

function setComparisonColumnMinWidth(value: number | undefined): void {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
  setComparisonBoardField('columnMinWidth', Math.min(400, Math.max(0, num)));
}

function commitComparisonCellRichText(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  value: string,
): void {
  const cleaned = value.trim() ? sanitizeRichTextHtml(value).html : '';
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!row) return;
    const cell = row.cells[colId] ?? { title: '' };
    if (cleaned.trim()) cell.richText = cleaned;
    else delete cell.richText;
    row.cells[colId] = cell;
  });
}

function resolveNativeTextarea(el: unknown): HTMLTextAreaElement | null {
  if (!el) return null;
  if (el instanceof HTMLTextAreaElement) return el;
  const host = el as {
    $el?: HTMLElement;
    textarea?: HTMLTextAreaElement;
    ref?: HTMLTextAreaElement;
  };
  if (host.textarea instanceof HTMLTextAreaElement) return host.textarea;
  if (host.ref instanceof HTMLTextAreaElement) return host.ref;
  return host.$el?.querySelector('textarea') ?? null;
}

function setCellRichTextareaRef(
  el: unknown,
  sectionIndex: number,
  rowIndex: number,
  colId: string,
): void {
  const key = comparisonCellUiKey(sectionIndex, rowIndex, colId);
  const ta = resolveNativeTextarea(el);
  if (ta) cellRichTextareas.set(key, ta);
  else cellRichTextareas.delete(key);
}

function formatComparisonCellRichText(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  action: 'bold' | 'italic' | 'list' | 'clear',
): void {
  const row = comparisonBoardProps.value.sections[sectionIndex]?.rows[rowIndex];
  if (!row) return;
  const raw = row.cells[colId]?.richText ?? '';
  const key = comparisonCellUiKey(sectionIndex, rowIndex, colId);
  const ta = cellRichTextareas.get(key);
  let start = ta ? Math.max(0, Math.min(raw.length, ta.selectionStart)) : raw.length;
  let end = ta ? Math.max(0, Math.min(raw.length, ta.selectionEnd)) : raw.length;
  if (start > end) [start, end] = [end, start];
  const selected = raw.slice(start, end);

  let nextHtml = raw;
  let caretPos = end;
  if (action === 'bold') {
    nextHtml = `${raw.slice(0, start)}<strong>${selected}</strong>${raw.slice(end)}`;
    caretPos = start + 8 + selected.length;
  } else if (action === 'italic') {
    nextHtml = `${raw.slice(0, start)}<em>${selected}</em>${raw.slice(end)}`;
    caretPos = start + 4 + selected.length;
  } else if (action === 'list') {
    const lines = selected ? selected.split(/\r?\n/) : ['列表项'];
    const listHtml = `<ul>${lines.map((line) => `<li>${line}</li>`).join('')}</ul>`;
    nextHtml = `${raw.slice(0, start)}${listHtml}${raw.slice(end)}`;
    caretPos = start + listHtml.length;
  } else {
    const target = selected || raw;
    const stripped = target.replace(/<\/?[^>]+>/g, '');
    nextHtml = selected
      ? `${raw.slice(0, start)}${stripped}${raw.slice(end)}`
      : stripped;
    caretPos = selected ? start + stripped.length : nextHtml.length;
  }

  const sanitized = sanitizeRichTextHtml(nextHtml).html;
  commit((draft) => {
    const draftRow = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!draftRow) return;
    const cell = draftRow.cells[colId] ?? { title: '' };
    if (sanitized.trim()) cell.richText = sanitized;
    else delete cell.richText;
    draftRow.cells[colId] = cell;
  });

  nextTick(() => {
    const el = cellRichTextareas.get(key);
    if (el) {
      el.focus();
      try {
        el.setSelectionRange(Math.min(caretPos, el.value.length), Math.min(caretPos, el.value.length));
      } catch {
        // 忽略不支持选区的环境
      }
    }
  });
}

function getComparisonCellRichPreview(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
): string {
  return comparisonBoardProps.value.sections[sectionIndex]?.rows[rowIndex]?.cells[colId]?.richText ?? '';
}

function addComparisonCellEmbed(sectionIndex: number, rowIndex: number, colId: string): void {
  const type = getCellEmbedTypeDraft(sectionIndex, rowIndex, colId);
  const created = createDefaultPropsForComponentType(type, `${type}_${uuidv4()}`);
  created.height = 240;
  created.x = 0;
  created.y = 0;
  delete created.parentId;
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!row) return;
    const cell = row.cells[colId] ?? { title: '' };
    if (!Array.isArray(cell.embeds)) cell.embeds = [];
    cell.embeds.push(created);
    row.cells[colId] = cell;
  });
}

function removeComparisonCellEmbed(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  embedIndex: number,
): void {
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    const embeds = row?.cells[colId]?.embeds;
    if (embeds && embedIndex >= 0 && embedIndex < embeds.length) {
      embeds.splice(embedIndex, 1);
    }
  });
}

/** 设置对照行某列的媒体标识（换行或全角逗号分隔，避免 DataURL 被切分） */
function setComparisonCellLogos(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  value: string,
): void {
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!row) return;
    const logos = value
      .split(/[\n\r，]+/)
      .map((logo) => logo.trim())
      .filter(Boolean);
    const cell = row.cells[colId] ?? { title: '' };
    cell.logos = logos;
    row.cells[colId] = cell;
  });
}

function appendComparisonLogoUrl(
  sectionIndex: number,
  rowIndex: number,
  colId: string,
  url: string,
): void {
  if (!url) return;
  commit((draft) => {
    const row = (draft as ComparisonBoardProps).sections[sectionIndex]?.rows[rowIndex];
    if (!row) return;
    const cell = row.cells[colId] ?? { title: '' };
    const list = [...(cell.logos ?? [])];
    if (!list.includes(url)) list.push(url);
    cell.logos = list;
    row.cells[colId] = cell;
  });
}

/* 数字看板条目编辑 */
function addStatItem(): void {
  commit((draft) => {
    const grid = draft as StatGridProps;
    grid.items.push({
      id: `stat_${uuidv4()}`,
      value: 0,
      unit: '',
      prefix: '',
      label: `指标 ${grid.items.length + 1}`,
      note: '',
      trend: '',
      trendDirection: 'flat',
      color: '',
    });
  });
}

function removeStatItem(index: number): void {
  commit((draft) => {
    (draft as StatGridProps).items.splice(index, 1);
  });
}

function setStatItemField<K extends keyof StatItem>(
  index: number,
  field: K,
  value: StatItem[K],
): void {
  commit((draft) => {
    const item = (draft as StatGridProps).items[index];
    if (item) {
      item[field] = value;
    }
  });
}

function setStatItemColor(index: number, value: string | null): void {
  commit((draft) => {
    const item = (draft as StatGridProps).items[index];
    if (item) item.color = value || '';
  });
}

function getStatTrendPreview(item: StatItem): string {
  const result = resolveStatTrend(item);
  if (!result) return '基期无效（或为 0）且无手填趋势，不显示趋势行';
  const arrow = result.direction === 'up' ? '↑' : result.direction === 'down' ? '↓' : '→';
  return `${arrow} ${result.text}`;
}

/** 向多头像层叠节点追加头像 URL */
function appendRelationNodeAvatarUrl(index: number, url: string): void {
  if (!url) return;
  commit((draft) => {
    const node = (draft as GenericRelationGraphProps).nodes[index];
    if (!node) return;
    const list = [...(node.avatars ?? [])];
    if (!list.includes(url)) list.push(url);
    node.avatars = list;
  });
}

function addComparisonRow(sectionIndex: number): void {
  commit((draft) => {
    const section = (draft as ComparisonBoardProps).sections[sectionIndex];
    if (!section) {
      return;
    }
    const board = draft as ComparisonBoardProps;
    const cells: Record<string, { title: string; subtitle?: string; logos?: string[] }> = {};
    for (const col of board.columns) {
      cells[col.id] = { title: `${col.title || '列'}内容`, subtitle: '', logos: [] };
    }
    section.rows.push({
      id: `row_${uuidv4()}`,
      cells,
      source: '',
      highlightColumnId: '',
    });
  });
}

function removeComparisonRow(sectionIndex: number, rowIndex: number): void {
  commit((draft) => {
    (draft as ComparisonBoardProps).sections[sectionIndex]?.rows.splice(rowIndex, 1);
  });
}

/* -------------------------------------------------------------------------- */
/*                          社媒帖子卡片属性更新                               */
/* -------------------------------------------------------------------------- */

function setSocialPostCardTheme(value: string): void {
  setSocialPostCardField('theme', value === 'dark' ? 'dark' : 'light');
}

function setSocialPostCardMetric(
  key: keyof SocialPostMetrics,
  value: number | undefined,
): void {
  commit((draft) => {
    const card = draft as SocialPostCardProps;
    card.metrics = {
      ...card.metrics,
      [key]: Math.max(0, Math.round(toNumber(value))),
    };
  });
}

function setSocialPostImage(index: number, value: string): void {
  commit((draft) => {
    const card = draft as SocialPostCardProps;
    if (index >= 0 && index < card.images.length) {
      card.images[index] = value;
    }
  });
}

function addSocialPostImage(): void {
  commit((draft) => {
    (draft as SocialPostCardProps).images.push('');
  });
}

function removeSocialPostImage(index: number): void {
  commit((draft) => {
    (draft as SocialPostCardProps).images.splice(index, 1);
  });
}

/** 当前组件所在的父容器（仅显式 parentId 归属） */
const parentContainer = computed<ContainerProps | null>(() => {
  if (!localComponent.value?.parentId || !props.allComponents) return null;
  return findContainerParent(localComponent.value, props.allComponents);
});

const isInFlowParent = computed(() => parentContainer.value?.layoutMode === 'flow');
const isFlowPlaced = computed(
  () => isInFlowParent.value && (baseProps.value.flowPlacement ?? 'flow') !== 'absolute',
);
const isAutoHeightTypeSelected = computed(() =>
  componentType.value ? AUTO_HEIGHT_COMPONENT_TYPES.includes(componentType.value) : false,
);

const containerThemeMerged = computed<Required<ContainerThemeTokens>>(() =>
  withDefaultTypography(containerProps.value?.theme),
);

const applyThemeToBackground = ref(true);

/** 额外配色预设（仅 8 色，不含排版令牌） */
const COLOR_ONLY_PRESETS: VisualStylePreset[] = [
  {
    key: 'classic',
    name: '金墨纸色',
    summary: '仅配色',
    layoutHints: '',
    tokens: {
      ink: '#1F2937',
      paper: '#F7F4ED',
      accent: '#8A6A24',
      muted: '#6B7280',
      line: '#E6DFD2',
      success: '#15803D',
      warning: '#B45309',
      danger: '#DC2626',
    },
  },
  {
    key: 'classic',
    name: '杂志墨绿',
    summary: '仅配色',
    layoutHints: '',
    tokens: {
      ink: '#1E2B26',
      paper: '#F3F6F2',
      accent: '#1F6B4F',
      muted: '#64746C',
      line: '#DCE6DF',
      success: '#15803D',
      warning: '#B45309',
      danger: '#DC2626',
    },
  },
  {
    key: 'classic',
    name: '暗色',
    summary: '仅配色',
    layoutHints: '',
    tokens: {
      ink: '#F3F4F6',
      paper: '#111827',
      accent: '#60A5FA',
      muted: '#9CA3AF',
      line: '#374151',
      success: '#34D399',
      warning: '#FBBF24',
      danger: '#F87171',
    },
  },
];

const THEME_TOKEN_FIELDS: Array<{ key: ThemeColorKey; label: string }> = [
  { key: 'ink', label: '主文字色 ink' },
  { key: 'paper', label: '页面底色 paper' },
  { key: 'accent', label: '强调色 accent' },
  { key: 'muted', label: '次要文字 muted' },
  { key: 'line', label: '分隔线 line' },
  { key: 'success', label: '正向色 success' },
  { key: 'warning', label: '提醒色 warning' },
  { key: 'danger', label: '警示色 danger' },
];

const THEME_FONT_OPTIONS = [
  { label: '雅黑（默认）', value: "'Microsoft YaHei', 'PingFang SC', sans-serif" },
  { label: '黑体 / 无衬线', value: "'Helvetica Neue', Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif" },
  { label: '宋体 / 衬线', value: "Georgia, 'Times New Roman', 'Songti SC', SimSun, serif" },
  { label: '楷体', value: "'KaiTi', 'STKaiti', 'Microsoft YaHei', serif" },
];

const THEME_HEADING_DECOR_OPTIONS = [
  { label: '序号徽标 + 分隔线', value: 'divider' },
  { label: '顶部细线', value: 'top-rule' },
  { label: '左侧粗竖条', value: 'left-bar' },
  { label: '标题短下划线', value: 'underline' },
  { label: '上下双线（报刊）', value: 'double-rule' },
  { label: '仅标题', value: 'plain' },
];

const THEME_CARD_SHADOW_OPTIONS = [
  { label: '无阴影', value: 'none' },
  { label: '浅阴影', value: 'soft' },
  { label: '明显阴影', value: 'strong' },
];

function setThemeToken(key: ThemeColorKey, value: string): void {
  commit((draft) => {
    const c = draft as ContainerProps;
    c.theme = { ...DEFAULT_CONTAINER_THEME, ...(c.theme ?? {}), [key]: value };
  });
}

function setThemeFont(
  key: 'fontHeading' | 'fontBody',
  value: string | number | boolean | undefined,
): void {
  commit((draft) => {
    const c = draft as ContainerProps;
    const next = { ...DEFAULT_CONTAINER_THEME, ...(c.theme ?? {}) };
    const font = String(value ?? '');
    if (font) {
      next[key] = font;
    } else {
      delete next[key];
    }
    c.theme = next;
  });
}

function setThemeNumber(
  key: 'headingWeight' | 'fontSizeH2' | 'fontSizeH3' | 'fontSizeBody' | 'lineHeightBody' | 'radius',
  value: number | undefined,
): void {
  commit((draft) => {
    const c = draft as ContainerProps;
    const next = { ...DEFAULT_CONTAINER_THEME, ...(c.theme ?? {}) };
    if (value === undefined || !Number.isFinite(value)) {
      delete next[key];
    } else {
      next[key] = value;
    }
    c.theme = next;
  });
}

function setThemeChoice(
  key: 'headingDecor' | 'cardShadow',
  value: string | number | boolean | undefined,
): void {
  commit((draft) => {
    const c = draft as ContainerProps;
    const next = { ...DEFAULT_CONTAINER_THEME, ...(c.theme ?? {}) };
    if (value === 'default') {
      delete next[key];
    } else if (key === 'headingDecor') {
      next.headingDecor = value as ContainerThemeTokens['headingDecor'];
    } else {
      next.cardShadow = value as ContainerThemeTokens['cardShadow'];
    }
    c.theme = next;
  });
}

/**
 * 应用风格预设：整体替换为预设令牌。
 * keepTypography 为 true（仅配色预设）时保留当前已设置的排版令牌。
 */
function applyThemePreset(preset: VisualStylePreset): void {
  const tokens = preset.tokens;
  commit((draft) => {
    const c = draft as ContainerProps;
    const current: Partial<ContainerThemeTokens> = c.theme ?? {};
    c.theme = {
      ...tokens,
      ...(preset.key === 'classic'
        ? {
            fontHeading: current.fontHeading,
            fontBody: current.fontBody,
            headingWeight: current.headingWeight,
            fontSizeH2: current.fontSizeH2,
            fontSizeH3: current.fontSizeH3,
            fontSizeBody: current.fontSizeBody,
            lineHeightBody: current.lineHeightBody,
            headingDecor: current.headingDecor,
            radius: current.radius,
            cardShadow: current.cardShadow,
          }
        : {}),
    };
    if (applyThemeToBackground.value) {
      c.backgroundColor = tokens.paper;
    }
  });
}

function applyPaperToBackground(): void {
  commit((draft) => {
    const c = draft as ContainerProps;
    const paper = c.theme?.paper || containerThemeMerged.value.paper;
    c.backgroundColor = paper;
  });
}

function handleLayoutModeChange(value: string | number | boolean | undefined): void {
  if (!localComponent.value) return;
  emit('convertLayout', localComponent.value.id, value === 'absolute' ? 'absolute' : 'flow');
}

function setFlowDirection(value: string | number | boolean | undefined): void {
  setContainerField('flowDirection', value === 'horizontal' ? 'horizontal' : 'vertical');
}

function setFlowPlacement(value: string | number | boolean | undefined): void {
  setBaseField('flowPlacement', value === 'absolute' ? 'absolute' : 'flow');
}

function setProfileTheme(value: string | number | boolean | undefined): void {
  const next: ProfileCardProps['theme'] =
    value === 'dark' ? 'dark' : value === 'paper' ? 'paper' : 'light';
  commit((draft) => {
    const card = draft as ProfileCardProps;
    card.theme = next;
    card.backgroundColor =
      next === 'dark' ? '#151C28' : next === 'paper' ? '#F7F4ED' : '#FFFFFF';
    card.borderColor = next === 'dark' ? '#2D3748' : '#E5E7EB';
  });
}

function setProfileLayout(value: string | number | boolean | undefined): void {
  const layout: ProfileCardProps['layout'] =
    value === 'vertical' ? 'vertical' : value === 'compact' ? 'compact' : 'horizontal';
  setProfileCardField('layout', layout);
}

function setProfileFieldColumns(value: string | number): void {
  const next: ProfileCardProps['fieldColumns'] =
    value === 2 || value === '2' ? 2 : value === 3 || value === '3' ? 3 : 'auto';
  setProfileCardField('fieldColumns', next);
}

const setProfileCardField = createFieldSetter<ProfileCardProps>();
const setSectionHeadingField = createFieldSetter<SectionHeadingProps>();
const setTocField = createFieldSetter<TocProps>();
const setSourceListField = createFieldSetter<SourceListProps>();
const setNoteListField = createFieldSetter<NoteListProps>();

const SOURCE_FONT_OPTIONS = [
  { label: '默认字体（跟随主题）', value: '' },
  { label: '微软雅黑', value: 'Microsoft YaHei' },
  { label: '宋体', value: 'SimSun' },
  { label: '黑体', value: 'SimHei' },
  { label: '楷体', value: 'KaiTi' },
  { label: '仿宋', value: 'FangSong' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Times New Roman', value: 'Times New Roman' },
  { label: 'Georgia', value: 'Georgia' },
];

type SourceIconNumberField =
  | 'titleIconWidth'
  | 'titleIconHeight'
  | 'titleIconBorderRadius'
  | 'listIconWidth'
  | 'listIconHeight'
  | 'listIconBorderRadius';

function setSourceIconNumber(field: SourceIconNumberField, value: number | undefined): void {
  const isRadius = field.endsWith('BorderRadius');
  const fallback = isRadius ? 0 : field.startsWith('titleIcon') ? 20 : 16;
  const rounded = Math.round(toLogoNumber(value, fallback));
  setSourceListField(
    field,
    isRadius
      ? Math.min(100, Math.max(0, rounded))
      : Math.min(200, Math.max(8, rounded)),
  );
}

function setSourceFontSize(
  field: 'titleFontSize' | 'listFontSize',
  value: number | undefined,
): void {
  const fallback = field === 'titleFontSize' ? 14 : 13;
  const rounded = Math.round(toLogoNumber(value, fallback));
  setSourceListField(field, Math.min(72, Math.max(8, rounded)));
}

function setSectionLevel(value: string | number): void {
  setSectionHeadingField('level', Number(value) === 3 ? 3 : 2);
}

function setTocMaxLevel(value: string | number): void {
  setTocField('maxLevel', Number(value) === 2 ? 2 : 3);
}

function setSectionAnchorId(value: string): void {
  setSectionHeadingField('anchorId', value.replace(/[^A-Za-z0-9_-]/g, ''));
}

function setProfileTags(value: string): void {
  const tags = value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
  setProfileCardField('tags', tags);
}

function setProfileOptionalColor(value: string | null): void {
  if (componentType.value === ComponentType.ProfileCard) {
    setProfileCardField('accentColor', toText(value));
  } else if (componentType.value === ComponentType.SectionHeading) {
    setSectionHeadingField('accentColor', toText(value));
  } else if (componentType.value === ComponentType.Toc) {
    setTocField('accentColor', toText(value));
  } else if (componentType.value === ComponentType.SourceList) {
    setSourceListField('accentColor', toText(value));
  }
}

function addProfileField(): void {
  commit((draft) => {
    (draft as ProfileCardProps).fields.push({
      id: `field_${uuidv4()}`,
      label: '字段名称',
      value: '',
      icon: '',
    });
  });
}

function setProfileFieldValue(fieldId: string, key: keyof ProfileFieldItem, value: string): void {
  commit((draft) => {
    const field = (draft as ProfileCardProps).fields.find((item) => item.id === fieldId);
    if (field) field[key] = value;
  });
}

function removeProfileField(index: number): void {
  commit((draft) => {
    (draft as ProfileCardProps).fields.splice(index, 1);
  });
}

function moveArrayItem<T>(list: T[], index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(target, 0, item);
}

function moveProfileField(index: number, delta: number): void {
  commit((draft) => {
    moveArrayItem((draft as ProfileCardProps).fields, index, delta);
  });
}

function addSourceItem(): void {
  commit((draft) => {
    (draft as SourceListProps).items.push({
      id: `source_${uuidv4()}`,
      title: '新信源标题',
      publisher: '',
      date: '',
      url: '',
      type: 'media',
      verificationStatus: 'reported',
      note: '',
    });
  });
}

function removeSourceItem(index: number): void {
  commit((draft) => {
    (draft as SourceListProps).items.splice(index, 1);
  });
}

function moveSourceItem(index: number, delta: number): void {
  commit((draft) => {
    moveArrayItem((draft as SourceListProps).items, index, delta);
  });
}

function addNoteItem(): void {
  commit((draft) => {
    const list = draft as NoteListProps;
    if (!Array.isArray(list.items)) list.items = [];
    list.items.push({
      id: `note_${uuidv4()}`,
      kind: 'inference',
      label: '',
      content: '',
      sourceId: '',
    });
  });
}

function removeNoteItem(index: number): void {
  commit((draft) => {
    (draft as NoteListProps).items.splice(index, 1);
  });
}

function moveNoteItem(index: number, delta: number): void {
  commit((draft) => {
    moveArrayItem((draft as NoteListProps).items, index, delta);
  });
}

function setNoteItemField<K extends keyof NoteItem>(
  index: number,
  key: K,
  value: NoteItem[K],
): void {
  commit((draft) => {
    const item = (draft as NoteListProps).items[index];
    if (item) item[key] = value;
  });
}

function setSourceItemField<K extends keyof SourceItem>(
  sourceId: string,
  key: K,
  value: SourceItem[K],
): void {
  commit((draft) => {
    const item = (draft as SourceListProps).items.find((entry) => entry.id === sourceId);
    if (item) item[key] = value;
  });
}

function setSourceType(sourceId: string, value: string): void {
  setSourceItemField(sourceId, 'type', value as SourceType);
}

function setVerificationStatus(sourceId: string, value: string): void {
  setSourceItemField(sourceId, 'verificationStatus', value as VerificationStatus);
}

/** 折叠面板展开项变更（手风琴模式仅保留一个展开项） */
function handleCollapseChange(value: string | number | Array<string | number>): void {
  activeName.value = Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
}
</script>

<template>
  <div class="property-panel-content">
    <el-empty
      v-if="!localComponent"
      description="请选择一个组件"
    />

    <el-form
      v-else
      class="property-form"
      label-width="100px"
      size="small"
    >
      <el-collapse
        accordion
        :model-value="activeName"
        @update:model-value="handleCollapseChange"
      >
        <!-- 基础属性 -->
        <el-collapse-item title="基础属性" name="base">
          <el-form-item label="组件名称">
            <el-input
              :model-value="baseProps.name"
              @update:model-value="(value: string) => setBaseField('name', value)"
            />
          </el-form-item>
          <el-form-item
            v-if="!embedLayout && !isFlowPlaced"
            :label="isInFlowParent && baseProps.flowPlacement === 'absolute' ? '局部X坐标(px)' : 'X坐标(px)'"
          >
            <el-input-number
              :model-value="baseProps.x"
              @update:model-value="(value: number | undefined) => setBaseField('x', toNumber(value))"
            />
          </el-form-item>
          <el-form-item
            v-if="!embedLayout && !isFlowPlaced"
            :label="isInFlowParent && baseProps.flowPlacement === 'absolute' ? '局部Y坐标(px)' : 'Y坐标(px)'"
          >
            <el-input-number
              :model-value="baseProps.y"
              @update:model-value="(value: number | undefined) => setBaseField('y', toNumber(value))"
            />
          </el-form-item>

          <!-- 流式父容器内的流内属性 -->
          <template v-if="isInFlowParent && !embedLayout">
            <el-form-item v-if="isFlowPlaced" label="流内顺序">
              <div class="preset-button-wrap">
                <el-button size="small" @click="emit('reorder', baseProps.id, 'up')">上移</el-button>
                <el-button size="small" @click="emit('reorder', baseProps.id, 'down')">下移</el-button>
                <el-button size="small" @click="emit('reorder', baseProps.id, 'top')">置顶</el-button>
                <el-button size="small" @click="emit('reorder', baseProps.id, 'bottom')">置底</el-button>
              </div>
            </el-form-item>
            <el-form-item label="流内排列">
              <el-radio-group
                :model-value="baseProps.flowPlacement ?? 'flow'"
                @update:model-value="setFlowPlacement"
              >
                <el-radio value="flow">流内排列</el-radio>
                <el-radio value="absolute">局部悬浮</el-radio>
              </el-radio-group>
            </el-form-item>
            <template v-if="isFlowPlaced">
              <el-form-item label="通栏显示">
                <el-switch
                  :model-value="baseProps.flowFullBleed ?? false"
                  @update:model-value="(value: boolean | string | number) => setBaseField('flowFullBleed', Boolean(value))"
                />
              </el-form-item>
              <el-form-item label="吸顶定位">
                <el-switch
                  :model-value="baseProps.flowSticky ?? false"
                  @update:model-value="(value: boolean | string | number) => setBaseField('flowSticky', Boolean(value))"
                />
              </el-form-item>
              <el-form-item v-if="baseProps.flowSticky" label="吸顶偏移(px)">
                <el-input-number
                  :model-value="baseProps.flowStickyTop ?? 16"
                  :min="0"
                  @update:model-value="(value: number | undefined) => setBaseField('flowStickyTop', toNumber(value))"
                />
              </el-form-item>
            </template>
          </template>

          <el-form-item label="宽度(px)">
            <el-input-number
              :model-value="baseProps.width"
              :min="0"
              @update:model-value="(value: number | undefined) => setBaseField('width', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="高度(px)">
            <el-input-number
              :model-value="baseProps.height"
              :min="0"
              @update:model-value="(value: number | undefined) => setBaseField('height', toNumber(value))"
            />
          </el-form-item>
          <div v-if="isAutoHeightTypeSelected && baseProps.height > 0" class="table-selection-hint">
            <div>该组件支持自适应高度，固定高度可能导致内容滚动或裁剪。</div>
            <el-button size="small" link type="primary" @click="setBaseField('height', 0)">
              恢复自适应高度
            </el-button>
          </div>
          <el-form-item
            v-if="componentType === ComponentType.Container"
            label="最小高度(px)"
          >
            <el-input-number
              :model-value="containerProps.minHeight"
              :min="0"
              @update:model-value="(value: number | undefined) => setContainerField('minHeight', toNumber(value))"
            />
          </el-form-item>
          <el-form-item v-if="!embedLayout" label="层级深度">
            <el-input-number
              :model-value="baseProps.zIndex"
              :min="0"
              @update:model-value="(value: number | undefined) => setBaseField('zIndex', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="背景颜色">
            <el-color-picker
              :model-value="baseProps.backgroundColor"
              @update:model-value="(value: string | null) => setBaseField('backgroundColor', toText(value))"
            />
          </el-form-item>
          <el-form-item
            v-if="componentType === ComponentType.Container"
            label="背景图片"
          >
            <MediaUrlPicker
              :model-value="containerProps.backgroundImage ?? ''"
              placeholder="请输入背景图片网络 URL，或选择本地图片"
              @update:model-value="(value: string) => setContainerField('backgroundImage', value)"
            />
          </el-form-item>
          <el-form-item
            v-if="componentType === ComponentType.Container && (containerProps.backgroundImage ?? '')"
            label="缩放模式"
          >
            <el-select
              :model-value="containerProps.backgroundImageMode ?? 'normal'"
              @update:model-value="setContainerBackgroundImageMode"
            >
              <el-option label="正常" value="normal" />
              <el-option label="平铺" value="tile" />
              <el-option label="拉伸" value="stretch" />
              <el-option label="等比填充" value="cover" />
              <el-option label="等比适应" value="contain" />
            </el-select>
          </el-form-item>
        </el-collapse-item>

        <!-- 间距属性 -->
        <el-collapse-item title="间距属性" name="spacing">
          <el-form-item label="外边距">
            <div class="spacing-grid">
              <div
                v-for="direction in spacingDirections"
                :key="direction.key"
                class="spacing-cell"
              >
                <span class="spacing-caption">{{ direction.label }}</span>
                <el-input-number
                  :model-value="baseProps.margin[direction.key]"
                  :min="0"
                  @update:model-value="(value: number | undefined) => setSpacingField('margin', direction.key, toNumber(value))"
                />
              </div>
            </div>
          </el-form-item>
          <el-form-item label="内边距">
            <div class="spacing-grid">
              <div
                v-for="direction in spacingDirections"
                :key="direction.key"
                class="spacing-cell"
              >
                <span class="spacing-caption">{{ direction.label }}</span>
                <el-input-number
                  :model-value="baseProps.padding[direction.key]"
                  :min="0"
                  @update:model-value="(value: number | undefined) => setSpacingField('padding', direction.key, toNumber(value))"
                />
              </div>
            </div>
          </el-form-item>
        </el-collapse-item>

        <!-- 边框属性 -->
        <el-collapse-item title="边框属性" name="border">
          <el-form-item label="边框宽度">
            <el-input-number
              :model-value="baseProps.borderWidth"
              :min="0"
              @update:model-value="(value: number | undefined) => setBaseField('borderWidth', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="边框样式">
            <el-select
              :model-value="baseProps.borderStyle"
              @update:model-value="(value: string) => setBaseField('borderStyle', value)"
            >
              <el-option label="实线" value="solid" />
              <el-option label="虚线" value="dashed" />
              <el-option label="点线" value="dotted" />
            </el-select>
          </el-form-item>
          <el-form-item label="边框颜色">
            <el-color-picker
              :model-value="baseProps.borderColor"
              @update:model-value="(value: string | null) => setBaseField('borderColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="外壳圆角(px)">
            <el-input-number
              :model-value="baseProps.boxBorderRadius ?? 0"
              :min="0"
              :max="200"
              @update:model-value="(value: number | undefined) => setBaseField('boxBorderRadius', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="外壳阴影">
            <el-select
              :model-value="baseProps.boxShadow ?? ''"
              @update:model-value="(value: string) => setBaseField('boxShadow', value)"
            >
              <el-option label="无阴影" value="" />
              <el-option label="柔和浮起" value="0 4px 16px rgba(31, 42, 68, 0.08)" />
              <el-option label="明显悬浮" value="0 10px 28px rgba(31, 42, 68, 0.16)" />
              <el-option label="硬朗贴纸影" value="4px 5px 0 rgba(31, 42, 68, 0.18)" />
            </el-select>
          </el-form-item>
        </el-collapse-item>

        <!-- 富文本混排属性（仅嵌入富文本的非文本组件显示） -->
        <el-collapse-item
          v-if="embedLayout"
          title="混排属性"
          name="richTextEmbed"
        >
          <el-form-item label="排版模式">
            <el-radio-group
              :model-value="embedLayout.wrapMode"
              @update:model-value="setWrapMode"
            >
              <el-radio value="avoid">自动避让</el-radio>
              <el-radio value="around">文本环绕</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="embedLayout.wrapMode === 'around'"
            label="环绕位置"
          >
            <el-radio-group
              :model-value="embedLayout.floatSide"
              @update:model-value="setFloatSide"
            >
              <el-radio value="left">左环绕</el-radio>
              <el-radio value="right">右环绕</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="embedLayout.wrapMode === 'avoid'"
            label="水平对齐"
          >
            <el-radio-group
              :model-value="embedLayout.blockAlign"
              @update:model-value="setBlockAlign"
            >
              <el-radio value="left">靠左</el-radio>
              <el-radio value="center">居中</el-radio>
              <el-radio value="right">靠右</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-collapse-item>

        <!-- 页面容器 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Container"
          title="容器属性"
          name="container"
        >
          <el-form-item label="布局模式">
            <el-radio-group
              v-if="!isInFlowParent || containerProps.layoutMode === 'absolute'"
              :model-value="containerProps.layoutMode ?? 'flow'"
              @update:model-value="handleLayoutModeChange"
            >
              <el-radio value="flow">流式长文</el-radio>
              <el-radio value="absolute">绝对定位海报</el-radio>
            </el-radio-group>
            <div v-else class="flow-nested-hint">流式容器内的子容器保持流式排布</div>
          </el-form-item>
          <template v-if="(containerProps.layoutMode ?? 'flow') === 'flow'">
            <el-form-item label="流方向">
              <el-radio-group
                :model-value="containerProps.flowDirection ?? 'vertical'"
                @update:model-value="setFlowDirection"
              >
                <el-radio value="vertical">纵向文档流</el-radio>
                <el-radio value="horizontal">横向分栏行</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="流间距(px)">
              <el-input-number
                :model-value="containerProps.flowGap ?? 24"
                :min="0"
                @update:model-value="(value: number | undefined) => setContainerField('flowGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item v-if="(containerProps.flowDirection ?? 'vertical') === 'horizontal'" label="窄屏堆叠">
              <el-switch
                :model-value="containerProps.flowStackOnNarrow ?? true"
                @update:model-value="(value: boolean | string | number) => setContainerField('flowStackOnNarrow', Boolean(value))"
              />
            </el-form-item>
            <el-form-item label="快捷插入">
              <div class="preset-button-wrap">
                <el-button
                  size="small"
                  @click="emit('appendFlowPreset', containerProps.id, 'sectionHeading')"
                >
                  末尾添加章节标题
                </el-button>
                <el-button
                  size="small"
                  @click="emit('appendFlowPreset', containerProps.id, 'flowRow')"
                >
                  插入横向分栏行
                </el-button>
              </div>
            </el-form-item>
          </template>

          <div class="table-sub-title">主题配色（Theme Tokens）</div>
          <el-form-item label="视觉风格">
            <div class="preset-button-wrap">
              <el-tooltip
                v-for="preset in ALL_THEME_PRESETS"
                :key="preset.name"
                :content="preset.summary"
                placement="top"
              >
                <el-button size="small" @click="applyThemePreset(preset)">
                  {{ preset.name }}
                </el-button>
              </el-tooltip>
            </div>
          </el-form-item>
          <el-form-item label="仅换配色">
            <div class="preset-button-wrap">
              <el-button
                v-for="preset in COLOR_ONLY_PRESETS"
                :key="preset.name"
                size="small"
                @click="applyThemePreset(preset)"
              >
                {{ preset.name }}
              </el-button>
            </div>
          </el-form-item>
          <el-form-item label="预设联动背景">
            <el-checkbox v-model="applyThemeToBackground" label="应用预设时同步纸色到容器背景" />
          </el-form-item>
          <el-form-item v-for="field in THEME_TOKEN_FIELDS" :key="field.key" :label="field.label">
            <div class="table-color-field">
              <el-color-picker
                :model-value="containerThemeMerged[field.key]"
                @update:model-value="(value: string | null) => setThemeToken(field.key, toText(value) || '#000000')"
              />
              <span class="table-color-hint">{{ containerThemeMerged[field.key] }}</span>
            </div>
          </el-form-item>
          <el-button size="small" class="add-button" @click="applyPaperToBackground">
            将纸色 paper 应用到容器背景
          </el-button>

          <div class="table-sub-title">排版风格（Typography Tokens）</div>
          <el-form-item label="标题字体">
            <el-select
              :model-value="containerProps.theme?.fontHeading ?? ''"
              placeholder="默认（雅黑）"
              clearable
              style="width: 100%"
              @update:model-value="(value: string | number | boolean | undefined) => setThemeFont('fontHeading', value)"
            >
              <el-option
                v-for="opt in THEME_FONT_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="正文字体">
            <el-select
              :model-value="containerProps.theme?.fontBody ?? ''"
              placeholder="默认（雅黑）"
              clearable
              style="width: 100%"
              @update:model-value="(value: string | number | boolean | undefined) => setThemeFont('fontBody', value)"
            >
              <el-option
                v-for="opt in THEME_FONT_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="标题装饰">
            <el-select
              :model-value="containerProps.theme?.headingDecor ?? 'default'"
              style="width: 100%"
              @update:model-value="(value: string | number | boolean | undefined) => setThemeChoice('headingDecor', value)"
            >
              <el-option
                v-for="opt in THEME_HEADING_DECOR_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
              <el-option label="默认（序号徽标 + 分隔线）" value="default" />
            </el-select>
          </el-form-item>
          <el-form-item label="卡片阴影">
            <el-select
              :model-value="containerProps.theme?.cardShadow ?? 'default'"
              style="width: 100%"
              @update:model-value="(value: string | number | boolean | undefined) => setThemeChoice('cardShadow', value)"
            >
              <el-option
                v-for="opt in THEME_CARD_SHADOW_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
              <el-option label="默认（无阴影）" value="default" />
            </el-select>
          </el-form-item>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item label="标题字重">
                <el-select
                  :model-value="containerProps.theme?.headingWeight ?? 'default'"
                  style="width: 100%"
                  @update:model-value="(value: string | number | boolean | undefined) => setThemeNumber('headingWeight', value === 'default' ? undefined : Number(value))"
                >
                  <el-option v-for="w in [400, 500, 600, 700, 800, 900]" :key="w" :label="String(w)" :value="w" />
                  <el-option label="默认（800）" value="default" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="正文行高">
                <el-select
                  :model-value="containerProps.theme?.lineHeightBody ?? 'default'"
                  style="width: 100%"
                  @update:model-value="(value: string | number | boolean | undefined) => setThemeNumber('lineHeightBody', value === 'default' ? undefined : Number(value))"
                >
                  <el-option v-for="lh in [1.5, 1.6, 1.7, 1.75, 1.8, 1.9, 2]" :key="lh" :label="String(lh)" :value="lh" />
                  <el-option label="默认（1.6）" value="default" />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="12">
            <el-col :span="8">
              <el-form-item label="大标题字号">
                <el-input-number
                  :model-value="containerProps.theme?.fontSizeH2"
                  :min="18"
                  :max="56"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @update:model-value="(value: number | undefined) => setThemeNumber('fontSizeH2', value)"
                />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="小标题字号">
                <el-input-number
                  :model-value="containerProps.theme?.fontSizeH3"
                  :min="14"
                  :max="40"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @update:model-value="(value: number | undefined) => setThemeNumber('fontSizeH3', value)"
                />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="正文字号">
                <el-input-number
                  :model-value="containerProps.theme?.fontSizeBody"
                  :min="12"
                  :max="24"
                  :step="0.5"
                  controls-position="right"
                  style="width: 100%"
                  @update:model-value="(value: number | undefined) => setThemeNumber('fontSizeBody', value)"
                />
              </el-form-item>
            </el-col>
          </el-row>
          <el-form-item label="卡片圆角">
            <el-input-number
              :model-value="containerProps.theme?.radius"
              :min="0"
              :max="48"
              :step="1"
              controls-position="right"
              style="width: 100%"
              @update:model-value="(value: number | undefined) => setThemeNumber('radius', value)"
            />
          </el-form-item>

          <el-form-item label="终端类型">
            <el-radio-group
              :model-value="containerProps.terminal"
              @update:model-value="setTerminal"
            >
              <el-radio value="pc">PC</el-radio>
              <el-radio value="mobile">移动</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="containerProps.terminal === 'pc'"
            label="PC端比例"
          >
            <el-select
              :model-value="containerProps.pcRatio"
              @update:model-value="setPcRatio"
            >
              <el-option label="16:9" value="16:9" />
              <el-option label="16:10" value="16:10" />
              <el-option label="自定义" value="custom" />
            </el-select>
          </el-form-item>
          <el-form-item label="最小宽度">
            <el-input-number
              :model-value="containerProps.minWidth"
              :min="0"
              @update:model-value="(value: number | undefined) => setContainerField('minWidth', toNumber(value))"
            />
          </el-form-item>
        </el-collapse-item>

        <!-- 文本 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Text"
          title="文本属性"
          name="text"
        >
          <el-form-item label="文本内容">
            <el-input
              type="textarea"
              :rows="4"
              :model-value="textProps.content"
              @update:model-value="(value: string) => setTextField('content', value)"
            />
          </el-form-item>
          <el-form-item label="字体">
            <el-input
              :model-value="textProps.fontFamily"
              @update:model-value="(value: string) => setTextField('fontFamily', value)"
            />
          </el-form-item>
          <el-form-item label="字号(px)">
            <el-input-number
              :model-value="textProps.fontSize"
              :min="0"
              @update:model-value="(value: number | undefined) => setTextField('fontSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="文本颜色">
            <el-color-picker
              :model-value="textProps.color"
              @update:model-value="(value: string | null) => setTextField('color', toText(value))"
            />
          </el-form-item>
          <el-form-item label="背景颜色">
            <el-color-picker
              :model-value="textProps.backgroundColor"
              @update:model-value="(value: string | null) => setTextField('backgroundColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="加粗">
            <el-switch
              :model-value="textProps.bold"
              @update:model-value="(value: boolean | string | number) => setTextField('bold', toBoolean(value))"
            />
          </el-form-item>
          <el-form-item label="字重">
            <el-select
              :model-value="textProps.fontWeight ?? (textProps.bold ? 700 : 400)"
              @update:model-value="(value: number) => setTextField('fontWeight', Number(value))"
            >
              <el-option label="细体 300" :value="300" />
              <el-option label="常规 400" :value="400" />
              <el-option label="中等 500" :value="500" />
              <el-option label="半粗 600" :value="600" />
              <el-option label="粗体 700" :value="700" />
              <el-option label="特粗 800" :value="800" />
            </el-select>
          </el-form-item>
          <el-form-item label="字间距(px)">
            <el-input-number
              :model-value="textProps.letterSpacing ?? 0"
              :min="-2"
              :max="40"
              :step="0.5"
              @update:model-value="(value: number | undefined) => setTextField('letterSpacing', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="行高">
            <el-input-number
              :model-value="textProps.lineHeight"
              :min="0"
              :step="0.1"
              @update:model-value="(value: number | undefined) => setTextField('lineHeight', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="对齐方式">
            <el-radio-group
              :model-value="textProps.textAlign"
              @update:model-value="setTextAlign"
            >
              <el-radio value="left">左对齐</el-radio>
              <el-radio value="center">居中</el-radio>
              <el-radio value="right">右对齐</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-collapse-item>

        <!-- 图片 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Image"
          title="图片属性"
          name="image"
        >
          <el-form-item label="图片URL/本地">
            <MediaUrlPicker
              :model-value="imageProps.src"
              placeholder="请输入图片网络 URL，或选择本地图片"
              @update:model-value="(value: string) => setImageField('src', value)"
            />
          </el-form-item>
          <el-form-item label="圆角(%)">
            <el-input-number
              :model-value="imageProps.borderRadius"
              :min="0"
              :max="100"
              @update:model-value="(value: number | undefined) => setImageField('borderRadius', Math.min(100, Math.max(0, toNumber(value))))"
            />
          </el-form-item>
          <el-form-item label="展示方式">
            <el-select
              :model-value="imageProps.objectFit"
              @update:model-value="setObjectFit"
            >
              <el-option label="完整显示" value="contain" />
              <el-option label="裁剪填充" value="cover" />
              <el-option label="拉伸填充" value="fill" />
              <el-option label="原始尺寸" value="none" />
              <el-option label="缩小适应" value="scale-down" />
            </el-select>
          </el-form-item>
          <el-form-item label="图注说明">
            <el-input
              :model-value="imageProps.caption ?? ''"
              type="textarea"
              :rows="2"
              placeholder="可选：显示在图片下方的图注文字"
              @update:model-value="(value: string) => setImageField('caption', value)"
            />
          </el-form-item>
          <el-form-item label="版权信息">
            <el-input
              :model-value="imageProps.credit ?? ''"
              placeholder="可选：如 图/新华社"
              clearable
              @update:model-value="(value: string) => setImageField('credit', value)"
            />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input
              :model-value="imageProps.sourceUrl ?? ''"
              placeholder="可选：来源 URL，配置后显示原文链接"
              clearable
              @update:model-value="(value: string) => setImageField('sourceUrl', value)"
            />
          </el-form-item>
          <el-form-item label="图注对齐">
            <el-radio-group
              :model-value="imageProps.captionAlign ?? 'center'"
              @update:model-value="(value: string | number | boolean | undefined) => setImageField('captionAlign', value === 'left' ? 'left' : value === 'right' ? 'right' : 'center')"
            >
              <el-radio value="left">左对齐</el-radio>
              <el-radio value="center">居中</el-radio>
              <el-radio value="right">右对齐</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-collapse-item>

        <!-- 视频 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Video"
          title="视频属性"
          name="video"
        >
          <el-form-item label="视频地址/本地">
            <MediaUrlPicker
              :model-value="videoProps.videoUrl"
              media-type="video"
              placeholder="请输入视频网络地址，或选择 2.5MB 以内本地视频"
              @update:model-value="(value: string) => setVideoField('videoUrl', value)"
            />
          </el-form-item>
          <el-form-item label="封面图/本地">
            <MediaUrlPicker
              :model-value="videoProps.coverImage"
              placeholder="请输入封面图 URL，或选择本地封面图片"
              @update:model-value="(value: string) => setVideoField('coverImage', value)"
            />
          </el-form-item>
          <el-form-item label="自动播放">
            <el-switch
              :model-value="videoProps.autoplay"
              @update:model-value="(value: boolean | string | number) => setVideoField('autoplay', toBoolean(value))"
            />
          </el-form-item>
          <el-form-item label="控制条">
            <el-switch
              :model-value="videoProps.controls"
              @update:model-value="(value: boolean | string | number) => setVideoField('controls', toBoolean(value))"
            />
          </el-form-item>
        </el-collapse-item>

        <!-- 时间线 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Timeline"
          title="时间线属性"
          name="timeline"
        >
          <el-form-item label="显示状态标签">
            <el-switch
              :model-value="timelineProps.showStatusLabel ?? true"
              @update:model-value="(value: boolean | string | number) => setTimelineField('showStatusLabel', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="允许展开详情">
            <el-switch
              :model-value="timelineProps.expandable ?? true"
              @update:model-value="(value: boolean | string | number) => setTimelineField('expandable', Boolean(value))"
            />
          </el-form-item>
          <div class="table-sub-title">轨道分组（多轨编年，{{ timelineTracks.length }} 条）</div>
          <div class="table-selection-hint" style="margin-bottom:8px">
            配置 2 条及以上轨道后启用并列多轨编年（如「制度线 / 技术线」）；0 或 1 条轨道保持原单轨表现。多轨泳道内统一纵向左轴右卡，窄屏自动纵向堆叠各泳道。
          </div>
          <el-button size="small" plain style="margin-bottom:8px" @click="addTimelineTrack">添加轨道</el-button>
          <div
            v-for="(track, trackIndex) in timelineTracks"
            :key="track.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">轨道 {{ trackIndex + 1 }}</span>
              <div style="display:flex; align-items:center; gap:4px">
                <el-button link size="small" :disabled="trackIndex === 0" @click="moveTimelineTrack(trackIndex, -1)">上移</el-button>
                <el-button link size="small" :disabled="trackIndex >= timelineTracks.length - 1" @click="moveTimelineTrack(trackIndex, 1)">下移</el-button>
                <el-button type="danger" link size="small" @click="removeTimelineTrack(trackIndex)">删除</el-button>
              </div>
            </div>
            <el-form-item label="轨道名称">
              <el-input
                :model-value="track.name"
                placeholder="如：制度线 / 技术线"
                @update:model-value="(value: string) => setTimelineTrackField(trackIndex, 'name', value)"
              />
            </el-form-item>
            <el-form-item label="轨道颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="track.color || ''"
                  @update:model-value="(value: string | null) => setTimelineTrackField(trackIndex, 'color', value || '')"
                />
                <span class="table-color-hint">留空跟随主题强调色</span>
              </div>
            </el-form-item>
          </div>
          <div
            v-for="(node, index) in timelineNodeList"
            :key="node.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">节点{{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeTimelineNode(node.id)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="时间">
              <el-input
                :model-value="node.time"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'time', value)"
              />
            </el-form-item>
            <el-form-item label="标题">
              <el-input
                :model-value="node.title"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'title', value)"
              />
            </el-form-item>
            <el-form-item label="描述">
              <el-input
                type="textarea"
                :rows="2"
                :model-value="node.description"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'description', value)"
              />
            </el-form-item>
            <el-form-item v-if="timelineTracks.length > 0" label="所属轨道">
              <div class="table-color-field" style="width:100%">
                <el-select
                  style="flex:1"
                  placeholder="默认归入首轨"
                  :model-value="node.trackId && timelineTracks.some((t) => t.id === node.trackId) ? node.trackId : ''"
                  @update:model-value="(value: string) => setTimelineNodeTrack(node.id, value)"
                >
                  <el-option label="默认（归入首轨）" value="" />
                  <el-option
                    v-for="track in timelineTracks"
                    :key="track.id"
                    :label="track.name || track.id"
                    :value="track.id"
                  />
                </el-select>
              </div>
            </el-form-item>
            <el-form-item v-if="!isTimelineMultiTrack" label="节点位置">
              <el-radio-group
                :model-value="getTimelineNodePosition(node)"
                @update:model-value="(value: string | number | boolean | undefined) => setTimelineNodePosition(node.id, value)"
              >
                <template v-if="(timelineProps.orientation ?? 'vertical') === 'horizontal'">
                  <el-radio value="top">上方</el-radio>
                  <el-radio value="bottom">下方</el-radio>
                </template>
                <template v-else>
                  <el-radio value="left">左侧</el-radio>
                  <el-radio value="right">右侧</el-radio>
                </template>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="内容对齐">
              <el-radio-group
                :model-value="node.contentAlign ?? 'left'"
                @update:model-value="(value: string | number | boolean | undefined) => setTimelineNodeContentAlign(node.id, value)"
              >
                <el-radio value="left">居左</el-radio>
                <el-radio value="center">居中</el-radio>
                <el-radio value="right">居右</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="标题logo">
              <MediaUrlPicker
                :model-value="node.imageUrl"
                placeholder="网络 URL 或本地图片"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'imageUrl', value)"
              />
            </el-form-item>
            <el-form-item label="logo宽度">
              <el-input-number
                :model-value="toLogoNumber(node.imageWidth, DEFAULT_TIMELINE_LOGO_WIDTH)"
                :min="8"
                :max="400"
                :step="2"
                @update:model-value="(value: number | undefined) => setTimelineNodeLogoNumber(node.id, 'imageWidth', value)"
              />
            </el-form-item>
            <el-form-item label="logo高度">
              <el-input-number
                :model-value="toLogoNumber(node.imageHeight, DEFAULT_TIMELINE_LOGO_HEIGHT)"
                :min="8"
                :max="400"
                :step="2"
                @update:model-value="(value: number | undefined) => setTimelineNodeLogoNumber(node.id, 'imageHeight', value)"
              />
            </el-form-item>
            <el-form-item label="logo圆角(%)">
              <el-input-number
                :model-value="toLogoNumber(node.imageBorderRadius, DEFAULT_TIMELINE_LOGO_BORDER_RADIUS)"
                :min="0"
                :max="100"
                @update:model-value="(value: number | undefined) => setTimelineNodeLogoNumber(node.id, 'imageBorderRadius', value)"
              />
            </el-form-item>
            <el-form-item label="节点徽标">
              <el-input
                :model-value="node.badge ?? ''"
                placeholder="如：新"
                clearable
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'badge', value)"
              />
            </el-form-item>
            <el-form-item label="徽标颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="node.badgeColor || '#f56c6c'"
                  @update:model-value="(value: string | null) => setTimelineNodeField(node.id, 'badgeColor', toText(value))"
                />
                <span class="table-color-hint">留空使用默认</span>
              </div>
            </el-form-item>
            <el-form-item label="时间颜色">
              <el-color-picker
                :model-value="node.timeColor || ''"
                @update:model-value="(value: string | null) => setTimelineNodeField(node.id, 'timeColor', toText(value))"
              />
            </el-form-item>
            <el-form-item label="标题颜色">
              <el-color-picker
                :model-value="node.titleColor || ''"
                @update:model-value="(value: string | null) => setTimelineNodeField(node.id, 'titleColor', toText(value))"
              />
            </el-form-item>
            <el-form-item label="描述颜色">
              <el-color-picker
                :model-value="node.descriptionColor || ''"
                @update:model-value="(value: string | null) => setTimelineNodeField(node.id, 'descriptionColor', toText(value))"
              />
            </el-form-item>
            <el-form-item label="排序键">
              <el-input
                :model-value="node.sortTime ?? ''"
                placeholder="可选：如 2026-12-01 或时间戳，解决“今天/分钟前”排序"
                clearable
                @update:model-value="(value: string) => setTimelineNodeOptionalText(node.id, 'sortTime', value)"
              />
            </el-form-item>
            <el-form-item label="圆点颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="node.nodeColor || ''"
                  @update:model-value="(value: string | null) => setTimelineNodeOptionalText(node.id, 'nodeColor', toText(value))"
                />
                <span class="table-color-hint">留空沿用全局节点色</span>
              </div>
            </el-form-item>
            <el-form-item label="可信状态">
              <el-select
                :model-value="node.status ?? ''"
                clearable
                placeholder="未标注（默认正常实线）"
                @update:model-value="(value: string) => setTimelineNodeStatus(node.id, value)"
              >
                <el-option label="确定 / 已确认" value="confirmed" />
                <el-option label="传闻（虚线提示）" value="rumor" />
                <el-option label="待核实（虚线提示）" value="unverified" />
              </el-select>
            </el-form-item>
            <el-form-item label="来源信源">
              <el-select
                :model-value="node.sourceId ?? ''"
                clearable
                filterable
                placeholder="选择关联信源，显示可跳转编号"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'sourceId', value || '')"
              >
                <el-option
                  v-for="src in availableSourceOptions"
                  :key="src.id"
                  :label="src.title"
                  :value="src.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="折叠详情">
              <el-input
                type="textarea"
                :rows="2"
                :model-value="node.detail ?? ''"
                placeholder="补充细节（配置后节点显示「详情」展开按钮）"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'detail', value)"
              />
            </el-form-item>
            <el-form-item label="配图URL/本地">
              <MediaUrlPicker
                :model-value="node.mediaUrl ?? ''"
                placeholder="节点配图网络 URL 或本地图片"
                @update:model-value="(value: string) => setTimelineNodeField(node.id, 'mediaUrl', value)"
              />
            </el-form-item>
            <el-form-item label="配图位置">
              <el-radio-group
                :model-value="node.mediaPosition ?? 'bottom'"
                @update:model-value="(value: string | number | boolean | undefined) => setTimelineNodeMediaPosition(node.id, value)"
              >
                <el-radio value="top">上方</el-radio>
                <el-radio value="bottom">下方</el-radio>
                <el-radio value="left">左侧</el-radio>
                <el-radio value="right">右侧</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="配图宽度">
              <el-input-number
                :model-value="toMediaNumber(node.mediaWidth, DEFAULT_TIMELINE_MEDIA_WIDTH)"
                :min="16"
                :max="800"
                :step="4"
                @update:model-value="(value: number | undefined) => setTimelineNodeMediaNumber(node.id, 'mediaWidth', value)"
              />
            </el-form-item>
            <el-form-item label="配图高度">
              <el-input-number
                :model-value="toMediaNumber(node.mediaHeight, DEFAULT_TIMELINE_MEDIA_HEIGHT)"
                :min="16"
                :max="800"
                :step="4"
                @update:model-value="(value: number | undefined) => setTimelineNodeMediaNumber(node.id, 'mediaHeight', value)"
              />
            </el-form-item>
            <el-form-item label="配图圆角">
              <el-input-number
                :model-value="toMediaNumber(node.mediaBorderRadius, DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS)"
                :min="0"
                :max="100"
                @update:model-value="(value: number | undefined) => setTimelineNodeMediaNumber(node.id, 'mediaBorderRadius', value)"
              />
            </el-form-item>
            <el-form-item label="卡片底色覆盖">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="node.cardBackgroundColor || ''"
                  @update:model-value="(value: string | null) => setTimelineNodeOptionalText(node.id, 'cardBackgroundColor', toText(value))"
                />
                <span class="table-color-hint">设置后该节点即使全局“无卡片”也会显示卡片</span>
              </div>
            </el-form-item>
            <el-form-item label="节点卡片圆角">
              <el-input-number
                :model-value="node.cardBorderRadius"
                placeholder="留空沿用全局"
                :min="0"
                :max="100"
                @update:model-value="(value: number | undefined) => setTimelineNodeOptionalNumber(node.id, 'cardBorderRadius', value)"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addTimelineNode"
          >
            添加节点
          </el-button>
          <el-form-item label="场景版式预设">
            <div class="preset-button-wrap">
              <el-button
                v-for="preset in TIMELINE_SCENE_PRESETS"
                :key="preset.key"
                size="small"
                @click="applyTimelinePreset(preset.key)"
              >
                {{ preset.label }}
              </el-button>
            </div>
          </el-form-item>
          <el-form-item label="顶部主标题">
            <el-input
              :model-value="timelineProps.headerTitle ?? ''"
              placeholder="可选，如：融资历程 / 事件脉络"
              clearable
              @update:model-value="(value: string) => setTimelineOptionalString('headerTitle', value)"
            />
          </el-form-item>
          <el-form-item label="顶部副标题">
            <el-input
              :model-value="timelineProps.headerSubtitle ?? ''"
              clearable
              @update:model-value="(value: string) => setTimelineOptionalString('headerSubtitle', value)"
            />
          </el-form-item>
          <el-form-item label="正倒序切换">
            <el-switch
              :model-value="timelineProps.showSortToggle ?? false"
              @update:model-value="(value: boolean | string | number) => setTimelineField('showSortToggle', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="时间位置">
            <el-select
              :model-value="timelineProps.timePosition ?? 'axis-below'"
              @update:model-value="(value: string) => setTimelineOptionalString('timePosition', value)"
            >
              <el-option label="圆点下方（经典）" value="axis-below" />
              <el-option label="贴圆点外侧（实时新闻）" value="beside-dot" />
              <el-option label="内容卡片顶部" value="content-top" />
              <el-option label="轴对侧分栏（融资/大事记双侧）" value="opposite-side" :disabled="isTimelineMultiTrack" />
            </el-select>
          </el-form-item>
          <el-form-item label="节点排序">
            <el-radio-group
              :model-value="timelineProps.sortOrder ?? 'asc'"
              @update:model-value="setTimelineSortOrder"
            >
              <el-radio value="asc">升序</el-radio>
              <el-radio value="desc">降序</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="节点方向">
            <el-radio-group
              :model-value="timelineProps.orientation ?? 'vertical'"
              @update:model-value="setTimelineOrientation"
            >
              <el-radio value="vertical">垂直</el-radio>
              <el-radio value="horizontal">水平</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="!isTimelineMultiTrack" label="左右交替">
            <div class="table-color-field">
              <el-switch
                :model-value="timelineProps.alternate ?? false"
                @update:model-value="(value: boolean | string | number) => setTimelineField('alternate', Boolean(value))"
              />
              <span class="table-color-hint">垂直左右/水平上下交替分布</span>
            </div>
          </el-form-item>
          <el-form-item v-else label="多轨版式">
            <span class="table-color-hint">多轨泳道内统一左轴右卡（隐藏左右位置与交替设置）</span>
          </el-form-item>
          <el-form-item label="内容卡片">
            <el-select
              :model-value="timelineProps.cardMode ?? 'plain'"
              @update:model-value="(value: string) => setTimelineField('cardMode', value === 'card' ? 'card' : 'plain')"
            >
              <el-option label="无卡片" value="plain" />
              <el-option label="卡片样式" value="card" />
            </el-select>
          </el-form-item>
          <template v-if="(timelineProps.cardMode ?? 'plain') === 'card'">
            <el-form-item label="卡片背景色">
              <el-color-picker
                :model-value="timelineProps.cardBackgroundColor || '#ffffff'"
                @update:model-value="(value: string | null) => setTimelineField('cardBackgroundColor', toText(value) || '#ffffff')"
              />
            </el-form-item>
            <el-form-item label="卡片边框色">
              <el-color-picker
                :model-value="timelineProps.cardBorderColor || '#e4e7ed'"
                @update:model-value="(value: string | null) => setTimelineField('cardBorderColor', toText(value) || '#e4e7ed')"
              />
            </el-form-item>
            <el-form-item label="卡片圆角">
              <el-input-number
                :model-value="timelineProps.cardBorderRadius ?? 8"
                :min="0"
                :max="60"
                @update:model-value="(value: number | undefined) => setTimelineField('cardBorderRadius', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="卡片内边距">
              <el-input-number
                :model-value="timelineProps.cardPadding ?? 12"
                :min="0"
                :max="60"
                @update:model-value="(value: number | undefined) => setTimelineField('cardPadding', toNumber(value))"
              />
            </el-form-item>
          </template>
          <template v-if="(timelineProps.cardMode ?? 'plain') === 'card'">
            <el-form-item label="卡片边框宽">
              <el-input-number
                :model-value="timelineProps.cardBorderWidth ?? 1"
                :min="0"
                :max="10"
                @update:model-value="(value: number | undefined) => setTimelineField('cardBorderWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="卡片形态">
              <el-select
                :model-value="timelineProps.cardVariant ?? 'card'"
                @update:model-value="(value: string) => setTimelineOptionalString('cardVariant', value)"
              >
                <el-option label="普通卡片" value="card" />
                <el-option label="大圆角胶囊" value="capsule" />
              </el-select>
            </el-form-item>
          </template>
          <el-form-item label="标题字号">
            <el-input-number
              :model-value="timelineProps.titleFontSize"
              placeholder="默认 16"
              :min="12"
              :max="40"
              @update:model-value="(value: number | undefined) => setTimelineOptionalNumber('titleFontSize', value)"
            />
          </el-form-item>
          <el-form-item label="标题字重">
            <el-input-number
              :model-value="timelineProps.titleFontWeight"
              placeholder="默认 600"
              :min="300"
              :max="900"
              :step="100"
              @update:model-value="(value: number | undefined) => setTimelineOptionalNumber('titleFontWeight', value)"
            />
          </el-form-item>
          <el-form-item label="描述字号">
            <el-input-number
              :model-value="timelineProps.descFontSize"
              placeholder="默认 14"
              :min="11"
              :max="32"
              @update:model-value="(value: number | undefined) => setTimelineOptionalNumber('descFontSize', value)"
            />
          </el-form-item>
          <el-form-item label="轴线线型">
            <el-select
              :model-value="timelineProps.lineStyle ?? 'solid'"
              @update:model-value="(value: string) => setTimelineOptionalString('lineStyle', value)"
            >
              <el-option label="实线" value="solid" />
              <el-option label="虚线" value="dashed" />
            </el-select>
          </el-form-item>
          <el-form-item label="首尾贯通延伸">
            <el-switch
              :model-value="timelineProps.continuousLine ?? false"
              @update:model-value="(value: boolean | string | number) => setTimelineField('continuousLine', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="圆点短引线">
            <div class="table-color-field">
              <el-switch
                :model-value="timelineProps.showConnectorTick ?? false"
                @update:model-value="(value: boolean | string | number) => setTimelineField('showConnectorTick', Boolean(value))"
              />
              <el-input-number
                v-if="timelineProps.showConnectorTick"
                :model-value="timelineProps.connectorTickLength ?? 12"
                :min="4"
                :max="80"
                @update:model-value="(value: number | undefined) => setTimelineOptionalNumber('connectorTickLength', value)"
              />
            </div>
          </el-form-item>
          <el-form-item label="节点形状">
            <el-select
              :model-value="timelineProps.nodeShape"
              @update:model-value="setNodeShape"
            >
              <el-option label="圆形" value="circle" />
              <el-option label="空心圆" value="hollowCircle" />
              <el-option label="时钟" value="clock" />
              <el-option label="雨滴" value="raindrop" />
              <el-option label="菱形" value="diamond" />
              <el-option label="方形" value="square" />
              <el-option label="箭头" value="arrow" />
            </el-select>
          </el-form-item>
          <el-form-item label="节点颜色">
            <el-color-picker
              :model-value="timelineProps.nodeColor"
              @update:model-value="(value: string | null) => setTimelineField('nodeColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="节点大小">
            <el-input-number
              :model-value="timelineProps.nodeSize"
              :min="0"
              @update:model-value="(value: number | undefined) => setTimelineField('nodeSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="节点间距">
            <el-input-number
              :model-value="timelineProps.nodeGap"
              :min="0"
              @update:model-value="(value: number | undefined) => setTimelineField('nodeGap', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="连接线颜色">
            <el-color-picker
              :model-value="timelineProps.lineColor"
              @update:model-value="(value: string | null) => setTimelineField('lineColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="连接线宽度">
            <el-input-number
              :model-value="timelineProps.lineWidth"
              :min="0"
              @update:model-value="(value: number | undefined) => setTimelineField('lineWidth', toNumber(value))"
            />
          </el-form-item>
        </el-collapse-item>

        <!-- 连接线 -->
        <el-collapse-item
          v-if="componentType === ComponentType.ConnectionLine"
          title="连接线属性"
          name="connectionLine"
        >
          <el-form-item label="线条颜色">
            <el-color-picker
              :model-value="connectionLineProps.color"
              @update:model-value="(value: string | null) => setConnectionLineField('color', toText(value))"
            />
          </el-form-item>
          <el-form-item label="线条粗细">
            <el-input-number
              :model-value="connectionLineStrokeWidth"
              :min="1"
              :max="40"
              @update:model-value="(value: number | undefined) => setConnectionLineField('lineWidth', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="连接线型">
            <el-select
              :model-value="connectionLineProps.lineShape ?? 'straight'"
              @update:model-value="(value: string) => setConnectionLineField('lineShape', value as ConnectionLineProps['lineShape'])"
            >
              <el-option label="直线" value="straight" />
              <el-option label="折线（直角拐弯）" value="elbow" />
              <el-option label="括号汇流线" value="bracket" />
              <el-option label="平滑曲线" value="curve" />
            </el-select>
          </el-form-item>
          <el-form-item label="虚线">
            <el-switch
              :model-value="connectionLineProps.lineDashed ?? false"
              @update:model-value="(value: boolean | string | number) => setConnectionLineField('lineDashed', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="起始箭头">
            <el-switch
              :model-value="connectionLineProps.startArrow"
              @update:model-value="(value: boolean | string | number) => setConnectionLineField('startArrow', toBoolean(value))"
            />
          </el-form-item>
          <el-form-item label="结束箭头">
            <el-switch
              :model-value="connectionLineProps.endArrow"
              @update:model-value="(value: boolean | string | number) => setConnectionLineField('endArrow', toBoolean(value))"
            />
          </el-form-item>
          <el-form-item label="箭头样式">
            <el-select
              :model-value="connectionLineProps.arrowStyle"
              @update:model-value="setArrowStyle"
            >
              <el-option label="实心箭头" value="solid" />
              <el-option label="空心箭头" value="hollow" />
              <el-option label="三角形" value="triangle" />
              <el-option label="圆点端头" value="dot" />
            </el-select>
          </el-form-item>
          <el-form-item label="方向">
            <el-radio-group
              :model-value="connectionLineProps.direction"
              @update:model-value="setDirection"
            >
              <el-radio value="horizontal">水平</el-radio>
              <el-radio value="vertical">垂直</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="连线标签">
            <el-input
              :model-value="connectionLineProps.label ?? ''"
              placeholder="如：投资 / 持股 / 控制"
              clearable
              @update:model-value="(value: string) => setConnectionLineField('label', value)"
            />
          </el-form-item>
          <template v-if="connectionLineProps.label">
            <el-form-item label="标签文字色">
              <el-color-picker
                :model-value="connectionLineProps.labelColor || '#606266'"
                @update:model-value="(value: string | null) => setConnectionLineField('labelColor', toText(value) || '#606266')"
              />
            </el-form-item>
            <el-form-item label="标签底色">
              <el-color-picker
                :model-value="connectionLineProps.labelBgColor || '#ffffff'"
                @update:model-value="(value: string | null) => setConnectionLineField('labelBgColor', toText(value))"
              />
            </el-form-item>
            <el-form-item label="标签随线旋转">
              <el-switch
                :model-value="connectionLineProps.labelRotate ?? false"
                @update:model-value="(value: boolean | string | number) => setConnectionLineField('labelRotate', Boolean(value))"
              />
            </el-form-item>
          </template>
        </el-collapse-item>

        <!-- 二维码 -->
        <el-collapse-item
          v-if="componentType === ComponentType.QRCode"
          title="二维码属性"
          name="qrcode"
        >
          <el-form-item label="链接地址">
            <el-input
              :model-value="qrCodeProps.url"
              @update:model-value="(value: string) => setQRCodeField('url', value)"
            />
          </el-form-item>
          <el-form-item label="尺寸(px)">
            <el-input-number
              :model-value="qrCodeProps.size"
              :min="0"
              @update:model-value="(value: number | undefined) => setQRCodeField('size', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="圆角(%)">
            <el-input-number
              :model-value="qrCodeProps.borderRadius ?? 0"
              :min="0"
              :max="100"
              @update:model-value="(value: number | undefined) => setQRCodeField('borderRadius', Math.min(100, Math.max(0, toNumber(value))))"
            />
          </el-form-item>
          <el-form-item label="二维码颜色">
            <el-color-picker
              :model-value="qrCodeProps.color"
              @update:model-value="(value: string | null) => setQRCodeField('color', toText(value))"
            />
          </el-form-item>
          <el-form-item label="底部说明">
            <el-input
              :model-value="qrCodeProps.caption ?? ''"
              placeholder="可选：扫码提示文字，如 扫码关注"
              clearable
              @update:model-value="(value: string) => setQRCodeField('caption', value)"
            />
          </el-form-item>
          <el-form-item label="中心 Logo">
            <MediaUrlPicker
              :model-value="qrCodeProps.logo ?? ''"
              placeholder="可选：二维码中心 Logo 图片（本地/URL）"
              @update:model-value="(value: string) => setQRCodeField('logo', value)"
            />
          </el-form-item>
          <el-form-item label="下载按钮">
            <el-switch
              :model-value="qrCodeProps.downloadable ?? false"
              @update:model-value="(value: boolean | string | number) => setQRCodeField('downloadable', Boolean(value))"
            />
            <span class="table-color-hint">显示「下载二维码」按钮（导出长图不显示）</span>
          </el-form-item>
          <el-form-item label="背景颜色">
            <el-color-picker
              :model-value="qrCodeProps.bgColor"
              @update:model-value="(value: string | null) => setQRCodeField('bgColor', toText(value))"
            />
          </el-form-item>
        </el-collapse-item>

        <!-- 图标聚合 -->
        <el-collapse-item
          v-if="componentType === ComponentType.IconAggregation"
          title="图标聚合属性"
          name="iconAggregation"
        >
          <div
            v-for="(icon, index) in iconAggregationProps.icons"
            :key="icon.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">图标 {{ index + 1 }}</span>
              <div class="list-item-actions">
                <el-button
                  link
                  :disabled="index === 0"
                  @click="moveIcon(index, -1)"
                >
                  上移
                </el-button>
                <el-button
                  link
                  :disabled="index === iconAggregationProps.icons.length - 1"
                  @click="moveIcon(index, 1)"
                >
                  下移
                </el-button>
                <el-button
                  type="danger"
                  link
                  @click="removeIcon(index)"
                >
                  删除
                </el-button>
              </div>
            </div>
            <el-form-item label="名称">
              <el-input
                :model-value="icon.name"
                @update:model-value="(value: string) => setIconField(index, 'name', value)"
              />
            </el-form-item>
            <el-form-item label="图标URL/本地">
              <MediaUrlPicker
                :model-value="icon.src"
                placeholder="图标网络 URL 或本地图标"
                @update:model-value="(value: string) => setIconField(index, 'src', value)"
              />
            </el-form-item>
            <el-form-item label="跳转链接">
              <el-input
                :model-value="icon.link"
                @update:model-value="(value: string) => setIconField(index, 'link', value)"
              />
            </el-form-item>
            <el-form-item label="背景颜色">
              <el-color-picker
                :model-value="icon.bgColor || '#409eff'"
                @update:model-value="(value: string | null) => setIconField(index, 'bgColor', toText(value) || '#409eff')"
              />
            </el-form-item>
            <el-form-item label="文字颜色">
              <el-color-picker
                :model-value="icon.textColor || '#ffffff'"
                @update:model-value="(value: string | null) => setIconField(index, 'textColor', toText(value) || '#ffffff')"
              />
            </el-form-item>
            <el-form-item label="悬停提示">
              <el-input
                :model-value="icon.hoverText ?? ''"
                placeholder="鼠标悬停显示的提示文字"
                clearable
                @update:model-value="(value: string) => setIconField(index, 'hoverText', value)"
              />
            </el-form-item>
            <el-form-item label="角标文字">
              <el-input
                :model-value="icon.badge ?? ''"
                placeholder="数字或文字，如 6、新"
                clearable
                @update:model-value="(value: string) => setIconField(index, 'badge', value)"
              />
            </el-form-item>
            <el-form-item label="角标颜色">
              <el-color-picker
                :model-value="icon.badgeColor || '#1f2d3d'"
                @update:model-value="(value: string | null) => setIconField(index, 'badgeColor', toText(value) || '#1f2d3d')"
              />
            </el-form-item>
            <el-form-item label="角标位置">
              <el-select
                :model-value="icon.badgePosition ?? 'top-right'"
                @update:model-value="(value: string) => setIconBadgePosition(index, value)"
              >
                <el-option label="右上" value="top-right" />
                <el-option label="左上" value="top-left" />
                <el-option label="右下" value="bottom-right" />
                <el-option label="左下" value="bottom-left" />
                <el-option label="正下方" value="bottom" />
              </el-select>
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addIcon"
          >
            添加图标
          </el-button>
          <el-form-item label="重叠比例">
            <el-slider
              :model-value="iconAggregationProps.overlapRatio"
              :min="0"
              :max="1"
              :step="0.1"
              @update:model-value="setOverlapRatio"
            />
          </el-form-item>
          <el-form-item label="图标大小">
            <el-input-number
              :model-value="iconAggregationProps.iconSize"
              :min="0"
              @update:model-value="(value: number | undefined) => setIconAggregationField('iconSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="图标形状">
            <el-radio-group
              :model-value="iconAggregationProps.shape ?? 'circle'"
              @update:model-value="(value: string | number | boolean | undefined) => setIconAggregationField('shape', value === 'rounded' ? 'rounded' : value === 'rect' ? 'rect' : 'circle')"
            >
              <el-radio value="circle">圆形</el-radio>
              <el-radio value="rounded">圆角方形</el-radio>
              <el-radio value="rect">方形</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="常显名称">
            <el-switch
              :model-value="iconAggregationProps.showLabel ?? false"
              @update:model-value="handleIconShowLabelChange"
            />
          </el-form-item>
          <el-form-item v-if="iconAggregationProps.showLabel" label="名称位置">
            <el-radio-group
              :model-value="iconAggregationProps.labelPosition ?? 'bottom'"
              @update:model-value="(value: string | number | boolean | undefined) => setIconAggregationField('labelPosition', value === 'right' ? 'right' : 'bottom')"
            >
              <el-radio value="bottom">图标下方</el-radio>
              <el-radio value="right">图标右侧</el-radio>
            </el-radio-group>
          </el-form-item>
          <div v-if="iconAggregationProps.showLabel" class="table-color-hint">
            开启名称后图标按不重叠排列并自动适应高度；如需回到固定高度可在「基础属性」调整
          </div>
        </el-collapse-item>

        <!-- 表格 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Table"
          title="表格属性"
          name="table"
        >
          <div class="table-selection-hint">
            当前选中：{{ selectedTableLabel }}
          </div>

          <div class="table-sub-title">
            表头属性
          </div>
          <el-form-item label="表头高度(px)">
            <el-input-number
              :model-value="tableProps.headerHeight"
              :min="0"
              @update:model-value="(value: number | undefined) => setTableField('headerHeight', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="表头背景色">
            <el-color-picker
              :model-value="tableProps.headerBgColor"
              @update:model-value="(value: string | null) => setTableField('headerBgColor', toText(value) || '#F5F7FA')"
            />
          </el-form-item>
          <el-form-item label="表头文字色">
            <el-color-picker
              :model-value="tableProps.headerTextColor"
              @update:model-value="(value: string | null) => setTableField('headerTextColor', toText(value) || '#303133')"
            />
          </el-form-item>

          <div class="table-sub-title">
            正文样式
          </div>
          <el-form-item label="正文行高(px)">
            <el-input-number
              :model-value="tableProps.bodyRowHeight ?? DEFAULT_TABLE_BODY_ROW_HEIGHT"
              :min="0"
              @update:model-value="(value: number | undefined) => setTableField('bodyRowHeight', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="正文文字色">
            <el-color-picker
              :model-value="tableProps.textColor"
              @update:model-value="(value: string | null) => setTableField('textColor', toText(value) || '#606266')"
            />
          </el-form-item>
          <el-form-item label="副标题颜色">
            <el-color-picker
              :model-value="tableProps.subtitleColor"
              @update:model-value="(value: string | null) => setTableField('subtitleColor', toText(value) || '#909399')"
            />
          </el-form-item>

          <div class="table-sub-title">样式与滚动增强</div>
          <el-form-item label="斑马纹">
            <el-switch
              :model-value="tableProps.zebra ?? false"
              @update:model-value="(value: boolean | string | number) => setTableField('zebra', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="表格密度">
            <el-radio-group
              :model-value="tableProps.density ?? 'normal'"
              @update:model-value="(value: string | number | boolean | undefined) => setTableField('density', value === 'compact' ? 'compact' : value === 'loose' ? 'loose' : 'normal')"
            >
              <el-radio value="compact">紧凑</el-radio>
              <el-radio value="normal">标准</el-radio>
              <el-radio value="loose">宽松</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="表体最大高(px)">
            <el-input-number
              :model-value="tableProps.maxBodyHeight ?? 0"
              :min="0"
              :max="3000"
              :step="40"
              @update:model-value="(value: number | undefined) => setTableField('maxBodyHeight', toNumber(value))"
            />
            <span class="table-color-hint">0 为不限制</span>
          </el-form-item>
          <el-form-item label="表头吸顶">
            <el-switch
              :model-value="tableProps.stickyHeader ?? false"
              :disabled="(tableProps.maxBodyHeight ?? 0) <= 0"
              @update:model-value="(value: boolean | string | number) => setTableField('stickyHeader', Boolean(value))"
            />
            <span class="table-color-hint">需先设置表体最大高</span>
          </el-form-item>
          <el-form-item label="显示备注">
            <el-switch
              :model-value="tableProps.showCellNote ?? true"
              @update:model-value="(value: boolean | string | number) => setTableField('showCellNote', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示来源">
            <el-switch
              :model-value="tableProps.showCellSource ?? true"
              @update:model-value="(value: boolean | string | number) => setTableField('showCellSource', Boolean(value))"
            />
          </el-form-item>

          <div class="table-sub-title">列设置（列宽/对齐/数字格式）</div>
          <div
            v-for="(col, colIndex) in tableProps.columns"
            :key="col.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">第 {{ colIndex + 1 }} 列</span>
              <el-button
                type="danger"
                link
                :disabled="tableProps.columns.length <= 1"
                @click="removeTableColumn(colIndex)"
              >
                删除列
              </el-button>
            </div>
            <el-form-item label="列标题">
              <el-input
                :model-value="col.title"
                @update:model-value="(value: string) => setTableColumnField(colIndex, 'title', value)"
              />
            </el-form-item>
            <el-form-item label="列宽权重">
              <el-input-number
                :model-value="col.width ?? 1"
                :min="0.2"
                :max="10"
                :step="0.5"
                @update:model-value="(value: number | undefined) => setTableColumnField(colIndex, 'width', value || 1)"
              />
            </el-form-item>
            <el-form-item label="对齐方式">
              <el-radio-group
                :model-value="col.align ?? (col.type === 'number' ? 'right' : 'left')"
                @update:model-value="(value: string | number | boolean | undefined) => setTableColumnField(colIndex, 'align', value === 'center' ? 'center' : value === 'right' ? 'right' : 'left')"
              >
                <el-radio value="left">左</el-radio>
                <el-radio value="center">中</el-radio>
                <el-radio value="right">右</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="数据类型">
              <el-select
                :model-value="col.type ?? 'text'"
                @update:model-value="(value: string) => setTableColumnField(colIndex, 'type', value === 'number' ? 'number' : 'text')"
              >
                <el-option label="文本" value="text" />
                <el-option label="数字（格式化）" value="number" />
              </el-select>
            </el-form-item>
            <template v-if="col.type === 'number'">
              <el-form-item label="小数位数">
                <el-input-number
                  :model-value="col.decimals ?? undefined"
                  placeholder="不固定"
                  :min="0"
                  :max="6"
                  @update:model-value="(value: number | undefined) => setTableColumnField(colIndex, 'decimals', value ?? null)"
                />
              </el-form-item>
              <el-form-item label="千分位分隔">
                <el-switch
                  :model-value="col.thousandSeparator !== false"
                  @update:model-value="(value: boolean | string | number) => setTableColumnField(colIndex, 'thousandSeparator', Boolean(value))"
                />
              </el-form-item>
            </template>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px">
            <el-button class="add-button" plain style="margin-left:0" @click="addTableColumn">新增列</el-button>
            <el-button class="add-button" plain style="margin-left:0" @click="addTableRow">新增行</el-button>
            <el-button
              class="add-button"
              plain
              type="danger"
              style="margin-left:0"
              :disabled="!isTableCellSelected || tableProps.rows.length === 0"
              @click="removeTableRow()"
            >删除选中行</el-button>
          </div>

          <div class="table-sub-title">单元格合并</div>
          <div class="table-selection-hint" style="margin-bottom:8px">
            合并保留主格内容，被合并格原文字保留，取消合并可恢复。{{ isTableCellSelected ? '当前已选中单元格。' : '请先点击画布中的表格单元格。' }}
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:8px">
            <el-button size="small" plain :disabled="!isTableCellSelected" @click="mergeSelectedTableCell('down')">向下合并 1 行</el-button>
            <el-button size="small" plain :disabled="!isTableCellSelected" @click="mergeSelectedTableCell('right')">向右合并 1 列</el-button>
            <el-button size="small" plain :disabled="!isTableCellSelected" @click="unmergeSelectedTableCell">取消合并</el-button>
          </div>
          <el-button size="small" plain style="margin-bottom:12px" @click="mergeCurrentColumnSameValues">
            第 {{ currentMergeColumnIndex + 1 }} 列相邻相同文本自动合并
          </el-button>

          <template v-if="selectedTableCell">
            <div class="table-sub-title">
              选中单元格属性
            </div>
            <el-form-item label="主标题色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="selectedTableCell.titleColor"
                  @update:model-value="(value: string | null) => setSelectedTableCellColor('titleColor', toText(value))"
                />
                <span class="table-color-hint">留空沿用全局</span>
              </div>
            </el-form-item>
            <el-form-item label="副标题色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="selectedTableCell.subtitleColor"
                  @update:model-value="(value: string | null) => setSelectedTableCellColor('subtitleColor', toText(value))"
                />
                <span class="table-color-hint">留空沿用全局</span>
              </div>
            </el-form-item>
            <el-form-item label="备注小字">
              <el-input
                :model-value="selectedTableCell.note ?? ''"
                placeholder="单元格补充备注"
                @update:model-value="(value: string) => setSelectedTableCellField('note', value)"
              />
            </el-form-item>
            <el-form-item label="来源文字">
              <el-input
                :model-value="selectedTableCell.source ?? ''"
                placeholder="如：公司年报 P32"
                @update:model-value="(value: string) => setSelectedTableCellField('source', value)"
              />
            </el-form-item>
            <el-form-item label="来源链接">
              <el-input
                :model-value="selectedTableCell.sourceUrl ?? ''"
                placeholder="可选：来源 URL，配置后可点击跳转"
                @update:model-value="(value: string) => setSelectedTableCellField('sourceUrl', value)"
              />
            </el-form-item>
          </template>
        </el-collapse-item>

        <!-- 事件流 -->
        <el-collapse-item
          v-if="componentType === ComponentType.EventStream"
          title="事件流属性"
          name="eventStream"
        >
          <div class="table-sub-title">
            展示配置
          </div>
          <el-form-item label="分类筛选">
            <el-switch
              :model-value="eventStreamProps.showCategories"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('showCategories', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="时间轴线">
            <el-switch
              :model-value="eventStreamProps.showTimelineLine"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('showTimelineLine', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="排序提示">
            <el-switch
              :model-value="eventStreamProps.showSortHint"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('showSortHint', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="允许详情展开">
            <el-switch
              :model-value="eventStreamProps.expandable ?? true"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('expandable', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="同步分类URL">
            <el-switch
              :model-value="eventStreamProps.syncCategoryQuery ?? true"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('syncCategoryQuery', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="排序方式">
            <el-radio-group
              :model-value="eventStreamProps.sortOrder"
              @update:model-value="setEventStreamSortOrder"
            >
              <el-radio value="desc">时间倒序</el-radio>
              <el-radio value="asc">时间正序</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="当前分类">
            <el-select
              :model-value="eventStreamProps.activeCategoryId"
              @update:model-value="(value: string) => setEventStreamField('activeCategoryId', value)"
            >
              <el-option label="全部" value="" />
              <el-option
                v-for="category in eventStreamProps.categories"
                :key="category.id"
                :label="category.name || category.id"
                :value="category.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="节点颜色">
            <el-color-picker
              :model-value="eventStreamProps.nodeColor"
              @update:model-value="(value: string | null) => setEventStreamField('nodeColor', toText(value) || '#5b7bd5')"
            />
          </el-form-item>
          <el-form-item label="连线颜色">
            <el-color-picker
              :model-value="eventStreamProps.lineColor"
              @update:model-value="(value: string | null) => setEventStreamField('lineColor', toText(value) || '#d9e1f2')"
            />
          </el-form-item>
          <el-form-item label="时间颜色">
            <el-color-picker
              :model-value="eventStreamProps.timeColor"
              @update:model-value="(value: string | null) => setEventStreamField('timeColor', toText(value) || '#909399')"
            />
          </el-form-item>
          <el-form-item label="标题颜色">
            <el-color-picker
              :model-value="eventStreamProps.titleColor"
              @update:model-value="(value: string | null) => setEventStreamField('titleColor', toText(value) || '#303133')"
            />
          </el-form-item>
          <el-form-item label="描述颜色">
            <el-color-picker
              :model-value="eventStreamProps.descriptionColor"
              @update:model-value="(value: string | null) => setEventStreamField('descriptionColor', toText(value) || '#606266')"
            />
          </el-form-item>
          <el-form-item label="来源卡片色">
            <el-color-picker
              :model-value="eventStreamProps.cardBackgroundColor"
              @update:model-value="(value: string | null) => setEventStreamField('cardBackgroundColor', toText(value) || '#f5f6f8')"
            />
          </el-form-item>
          <el-form-item label="Tab强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="eventStreamProps.accentColor || ''"
                @update:model-value="(value: string | null) => setEventStreamField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随文章主题强调色</span>
            </div>
          </el-form-item>
          <el-form-item label="徽标样式">
            <el-select
              :model-value="eventStreamProps.badgeVariant ?? 'solid'"
              @update:model-value="(value: string) => setEventStreamField('badgeVariant', value === 'outline' ? 'outline' : 'solid')"
            >
              <el-option label="实色徽标" value="solid" />
              <el-option label="描边空心徽标" value="outline" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="eventStreamProps.badgeVariant !== 'outline'" label="徽标文字色">
            <el-color-picker
              :model-value="eventStreamProps.badgeTextColor || '#ffffff'"
              @update:model-value="(value: string | null) => setEventStreamField('badgeTextColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="页签样式">
            <el-select
              :model-value="eventStreamProps.tabVariant ?? 'card'"
              @update:model-value="(value: string) => setEventStreamField('tabVariant', value === 'plain' ? 'plain' : 'card')"
            >
              <el-option label="色块卡片" value="card" />
              <el-option label="简洁下划线" value="plain" />
            </el-select>
          </el-form-item>
          <el-form-item label="轴线虚线">
            <el-switch
              :model-value="eventStreamProps.lineDashed ?? false"
              @update:model-value="(value: boolean | string | number) => setEventStreamField('lineDashed', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="默认配图位置">
            <el-select
              :model-value="eventStreamProps.mediaPosition ?? 'bottom'"
              @update:model-value="(value: string) => setEventStreamField('mediaPosition', value === 'left' ? 'left' : 'bottom')"
            >
              <el-option label="标题下方大图" value="bottom" />
              <el-option label="左侧缩略图" value="left" />
            </el-select>
          </el-form-item>

          <div class="table-sub-title">
            分类列表
          </div>
          <div
            v-for="(category, index) in eventStreamProps.categories"
            :key="category.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">分类 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeEventStreamCategory(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="分类名称">
              <el-input
                :model-value="category.name"
                @update:model-value="(value: string) => setEventStreamCategoryName(index, value)"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addEventStreamCategory"
          >
            添加分类
          </el-button>

          <div class="table-sub-title">
            事件列表
          </div>
          <div
            v-for="(item, index) in eventStreamProps.items"
            :key="item.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">事件 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeEventStreamItem(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="时间">
              <el-input
                :model-value="item.time"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'time', value)"
              />
            </el-form-item>
            <el-form-item label="排序键">
              <el-input
                :model-value="item.sortTime ?? ''"
                placeholder="可选：如 2026-12-01 09:30，优先参与排序"
                clearable
                @update:model-value="(value: string) => setEventStreamItemField(index, 'sortTime', value)"
              />
            </el-form-item>
            <el-form-item label="标题">
              <el-input
                :model-value="item.title"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'title', value)"
              />
            </el-form-item>
            <el-form-item label="描述">
              <el-input
                type="textarea"
                :rows="2"
                :model-value="item.description ?? ''"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'description', value)"
              />
            </el-form-item>
            <el-form-item label="所属分类">
              <el-select
                :model-value="item.categoryId ?? ''"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'categoryId', value)"
              >
                <el-option label="无分类" value="" />
                <el-option
                  v-for="category in eventStreamProps.categories"
                  :key="category.id"
                  :label="category.name || category.id"
                  :value="category.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="徽标">
              <el-input
                :model-value="item.badge ?? ''"
                placeholder="如：新"
                clearable
                @update:model-value="(value: string) => setEventStreamItemField(index, 'badge', value)"
              />
            </el-form-item>
            <el-form-item label="徽标颜色">
              <el-color-picker
                :model-value="item.badgeColor || '#e8475b'"
                @update:model-value="(value: string | null) => setEventStreamItemField(index, 'badgeColor', toText(value) || '#e8475b')"
              />
            </el-form-item>
            <el-form-item label="配图/本地图">
              <MediaUrlPicker
                :model-value="item.imageUrl ?? ''"
                placeholder="事件配图网络 URL 或本地图片"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'imageUrl', value)"
              />
            </el-form-item>
            <el-form-item label="本条配图位置">
              <el-select
                :model-value="item.mediaPosition ?? ''"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'mediaPosition', value)"
              >
                <el-option label="沿用全局设置" value="" />
                <el-option label="下方大图" value="bottom" />
                <el-option label="左侧缩略图" value="left" />
              </el-select>
            </el-form-item>
            <el-form-item label="来源名称">
              <el-input
                :model-value="item.sourceName ?? ''"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'sourceName', value)"
              />
            </el-form-item>
            <el-form-item label="来源头像">
              <MediaUrlPicker
                :model-value="item.sourceAvatar ?? ''"
                placeholder="头像网络 URL 或本地图片"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'sourceAvatar', value)"
              />
            </el-form-item>
            <el-form-item label="来源链接">
              <el-input
                :model-value="item.sourceUrl ?? ''"
                placeholder="可选：配置后来源卡片可点击跳转"
                clearable
                @update:model-value="(value: string) => setEventStreamItemField(index, 'sourceUrl', value)"
              />
            </el-form-item>
            <el-form-item label="来源内容">
              <el-input
                type="textarea"
                :rows="2"
                :model-value="item.sourceText ?? ''"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'sourceText', value)"
              />
            </el-form-item>
            <el-form-item label="展开详情">
              <el-input
                type="textarea"
                :rows="3"
                :model-value="item.detail ?? ''"
                placeholder="可选：折叠详情，读者点击展开查看"
                @update:model-value="(value: string) => setEventStreamItemField(index, 'detail', value)"
              />
            </el-form-item>
            <el-form-item label="条目锚点ID">
              <el-input
                :model-value="item.anchorId ?? ''"
                placeholder="可选：如 ev-2026，支持 # 深链定位"
                clearable
                @update:model-value="(value: string) => setEventStreamItemField(index, 'anchorId', value.replace(/[^A-Za-z0-9_-]/g, ''))"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addEventStreamItem"
          >
            添加事件
          </el-button>
        </el-collapse-item>

        <!-- 对照板 -->
        <el-collapse-item
          v-if="componentType === ComponentType.ComparisonBoard"
          title="对照板属性"
          name="comparisonBoard"
        >
          <div class="table-sub-title">标题与全局样式</div>
          <el-form-item label="主标题">
            <el-input
              :model-value="comparisonBoardProps.title"
              @update:model-value="(value: string) => setComparisonBoardField('title', value)"
            />
          </el-form-item>
          <el-form-item label="副标题">
            <el-input
              :model-value="comparisonBoardProps.subtitle"
              @update:model-value="(value: string) => setComparisonBoardField('subtitle', value)"
            />
          </el-form-item>
          <el-form-item label="标题颜色">
            <el-color-picker
              :model-value="comparisonBoardProps.titleColor || '#1f2328'"
              @update:model-value="(value: string | null) => setComparisonBoardField('titleColor', toText(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="comparisonBoardProps.accentColor || ''"
                @update:model-value="(value: string | null) => setComparisonBoardField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
          <el-form-item label="单元格圆角">
            <el-input-number
              :model-value="comparisonBoardProps.rowBorderRadius ?? 0"
              :min="0"
              :max="40"
              @update:model-value="(value: number | undefined) => setComparisonBoardField('rowBorderRadius', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="列头位置">
            <el-select
              :model-value="comparisonBoardProps.columnHeaderPlacement ?? 'top'"
              @update:model-value="(value: string) => setComparisonBoardField('columnHeaderPlacement', value as ComparisonBoardProps['columnHeaderPlacement'])"
            >
              <el-option label="顶部固定" value="top" />
              <el-option label="首个分区丝带之后" value="afterFirstSection" />
              <el-option label="每个分区各自显示" value="eachSection" />
            </el-select>
          </el-form-item>
          <el-form-item label="窄屏布局">
            <el-radio-group
              :model-value="comparisonBoardProps.mobileLayout ?? 'stack'"
              @update:model-value="(value: string | number | boolean | undefined) => setComparisonBoardField('mobileLayout', value === 'scroll' ? 'scroll' : 'stack')"
            >
              <el-radio value="stack">纵向堆叠</el-radio>
              <el-radio value="scroll">横向滚动</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="单列最小宽度">
            <el-input-number
              :model-value="comparisonBoardProps.columnMinWidth ?? 0"
              :min="0"
              :max="400"
              :step="10"
              @update:model-value="setComparisonColumnMinWidth"
            />
            <div class="table-color-hint">px，0 为自动（默认 150）；&gt;4 列或设置最小宽度后超宽内容在对照板内部横向滚动</div>
          </el-form-item>
          <el-form-item label="底部来源">
            <el-input
              :model-value="comparisonBoardProps.footerName ?? ''"
              clearable
              @update:model-value="(value: string) => setComparisonBoardField('footerName', value)"
            />
          </el-form-item>
          <el-form-item label="底部说明">
            <el-input
              :model-value="comparisonBoardProps.footerNote ?? ''"
              clearable
              @update:model-value="(value: string) => setComparisonBoardField('footerNote', value)"
            />
          </el-form-item>

          <div class="table-sub-title">对照列（{{ comparisonBoardProps.columns.length }} / 2–8 列）</div>
          <el-button class="add-button" plain :disabled="comparisonBoardProps.columns.length >= MAX_COMPARISON_COLUMNS" @click="addComparisonColumn">添加对照列</el-button>
          <div v-if="comparisonBoardProps.columns.length > 4" class="table-color-hint" style="margin: 4px 0 8px;">
            当前超过 4 列，非堆叠状态下已启用组件内部横向滚动防挤压（最多支持添加至 8 列）。
          </div>
          <div v-for="(col, colIndex) in comparisonBoardProps.columns" :key="col.id" class="list-item">
            <div class="list-item-header">
              <span class="list-item-title">第 {{ colIndex + 1 }} 列</span>
              <el-button type="danger" link :disabled="comparisonBoardProps.columns.length <= 2" @click="removeComparisonColumn(colIndex)">删除列</el-button>
            </div>
            <el-form-item label="列标题">
              <el-input :model-value="col.title" @update:model-value="(value: string) => setComparisonColumnField(colIndex, 'title', value)" />
            </el-form-item>
            <el-form-item label="日期/副标">
              <el-input :model-value="col.date ?? ''" clearable @update:model-value="(value: string) => setComparisonColumnField(colIndex, 'date', value)" />
            </el-form-item>
            <el-form-item label="列宽权重">
              <el-input-number :model-value="col.width ?? 1" :min="0.2" :max="10" :step="0.5" @update:model-value="(value: number | undefined) => setComparisonColumnField(colIndex, 'width', value || 1)" />
            </el-form-item>
            <el-form-item label="列头背景色">
              <el-color-picker :model-value="col.color || '#374151'" @update:model-value="(value: string | null) => setComparisonColumnField(colIndex, 'color', toText(value) || '#374151')" />
            </el-form-item>
            <el-form-item label="单元格底色">
              <el-color-picker :model-value="col.bgColor || '#f8fafc'" @update:model-value="(value: string | null) => setComparisonColumnField(colIndex, 'bgColor', toText(value) || '#f8fafc')" />
            </el-form-item>
            <el-form-item label="单元格字色">
              <el-color-picker :model-value="col.textColor || '#1f2937'" @update:model-value="(value: string | null) => setComparisonColumnField(colIndex, 'textColor', toText(value) || '#1f2937')" />
            </el-form-item>
          </div>

          <div class="table-sub-title">
            对照分区
          </div>
          <div
            v-for="(section, sectionIndex) in comparisonBoardProps.sections"
            :key="section.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">分区 {{ sectionIndex + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeComparisonSection(sectionIndex)"
              >
                删除分区
              </el-button>
            </div>
            <el-form-item label="分区标题">
              <el-input
                :model-value="section.title"
                @update:model-value="(value: string) => setComparisonSectionTitle(sectionIndex, value)"
              />
            </el-form-item>
            <el-form-item label="丝带颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="section.color || comparisonBoardProps.accentColor || '#2f6bff'"
                  @update:model-value="(value: string | null) => setComparisonSectionColor(sectionIndex, value)"
                />
                <el-button link size="small" @click="setComparisonSectionColor(sectionIndex, null)">
                  恢复默认
                </el-button>
              </div>
            </el-form-item>
            <div
              v-for="(row, rowIndex) in section.rows"
              :key="row.id"
              class="list-item"
            >
              <div class="list-item-header">
                <span class="list-item-title">第 {{ rowIndex + 1 }} 行</span>
                <el-button
                  type="danger"
                  link
                  @click="removeComparisonRow(sectionIndex, rowIndex)"
                >
                  删除行
                </el-button>
              </div>
              <div v-for="col in comparisonBoardProps.columns" :key="col.id" class="list-item">
                <div class="list-item-header">
                  <span class="list-item-title">{{ col.title || col.id }}</span>
                </div>
                <el-form-item label="主文本">
                  <el-input :model-value="row.cells[col.id]?.title ?? ''" @update:model-value="(value: string) => setComparisonCellText(sectionIndex, rowIndex, col.id, 'title', value)" />
                </el-form-item>
                <el-form-item label="副文本">
                  <el-input :model-value="row.cells[col.id]?.subtitle ?? ''" clearable @update:model-value="(value: string) => setComparisonCellText(sectionIndex, rowIndex, col.id, 'subtitle', value)" />
                </el-form-item>
                <el-form-item label="单元格富文本">
                  <div style="width:100%;">
                    <el-input
                      :ref="(el: unknown) => setCellRichTextareaRef(el, sectionIndex, rowIndex, col.id)"
                      type="textarea"
                      :rows="4"
                      :model-value="row.cells[col.id]?.richText || ''"
                      placeholder="可选富文本 HTML（非空时优先于主文本/副文本显示）"
                      @change="(value: string) => commitComparisonCellRichText(sectionIndex, rowIndex, col.id, value)"
                    />
                    <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">
                      <el-button size="small" plain style="margin-left:0;" @mousedown.prevent @click.stop="formatComparisonCellRichText(sectionIndex, rowIndex, col.id, 'bold')">加粗</el-button>
                      <el-button size="small" plain style="margin-left:0;" @mousedown.prevent @click.stop="formatComparisonCellRichText(sectionIndex, rowIndex, col.id, 'italic')">斜体</el-button>
                      <el-button size="small" plain style="margin-left:0;" @mousedown.prevent @click.stop="formatComparisonCellRichText(sectionIndex, rowIndex, col.id, 'list')">列表</el-button>
                      <el-button size="small" plain style="margin-left:0;" @mousedown.prevent @click.stop="formatComparisonCellRichText(sectionIndex, rowIndex, col.id, 'clear')">清除标签</el-button>
                    </div>
                    <div
                      v-if="getComparisonCellRichPreview(sectionIndex, rowIndex, col.id)"
                      v-html="getComparisonCellRichPreview(sectionIndex, rowIndex, col.id)"
                      style="margin-top:6px;padding:6px 8px;border:1px solid #dcdfe6;border-radius:4px;font-size:12px;line-height:1.5;max-height:140px;overflow:auto;background:#fafafa;box-sizing:border-box;"
                    ></div>
                    <div class="table-color-hint">失焦自动清洗提交并触发撤销合并；选中文字后可点上方按钮加标签；富文本非空时优先显示</div>
                  </div>
                </el-form-item>
                <el-form-item label="媒体标识">
                  <el-input
                    type="textarea"
                    :rows="2"
                    :model-value="(row.cells[col.id]?.logos ?? []).join('\n')"
                    placeholder="每行一个图片 URL 或文字标识"
                    @change="(value: string) => setComparisonCellLogos(sectionIndex, rowIndex, col.id, value)"
                  />
                  <MediaUrlPicker
                    append-only
                    @picked="(url: string) => appendComparisonLogoUrl(sectionIndex, rowIndex, col.id, url)"
                  />
                </el-form-item>
                <div class="table-sub-title" style="margin-top:6px;">
                  内嵌图表（{{ row.cells[col.id]?.embeds?.length ?? 0 }}）
                </div>
                <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;">
                  <el-select
                    :model-value="getCellEmbedTypeDraft(sectionIndex, rowIndex, col.id)"
                    style="flex:1;min-width:0;"
                    @update:model-value="(value: string) => setCellEmbedTypeDraft(sectionIndex, rowIndex, col.id, value)"
                  >
                    <el-option
                      v-for="opt in CELL_CHART_OPTIONS"
                      :key="opt.type"
                      :label="opt.label"
                      :value="opt.type"
                    />
                  </el-select>
                  <el-button size="small" plain @click="addComparisonCellEmbed(sectionIndex, rowIndex, col.id)">添加内嵌图表</el-button>
                </div>
                <div
                  v-for="(embed, embedIndex) in (row.cells[col.id]?.embeds ?? [])"
                  :key="embed.id"
                  style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border:1px solid #ebeef5;border-radius:4px;margin-bottom:4px;font-size:12px;"
                >
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ getCellChartLabel(embed.type) }}：{{ embed.name || embed.id }}</span>
                  <el-button type="danger" link size="small" @click="removeComparisonCellEmbed(sectionIndex, rowIndex, col.id, embedIndex)">移除</el-button>
                </div>
                <div class="table-color-hint">仅支持 10 种图表；点击画布单元格内的图表可选中并在此处编辑完整属性（也可按 Delete 删除）</div>
              </div>
              <el-form-item label="差异高亮">
                <el-select
                  :model-value="row.highlightColumnId ?? ''"
                  clearable
                  placeholder="不高亮"
                  @update:model-value="(value: string) => setComparisonRowMeta(sectionIndex, rowIndex, 'highlightColumnId', value || '')"
                >
                  <el-option label="全部列高亮" value="all" />
                  <el-option v-for="col in comparisonBoardProps.columns" :key="col.id" :label="col.title || col.id" :value="col.id" />
                </el-select>
              </el-form-item>
              <el-form-item label="行级来源">
                <el-input
                  :model-value="row.source ?? ''"
                  placeholder="可选：该行事实或数据来源说明"
                  clearable
                  @update:model-value="(value: string) => setComparisonRowMeta(sectionIndex, rowIndex, 'source', value)"
                />
              </el-form-item>
            </div>
            <el-button
              class="add-button"
              @click="addComparisonRow(sectionIndex)"
            >
              添加对照行
            </el-button>
          </div>
          <el-button
            class="add-button"
            @click="addComparisonSection"
          >
            添加分区
          </el-button>
        </el-collapse-item>

        <!-- 社媒帖子卡片 -->
        <el-collapse-item
          v-if="componentType === ComponentType.SocialPostCard"
          title="帖子卡片属性"
          name="socialPostCard"
        >
          <div class="table-sub-title">
            外观配置
          </div>
          <el-form-item label="卡片变体">
            <el-radio-group
              :model-value="socialPostCardProps.variant ?? 'post'"
              @update:model-value="(value: string | number | boolean | undefined) => setSocialPostCardField('variant', value === 'quote' ? 'quote' : 'post')"
            >
              <el-radio value="post">帖子（完整互动）</el-radio>
              <el-radio value="quote">引文变体（金句引用）</el-radio>
            </el-radio-group>
            <div class="table-color-hint">
              引文变体会自动隐藏平台栏、媒体图片/封面与互动数据行，突出正文金句
            </div>
          </el-form-item>
          <el-form-item label="主题">
            <el-select
              :model-value="socialPostCardProps.theme"
              @update:model-value="setSocialPostCardTheme"
            >
              <el-option label="浅色" value="light" />
              <el-option label="深色" value="dark" />
            </el-select>
          </el-form-item>
          <el-form-item label="平台名称">
            <el-input
              :model-value="socialPostCardProps.platformLabel"
              placeholder="如 Twitter / 微博"
              @update:model-value="(value: string) => setSocialPostCardField('platformLabel', value)"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <el-color-picker
              :model-value="socialPostCardProps.accentColor"
              @update:model-value="(value: string | null) => setSocialPostCardField('accentColor', toText(value) || '#1d9bf0')"
            />
          </el-form-item>
          <div class="table-sub-title">
            作者信息
          </div>
          <el-form-item label="作者名称">
            <el-input
              :model-value="socialPostCardProps.authorName"
              @update:model-value="(value: string) => setSocialPostCardField('authorName', value)"
            />
          </el-form-item>
          <el-form-item label="作者账号">
            <el-input
              :model-value="socialPostCardProps.authorHandle"
              @update:model-value="(value: string) => setSocialPostCardField('authorHandle', value)"
            />
          </el-form-item>
          <el-form-item label="头像/本地图">
            <MediaUrlPicker
              :model-value="socialPostCardProps.authorAvatar"
              placeholder="作者头像 URL 或本地图片"
              @update:model-value="(value: string) => setSocialPostCardField('authorAvatar', value)"
            />
          </el-form-item>
          <el-form-item label="是否认证">
            <el-switch
              :model-value="socialPostCardProps.verified"
              @update:model-value="(value: boolean | string | number) => setSocialPostCardField('verified', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="发布时间">
            <el-input
              :model-value="socialPostCardProps.publishedAt"
              @update:model-value="(value: string) => setSocialPostCardField('publishedAt', value)"
            />
          </el-form-item>
          <el-form-item label="来源标识">
            <el-input
              :model-value="socialPostCardProps.sourceLabel"
              clearable
              @update:model-value="(value: string) => setSocialPostCardField('sourceLabel', value)"
            />
          </el-form-item>
          <div class="table-sub-title">
            内容配置
          </div>
          <el-form-item label="帖子内容">
            <el-input
              type="textarea"
              :rows="4"
              :model-value="socialPostCardProps.content"
              @update:model-value="(value: string) => setSocialPostCardField('content', value)"
            />
          </el-form-item>
          <div
            v-for="(image, index) in socialPostCardProps.images"
            :key="index"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">图片 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeSocialPostImage(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="图片/本地">
              <MediaUrlPicker
                :model-value="image"
                placeholder="图片网络 URL 或本地图片"
                @update:model-value="(value: string) => setSocialPostImage(index, value)"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addSocialPostImage"
          >
            添加图片
          </el-button>
          <el-form-item label="视频封面">
            <MediaUrlPicker
              :model-value="socialPostCardProps.videoCover"
              placeholder="视频封面 URL 或本地封面图片"
              @update:model-value="(value: string) => setSocialPostCardField('videoCover', value)"
            />
          </el-form-item>
          <el-form-item label="底部备注">
            <el-input
              :model-value="socialPostCardProps.footerNote"
              clearable
              @update:model-value="(value: string) => setSocialPostCardField('footerNote', value)"
            />
          </el-form-item>
          <div class="table-sub-title">
            互动数据
          </div>
          <el-form-item label="显示互动">
            <el-switch
              :model-value="socialPostCardProps.showMetrics"
              @update:model-value="(value: boolean | string | number) => setSocialPostCardField('showMetrics', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="转发数">
            <el-input-number
              :model-value="socialPostCardProps.metrics?.reposts ?? 0"
              :min="0"
              @update:model-value="(value: number | undefined) => setSocialPostCardMetric('reposts', value)"
            />
          </el-form-item>
          <el-form-item label="评论数">
            <el-input-number
              :model-value="socialPostCardProps.metrics?.comments ?? 0"
              :min="0"
              @update:model-value="(value: number | undefined) => setSocialPostCardMetric('comments', value)"
            />
          </el-form-item>
          <el-form-item label="点赞数">
            <el-input-number
              :model-value="socialPostCardProps.metrics?.likes ?? 0"
              :min="0"
              @update:model-value="(value: number | undefined) => setSocialPostCardMetric('likes', value)"
            />
          </el-form-item>
          <el-form-item label="浏览数">
            <el-input-number
              :model-value="socialPostCardProps.metrics?.views ?? 0"
              :min="0"
              @update:model-value="(value: number | undefined) => setSocialPostCardMetric('views', value)"
            />
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.ChatDialog"
          title="聊天对话属性"
          name="chatDialogComponent"
        >
          <div class="table-sub-title">外观与主题</div>
          <el-form-item label="对话主题">
            <el-select
              :model-value="chatDialogProps.theme || 'light'"
              @update:model-value="(value: ChatDialogProps['theme']) => setChatDialogField('theme', value)"
            >
              <el-option label="简洁浅色" value="light" />
              <el-option label="微信绿" value="wechat" />
              <el-option label="深色模式" value="dark" />
            </el-select>
          </el-form-item>
          <el-form-item label="窗口标题">
            <el-input
              :model-value="chatDialogProps.title || ''"
              placeholder="如：产品讨论组"
              @update:model-value="(value: string) => setChatDialogField('title', value)"
            />
          </el-form-item>
          <el-form-item label="标题副信息">
            <el-input
              :model-value="chatDialogProps.subtitle || ''"
              placeholder="如：3 人在线"
              @update:model-value="(value: string) => setChatDialogField('subtitle', value)"
            />
          </el-form-item>
          <el-form-item label="显示顶部栏">
            <el-switch
              :model-value="chatDialogProps.showHeader !== false"
              @update:model-value="(value: boolean | string | number) => setChatDialogField('showHeader', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示头像">
            <el-switch
              :model-value="chatDialogProps.showAvatar !== false"
              @update:model-value="(value: boolean | string | number) => setChatDialogField('showAvatar', Boolean(value))"
            />
          </el-form-item>
          <template v-if="chatDialogProps.showAvatar !== false">
            <el-form-item label="头像宽度(px)">
              <el-input-number
                :model-value="chatDialogProps.avatarWidth ?? 38"
                :min="12"
                :max="200"
                @update:model-value="(value: number | undefined) => setChatDialogField('avatarWidth', toNumber(value) || 38)"
              />
            </el-form-item>
            <el-form-item label="头像高度(px)">
              <el-input-number
                :model-value="chatDialogProps.avatarHeight ?? 38"
                :min="12"
                :max="200"
                @update:model-value="(value: number | undefined) => setChatDialogField('avatarHeight', toNumber(value) || 38)"
              />
            </el-form-item>
            <el-form-item label="头像圆角度(%)">
              <div class="table-color-field">
                <el-input-number
                  :model-value="chatDialogProps.avatarRadius ?? 25"
                  :min="0"
                  :max="100"
                  @update:model-value="(value: number | undefined) => setChatDialogField('avatarRadius', toNumber(value))"
                />
                <span class="table-color-hint">50% 为圆形</span>
              </div>
            </el-form-item>
          </template>
          <el-form-item label="显示发送人昵称">
            <el-switch
              :model-value="chatDialogProps.showSenderName !== false"
              @update:model-value="(value: boolean | string | number) => setChatDialogField('showSenderName', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示消息时间">
            <el-switch
              :model-value="chatDialogProps.showTimestamp !== false"
              @update:model-value="(value: boolean | string | number) => setChatDialogField('showTimestamp', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="底部输入栏">
            <el-switch
              :model-value="Boolean(chatDialogProps.showInputBar)"
              @update:model-value="(value: boolean | string | number) => setChatDialogField('showInputBar', Boolean(value))"
            />
          </el-form-item>
          <el-form-item v-if="chatDialogProps.showInputBar" label="输入框占位文字">
            <el-input
              :model-value="chatDialogProps.inputPlaceholder || ''"
              @update:model-value="(value: string) => setChatDialogField('inputPlaceholder', value)"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="chatDialogProps.accentColor || ''"
                @update:model-value="(value: string | null) => setChatDialogField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题</span>
            </div>
          </el-form-item>
          <el-form-item label="右侧气泡颜色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="chatDialogProps.selfBubbleColor || ''"
                @update:model-value="(value: string | null) => setChatDialogField('selfBubbleColor', toText(value))"
              />
              <span class="table-color-hint">留空使用主题默认</span>
            </div>
          </el-form-item>
          <el-form-item label="左侧气泡颜色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="chatDialogProps.otherBubbleColor || ''"
                @update:model-value="(value: string | null) => setChatDialogField('otherBubbleColor', toText(value))"
              />
              <span class="table-color-hint">留空使用主题默认</span>
            </div>
          </el-form-item>
          <el-form-item label="聊天区背景色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="chatDialogProps.chatBackgroundColor || ''"
                @update:model-value="(value: string | null) => setChatDialogField('chatBackgroundColor', toText(value))"
              />
              <span class="table-color-hint">留空使用主题默认</span>
            </div>
          </el-form-item>
          <el-form-item label="气泡圆角(px)">
            <el-input-number
              :model-value="chatDialogProps.bubbleRadius ?? 12"
              :min="0"
              :max="28"
              @update:model-value="(value: number | undefined) => setChatDialogField('bubbleRadius', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="气泡最大宽度(%)">
            <el-input-number
              :model-value="chatDialogProps.bubbleMaxWidth ?? 72"
              :min="30"
              :max="92"
              @update:model-value="(value: number | undefined) => setChatDialogField('bubbleMaxWidth', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="正文字号(px)">
            <el-input-number
              :model-value="chatDialogProps.fontSize ?? 14"
              :min="11"
              :max="24"
              @update:model-value="(value: number | undefined) => setChatDialogField('fontSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="消息间距(px)">
            <el-input-number
              :model-value="chatDialogProps.messageGap ?? 16"
              :min="4"
              :max="60"
              @update:model-value="(value: number | undefined) => setChatDialogField('messageGap', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="底部备注">
            <el-input
              :model-value="chatDialogProps.footerNote || ''"
              placeholder="可选，如：对话内容已脱敏"
              @update:model-value="(value: string) => setChatDialogField('footerNote', value)"
            />
          </el-form-item>

          <div class="table-sub-title">消息列表（{{ (chatDialogProps.messages || []).length }} 条）</div>
          <div class="table-selection-hint" style="margin-bottom: 8px">
            右侧角色（user）显示在右侧，左侧角色（assistant）显示在左侧，系统提示居中；支持 **加粗**、`代码` 与列表换行。
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px">
            <el-button size="small" plain type="primary" @click="addChatDialogMessage('assistant')">添加左侧消息</el-button>
            <el-button size="small" plain @click="addChatDialogMessage('user')">添加右侧消息</el-button>
            <el-button size="small" plain @click="addChatDialogMessage('system')">添加系统提示</el-button>
            <el-button size="small" link type="primary" @click="resetChatDialogMessages">恢复示例对话</el-button>
          </div>
          <div class="chart-series-list">
            <div
              v-for="(message, index) in chatDialogProps.messages || []"
              :key="message.id"
              class="chart-series-item"
            >
              <div class="chart-series-head">
                <span class="chart-series-index">消息 {{ index + 1 }}</span>
                <div style="display: flex; align-items: center; flex-shrink: 0">
                  <el-button link size="small" :disabled="index === 0" @click="moveChatDialogMessage(index, -1)">上移</el-button>
                  <el-button link size="small" :disabled="index >= (chatDialogProps.messages?.length || 0) - 1" @click="moveChatDialogMessage(index, 1)">下移</el-button>
                  <el-button link type="danger" size="small" @click="removeChatDialogMessage(index)">删除</el-button>
                </div>
              </div>
              <div class="acc-field-row">
                <span class="acc-field-label">消息位置</span>
                <el-select
                  size="small"
                  :model-value="message.role"
                  @update:model-value="(value: ChatDialogMessage['role']) => updateChatDialogMessage(index, 'role', value)"
                >
                  <el-option label="左侧角色（assistant）" value="assistant" />
                  <el-option label="右侧角色 / 我（user）" value="user" />
                  <el-option label="居中系统提示（system）" value="system" />
                </el-select>
              </div>
              <template v-if="message.role !== 'system'">
                <div class="acc-field-row">
                  <span class="acc-field-label">消息类型</span>
                  <el-select
                    size="small"
                    :model-value="message.type || 'text'"
                    @update:model-value="(value: ChatDialogMessage['type']) => updateChatDialogMessage(index, 'type', value)"
                  >
                    <el-option label="文字消息" value="text" />
                    <el-option label="图片消息" value="image" />
                    <el-option label="语音消息" value="voice" />
                    <el-option label="文件消息" value="file" />
                  </el-select>
                </div>
                <el-input
                  size="small"
                  placeholder="发送人昵称"
                  :model-value="message.senderName"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'senderName', value)"
                />
                <div class="acc-field-row">
                  <span class="acc-field-label">身份标签</span>
                  <el-input
                    size="small"
                    placeholder="可选，如：AI / 主持人"
                    :model-value="message.badge || ''"
                    @update:model-value="(value: string) => updateChatDialogMessage(index, 'badge', value)"
                  />
                </div>
                <div class="chat-avatar-field">
                  <span class="acc-field-label">发送人头像</span>
                  <MediaUrlPicker
                    :model-value="message.avatar || ''"
                    media-type="image"
                    @update:model-value="(value: string) => updateChatDialogMessage(index, 'avatar', value)"
                  />
                </div>
              </template>

              <template v-if="message.type !== 'image' || message.content">
                <div class="acc-field-col">
                  <span class="acc-field-label">{{ message.type === 'voice' ? '语音转文字 / 说明' : message.type === 'file' ? '文件补充说明' : '消息内容' }}</span>
                  <el-input
                    type="textarea"
                    :rows="3"
                    placeholder="支持换行、**加粗**、`代码` 和 - 列表"
                    :model-value="message.content"
                    @update:model-value="(value: string) => updateChatDialogMessage(index, 'content', value)"
                  />
                </div>
              </template>

              <template v-if="message.role !== 'system' && message.type === 'image'">
                <div class="chat-avatar-field">
                  <span class="acc-field-label">图片地址</span>
                  <MediaUrlPicker
                    :model-value="message.imageUrl || ''"
                    media-type="image"
                    @update:model-value="(value: string) => updateChatDialogMessage(index, 'imageUrl', value)"
                  />
                </div>
                <el-input
                  size="small"
                  placeholder="图片说明（可选）"
                  :model-value="message.imageCaption || ''"
                  style="margin-top: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'imageCaption', value)"
                />
              </template>

              <div v-if="message.role !== 'system' && message.type === 'voice'" class="acc-field-row">
                <span class="acc-field-label">语音时长(秒)</span>
                <el-input-number
                  size="small"
                  :model-value="message.duration || 1"
                  :min="1"
                  :max="600"
                  @update:model-value="(value: number | undefined) => updateChatDialogMessage(index, 'duration', toNumber(value))"
                />
              </div>

              <template v-if="message.role !== 'system' && message.type === 'file'">
                <el-input
                  size="small"
                  placeholder="文件名"
                  :model-value="message.fileName || ''"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'fileName', value)"
                />
                <el-input
                  size="small"
                  placeholder="文件大小（如：2.4 MB）"
                  :model-value="message.fileSize || ''"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'fileSize', value)"
                />
                <el-input
                  size="small"
                  placeholder="文件链接（可选）"
                  :model-value="message.fileUrl || ''"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'fileUrl', value)"
                />
              </template>

              <template v-if="message.role !== 'system'">
                <el-input
                  size="small"
                  placeholder="时间（如：10:25，可选）"
                  :model-value="message.time"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'time', value)"
                />
                <el-input
                  size="small"
                  placeholder="引用内容（可选，显示在气泡顶部）"
                  :model-value="message.replyTo || ''"
                  style="margin-bottom: 6px"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'replyTo', value)"
                />
                <el-input
                  size="small"
                  placeholder="表情回应（可选，如：👍 3）"
                  :model-value="message.reaction || ''"
                  @update:model-value="(value: string) => updateChatDialogMessage(index, 'reaction', value)"
                />
              </template>
            </div>
          </div>
        </el-collapse-item>

        <!-- 关系图组件（人物关系图 / 人物多重关系 / 企业组织关系 / 水平层次关系 / 树形关系） -->
        <!-- 主体档案卡 -->
        <el-collapse-item
          v-if="componentType === ComponentType.ProfileCard"
          title="档案卡属性"
          name="profileCard"
        >
          <el-form-item label="主体名称">
            <el-input
              :model-value="profileCardProps.name"
              @update:model-value="(value: string) => setProfileCardField('name', value)"
            />
          </el-form-item>
          <el-form-item label="英文/别名">
            <el-input
              :model-value="profileCardProps.latinName ?? ''"
              @update:model-value="(value: string) => setProfileCardField('latinName', value)"
            />
          </el-form-item>
          <el-form-item label="身份/副标">
            <el-input
              :model-value="profileCardProps.title"
              @update:model-value="(value: string) => setProfileCardField('title', value)"
            />
          </el-form-item>
          <el-form-item label="一句话简介">
            <el-input
              type="textarea"
              :rows="2"
              :model-value="profileCardProps.subtitle ?? ''"
              @update:model-value="(value: string) => setProfileCardField('subtitle', value)"
            />
          </el-form-item>
          <el-form-item label="头像/Logo">
            <MediaUrlPicker
              :model-value="profileCardProps.avatar"
              placeholder="图片 URL 或本地图片，留空显示首字占位"
              @update:model-value="(value: string) => setProfileCardField('avatar', value)"
            />
          </el-form-item>
          <el-form-item label="卡片主题">
            <el-radio-group
              :model-value="profileCardProps.theme"
              @update:model-value="setProfileTheme"
            >
              <el-radio value="light">浅色</el-radio>
              <el-radio value="dark">暗色</el-radio>
              <el-radio value="paper">纸色</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="卡片布局">
            <el-radio-group
              :model-value="profileCardProps.layout"
              @update:model-value="setProfileLayout"
            >
              <el-radio value="horizontal">横向</el-radio>
              <el-radio value="vertical">纵向</el-radio>
              <el-radio value="compact">紧凑</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="字段列数">
            <el-select
              :model-value="profileCardProps.fieldColumns ?? 'auto'"
              @update:model-value="setProfileFieldColumns"
            >
              <el-option label="自动（宽屏3列/中屏2列/窄屏1列）" value="auto" />
              <el-option label="固定 2 列" :value="2" />
              <el-option label="固定 3 列" :value="3" />
            </el-select>
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="profileCardProps.accentColor || ''"
                @update:model-value="setProfileOptionalColor"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
          <el-form-item label="标签（逗号分隔）">
            <el-input
              :model-value="(profileCardProps.tags ?? []).join(', ')"
              @update:model-value="setProfileTags"
            />
          </el-form-item>
          <el-form-item label="来源备注">
            <el-input
              :model-value="profileCardProps.sourceNote ?? ''"
              @update:model-value="(value: string) => setProfileCardField('sourceNote', value)"
            />
          </el-form-item>

          <div class="table-sub-title">档案字段（{{ profileCardProps.fields.length }}）</div>
          <el-button class="add-button" plain @click="addProfileField">添加字段</el-button>
          <div v-for="(field, index) in profileCardProps.fields" :key="field.id" class="list-item">
            <div class="list-item-header">
              <span class="list-item-title">字段 {{ index + 1 }}</span>
              <div class="list-item-actions">
                <el-button size="small" link :disabled="index === 0" @click="moveProfileField(index, -1)">上移</el-button>
                <el-button size="small" link :disabled="index === profileCardProps.fields.length - 1" @click="moveProfileField(index, 1)">下移</el-button>
                <el-button size="small" link type="danger" @click="removeProfileField(index)">删除</el-button>
              </div>
            </div>
            <el-input
              :model-value="field.label"
              placeholder="字段名（如 教育）"
              class="mb-6"
              @update:model-value="(value: string) => setProfileFieldValue(field.id, 'label', value)"
            />
            <el-input
              :model-value="field.value"
              placeholder="字段值"
              class="mb-6"
              @update:model-value="(value: string) => setProfileFieldValue(field.id, 'value', value)"
            />
            <MediaUrlPicker
              :model-value="field.icon ?? ''"
              placeholder="字段图标（可选）"
              @update:model-value="(value: string) => setProfileFieldValue(field.id, 'icon', value)"
            />
          </div>
        </el-collapse-item>

        <!-- 章节标题 -->
        <el-collapse-item
          v-if="componentType === ComponentType.SectionHeading"
          title="章节标题属性"
          name="sectionHeading"
        >
          <el-form-item label="序号徽标">
            <el-input
              :model-value="sectionHeadingProps.index ?? ''"
              @update:model-value="(value: string) => setSectionHeadingField('index', value)"
            />
          </el-form-item>
          <el-form-item label="标题文本">
            <el-input
              :model-value="sectionHeadingProps.title"
              @update:model-value="(value: string) => setSectionHeadingField('title', value)"
            />
          </el-form-item>
          <el-form-item label="英文小标">
            <el-input
              :model-value="sectionHeadingProps.englishLabel ?? ''"
              @update:model-value="(value: string) => setSectionHeadingField('englishLabel', value)"
            />
          </el-form-item>
          <el-form-item label="章节导语">
            <el-input
              type="textarea"
              :rows="3"
              :model-value="sectionHeadingProps.intro ?? ''"
              @update:model-value="(value: string) => setSectionHeadingField('intro', value)"
            />
          </el-form-item>
          <el-form-item label="标题层级">
            <el-radio-group :model-value="sectionHeadingProps.level" @update:model-value="setSectionLevel">
              <el-radio :value="2">H2（一级章节）</el-radio>
              <el-radio :value="3">H3（子章节）</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="锚点 ID">
            <el-input
              :model-value="sectionHeadingProps.anchorId"
              placeholder="仅字母、数字、下划线、连字符"
              @update:model-value="setSectionAnchorId"
            />
          </el-form-item>
          <el-form-item label="显示分隔线">
            <el-switch
              :model-value="sectionHeadingProps.divider ?? true"
              @update:model-value="(value: boolean | string | number) => setSectionHeadingField('divider', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="sectionHeadingProps.accentColor || ''"
                @update:model-value="setProfileOptionalColor"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
        </el-collapse-item>

        <!-- 目录 -->
        <el-collapse-item
          v-if="componentType === ComponentType.Toc"
          title="目录属性"
          name="toc"
        >
          <el-form-item label="目录标题">
            <el-input
              :model-value="tocProps.title ?? ''"
              @update:model-value="(value: string) => setTocField('title', value)"
            />
          </el-form-item>
          <el-form-item label="收录层级">
            <el-radio-group :model-value="tocProps.maxLevel ?? 3" @update:model-value="setTocMaxLevel">
              <el-radio :value="2">仅 H2</el-radio>
              <el-radio :value="3">H2 + H3</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="收录富文本 H2/H3 与小标题">
            <el-switch
              :model-value="tocProps.includeRichTextHeadings !== false"
              @update:model-value="(value: boolean | string | number) => setTocField('includeRichTextHeadings', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="阅读进度条">
            <el-switch
              :model-value="tocProps.showProgress ?? false"
              @update:model-value="(value: boolean | string | number) => setTocField('showProgress', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="组件吸顶">
            <el-switch
              :model-value="tocProps.sticky ?? false"
              @update:model-value="(value: boolean | string | number) => setTocField('sticky', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="tocProps.accentColor || ''"
                @update:model-value="setProfileOptionalColor"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
        </el-collapse-item>

        <!-- 信源列表 -->
        <el-collapse-item
          v-if="componentType === ComponentType.SourceList"
          title="信源列表属性"
          name="sourceList"
        >
          <el-form-item label="列表标题">
            <el-input
              :model-value="sourceListProps.title ?? ''"
              @update:model-value="(value: string) => setSourceListField('title', value)"
            />
          </el-form-item>

          <div class="table-sub-title">标题设置</div>
          <el-form-item label="标题字体">
            <el-select
              :model-value="sourceListProps.titleFontFamily ?? ''"
              filterable
              allow-create
              clearable
              placeholder="默认字体（可输入自定义字体）"
              @update:model-value="(value: string) => setSourceListField('titleFontFamily', value || '')"
            >
              <el-option
                v-for="option in SOURCE_FONT_OPTIONS"
                :key="option.value || 'default'"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="标题字号">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.titleFontSize, 14)"
              :min="8"
              :max="72"
              @update:model-value="(value: number | undefined) => setSourceFontSize('titleFontSize', value)"
            />
          </el-form-item>
          <el-form-item label="标题颜色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="sourceListProps.titleColor || ''"
                @update:model-value="(value: string | null) => setSourceListField('titleColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题文字色</span>
            </div>
          </el-form-item>
          <el-form-item label="标题图标">
            <MediaUrlPicker
              :model-value="sourceListProps.titleIcon ?? ''"
              placeholder="图标 URL 或本地图片（留空不显示）"
              @update:model-value="(value: string) => setSourceListField('titleIcon', value)"
            />
          </el-form-item>
          <el-form-item label="图标宽度">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.titleIconWidth, 20)"
              :min="8"
              :max="200"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('titleIconWidth', value)"
            />
          </el-form-item>
          <el-form-item label="图标高度">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.titleIconHeight, 20)"
              :min="8"
              :max="200"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('titleIconHeight', value)"
            />
          </el-form-item>
          <el-form-item label="圆角(%)">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.titleIconBorderRadius, 0)"
              :min="0"
              :max="100"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('titleIconBorderRadius', value)"
            />
          </el-form-item>

          <div class="table-sub-title">列表样式</div>
          <el-form-item label="列表字体">
            <el-select
              :model-value="sourceListProps.listFontFamily ?? ''"
              filterable
              allow-create
              clearable
              placeholder="默认字体（可输入自定义字体）"
              @update:model-value="(value: string) => setSourceListField('listFontFamily', value || '')"
            >
              <el-option
                v-for="option in SOURCE_FONT_OPTIONS"
                :key="option.value || 'default'"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="列表字号">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.listFontSize, 13)"
              :min="8"
              :max="72"
              @update:model-value="(value: number | undefined) => setSourceFontSize('listFontSize', value)"
            />
          </el-form-item>
          <el-form-item label="列表颜色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="sourceListProps.listColor || ''"
                @update:model-value="(value: string | null) => setSourceListField('listColor', toText(value))"
              />
              <span class="table-color-hint">作用于条目文字（含链接）</span>
            </div>
          </el-form-item>
          <el-form-item label="显示序号">
            <el-switch
              :model-value="sourceListProps.showNumber ?? true"
              @update:model-value="(value: boolean | string | number) => setSourceListField('showNumber', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="列表项图标">
            <MediaUrlPicker
              :model-value="sourceListProps.listIcon ?? ''"
              placeholder="每条信源前置图标（留空不显示）"
              @update:model-value="(value: string) => setSourceListField('listIcon', value)"
            />
          </el-form-item>
          <el-form-item label="图标宽度">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.listIconWidth, 16)"
              :min="8"
              :max="200"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('listIconWidth', value)"
            />
          </el-form-item>
          <el-form-item label="图标高度">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.listIconHeight, 16)"
              :min="8"
              :max="200"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('listIconHeight', value)"
            />
          </el-form-item>
          <el-form-item label="圆角(%)">
            <el-input-number
              :model-value="toLogoNumber(sourceListProps.listIconBorderRadius, 0)"
              :min="0"
              :max="100"
              @update:model-value="(value: number | undefined) => setSourceIconNumber('listIconBorderRadius', value)"
            />
          </el-form-item>

          <div class="table-sub-title">显示开关</div>
          <el-form-item label="显示机构/日期">
            <el-switch
              :model-value="sourceListProps.showPublisher ?? true"
              @update:model-value="(value: boolean | string | number) => setSourceListField('showPublisher', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示类型标签">
            <el-switch
              :model-value="sourceListProps.showType ?? true"
              @update:model-value="(value: boolean | string | number) => setSourceListField('showType', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示可信度">
            <el-switch
              :model-value="sourceListProps.showVerificationStatus ?? true"
              @update:model-value="(value: boolean | string | number) => setSourceListField('showVerificationStatus', Boolean(value))"
            />
          </el-form-item>

          <div class="table-sub-title">信源条目（{{ sourceListProps.items.length }}）</div>
          <el-button class="add-button" plain @click="addSourceItem">添加信源</el-button>
          <div v-for="(item, index) in sourceListProps.items" :key="item.id" class="list-item">
            <div class="list-item-header">
              <span class="list-item-title">[{{ index + 1 }}] 信源</span>
              <div class="list-item-actions">
                <el-button size="small" link :disabled="index === 0" @click="moveSourceItem(index, -1)">上移</el-button>
                <el-button size="small" link :disabled="index === sourceListProps.items.length - 1" @click="moveSourceItem(index, 1)">下移</el-button>
                <el-button size="small" link type="danger" @click="removeSourceItem(index)">删除</el-button>
              </div>
            </div>
            <el-input
              :model-value="item.title"
              placeholder="信源标题"
              class="mb-6"
              @update:model-value="(value: string) => setSourceItemField(item.id, 'title', value)"
            />
            <el-input
              :model-value="item.publisher"
              placeholder="发布机构"
              class="mb-6"
              @update:model-value="(value: string) => setSourceItemField(item.id, 'publisher', value)"
            />
            <el-input
              :model-value="item.date ?? ''"
              placeholder="日期（可选）"
              class="mb-6"
              @update:model-value="(value: string) => setSourceItemField(item.id, 'date', value)"
            />
            <el-input
              :model-value="item.url ?? ''"
              placeholder="链接 URL（可选）"
              class="mb-6"
              @update:model-value="(value: string) => setSourceItemField(item.id, 'url', value)"
            />
            <div class="source-select-row mb-6">
              <el-select
                :model-value="item.type"
                placeholder="类型"
                @update:model-value="(value: string) => setSourceType(item.id, value)"
              >
                <el-option label="媒体报道" value="media" />
                <el-option label="官方发布" value="official" />
                <el-option label="工商登记" value="registry" />
                <el-option label="财经披露" value="financial" />
                <el-option label="其他" value="other" />
              </el-select>
              <el-select
                :model-value="item.verificationStatus"
                placeholder="可信度"
                @update:model-value="(value: string) => setVerificationStatus(item.id, value)"
              >
                <el-option label="已核实" value="confirmed" />
                <el-option label="已报道" value="reported" />
                <el-option label="有争议" value="disputed" />
                <el-option label="未核实" value="unverified" />
              </el-select>
            </div>
            <el-input
              :model-value="item.note ?? ''"
              placeholder="备注（可选）"
              @update:model-value="(value: string) => setSourceItemField(item.id, 'note', value)"
            />
          </div>
        </el-collapse-item>

        <!-- 推断/未核实说明 -->
        <el-collapse-item
          v-if="componentType === ComponentType.NoteList"
          title="推断/未核实说明属性"
          name="noteList"
        >
          <el-form-item label="列表标题">
            <el-input
              :model-value="noteListProps.title ?? ''"
              placeholder="推断与未核实说明"
              @update:model-value="(value: string) => setNoteListField('title', value)"
            />
          </el-form-item>
          <el-form-item label="显示关联信源">
            <el-switch
              :model-value="noteListProps.showSource !== false"
              @update:model-value="(value: boolean | string | number) => setNoteListField('showSource', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示正文定位">
            <el-switch
              :model-value="noteListProps.showBodyLocate !== false"
              @update:model-value="(value: boolean | string | number) => setNoteListField('showBodyLocate', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="noteListProps.accentColor || ''"
                @update:model-value="(value: string | null) => setNoteListField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>

          <div class="table-sub-title">说明条目（{{ noteListProps.items.length }}）</div>
          <el-button class="add-button" plain @click="addNoteItem">添加说明</el-button>
          <div v-for="(item, index) in noteListProps.items" :key="item.id" class="list-item">
            <div class="list-item-header">
              <span class="list-item-title">[{{ index + 1 }}] {{ item.kind === 'inference' ? '推断' : '未核实' }}</span>
              <div class="list-item-actions">
                <el-button size="small" link :disabled="index === 0" @click="moveNoteItem(index, -1)">上移</el-button>
                <el-button size="small" link :disabled="index === noteListProps.items.length - 1" @click="moveNoteItem(index, 1)">下移</el-button>
                <el-button size="small" link type="danger" @click="removeNoteItem(index)">删除</el-button>
              </div>
            </div>
            <el-select
              :model-value="item.kind"
              class="mb-6" style="width: 100%"
              placeholder="说明类型"
              @update:model-value="(value: string) => setNoteItemField(index, 'kind', value === 'inference' ? 'inference' : 'unverified')"
            >
              <el-option label="推断（inference）" value="inference" />
              <el-option label="未核实（unverified）" value="unverified" />
            </el-select>
            <el-input
              :model-value="item.label ?? ''"
              placeholder="自定义角标短标签（留空显示 推断/未核实）"
              class="mb-6"
              @update:model-value="(value: string) => setNoteItemField(index, 'label', value)"
            />
            <el-input
              :model-value="item.content"
              type="textarea"
              :rows="3"
              placeholder="推断依据或未核实说明正文"
              class="mb-6"
              @update:model-value="(value: string) => setNoteItemField(index, 'content', value)"
            />
            <el-select
              :model-value="item.sourceId ?? ''"
              placeholder="关联信源（可选，可清空）"
              clearable
              filterable
              class="mb-6" style="width: 100%"
              @update:model-value="(value: string) => setNoteItemField(index, 'sourceId', value || '')"
            >
              <el-option
                v-for="source in availableSourceOptions"
                :key="source.id"
                :label="source.title"
                :value="source.id"
              />
            </el-select>
          </div>
        </el-collapse-item>

        <!-- 数字看板 -->
        <el-collapse-item
          v-if="componentType === ComponentType.StatGrid"
          title="数字看板属性"
          name="statGrid"
        >
          <el-form-item label="看板标题">
            <el-input
              :model-value="statGridProps.title ?? ''"
              placeholder="可选"
              @update:model-value="(value: string) => setStatGridField('title', value)"
            />
          </el-form-item>
          <el-form-item label="视觉变体">
            <el-radio-group
              :model-value="statGridProps.variant ?? 'card'"
              @update:model-value="(value: string | number | boolean | undefined) => setStatGridField('variant', value === 'plain' ? 'plain' : value === 'dark' ? 'dark' : 'card')"
            >
              <el-radio value="plain">简洁</el-radio>
              <el-radio value="card">卡片</el-radio>
              <el-radio value="dark">深色</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="列数设置">
            <el-select
              :model-value="statGridProps.columns ?? 'auto'"
              @update:model-value="(value: string | number) => setStatGridField('columns', value === 'auto' ? 'auto' : Number(value))"
            >
              <el-option label="自适应（4/3/2/1 随宽度响应）" value="auto" />
              <el-option label="2 列" :value="2" />
              <el-option label="3 列" :value="3" />
              <el-option label="4 列" :value="4" />
            </el-select>
          </el-form-item>
          <el-form-item label="数字字体">
            <el-select
              :model-value="statGridProps.numberFont ?? 'sans'"
              @update:model-value="(value: string) => setStatGridField('numberFont', value === 'serif' ? 'serif' : value === 'mono' ? 'mono' : 'sans')"
            >
              <el-option label="无衬线（推荐）" value="sans" />
              <el-option label="衬线（财报感）" value="serif" />
              <el-option label="等宽数字" value="mono" />
            </el-select>
          </el-form-item>
          <el-form-item label="对齐方式">
            <el-radio-group
              :model-value="statGridProps.align ?? 'center'"
              @update:model-value="(value: string | number | boolean | undefined) => setStatGridField('align', value === 'left' ? 'left' : value === 'right' ? 'right' : 'center')"
            >
              <el-radio value="left">左对齐</el-radio>
              <el-radio value="center">居中</el-radio>
              <el-radio value="right">右对齐</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="默认小数位">
            <el-input-number
              :model-value="statGridProps.decimals ?? 0"
              :min="0"
              :max="4"
              @update:model-value="(value: number | undefined) => setStatGridField('decimals', value ?? 0)"
            />
          </el-form-item>
          <el-form-item label="千分位分隔">
            <el-switch
              :model-value="statGridProps.thousandSeparator !== false"
              @update:model-value="(value: boolean | string | number) => setStatGridField('thousandSeparator', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="statGridProps.accentColor || ''"
                @update:model-value="(value: string | null) => setStatGridField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>

          <div class="table-sub-title">统计指标（{{ statGridProps.items.length }}）</div>
          <el-button class="add-button" plain @click="addStatItem">添加指标</el-button>
          <div v-for="(item, index) in statGridProps.items" :key="item.id" class="list-item">
            <div class="list-item-header">
              <span class="list-item-title">指标 {{ index + 1 }}</span>
              <el-button type="danger" link @click="removeStatItem(index)">删除</el-button>
            </div>
            <el-form-item label="数值">
              <el-input
                :model-value="String(item.value)"
                placeholder="数字可自动千分位格式化"
                @update:model-value="(value: string) => setStatItemField(index, 'value', value)"
              />
            </el-form-item>
            <el-form-item label="前缀符号">
              <el-input
                :model-value="item.prefix ?? ''"
                placeholder="如 ¥ / +"
                @update:model-value="(value: string) => setStatItemField(index, 'prefix', value)"
              />
            </el-form-item>
            <el-form-item label="单位">
              <el-input
                :model-value="item.unit ?? ''"
                placeholder="如 亿 / % / 万"
                @update:model-value="(value: string) => setStatItemField(index, 'unit', value)"
              />
            </el-form-item>
            <el-form-item label="指标名称">
              <el-input
                :model-value="item.label"
                @update:model-value="(value: string) => setStatItemField(index, 'label', value)"
              />
            </el-form-item>
            <el-form-item label="趋势方式">
              <el-select
                :model-value="item.trendMode ?? 'manual'"
                @update:model-value="(value: string) => setStatItemField(index, 'trendMode', value === 'auto' ? 'auto' : 'manual')"
              >
                <el-option label="手动填写" value="manual" />
                <el-option label="按基期值自动计算" value="auto" />
              </el-select>
            </el-form-item>
            <template v-if="(item.trendMode ?? 'manual') === 'auto'">
              <el-form-item label="基期/上期数值">
                <el-input
                  :model-value="item.compareValue ?? ''"
                  placeholder="上期/基期数值，支持千分位逗号"
                  @update:model-value="(value: string) => setStatItemField(index, 'compareValue', value)"
                />
              </el-form-item>
              <el-form-item label="趋势小数位">
                <el-input-number
                  :model-value="item.trendDecimals ?? 1"
                  :min="0"
                  :max="4"
                  @update:model-value="(value: number | undefined) => setStatItemField(index, 'trendDecimals', Math.min(4, Math.max(0, Math.round(value ?? 1))))"
                />
              </el-form-item>
              <el-form-item label="计算预览">
                <span class="table-selection-hint">{{ getStatTrendPreview(item) }}</span>
              </el-form-item>
            </template>
            <template v-else>
              <el-form-item label="趋势文字">
                <el-input
                  :model-value="item.trend ?? ''"
                  placeholder="如 +38%（可选）"
                  @update:model-value="(value: string) => setStatItemField(index, 'trend', value)"
                />
              </el-form-item>
              <el-form-item label="趋势方向">
                <el-select
                  :model-value="item.trendDirection ?? 'flat'"
                  @update:model-value="(value: string) => setStatItemField(index, 'trendDirection', value === 'up' ? 'up' : value === 'down' ? 'down' : 'flat')"
                >
                  <el-option label="上升（绿色 success）" value="up" />
                  <el-option label="下降（红色 danger）" value="down" />
                  <el-option label="持平/中性（灰）" value="flat" />
                </el-select>
              </el-form-item>
            </template>
            <el-form-item label="备注小字">
              <el-input
                :model-value="item.note ?? ''"
                @update:model-value="(value: string) => setStatItemField(index, 'note', value)"
              />
            </el-form-item>
            <el-form-item label="数字颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="item.color || ''"
                  @update:model-value="(value: string | null) => setStatItemColor(index, value)"
                />
                <span class="table-color-hint">留空跟随强调色</span>
              </div>
            </el-form-item>
          </div>
        </el-collapse-item>

        <!-- 引文卡片 -->
        <el-collapse-item
          v-if="componentType === ComponentType.QuoteCard"
          title="引文卡属性"
          name="quoteCard"
        >
          <el-form-item label="引文正文">
            <el-input
              type="textarea"
              :rows="5"
              :model-value="quoteCardProps.quote"
              @update:model-value="(value: string) => setQuoteCardField('quote', value)"
            />
          </el-form-item>
          <el-form-item label="作者">
            <el-input
              :model-value="quoteCardProps.author ?? ''"
              @update:model-value="(value: string) => setQuoteCardField('author', value)"
            />
          </el-form-item>
          <el-form-item label="职务/头衔">
            <el-input
              :model-value="quoteCardProps.role ?? ''"
              @update:model-value="(value: string) => setQuoteCardField('role', value)"
            />
          </el-form-item>
          <el-form-item label="作者头像">
            <MediaUrlPicker
              :model-value="quoteCardProps.avatar ?? ''"
              placeholder="头像 URL 或本地图片（空则首字占位）"
              @update:model-value="(value: string) => setQuoteCardField('avatar', value)"
            />
          </el-form-item>
          <el-form-item label="来源名称">
            <el-input
              :model-value="quoteCardProps.source ?? ''"
              @update:model-value="(value: string) => setQuoteCardField('source', value)"
            />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input
              :model-value="quoteCardProps.sourceUrl ?? ''"
              placeholder="可选：配置后来源可点击跳转"
              @update:model-value="(value: string) => setQuoteCardField('sourceUrl', value)"
            />
          </el-form-item>
          <el-form-item label="主题变体">
            <el-radio-group
              :model-value="quoteCardProps.theme ?? 'light'"
              @update:model-value="(value: string | number | boolean | undefined) => setQuoteCardField('theme', value === 'dark' ? 'dark' : value === 'paper' ? 'paper' : 'light')"
            >
              <el-radio value="light">浅色</el-radio>
              <el-radio value="dark">深色</el-radio>
              <el-radio value="paper">纸色</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="字号档位">
            <el-radio-group
              :model-value="quoteCardProps.size ?? 'md'"
              @update:model-value="(value: string | number | boolean | undefined) => setQuoteCardField('size', value === 'sm' ? 'sm' : value === 'lg' ? 'lg' : 'md')"
            >
              <el-radio value="sm">小</el-radio>
              <el-radio value="md">中</el-radio>
              <el-radio value="lg">大</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="显示作者">
            <el-switch
              :model-value="quoteCardProps.showAuthor ?? true"
              @update:model-value="(value: boolean | string | number) => setQuoteCardField('showAuthor', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示来源">
            <el-switch
              :model-value="quoteCardProps.showSource ?? true"
              @update:model-value="(value: boolean | string | number) => setQuoteCardField('showSource', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="装饰引号">
            <el-switch
              :model-value="quoteCardProps.showQuoteMark ?? true"
              @update:model-value="(value: boolean | string | number) => setQuoteCardField('showQuoteMark', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="quoteCardProps.accentColor || ''"
                @update:model-value="(value: string | null) => setQuoteCardField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="isChartComponent"
          title="图表属性"
          name="chartComponent"
        >
          <el-form-item label="图表标题">
            <el-input
              :model-value="chartProps.title || ''"
              placeholder="可选，显示在图表上方"
              @update:model-value="(value: string) => setChartField('title', value)"
            />
          </el-form-item>
          <el-form-item label="副标题">
            <el-input
              :model-value="chartProps.subtitle || ''"
              placeholder="可选，只写副标题或口径时间说明"
              @update:model-value="(value: string) => setChartField('subtitle', value)"
            />
          </el-form-item>
          <el-form-item label="数据来源 / 脚注">
            <el-input
              type="textarea"
              :rows="2"
              :model-value="chartProps.sourceNote || ''"
              placeholder="如：数据来源：××研究院；注：指数为作者测算（支持换行）"
              @update:model-value="(value: string) => setChartField('sourceNote', value)"
            />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input
              :model-value="chartProps.sourceUrl || ''"
              clearable
              placeholder="可选，https://... 填写后底部显示「原文链接 ↗」"
              @update:model-value="(value: string) => setChartField('sourceUrl', value)"
            />
          </el-form-item>
          <el-form-item label="数值单位">
            <el-input
              :model-value="chartProps.unit || ''"
              placeholder="如：万、%、人"
              @update:model-value="(value: string) => setChartField('unit', value)"
            />
          </el-form-item>

          <template v-if="chartProps.chartType === 'candlestick'">
            <el-form-item label="日期类目">
              <el-input
                type="textarea"
                :rows="4"
                placeholder="每行一个日期/类目"
                :model-value="getChartCategoriesText()"
                @update:model-value="(value: string) => setChartCategoriesText(value)"
              />
            </el-form-item>
            <el-form-item label="K线数据">
              <el-input
                type="textarea"
                :rows="6"
                placeholder="每行：开盘, 收盘, 最低, 最高"
                :model-value="getChartOhlcText()"
                @update:model-value="(value: string) => setChartOhlcText(value)"
              />
              <div class="table-selection-hint">每行一条，依次填写 开盘、收盘、最低、最高（英文逗号或空格分隔）。</div>
            </el-form-item>
          </template>

          <template v-else-if="chartProps.chartType === 'gauge'">
            <el-form-item label="指标名称">
              <el-input
                :model-value="chartProps.categories?.[0] || ''"
                @update:model-value="(value: string) => setChartField('categories', value ? [value] : [])"
              />
            </el-form-item>
            <el-form-item label="当前值">
              <el-input-number
                :model-value="chartProps.series?.[0]?.data?.[0] ?? 0"
                @update:model-value="(value: number | undefined) => setChartField('series', [{ id: chartProps.series?.[0]?.id || `series_${uuidv4()}`, name: chartProps.series?.[0]?.name || '数值', data: [toNumber(value)] }])"
              />
            </el-form-item>
            <el-form-item label="最小值">
              <el-input-number
                :model-value="chartProps.gaugeMin ?? 0"
                @update:model-value="(value: number | undefined) => setChartField('gaugeMin', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="最大值">
              <el-input-number
                :model-value="chartProps.gaugeMax ?? 100"
                @update:model-value="(value: number | undefined) => setChartField('gaugeMax', toNumber(value))"
              />
            </el-form-item>
          </template>

          <template v-else>
            <el-form-item :label="chartProps.chartType === 'matrix' ? 'X 轴类目' : chartProps.chartType === 'pie' || chartProps.chartType === 'treemap' ? '条目名称' : '类目/横轴'">
              <el-input
                type="textarea"
                :rows="4"
                :placeholder="chartProps.chartType === 'pie' || chartProps.chartType === 'treemap' ? '每行一个名称，或用逗号分隔' : '每行一个类目，或用逗号分隔'"
                :model-value="getChartCategoriesText()"
                @update:model-value="(value: string) => setChartCategoriesText(value)"
              />
            </el-form-item>
            <el-form-item v-if="chartProps.chartType === 'matrix'" label="Y 轴类目">
              <el-input
                type="textarea"
                :rows="4"
                placeholder="每行一个行类目"
                :model-value="getChartYCategoriesText()"
                @update:model-value="(value: string) => setChartYCategoriesText(value)"
              />
            </el-form-item>
            <el-form-item label="数据系列">
              <div class="chart-series-list">
                <div
                  v-for="(series, index) in chartProps.series"
                  :key="series.id"
                  class="chart-series-item"
                >
                  <div class="chart-series-head">
                    <el-input
                      size="small"
                      placeholder="系列名称"
                      :model-value="series.name"
                      @update:model-value="(value: string) => commit((draft) => { const chart = draft as ChartProps; if (chart.series[index]) chart.series[index].name = value; })"
                    />
                    <el-button
                      v-if="['line', 'bar', 'area', 'radar'].includes(chartProps.chartType)"
                      link
                      type="danger"
                      :disabled="chartProps.series.length <= 1"
                      @click="removeChartSeries(index)"
                    >删除</el-button>
                  </div>
                  <el-input
                    type="textarea"
                    :rows="2"
                    :placeholder="chartProps.chartType === 'matrix' ? '按行优先填写数值（空格/逗号/换行分隔）' : '数值（逗号或空格分隔，与类目一一对应）'"
                    :model-value="getChartSeriesDataText(index)"
                    @update:model-value="(value: string) => setChartSeriesDataText(index, value)"
                  />
                  <div
                    v-if="chartProps.dualYAxis && !chartProps.horizontal && ['line', 'bar', 'area'].includes(chartProps.chartType)"
                    class="chart-series-axis-row"
                  >
                    <span class="table-selection-hint">所属轴</span>
                    <el-select
                      size="small"
                      :model-value="series.yAxisIndex === 1 ? 1 : 0"
                      @update:model-value="(value: string | number) => commit((draft) => { const chart = draft as ChartProps; if (chart.series[index]) chart.series[index].yAxisIndex = Number(value) === 1 ? 1 : 0; })"
                    >
                      <el-option label="左轴（0）" :value="0" />
                      <el-option label="右轴（1）" :value="1" />
                    </el-select>
                  </div>
                </div>
                <el-button
                  v-if="['line', 'bar', 'area', 'radar'].includes(chartProps.chartType)"
                  size="small"
                  plain
                  @click="addChartSeries"
                >添加系列</el-button>
                <div
                  v-if="chartProps.chartType === 'matrix'"
                  class="table-selection-hint"
                >矩阵数值按行优先排列：先填第一行 Y 类目的所有 X 值，再填第二行，以此类推。</div>
              </div>
            </el-form-item>
          </template>

          <el-form-item v-if="['line', 'area'].includes(chartProps.chartType)" label="平滑曲线">
            <el-switch
              :model-value="chartProps.smooth !== false"
              @update:model-value="(value: boolean | string | number) => setChartField('smooth', Boolean(value))"
            />
          </el-form-item>
          <el-form-item v-if="chartProps.chartType === 'bar'" label="横向柱状">
            <el-switch
              :model-value="Boolean(chartProps.horizontal)"
              @update:model-value="(value: boolean | string | number) => setChartField('horizontal', Boolean(value))"
            />
          </el-form-item>
          <template v-if="['line', 'bar', 'area'].includes(chartProps.chartType)">
            <el-form-item :label="chartProps.horizontal ? '数值轴刻度' : '左轴刻度'">
              <el-select
                :model-value="chartProps.yAxisType === 'log' ? 'log' : 'value'"
                @update:model-value="(value: string) => setChartField('yAxisType', value === 'log' ? 'log' : 'value')"
              >
                <el-option label="线性刻度" value="value" />
                <el-option label="对数刻度（log10）" value="log" />
              </el-select>
              <div v-if="chartProps.yAxisType === 'log'" class="table-selection-hint">
                {{ chartProps.horizontal ? '横向柱状时对数刻度作用于数值横轴；' : '' }}对数轴仅显示大于 0 的数值
              </div>
            </el-form-item>
            <el-form-item label="启用双 Y 轴">
              <el-switch
                :model-value="Boolean(chartProps.dualYAxis)"
                :disabled="Boolean(chartProps.horizontal)"
                @update:model-value="(value: boolean | string | number) => setChartField('dualYAxis', Boolean(value))"
              />
              <div v-if="chartProps.horizontal" class="table-selection-hint">
                双 Y 轴仅支持纵向折线/柱状/面积图，横向柱状时回退单轴
              </div>
            </el-form-item>
            <template v-if="chartProps.dualYAxis && !chartProps.horizontal">
              <el-form-item label="右轴单位/名称">
                <el-input
                  :model-value="chartProps.secondaryUnit || ''"
                  placeholder="如：注意力指数、%"
                  @update:model-value="(value: string) => setChartField('secondaryUnit', value)"
                />
              </el-form-item>
              <el-form-item label="右轴刻度">
                <el-select
                  :model-value="chartProps.secondaryYAxisType === 'log' ? 'log' : 'value'"
                  @update:model-value="(value: string) => setChartField('secondaryYAxisType', value === 'log' ? 'log' : 'value')"
                >
                  <el-option label="线性刻度" value="value" />
                  <el-option label="对数刻度（log10）" value="log" />
                </el-select>
                <div v-if="chartProps.secondaryYAxisType === 'log'" class="table-selection-hint">
                  对数轴仅显示大于 0 的数值
                </div>
              </el-form-item>
            </template>
          </template>
          <el-form-item v-if="['bar', 'area'].includes(chartProps.chartType)" label="堆叠显示">
            <el-switch
              :model-value="Boolean(chartProps.stacked)"
              @update:model-value="(value: boolean | string | number) => setChartField('stacked', Boolean(value))"
            />
          </el-form-item>
          <el-form-item v-if="chartProps.chartType === 'pie'" label="环形饼图">
            <el-switch
              :model-value="Boolean(chartProps.donut)"
              @update:model-value="(value: boolean | string | number) => setChartField('donut', Boolean(value))"
            />
          </el-form-item>
          <el-form-item v-if="chartProps.chartType === 'pictorialBar'" label="象形符号">
            <el-select
              :model-value="chartProps.pictorialSymbol || 'roundRect'"
              @update:model-value="(value: ChartProps['pictorialSymbol']) => setChartField('pictorialSymbol', value)"
            >
              <el-option label="圆角矩形" value="roundRect" />
              <el-option label="圆形" value="circle" />
              <el-option label="矩形" value="rect" />
              <el-option label="三角形" value="triangle" />
              <el-option label="菱形" value="diamond" />
              <el-option label="气泡针" value="pin" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="chartProps.chartType === 'pictorialBar'" label="符号大小(px)">
            <el-input-number
              :model-value="chartProps.pictorialSymbolSize ?? 18"
              :min="6"
              :max="48"
              @update:model-value="(value: number | undefined) => setChartField('pictorialSymbolSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item v-if="chartProps.chartType === 'treemap'" label="显示面包屑">
            <el-switch
              :model-value="Boolean(chartProps.treemapShowBreadcrumb)"
              @update:model-value="(value: boolean | string | number) => setChartField('treemapShowBreadcrumb', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示图例">
            <el-switch
              :model-value="chartProps.showLegend !== false"
              @update:model-value="(value: boolean | string | number) => setChartField('showLegend', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示数据标签">
            <el-switch
              :model-value="Boolean(chartProps.showLabel)"
              @update:model-value="(value: boolean | string | number) => setChartField('showLabel', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示网格线">
            <el-switch
              :model-value="chartProps.showGrid !== false"
              @update:model-value="(value: boolean | string | number) => setChartField('showGrid', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="显示提示框">
            <el-switch
              :model-value="chartProps.showTooltip !== false"
              @update:model-value="(value: boolean | string | number) => setChartField('showTooltip', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="chartProps.accentColor || ''"
                @update:model-value="(value: string | null) => setChartField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空使用默认主题蓝</span>
            </div>
          </el-form-item>
          <el-form-item label="自定义配色">
            <el-input
              :model-value="chartProps.colorPalette || ''"
              placeholder="如：#2f6bff, #13c2c2, #fa8c16"
              @update:model-value="(value: string) => setChartField('colorPalette', value)"
            />
            <div class="table-selection-hint">多个色值用逗号分隔，留空使用默认色板。</div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.QuadrantBubbleChart"
          title="象限气泡属性"
          name="quadrantBubbleChart"
        >
          <el-form-item label="图表标题">
            <el-input :model-value="quadrantBubbleChartProps.title || ''" placeholder="可选，显示在图表上方" @update:model-value="(v: string) => commit(d => Object.assign(d, { title: v }))" />
          </el-form-item>
          <el-form-item label="副标题 / 模型口径">
            <el-input :model-value="quadrantBubbleChartProps.subtitle || ''" placeholder="可选，说明评分口径或权重模型" @update:model-value="(v: string) => commit(d => Object.assign(d, { subtitle: v }))" />
          </el-form-item>
          <el-form-item label="数据来源 / 脚注">
            <el-input type="textarea" :rows="2" :model-value="quadrantBubbleChartProps.sourceNote || ''" placeholder="如：数据来源：××研究院；注：四维等权模型测算" @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceNote: v }))" />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input :model-value="quadrantBubbleChartProps.sourceUrl || ''" clearable placeholder="可选，https://..." @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceUrl: v }))" />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker :model-value="quadrantBubbleChartProps.accentColor || ''" @update:model-value="(v: string | null) => commit(d => Object.assign(d, { accentColor: toText(v) }))" />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
          <QuadrantBubbleChartFields :component="quadrantBubbleChartProps" @patch="handleStructuredChartPatch" />
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.GanttChart"
          title="甘特路线属性"
          name="ganttChart"
        >
          <el-form-item label="图表标题">
            <el-input :model-value="ganttChartProps.title || ''" placeholder="可选，显示在图表上方" @update:model-value="(v: string) => commit(d => Object.assign(d, { title: v }))" />
          </el-form-item>
          <el-form-item label="副标题 / 口径说明">
            <el-input :model-value="ganttChartProps.subtitle || ''" placeholder="可选，如：2027 Q1 重点推进计划" @update:model-value="(v: string) => commit(d => Object.assign(d, { subtitle: v }))" />
          </el-form-item>
          <el-form-item label="数据来源 / 脚注">
            <el-input type="textarea" :rows="2" :model-value="ganttChartProps.sourceNote || ''" placeholder="如：计划口径：PMO 2027Q1 基线版本" @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceNote: v }))" />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input :model-value="ganttChartProps.sourceUrl || ''" clearable placeholder="可选，https://..." @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceUrl: v }))" />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker :model-value="ganttChartProps.accentColor || ''" @update:model-value="(v: string | null) => commit(d => Object.assign(d, { accentColor: toText(v) }))" />
              <span class="table-color-hint">留空跟随主题强调色（泳道色优先）</span>
            </div>
          </el-form-item>
          <GanttChartFields :component="ganttChartProps" @patch="handleStructuredChartPatch" />
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.SankeyChart"
          title="桑基流向属性"
          name="sankeyChart"
        >
          <el-form-item label="图表标题">
            <el-input :model-value="sankeyChartProps.title || ''" placeholder="可选，显示在图表上方" @update:model-value="(v: string) => commit(d => Object.assign(d, { title: v }))" />
          </el-form-item>
          <el-form-item label="副标题 / 口径说明">
            <el-input :model-value="sankeyChartProps.subtitle || ''" placeholder="可选，说明统计周期与范围" @update:model-value="(v: string) => commit(d => Object.assign(d, { subtitle: v }))" />
          </el-form-item>
          <el-form-item label="数据来源 / 脚注">
            <el-input type="textarea" :rows="2" :model-value="sankeyChartProps.sourceNote || ''" placeholder="如：数据来源：内部人力盘点测算" @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceNote: v }))" />
          </el-form-item>
          <el-form-item label="来源链接">
            <el-input :model-value="sankeyChartProps.sourceUrl || ''" clearable placeholder="可选，https://..." @update:model-value="(v: string) => commit(d => Object.assign(d, { sourceUrl: v }))" />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker :model-value="sankeyChartProps.accentColor || ''" @update:model-value="(v: string | null) => commit(d => Object.assign(d, { accentColor: toText(v) }))" />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
          <SankeyChartFields :component="sankeyChartProps" @patch="handleStructuredChartPatch" />
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.CodeBlock"
          title="代码块属性"
          name="codeBlockComponent"
        >
          <el-form-item label="代码标题">
            <el-input
              :model-value="codeBlockProps.title || ''"
              placeholder="可选"
              @update:model-value="(value: string) => setCodeBlockField('title', value)"
            />
          </el-form-item>
          <el-form-item label="语言">
            <el-select
              :model-value="codeBlockProps.language || 'plaintext'"
              @update:model-value="(value: string) => setCodeBlockField('language', value)"
            >
              <el-option label="纯文本" value="plaintext" />
              <el-option label="JavaScript" value="javascript" />
              <el-option label="TypeScript" value="typescript" />
              <el-option label="JSON" value="json" />
              <el-option label="HTML" value="html" />
              <el-option label="CSS" value="css" />
              <el-option label="Bash" value="bash" />
              <el-option label="Python" value="python" />
              <el-option label="SQL" value="sql" />
              <el-option label="Java" value="java" />
              <el-option label="Go" value="go" />
              <el-option label="Rust" value="rust" />
              <el-option label="YAML" value="yaml" />
              <el-option label="Markdown" value="markdown" />
            </el-select>
          </el-form-item>
          <el-form-item label="主题">
            <el-radio-group
              :model-value="codeBlockProps.theme || 'dark'"
              @update:model-value="(value: string | number | boolean | undefined) => setCodeBlockField('theme', value === 'light' ? 'light' : 'dark')"
            >
              <el-radio value="dark">深色</el-radio>
              <el-radio value="light">浅色</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="字号(px)">
            <el-input-number
              :model-value="codeBlockProps.fontSize ?? 13"
              :min="10"
              :max="24"
              @update:model-value="(value: number | undefined) => setCodeBlockField('fontSize', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="显示行号">
            <el-switch
              :model-value="codeBlockProps.showLineNumbers !== false"
              @update:model-value="(value: boolean | string | number) => setCodeBlockField('showLineNumbers', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="自动换行">
            <el-switch
              :model-value="Boolean(codeBlockProps.wrapLines)"
              @update:model-value="(value: boolean | string | number) => setCodeBlockField('wrapLines', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="代码内容">
            <el-input
              type="textarea"
              :rows="12"
              class="code-textarea"
              placeholder="在此粘贴或输入代码"
              :model-value="codeBlockProps.code || ''"
              @update:model-value="(value: string) => setCodeBlockField('code', value)"
            />
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.Callout"
          title="提示标注卡属性"
          name="calloutComponent"
        >
          <el-form-item label="类型">
            <el-select
              :model-value="calloutProps.variant || 'info'"
              @update:model-value="(value: CalloutProps['variant']) => setCalloutField('variant', value)"
            >
              <el-option label="提示（蓝）" value="info" />
              <el-option label="建议（青）" value="tip" />
              <el-option label="注意（黄）" value="warning" />
              <el-option label="警告（红）" value="danger" />
              <el-option label="结论（绿）" value="success" />
            </el-select>
          </el-form-item>
          <el-form-item label="标题">
            <el-input
              :model-value="calloutProps.title || ''"
              placeholder="可选"
              @update:model-value="(value: string) => setCalloutField('title', value)"
            />
          </el-form-item>
          <el-form-item label="正文">
            <el-input
              type="textarea"
              :rows="5"
              placeholder="支持换行"
              :model-value="calloutProps.content || ''"
              @update:model-value="(value: string) => setCalloutField('content', value)"
            />
          </el-form-item>
          <el-form-item label="显示图标">
            <el-switch
              :model-value="calloutProps.showIcon !== false"
              @update:model-value="(value: boolean | string | number) => setCalloutField('showIcon', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="calloutProps.accentColor || ''"
                @update:model-value="(value: string | null) => setCalloutField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空按类型取色</span>
            </div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.Accordion"
          title="折叠面板属性"
          name="accordionComponent"
        >
          <el-form-item label="样式">
            <el-select
              :model-value="accordionProps.variant || 'card'"
              @update:model-value="(value: AccordionProps['variant']) => setAccordionField('variant', value)"
            >
              <el-option label="卡片" value="card" />
              <el-option label="简洁" value="plain" />
              <el-option label="强调竖线" value="separator" />
            </el-select>
          </el-form-item>
          <el-form-item label="默认展开首项">
            <el-switch
              :model-value="accordionProps.defaultOpenFirst !== false"
              @update:model-value="(value: boolean | string | number) => setAccordionField('defaultOpenFirst', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="允许多项展开">
            <el-switch
              :model-value="Boolean(accordionProps.allowMultiple)"
              @update:model-value="(value: boolean | string | number) => setAccordionField('allowMultiple', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="accordionProps.accentColor || ''"
                @update:model-value="(value: string | null) => setAccordionField('accentColor', toText(value))"
              />
              <span class="table-color-hint">留空跟随主题强调色</span>
            </div>
          </el-form-item>
          <el-form-item label="组件锚点 ID">
            <el-input
              :model-value="accordionProps.anchorId || ''"
              placeholder="可选：组件根锚点（字母/数字/_/-）"
              @update:model-value="(value: string) => setAccordionField('anchorId', sanitizeAnchorInput(value))"
            />
          </el-form-item>
          <div class="table-sub-title">分组管理（{{ (accordionProps.groups || []).length }} 组）</div>
          <div class="table-selection-hint" style="margin-bottom: 8px">
            设置分组后按分组顺序渲染非空分组标题头，未分组或失效 groupId 的条目排在末尾；分组头在导出与打印中保留。
          </div>
          <el-button size="small" plain style="margin-bottom: 8px" @click="addAccordionGroup">添加分组</el-button>
          <div class="chart-series-list" style="margin-bottom: 12px">
            <div
              v-for="(group, groupIndex) in accordionProps.groups || []"
              :key="group.id"
              class="chart-series-item"
            >
              <div class="chart-series-head">
                <el-input
                  size="small"
                  placeholder="分组名称"
                  :model-value="group.title"
                  @update:model-value="(value: string) => updateAccordionGroup(groupIndex, 'title', value)"
                />
                <div style="display:flex; align-items:center; gap:2px; flex-shrink:0">
                  <el-button link size="small" :disabled="groupIndex === 0" @click="moveAccordionGroup(groupIndex, -1)">上移</el-button>
                  <el-button link size="small" :disabled="groupIndex >= (accordionProps.groups?.length || 0) - 1" @click="moveAccordionGroup(groupIndex, 1)">下移</el-button>
                  <el-button link type="danger" size="small" @click="removeAccordionGroup(groupIndex)">删除</el-button>
                </div>
              </div>
              <el-input
                size="small"
                placeholder="分组锚点 ID（可选）"
                :model-value="group.anchorId || ''"
                @update:model-value="(value: string) => updateAccordionGroup(groupIndex, 'anchorId', value)"
              />
            </div>
          </div>
          <el-form-item label="面板条目">
            <div class="chart-series-list">
              <div
                v-for="(item, index) in accordionProps.items"
                :key="item.id"
                class="chart-series-item"
              >
                <div class="chart-series-head">
                  <el-input
                    size="small"
                    placeholder="条目标题"
                    :model-value="item.title"
                    @update:model-value="(value: string) => updateAccordionItem(index, 'title', value)"
                  />
                  <el-button
                    link
                    type="danger"
                    :disabled="accordionProps.items.length <= 1"
                    @click="removeAccordionItem(index)"
                  >删除</el-button>
                </div>
                <el-input
                  type="textarea"
                  :rows="3"
                  placeholder="条目内容（支持换行）"
                  :model-value="item.content"
                  @update:model-value="(value: string) => updateAccordionItem(index, 'content', value)"
                />
                <div class="acc-field-row">
                  <span class="acc-field-label">所属分组</span>
                  <el-select
                    size="small"
                    :model-value="item.groupId && (accordionProps.groups || []).some((g) => g.id === item.groupId) ? item.groupId : ''"
                    @update:model-value="(value: string) => updateAccordionItemGroup(index, value)"
                  >
                    <el-option label="未分组" value="" />
                    <el-option
                      v-for="group in accordionProps.groups || []"
                      :key="group.id"
                      :label="group.title || group.id"
                      :value="group.id"
                    />
                  </el-select>
                </div>
                <div class="acc-field-row">
                  <span class="acc-field-label">条目锚点 ID</span>
                  <el-input
                    size="small"
                    placeholder="可选锚点 ID（字母/数字/_/-）"
                    :model-value="item.anchorId || ''"
                    @update:model-value="(value: string) => updateAccordionItemAnchor(index, value)"
                  />
                </div>
                <div class="acc-field-col">
                  <span class="acc-field-label">相关互链锚点</span>
                  <el-select
                    size="small"
                    multiple
                    filterable
                    allow-create
                    default-first-option
                    clearable
                    placeholder="选择或输入目标锚点（点击自动展开跳转）"
                    :model-value="item.relatedAnchors || []"
                    @update:model-value="(value: string[]) => updateAccordionItemRelatedAnchors(index, value)"
                  >
                    <el-option
                      v-for="anchor in getRelatedAnchorOptions(item)"
                      :key="anchor"
                      :label="anchor"
                      :value="anchor"
                    />
                  </el-select>
                </div>
              </div>
              <el-button size="small" plain @click="addAccordionItem">添加条目</el-button>
            </div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.ImageGallery"
          title="图片画廊属性"
          name="imageGalleryComponent"
        >
          <el-form-item label="列数">
            <el-select
              :model-value="String(imageGalleryProps.columns ?? 'auto')"
              @update:model-value="(value: string) => setImageGalleryField('columns', value === 'auto' ? 'auto' : Number(value) as 2 | 3 | 4)"
            >
              <el-option label="自适应" value="auto" />
              <el-option label="2 列" value="2" />
              <el-option label="3 列" value="3" />
              <el-option label="4 列" value="4" />
            </el-select>
          </el-form-item>
          <el-form-item label="图片比例">
            <el-select
              :model-value="imageGalleryProps.aspectRatio || '4:3'"
              @update:model-value="(value: ImageGalleryProps['aspectRatio']) => setImageGalleryField('aspectRatio', value)"
            >
              <el-option label="原始比例" value="auto" />
              <el-option label="1:1" value="1:1" />
              <el-option label="4:3" value="4:3" />
              <el-option label="3:4" value="3:4" />
              <el-option label="16:9" value="16:9" />
            </el-select>
          </el-form-item>
          <el-form-item label="间距(px)">
            <el-input-number
              :model-value="imageGalleryProps.gap ?? 12"
              :min="0"
              :max="40"
              @update:model-value="(value: number | undefined) => setImageGalleryField('gap', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="圆角(px)">
            <el-input-number
              :model-value="imageGalleryProps.imageRadius ?? 10"
              :min="0"
              :max="32"
              @update:model-value="(value: number | undefined) => setImageGalleryField('imageRadius', toNumber(value))"
            />
          </el-form-item>
          <el-form-item label="显示图注">
            <el-switch
              :model-value="imageGalleryProps.showCaption !== false"
              @update:model-value="(value: boolean | string | number) => setImageGalleryField('showCaption', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="图注对齐">
            <el-radio-group
              :model-value="imageGalleryProps.captionAlign || 'center'"
              @update:model-value="(value: string | number | boolean | undefined) => setImageGalleryField('captionAlign', value === 'left' ? 'left' : 'center')"
            >
              <el-radio value="left">左对齐</el-radio>
              <el-radio value="center">居中</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="画廊图片">
            <div class="chart-series-list">
              <div
                v-for="(item, index) in imageGalleryProps.items"
                :key="item.id"
                class="chart-series-item"
              >
                <div class="chart-series-head">
                  <span class="chart-series-index">图片 {{ index + 1 }}</span>
                  <el-button
                    link
                    type="danger"
                    :disabled="imageGalleryProps.items.length <= 1"
                    @click="removeGalleryItem(index)"
                  >删除</el-button>
                </div>
                <MediaUrlPicker
                  :model-value="item.src"
                  media-type="image"
                  @update:model-value="(value: string) => updateGalleryItem(index, 'src', value)"
                />
                <el-input
                  size="small"
                  placeholder="图注"
                  :model-value="item.caption || ''"
                  @update:model-value="(value: string) => updateGalleryItem(index, 'caption', value)"
                />
                <el-input
                  size="small"
                  placeholder="版权/摄影方（可选）"
                  :model-value="item.credit || ''"
                  @update:model-value="(value: string) => updateGalleryItem(index, 'credit', value)"
                />
                <el-input
                  size="small"
                  placeholder="来源链接（可选）"
                  :model-value="item.sourceUrl || ''"
                  @update:model-value="(value: string) => updateGalleryItem(index, 'sourceUrl', value)"
                />
              </div>
              <el-button size="small" plain @click="addGalleryItem">添加图片</el-button>
            </div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.Audio"
          title="音频属性"
          name="audioComponent"
        >
          <el-form-item label="音频来源">
            <MediaUrlPicker
              :model-value="audioProps.src"
              media-type="audio"
              placeholder="输入音频 URL，或选择本地音频"
              @update:model-value="(value: string) => setAudioField('src', value)"
            />
          </el-form-item>
          <el-form-item label="音频标题">
            <el-input
              :model-value="audioProps.title || ''"
              @update:model-value="(value: string) => setAudioField('title', value)"
            />
          </el-form-item>
          <el-form-item label="讲述人/来源">
            <el-input
              :model-value="audioProps.artist || ''"
              @update:model-value="(value: string) => setAudioField('artist', value)"
            />
          </el-form-item>
          <el-form-item label="封面图">
            <MediaUrlPicker
              :model-value="audioProps.cover || ''"
              media-type="image"
              placeholder="可选，输入封面图片 URL"
              @update:model-value="(value: string) => setAudioField('cover', value)"
            />
          </el-form-item>
          <el-form-item label="说明文字">
            <el-input
              type="textarea"
              :rows="3"
              placeholder="可选，显示在播放器下方"
              :model-value="audioProps.caption || ''"
              @update:model-value="(value: string) => setAudioField('caption', value)"
            />
          </el-form-item>
          <el-form-item label="显示控制条">
            <el-switch
              :model-value="audioProps.controls !== false"
              @update:model-value="(value: boolean | string | number) => setAudioField('controls', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="自动播放">
            <el-switch
              :model-value="Boolean(audioProps.autoplay)"
              @update:model-value="(value: boolean | string | number) => setAudioField('autoplay', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="循环播放">
            <el-switch
              :model-value="Boolean(audioProps.loop)"
              @update:model-value="(value: boolean | string | number) => setAudioField('loop', Boolean(value))"
            />
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="componentType === ComponentType.Cover"
          title="封面头图属性"
          name="coverComponent"
        >
          <el-form-item label="样式">
            <el-select
              :model-value="coverProps.variant || 'gradient'"
              @update:model-value="(value: CoverProps['variant']) => setCoverField('variant', value)"
            >
              <el-option label="图片背景" value="image" />
              <el-option label="渐变背景" value="gradient" />
              <el-option label="极简白底" value="minimal" />
            </el-select>
          </el-form-item>
          <el-form-item label="眉题/标签">
            <el-input
              :model-value="coverProps.eyebrow || ''"
              placeholder="如：专题报道"
              @update:model-value="(value: string) => setCoverField('eyebrow', value)"
            />
          </el-form-item>
          <el-form-item label="主标题">
            <el-input
              :model-value="coverProps.title || ''"
              @update:model-value="(value: string) => setCoverField('title', value)"
            />
          </el-form-item>
          <el-form-item label="副标题">
            <el-input
              type="textarea"
              :rows="2"
              :model-value="coverProps.subtitle || ''"
              @update:model-value="(value: string) => setCoverField('subtitle', value)"
            />
          </el-form-item>
          <el-form-item label="元信息">
            <el-input
              :model-value="coverProps.meta || ''"
              placeholder="作者 / 日期"
              @update:model-value="(value: string) => setCoverField('meta', value)"
            />
          </el-form-item>
          <el-form-item label="背景图片">
            <MediaUrlPicker
              :model-value="coverProps.backgroundImage || ''"
              media-type="image"
              placeholder="输入背景图 URL，或选择本地图片"
              @update:model-value="(value: string) => setCoverField('backgroundImage', value)"
            />
          </el-form-item>
          <template v-if="(coverProps.backgroundImage ?? '').trim()">
            <el-form-item label="背景图缩放">
              <el-select
                :model-value="coverProps.backgroundImageMode || 'cover'"
                @update:model-value="(value: string) => setCoverBackgroundImageMode(value)"
              >
                <el-option label="等比铺满（默认）" value="cover" />
                <el-option label="自适应（自动平铺）" value="tile" />
                <el-option label="原尺寸" value="original" />
              </el-select>
            </el-form-item>
            <el-form-item label="背景图宽度(px)">
              <el-input-number
                :model-value="coverProps.backgroundImageWidth ?? 0"
                :min="0"
                :max="4000"
                :step="10"
                @update:model-value="(value: number | undefined) => setCoverField('backgroundImageWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="背景图高度(px)">
              <el-input-number
                :model-value="coverProps.backgroundImageHeight ?? 0"
                :min="0"
                :max="4000"
                :step="10"
                @update:model-value="(value: number | undefined) => setCoverField('backgroundImageHeight', toNumber(value))"
              />
              <span class="table-color-hint">自定义宽高优先于缩放方式，0 表示不设置</span>
            </el-form-item>
          </template>
          <el-form-item label="遮罩透明度">
            <el-slider
              :model-value="coverProps.overlayOpacity ?? 0.45"
              :min="0"
              :max="0.9"
              :step="0.05"
              @update:model-value="(value: number | number[]) => setCoverField('overlayOpacity', toSliderNumber(value))"
            />
          </el-form-item>
          <el-form-item label="对齐方式">
            <el-radio-group
              :model-value="coverProps.align || 'left'"
              @update:model-value="(value: string | number | boolean | undefined) => setCoverField('align', value === 'center' ? 'center' : 'left')"
            >
              <el-radio value="left">左对齐</el-radio>
              <el-radio value="center">居中</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="强调色">
            <div class="table-color-field">
              <el-color-picker
                :model-value="coverProps.accentColor || ''"
                @update:model-value="(value: string | null) => setCoverField('accentColor', toText(value))"
              />
              <span class="table-color-hint">用于渐变背景与装饰线</span>
            </div>
          </el-form-item>
        </el-collapse-item>

        <el-collapse-item
          v-if="isRelationGraphComponent && relationGraphProps"
          title="关系图属性"
          name="relationGraphComponent"
        >
          <el-button
            class="add-button relation-restore-button"
            plain
            @click="restoreRelationGraphSample"
          >
            恢复示例数据
          </el-button>
          <div v-if="relationScenePresets.length > 0" class="preset-button-wrap relation-scene-presets">
            <el-button
              v-for="preset in relationScenePresets"
              :key="preset.key"
              size="small"
              type="primary"
              plain
              @click="applyRelationScenePreset(preset.key)"
            >
              {{ preset.label }}
            </el-button>
          </div>

          <div class="table-sub-title">
            公共样式
          </div>
          <el-form-item
            v-if="componentType === ComponentType.PersonRelationGraph || componentType === ComponentType.PersonMultiRelation"
            label="布局方式"
          >
            <el-radio-group
              :model-value="relationGraphProps.layoutMode ?? 'auto'"
              @update:model-value="setRelationLayoutMode"
            >
              <el-radio value="auto">自动布局</el-radio>
              <el-radio value="fixed">固定坐标</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="supportsRichNodeFields"
            label="默认节点形态"
          >
            <el-select
              :model-value="relationGraphProps.defaultNodeShape ?? 'auto'"
              @update:model-value="setRelationDefaultShape"
            >
              <el-option label="跟随组件默认" value="auto" />
              <el-option label="圆形头像" value="circle" />
              <el-option label="矩形照片" value="photoRect" />
              <el-option label="纯色文字圆" value="textCircle" />
              <el-option label="圆角面板" value="rect" />
              <el-option label="信息卡片" value="card" />
              <el-option label="胶囊标签" value="pill" />
              <el-option label="纯文本" value="plain" />
              <el-option label="多头像层叠群体" value="avatarStack" />
              <el-option label="图标方块卡" value="iconRect" />
              <el-option label="贴纸标签卡" value="sticker" />
              <el-option label="横幅大图卡" value="heroBanner" />
              <el-option label="人物立绘档案卡" value="portraitCard" />
            </el-select>
          </el-form-item>
          <el-form-item label="起始箭头">
            <el-switch
              :model-value="relationGraphProps.lineStartArrow ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineStartArrow', value)"
            />
          </el-form-item>
          <el-form-item label="结束箭头">
            <el-switch
              :model-value="relationGraphProps.lineEndArrow ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineEndArrow', value)"
            />
          </el-form-item>
          <el-form-item label="连线虚线">
            <el-switch
              :model-value="relationGraphProps.lineDashed ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineDashed', value)"
            />
          </el-form-item>
          <el-form-item
            v-if="componentType === ComponentType.FamilyTree || componentType === ComponentType.ProfileGroupGraph || componentType === ComponentType.MindMap || componentType === ComponentType.EventOpinionGraph"
            label="自适应缩放"
          >
            <el-switch
              :model-value="relationGraphProps.fitToBox ?? true"
              @update:model-value="setRelationFitToBox"
            />
          </el-form-item>
          <el-form-item label="只读缩放控件">
            <el-switch
              :model-value="relationGraphProps.showControls ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseField('showControls', Boolean(value))"
            />
            <span class="table-color-hint">开启后预览页也显示 +/− 按钮</span>
          </el-form-item>
          <el-form-item label="自适应放大上限">
            <el-input-number
              :model-value="relationGraphProps.maxFitScale ?? 1"
              :min="1"
              :max="3"
              :step="0.2"
              @update:model-value="(value: number | undefined) => setRelationBaseField('maxFitScale', value || 1)"
            />
            <span class="table-color-hint">1 为只缩不放；调大提升小屏可读性</span>
          </el-form-item>
          <el-form-item label="查看大图按钮">
            <el-switch
              :model-value="relationGraphProps.clickZoom ?? true"
              @update:model-value="(value: boolean | string | number) => setRelationBaseField('clickZoom', Boolean(value))"
            />
            <span class="table-color-hint">预览态右上角点击弹窗放大</span>
          </el-form-item>

          <div class="table-sub-title">
            节点列表
          </div>
          <div
            v-for="(node, index) in relationGraphProps.nodes"
            :key="node.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">节点 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeRelationGraphNode(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="节点文本">
              <el-input
                :model-value="node.text"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'text', value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="节点形态"
            >
              <el-select
                :model-value="node.shape ?? 'auto'"
                @update:model-value="(value: string) => setRelationGraphNodeShape(index, value)"
              >
                <el-option label="跟随组件默认" value="auto" />
                <el-option label="圆形头像" value="circle" />
                <el-option label="矩形照片" value="photoRect" />
                <el-option label="纯色文字圆" value="textCircle" />
                <el-option label="圆角面板" value="rect" />
                <el-option label="信息卡片" value="card" />
                <el-option label="胶囊标签" value="pill" />
                <el-option label="纯文本" value="plain" />
              <el-option label="多头像层叠群体" value="avatarStack" />
              <el-option label="图标方块卡" value="iconRect" />
              <el-option label="贴纸标签卡" value="sticker" />
              <el-option label="横幅大图卡" value="heroBanner" />
              <el-option label="人物立绘档案卡" value="portraitCard" />
              </el-select>
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="副标题"
            >
              <el-input
                :model-value="node.subtitle ?? ''"
                placeholder="身份/职务/称谓"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'subtitle', value)"
              />
            </el-form-item>
            <el-form-item label="节点宽度">
              <el-input-number
                :model-value="node.width ?? defaultNodeWidth"
                :min="20"
                :max="800"
                :step="4"
                @update:model-value="(value: number | undefined) => setRelationGraphNodeSize(index, 'width', value)"
              />
            </el-form-item>
            <el-form-item label="节点高度">
              <el-input-number
                :model-value="node.height ?? defaultNodeHeight"
                :min="16"
                :max="800"
                :step="4"
                @update:model-value="(value: number | undefined) => setRelationGraphNodeSize(index, 'height', value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsNodeCoordinates"
              label="X坐标(px)"
            >
              <el-input-number
                :model-value="node.x"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setRelationGraphNodePosition(index, 'x', value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsNodeCoordinates"
              label="Y坐标(px)"
            >
              <el-input-number
                :model-value="node.y"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setRelationGraphNodePosition(index, 'y', value)"
              />
            </el-form-item>
            <el-form-item label="节点颜色">
              <el-color-picker
                :model-value="node.color"
                @update:model-value="(value: string | null) => setRelationGraphNodeField(index, 'color', toText(value) || '#2f6bff')"
              />
            </el-form-item>
            <el-form-item label="边框颜色">
              <el-color-picker
                :model-value="node.borderColor"
                @update:model-value="(value: string | null) => setRelationGraphNodeField(index, 'borderColor', toText(value) || '#ffffff')"
              />
            </el-form-item>
            <el-form-item label="头像/本地图">
              <MediaUrlPicker
                :model-value="node.icon"
                placeholder="头像或配图网络 URL / 本地图片（横幅/立绘卡同样用此项）"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'icon', value)"
              />
            </el-form-item>
            <el-form-item label="节点描述">
              <el-input
                type="textarea"
                :rows="2"
                :model-value="node.description"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'description', value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="节点标签"
            >
              <el-input
                :model-value="(node.tags ?? []).join('，')"
                placeholder="多个标签使用逗号分隔"
                @update:model-value="(value: string) => setRelationGraphNodeTags(index, value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="节点徽标"
            >
              <el-input
                :model-value="node.badge ?? ''"
                placeholder="如数字或新"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'badge', value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="徽标颜色"
            >
              <el-color-picker
                :model-value="node.badgeColor || '#f56c6c'"
                @update:model-value="(value: string | null) => setRelationGraphNodeField(index, 'badgeColor', toText(value) || '#f56c6c')"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsRichNodeFields"
              label="文字颜色"
            >
              <div class="table-color-field">
                <el-color-picker
                  :model-value="node.fontColor || '#303133'"
                  @update:model-value="(value: string | null) => setRelationGraphNodeField(index, 'fontColor', toText(value))"
                />
                <span class="table-color-hint">留空沿用默认</span>
              </div>
            </el-form-item>
            <template v-if="supportsRichNodeFields">
              <div class="node-style-subgroup">外观与排版覆盖（可选）</div>
              <el-form-item label="卡片背景色">
                <div class="table-color-field">
                  <el-color-picker
                    :model-value="node.backgroundColor || '#ffffff'"
                    @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'backgroundColor', toText(value))"
                  />
                  <el-button link size="small" @click="setRelationNodeOptionalString(index, 'backgroundColor', '')">
                    清除
                  </el-button>
                </div>
              </el-form-item>
              <el-form-item label="标题颜色">
                <el-color-picker
                  :model-value="node.titleColor || node.fontColor || '#303133'"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'titleColor', toText(value))"
                />
              </el-form-item>
              <el-form-item label="副标题色">
                <el-color-picker
                  :model-value="node.subtitleColor || '#606266'"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'subtitleColor', toText(value))"
                />
              </el-form-item>
              <el-form-item label="描述颜色">
                <el-color-picker
                  :model-value="node.descriptionColor || '#606266'"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'descriptionColor', toText(value))"
                />
              </el-form-item>
              <el-form-item label="节点圆角">
                <el-input-number
                  :model-value="node.borderRadius"
                  placeholder="默认按形态"
                  :min="0"
                  :max="100"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'borderRadius', value)"
                />
              </el-form-item>
              <el-form-item label="边框宽度">
                <el-input-number
                  :model-value="node.borderWidth"
                  placeholder="默认按形态"
                  :min="0"
                  :max="12"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'borderWidth', value)"
                />
              </el-form-item>
              <el-form-item label="标题字号">
                <el-input-number
                  :model-value="node.titleFontSize"
                  placeholder="默认按形态"
                  :min="10"
                  :max="40"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'titleFontSize', value)"
                />
              </el-form-item>
              <el-form-item label="标题字重">
                <el-input-number
                  :model-value="node.fontWeight"
                  placeholder="默认 600/700"
                  :min="300"
                  :max="900"
                  :step="100"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'fontWeight', value)"
                />
              </el-form-item>
              <el-form-item label="描述行数">
                <el-input-number
                  :model-value="node.maxLines"
                  placeholder="默认 3 行"
                  :min="0"
                  :max="20"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'maxLines', value)"
                />
              </el-form-item>
              <el-form-item label="文本对齐">
                <el-select
                  :model-value="node.textAlign ?? ''"
                  @update:model-value="(value: string) => setRelationNodeOptionalString(index, 'textAlign', value)"
                >
                  <el-option label="默认对齐" value="" />
                  <el-option label="左对齐" value="left" />
                  <el-option label="居中" value="center" />
                  <el-option label="右对齐" value="right" />
                </el-select>
              </el-form-item>
              <div class="node-style-subgroup">头像与光环</div>
              <el-form-item label="头像尺寸">
                <el-input-number
                  :model-value="node.avatarSize"
                  placeholder="自适应框大小"
                  :min="16"
                  :max="400"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'avatarSize', value)"
                />
              </el-form-item>
              <el-form-item label="头像圆角px">
                <el-input-number
                  :model-value="node.avatarBorderRadius"
                  placeholder="默认圆形/方形"
                  :min="0"
                  :max="200"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'avatarBorderRadius', value)"
                />
              </el-form-item>
              <el-form-item label="光环颜色">
                <div class="table-color-field">
                  <el-color-picker
                    :model-value="node.ringColor || '#f56c6c'"
                    @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'ringColor', toText(value))"
                  />
                  <el-button link size="small" @click="setRelationNodeOptionalString(index, 'ringColor', '')">
                    关闭光环
                  </el-button>
                </div>
              </el-form-item>
              <div class="node-style-subgroup">外部标签与角标</div>
              <el-form-item label="标签位置">
                <el-select
                  :model-value="node.labelPosition ?? ''"
                  @update:model-value="(value: string) => setRelationNodeOptionalString(index, 'labelPosition', value)"
                >
                  <el-option label="默认（圆下方）" value="" />
                  <el-option label="圆下方" value="bottom" />
                  <el-option label="圆上方" value="top" />
                  <el-option label="圆左侧" value="left" />
                  <el-option label="圆右侧" value="right" />
                  <el-option label="内嵌叠字" value="inside" />
                </el-select>
              </el-form-item>
              <el-form-item label="标签底色">
                <el-input
                  :model-value="node.labelBgColor ?? ''"
                  placeholder="如 #ffffff 或 transparent"
                  clearable
                  @update:model-value="(value: string) => setRelationNodeOptionalString(index, 'labelBgColor', value)"
                />
              </el-form-item>
              <el-form-item label="标签文字色">
                <el-color-picker
                  :model-value="node.labelFontColor || '#303133'"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'labelFontColor', toText(value))"
                />
              </el-form-item>
              <el-form-item label="标签字号">
                <el-input-number
                  :model-value="node.labelFontSize"
                  :min="10"
                  :max="32"
                  placeholder="默认 12"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'labelFontSize', value)"
                />
              </el-form-item>
              <el-form-item label="标签宽度px">
                <el-input-number
                  :model-value="node.labelWidth"
                  placeholder="设置后支持多行换行"
                  :min="30"
                  :max="400"
                  @update:model-value="(value: number | undefined) => setRelationNodeOptionalNumber(index, 'labelWidth', value)"
                />
              </el-form-item>
              <el-form-item label="标签配色位">
                <el-select
                  :model-value="node.tagPosition ?? ''"
                  @update:model-value="(value: string) => setRelationNodeOptionalString(index, 'tagPosition', value)"
                >
                  <el-option label="描述下方（默认）" value="" />
                  <el-option label="描述上方" value="above" />
                </el-select>
              </el-form-item>
              <el-form-item label="胶囊标签色">
                <el-color-picker
                  :model-value="node.tagBgColor || ''"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'tagBgColor', toText(value))"
                />
              </el-form-item>
              <el-form-item label="胶囊文字色">
                <el-color-picker
                  :model-value="node.tagTextColor || ''"
                  @update:model-value="(value: string | null) => setRelationNodeOptionalString(index, 'tagTextColor', toText(value))"
                />
              </el-form-item>
              <div class="node-style-subgroup">信息行与扩展</div>
              <el-form-item label="附加信息行">
                <el-input
                  type="textarea"
                  :rows="3"
                  :model-value="formatRelationNodeFields(node.fields)"
                  placeholder="每行一条，如：官职：内阁首辅 或 职|正一品大学士"
                  @change="(value: string) => setRelationNodeFieldsText(index, value)"
                />
              </el-form-item>
              <el-form-item label="彩色徽标">
                <el-input
                  :model-value="formatRelationNodeExtraBadges(node.badges)"
                  placeholder="逗号分隔，支持 文字#背景色，如 皇后#b91c1c"
                  @change="(value: string) => setRelationNodeBadgesText(index, value)"
                />
              </el-form-item>
              <el-form-item
                v-if="node.shape === 'avatarStack'"
                label="多头像URL"
              >
                <el-input
                  type="textarea"
                  :rows="3"
                  :model-value="(node.avatars ?? []).join('\n')"
                  placeholder="每行一个图片 URL（也可逗号分隔）"
                  @change="(value: string) => setRelationNodeAvatarsText(index, value)"
                />
                <MediaUrlPicker
                  append-only
                  @picked="(url: string) => appendRelationNodeAvatarUrl(index, url)"
                />
              </el-form-item>
              <el-form-item
                v-if="componentType === ComponentType.MindMap"
                label="导图分支侧"
              >
                <el-select
                  :model-value="node.side ?? 'auto'"
                  @update:model-value="(value: string) => setRelationNodeOptionalString(index, 'side', value)"
                >
                  <el-option label="自动分配" value="auto" />
                  <el-option label="强制左侧" value="left" />
                  <el-option label="强制右侧" value="right" />
                </el-select>
              </el-form-item>
            </template>
            <el-form-item label="层级">
              <el-input-number
                :model-value="node.level"
                :min="0"
                :max="10"
                @update:model-value="(value: number | undefined) => setRelationGraphNodeField(index, 'level', toNumber(value))"
              />
            </el-form-item>
            <el-form-item
              v-if="componentType === ComponentType.TreeRelation || componentType === ComponentType.ProfileGroupGraph"
              label="所属分组"
            >
              <el-select
                :model-value="node.groupId"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'groupId', value)"
              >
                <el-option
                  :label="componentType === ComponentType.ProfileGroupGraph ? '无分组（主人物）' : '无分组（共享根节点）'"
                  value=""
                />
                <el-option
                  v-for="group in componentType === ComponentType.TreeRelation ? treeRelationProps.groups : profileGroupGraphProps.groups"
                  :key="group.id"
                  :label="group.title || group.id"
                  :value="group.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item
              v-else
              label="分组ID"
            >
              <el-input
                :model-value="node.groupId"
                placeholder="留空为共享根节点"
                @update:model-value="(value: string) => setRelationGraphNodeField(index, 'groupId', value)"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addRelationGraphNode"
          >
            添加节点
          </el-button>

          <div class="table-sub-title">
            连线列表
          </div>
          <div
            v-for="(line, index) in relationGraphProps.lines"
            :key="line.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">连线 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeRelationGraphLine(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="起点节点">
              <el-select
                :model-value="line.from"
                placeholder="请选择"
                @update:model-value="(value: string) => setRelationGraphLineField(index, 'from', value)"
              >
                <el-option
                  v-for="node in relationGraphProps.nodes"
                  :key="node.id"
                  :label="node.text || node.id"
                  :value="node.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="终点节点">
              <el-select
                :model-value="line.to"
                placeholder="请选择"
                @update:model-value="(value: string) => setRelationGraphLineField(index, 'to', value)"
              >
                <el-option
                  v-for="node in relationGraphProps.nodes"
                  :key="node.id"
                  :label="node.text || node.id"
                  :value="node.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="连线标签">
              <el-input
                :model-value="line.text"
                @update:model-value="(value: string) => setRelationGraphLineField(index, 'text', value)"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="line.color || '#8fa3d6'"
                @update:model-value="(value: string | null) => setRelationGraphLineField(index, 'color', toText(value) || '#8fa3d6')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="line.width"
                :min="1"
                :max="20"
                placeholder="沿用全局"
                @update:model-value="(value: number | undefined) => setRelationGraphLineWidth(index, value)"
              />
            </el-form-item>
            <el-form-item
              v-if="supportsCustomLineShape"
              label="连线形状"
            >
              <el-select
                :model-value="line.shape ?? ''"
                @update:model-value="(value: string) => setRelationGraphLineShape(index, value)"
              >
                <el-option label="沿用组件默认" value="" />
                <el-option label="实线" value="straight" />
                <el-option label="曲线" value="curve" />
                <el-option label="正交折线" value="orthogonal" />
              </el-select>
            </el-form-item>
            <el-form-item
              v-if="componentType === ComponentType.FamilyTree"
              label="关系类型"
            >
              <el-select
                :model-value="line.kind ?? 'default'"
                @update:model-value="(value: string) => setRelationGraphLineKind(index, value)"
              >
                <el-option label="亲子关系" value="parent" />
                <el-option label="配偶关系" value="spouse" />
                <el-option label="普通连线" value="default" />
              </el-select>
            </el-form-item>
            <el-form-item label="起始箭头">
              <el-switch
                :model-value="line.startArrow ?? false"
                @update:model-value="(value: boolean | string | number) => setRelationGraphLineFlag(index, 'startArrow', value)"
              />
            </el-form-item>
            <el-form-item label="结束箭头">
              <el-switch
                :model-value="line.endArrow ?? false"
                @update:model-value="(value: boolean | string | number) => setRelationGraphLineFlag(index, 'endArrow', value)"
              />
            </el-form-item>
            <el-form-item label="虚线">
              <el-switch
                :model-value="line.dashed ?? false"
                @update:model-value="(value: boolean | string | number) => setRelationGraphLineFlag(index, 'dashed', value)"
              />
            </el-form-item>
            <template v-if="line.text">
              <el-form-item label="标签背景色">
                <el-input
                  :model-value="line.labelBgColor ?? ''"
                  placeholder="自定义布局画布生效，如 #fff8eb"
                  clearable
                  @update:model-value="(value: string) => setRelationGraphLineField(index, 'labelBgColor', value)"
                />
              </el-form-item>
              <el-form-item label="标签偏移X">
                <el-input-number
                  :model-value="line.labelOffsetX"
                  placeholder="自定义布局画布生效"
                  :min="-300"
                  :max="300"
                  @update:model-value="(value: number | undefined) => setRelationLineOffset(index, 'labelOffsetX', value)"
                />
              </el-form-item>
              <el-form-item label="标签偏移Y">
                <el-input-number
                  :model-value="line.labelOffsetY"
                  placeholder="自定义布局画布生效"
                  :min="-300"
                  :max="300"
                  @update:model-value="(value: number | undefined) => setRelationLineOffset(index, 'labelOffsetY', value)"
                />
              </el-form-item>
            </template>
          </div>
          <el-button
            class="add-button"
            @click="addRelationGraphLine"
          >
            添加连线
          </el-button>

          <!-- 树形关系 / 人物分组档案图 分组编辑 -->
          <template
            v-if="componentType === ComponentType.TreeRelation || componentType === ComponentType.ProfileGroupGraph"
          >
            <div class="table-sub-title">
              分组列表
            </div>
            <div
              v-for="(group, index) in componentType === ComponentType.TreeRelation ? treeRelationProps.groups : profileGroupGraphProps.groups"
              :key="group.id"
              class="list-item"
            >
              <div class="list-item-header">
                <span class="list-item-title">分组 {{ index + 1 }}</span>
                <el-button
                  v-if="componentType === ComponentType.ProfileGroupGraph"
                  type="danger"
                  link
                  @click="removeProfileGroup(index)"
                >
                  删除
                </el-button>
              </div>
              <el-form-item label="分组标题">
                <el-input
                  :model-value="group.title"
                  @update:model-value="(value: string) => setRelationGraphGroupField(index, 'title', value)"
                />
              </el-form-item>
              <el-form-item
                v-if="componentType === ComponentType.TreeRelation"
                label="根节点"
              >
                <el-select
                  :model-value="group.rootNodeId"
                  placeholder="请选择分组根节点"
                  @update:model-value="(value: string) => setRelationGraphGroupField(index, 'rootNodeId', value)"
                >
                  <el-option
                    v-for="node in relationGraphProps.nodes"
                    :key="node.id"
                    :label="node.text || node.id"
                    :value="node.id"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="分组颜色">
                <el-color-picker
                  :model-value="group.color"
                  @update:model-value="(value: string | null) => setRelationGraphGroupField(index, 'color', toText(value) || '#2f6bff')"
                />
              </el-form-item>
            </div>
            <el-button
              v-if="componentType === ComponentType.ProfileGroupGraph"
              class="add-button"
              @click="addProfileGroup"
            >
              添加分组
            </el-button>
          </template>

          <!-- 人物关系图配置 -->
          <template v-if="componentType === ComponentType.PersonRelationGraph">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="连线形状">
              <el-radio-group
                :model-value="personRelationGraphProps.lineShape"
                @update:model-value="setPersonGraphLineShape"
              >
                <el-radio value="curve">曲线</el-radio>
                <el-radio value="straight">实线</el-radio>
                <el-radio value="orthogonal">正交折线</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item
              v-if="personRelationGraphProps.lineShape === 'curve'"
              label="连接点"
            >
              <el-select
                :model-value="personRelationGraphProps.junctionPoint"
                @update:model-value="setPersonGraphJunctionPoint"
              >
                <el-option label="边界连接点" value="boundary" />
                <el-option label="上下左右" value="ltrb" />
                <el-option label="左右" value="lr" />
                <el-option label="上下" value="tb" />
              </el-select>
            </el-form-item>
            <el-form-item label="标签显示">
              <el-radio-group
                :model-value="personRelationGraphProps.labelOnPath ? 'path' : 'side'"
                @update:model-value="(value: string | number | boolean | undefined) => setRelationLabelOnPath(value === 'path')"
              >
                <el-radio value="side">节点旁独立标签</el-radio>
                <el-radio value="path">沿路径标签</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="重复线间距">
              <el-input-number
                :model-value="personRelationGraphProps.multiLineDistance"
                :min="0"
                :max="200"
                @update:model-value="(value: number | undefined) => setPersonRelationGraphField('multiLineDistance', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="personRelationGraphProps.lineColor"
                @update:model-value="(value: string | null) => setPersonRelationGraphField('lineColor', toText(value) || '#9aa7c7')"
              />
            </el-form-item>
            <el-form-item label="标签颜色">
              <el-color-picker
                :model-value="personRelationGraphProps.lineFontColor"
                @update:model-value="(value: string | null) => setPersonRelationGraphField('lineFontColor', toText(value) || '#606266')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="personRelationGraphProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setPersonRelationGraphField('lineWidth', toNumber(value))"
              />
            </el-form-item>
          </template>

          <!-- 人物多重关系配置 -->
          <template v-if="componentType === ComponentType.PersonMultiRelation">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="连线形状">
              <el-radio-group
                :model-value="personMultiRelationProps.lineShape"
                @update:model-value="setPersonGraphLineShape"
              >
                <el-radio value="straight">实线</el-radio>
                <el-radio value="curve">曲线</el-radio>
                <el-radio value="orthogonal">正交折线</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="标签显示">
              <el-radio-group
                :model-value="personMultiRelationProps.labelOnPath ? 'path' : 'side'"
                @update:model-value="(value: string | number | boolean | undefined) => setRelationLabelOnPath(value === 'path')"
              >
                <el-radio value="side">节点旁独立标签</el-radio>
                <el-radio value="path">沿路径标签</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="重复线间距">
              <el-input-number
                :model-value="personMultiRelationProps.multiLineDistance"
                :min="0"
                :max="200"
                @update:model-value="(value: number | undefined) => setPersonMultiRelationField('multiLineDistance', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="水平节点间距">
              <el-input-number
                :model-value="personMultiRelationProps.horizontalGap"
                :min="100"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setPersonMultiRelationField('horizontalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="垂直节点间距">
              <el-input-number
                :model-value="personMultiRelationProps.verticalGap"
                :min="10"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setPersonMultiRelationField('verticalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="personMultiRelationProps.lineColor"
                @update:model-value="(value: string | null) => setPersonMultiRelationField('lineColor', toText(value) || '#8fa3d6')"
              />
            </el-form-item>
            <el-form-item label="标签颜色">
              <el-color-picker
                :model-value="personMultiRelationProps.lineFontColor"
                @update:model-value="(value: string | null) => setPersonMultiRelationField('lineFontColor', toText(value) || '#606266')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="personMultiRelationProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setPersonMultiRelationField('lineWidth', toNumber(value))"
              />
            </el-form-item>
          </template>

          <!-- 企业组织关系配置 -->
          <template v-if="componentType === ComponentType.OrgRelationGraph">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="展开层级">
              <el-radio-group
                :model-value="orgRelationGraphProps.expandLevel"
                @update:model-value="(value: string | number | boolean | undefined) => setOrgExpandLevel(toNumber(Number(value)))"
              >
                <el-radio :value="1">1 层</el-radio>
                <el-radio :value="2">2 层</el-radio>
                <el-radio :value="3">3 层</el-radio>
                <el-radio :value="4">4 层</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="树方向">
              <el-select
                :model-value="orgRelationGraphProps.direction ?? 'vertical'"
                @update:model-value="(value: string) => setOrgRelationGraphField('direction', value === 'horizontal' ? 'horizontal' : 'vertical')"
              >
                <el-option label="从上到下" value="vertical" />
                <el-option label="从左到右（横向组织架构）" value="horizontal" />
              </el-select>
            </el-form-item>
            <el-form-item label="显示缩略图">
              <el-switch
                :model-value="orgRelationGraphProps.showMiniView"
                @update:model-value="(value: string | number | boolean) => setOrgRelationGraphField('showMiniView', Boolean(value))"
              />
            </el-form-item>
            <el-form-item label="连线形状">
              <el-select
                :model-value="orgRelationGraphProps.lineShape"
                @update:model-value="setOrgLineShape"
              >
                <el-option label="曲线" value="curve" />
                <el-option label="实线" value="straight" />
                <el-option label="正交折线" value="orthogonal" />
              </el-select>
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="orgRelationGraphProps.lineColor"
                @update:model-value="(value: string | null) => setOrgRelationGraphField('lineColor', toText(value) || '#b6c2dc')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="orgRelationGraphProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setOrgRelationGraphField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item
              v-for="(color, index) in orgRelationGraphProps.levelColors"
              :key="index"
              :label="`第 ${index + 1} 层颜色`"
            >
              <el-color-picker
                :model-value="color"
                @update:model-value="(value: string | null) => setOrgLevelColor(index, value)"
              />
            </el-form-item>
            <el-form-item label="卡片宽度">
              <el-input-number
                :model-value="orgRelationGraphProps.cardWidth"
                :min="80"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setOrgRelationGraphField('cardWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="水平节点间距">
              <el-input-number
                :model-value="orgRelationGraphProps.horizontalGap"
                :min="100"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setOrgRelationGraphField('horizontalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="垂直节点间距">
              <el-input-number
                :model-value="orgRelationGraphProps.verticalGap"
                :min="10"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setOrgRelationGraphField('verticalGap', toNumber(value))"
              />
            </el-form-item>
          </template>

          <!-- 水平层次关系配置 -->
          <template v-if="componentType === ComponentType.HorizontalHierarchy">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="连线起始偏移">
              <el-input-number
                :model-value="horizontalHierarchyProps.lineOffset"
                :min="-200"
                :max="200"
                :step="5"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('lineOffset', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="horizontalHierarchyProps.lineColor"
                @update:model-value="(value: string | null) => setHorizontalHierarchyField('lineColor', toText(value) || '#9aa7c7')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="horizontalHierarchyProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线圆角">
              <el-input-number
                :model-value="horizontalHierarchyProps.lineRadius"
                :min="0"
                :max="50"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('lineRadius', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="水平节点间距">
              <el-input-number
                :model-value="horizontalHierarchyProps.horizontalGap"
                :min="10"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('horizontalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="垂直节点间距">
              <el-input-number
                :model-value="horizontalHierarchyProps.verticalGap"
                :min="4"
                :max="200"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('verticalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="节点宽度">
              <el-input-number
                :model-value="horizontalHierarchyProps.nodeWidth"
                :min="60"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('nodeWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="节点高度">
              <el-input-number
                :model-value="horizontalHierarchyProps.nodeHeight"
                :min="20"
                :max="120"
                @update:model-value="(value: number | undefined) => setHorizontalHierarchyField('nodeHeight', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="文件夹图标">
              <el-switch
                :model-value="horizontalHierarchyProps.showFolderIcon"
                @update:model-value="(value: string | number | boolean) => setHorizontalHierarchyField('showFolderIcon', Boolean(value))"
              />
            </el-form-item>
          </template>

          <!-- 树形关系配置 -->
          <template v-if="componentType === ComponentType.TreeRelation">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="分组间距">
              <el-input-number
                :model-value="treeRelationProps.groupGap"
                :min="20"
                :max="300"
                :step="10"
                @update:model-value="(value: number | undefined) => setTreeRelationField('groupGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="组内水平间距">
              <el-input-number
                :model-value="treeRelationProps.horizontalGap"
                :min="10"
                :max="300"
                :step="10"
                @update:model-value="(value: number | undefined) => setTreeRelationField('horizontalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="组内垂直间距">
              <el-input-number
                :model-value="treeRelationProps.verticalGap"
                :min="4"
                :max="200"
                @update:model-value="(value: number | undefined) => setTreeRelationField('verticalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="节点宽度">
              <el-input-number
                :model-value="treeRelationProps.nodeWidth"
                :min="60"
                :max="300"
                :step="10"
                @update:model-value="(value: number | undefined) => setTreeRelationField('nodeWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="节点高度">
              <el-input-number
                :model-value="treeRelationProps.nodeHeight"
                :min="20"
                :max="100"
                @update:model-value="(value: number | undefined) => setTreeRelationField('nodeHeight', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="treeRelationProps.lineColor"
                @update:model-value="(value: string | null) => setTreeRelationField('lineColor', toText(value) || '#9aa7c7')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="treeRelationProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setTreeRelationField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线圆角">
              <el-input-number
                :model-value="treeRelationProps.lineRadius"
                :min="0"
                :max="50"
                @update:model-value="(value: number | undefined) => setTreeRelationField('lineRadius', toNumber(value))"
              />
            </el-form-item>
          </template>

          <!-- 手绘风格关系图配置 -->
          <template v-if="componentType === ComponentType.HandDrawnRelationGraph">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="手绘模式">
              <el-switch
                :model-value="handDrawnRelationGraphProps.enableHandDrawn"
                @update:model-value="(value: string | number | boolean) => setHandDrawnRelationGraphField('enableHandDrawn', Boolean(value))"
              />
            </el-form-item>
            <template v-if="handDrawnRelationGraphProps.enableHandDrawn">
              <el-form-item label="边框样式">
                <el-select
                  :model-value="handDrawnRelationGraphProps.borderStyle"
                  @update:model-value="setHandDrawnBorderStyle"
                >
                  <el-option label="粗犷手绘" value="rough" />
                  <el-option label="铅笔素描" value="pencil" />
                  <el-option label="粗线马克笔" value="thick" />
                </el-select>
              </el-form-item>
              <el-form-item label="背景纹理">
                <el-select
                  :model-value="handDrawnRelationGraphProps.texture"
                  @update:model-value="setHandDrawnTexture"
                >
                  <el-option label="纸张" value="paper" />
                  <el-option label="斜线" value="diagonal" />
                  <el-option label="网格" value="grid" />
                  <el-option label="点状" value="dots" />
                </el-select>
              </el-form-item>
            </template>
            <el-form-item label="标签显示">
              <el-radio-group
                :model-value="handDrawnRelationGraphProps.labelOnPath ? 'path' : 'side'"
                @update:model-value="(value: string | number | boolean | undefined) => setRelationLabelOnPath(value === 'path')"
              >
                <el-radio value="side">节点旁独立标签</el-radio>
                <el-radio value="path">沿路径标签</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="默认节点宽度">
              <el-input-number
                :model-value="handDrawnRelationGraphProps.nodeWidth"
                :min="80"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setHandDrawnRelationGraphField('nodeWidth', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="默认节点高度">
              <el-input-number
                :model-value="handDrawnRelationGraphProps.nodeHeight"
                :min="48"
                :max="260"
                :step="4"
                @update:model-value="(value: number | undefined) => setHandDrawnRelationGraphField('nodeHeight', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="层级间距">
              <el-input-number
                :model-value="handDrawnRelationGraphProps.levelGap"
                :min="100"
                :max="500"
                :step="10"
                @update:model-value="(value: number | undefined) => setHandDrawnRelationGraphField('levelGap', Math.max(60, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="handDrawnRelationGraphProps.lineColor"
                @update:model-value="(value: string | null) => setHandDrawnRelationGraphField('lineColor', toText(value) || '#6b5b4b')"
              />
            </el-form-item>
            <el-form-item label="标签颜色">
              <el-color-picker
                :model-value="handDrawnRelationGraphProps.lineFontColor"
                @update:model-value="(value: string | null) => setHandDrawnRelationGraphField('lineFontColor', toText(value) || '#5b4f43')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="handDrawnRelationGraphProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setHandDrawnRelationGraphField('lineWidth', toNumber(value))"
              />
            </el-form-item>
          </template>

          <!-- 家族谱系图配置 -->
          <template v-if="componentType === ComponentType.FamilyTree">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="默认节点宽度">
              <el-input-number
                :model-value="familyTreeProps.nodeWidth"
                :min="60"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('nodeWidth', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="默认节点高度">
              <el-input-number
                :model-value="familyTreeProps.nodeHeight"
                :min="40"
                :max="320"
                :step="4"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('nodeHeight', Math.max(24, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="同辈间距离">
              <el-input-number
                :model-value="familyTreeProps.horizontalGap"
                :min="0"
                :max="300"
                :step="4"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('horizontalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="代际间距">
              <el-input-number
                :model-value="familyTreeProps.verticalGap"
                :min="20"
                :max="400"
                :step="4"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('verticalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="配偶间距">
              <el-input-number
                :model-value="familyTreeProps.spouseGap"
                :min="0"
                :max="200"
                :step="2"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('spouseGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="亲子总线起点">
              <el-select
                :model-value="familyTreeProps.spouseBusOrigin ?? 'bottomCenter'"
                @update:model-value="(value: string) => setFamilyTreeField('spouseBusOrigin', value === 'marriageLine' ? 'marriageLine' : 'bottomCenter')"
              >
                <el-option label="父母盒子底边中点（经典）" value="bottomCenter" />
                <el-option label="婚姻线中点下垂（严谨族谱）" value="marriageLine" />
              </el-select>
            </el-form-item>
            <el-form-item label="汇流起点符号">
              <el-select
                :model-value="familyTreeProps.spouseJunctionSymbol ?? 'none'"
                @update:model-value="(value: string) => setFamilyTreeField('spouseJunctionSymbol', value as FamilyTreeProps['spouseJunctionSymbol'])"
              >
                <el-option label="不显示" value="none" />
                <el-option label="十字标记（+）" value="cross" />
                <el-option label="圆环标记（○）" value="circle" />
              </el-select>
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="familyTreeProps.lineColor"
                @update:model-value="(value: string | null) => setFamilyTreeField('lineColor', toText(value) || '#6b8cce')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="familyTreeProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setFamilyTreeField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="显示关系标签">
              <el-switch
                :model-value="familyTreeProps.showLineLabels"
                @update:model-value="(value: string | number | boolean) => setFamilyTreeField('showLineLabels', Boolean(value))"
              />
            </el-form-item>
          </template>

          <!-- 人物分组档案图配置 -->
          <template v-if="componentType === ComponentType.ProfileGroupGraph">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="默认卡片宽度">
              <el-input-number
                :model-value="profileGroupGraphProps.nodeWidth"
                :min="80"
                :max="500"
                :step="10"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('nodeWidth', Math.max(60, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="默认卡片高度">
              <el-input-number
                :model-value="profileGroupGraphProps.nodeHeight"
                :min="60"
                :max="400"
                :step="4"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('nodeHeight', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="分组间距">
              <el-input-number
                :model-value="profileGroupGraphProps.groupGap"
                :min="0"
                :max="300"
                :step="4"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('groupGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="组内卡片间距">
              <el-input-number
                :model-value="profileGroupGraphProps.verticalGap"
                :min="0"
                :max="200"
                :step="2"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('verticalGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="profileGroupGraphProps.lineColor"
                @update:model-value="(value: string | null) => setProfileGroupGraphField('lineColor', toText(value) || '#c0392b')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="profileGroupGraphProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="每行分组数">
              <el-input-number
                :model-value="profileGroupGraphProps.columnsPerRow ?? 0"
                :min="0"
                :max="8"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('columnsPerRow', Math.max(0, Math.round(toNumber(value))))"
              />
            </el-form-item>
            <el-form-item label="组内卡片列数">
              <el-input-number
                :model-value="profileGroupGraphProps.memberColumns ?? 1"
                :min="1"
                :max="6"
                @update:model-value="(value: number | undefined) => setProfileGroupGraphField('memberColumns', Math.max(1, Math.round(toNumber(value))))"
              />
            </el-form-item>
            <el-form-item label="分组头样式">
              <el-select
                :model-value="profileGroupGraphProps.headerStyle ?? 'bar'"
                @update:model-value="(value: string) => setProfileGroupGraphField('headerStyle', value === 'ribbon' ? 'ribbon' : 'bar')"
              >
                <el-option label="实色横条" value="bar" />
                <el-option label="丝带标签" value="ribbon" />
              </el-select>
            </el-form-item>
          </template>

          <!-- 思维导图配置 -->
          <template v-if="componentType === ComponentType.MindMap">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="根节点">
              <el-select
                :model-value="mindMapProps.rootId"
                placeholder="留空自动识别"
                @update:model-value="(value: string) => setMindMapField('rootId', value)"
              >
                <el-option label="自动识别" value="" />
                <el-option
                  v-for="node in relationGraphProps.nodes"
                  :key="node.id"
                  :label="node.text || node.id"
                  :value="node.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="分支方向">
              <el-select
                :model-value="mindMapProps.direction"
                @update:model-value="(value: string) => setMindMapField('direction', value as MindMapProps['direction'])"
              >
                <el-option label="左右两侧" value="both" />
                <el-option label="仅右侧" value="right" />
                <el-option label="仅左侧" value="left" />
              </el-select>
            </el-form-item>
            <el-form-item label="分支线样式">
              <el-select
                :model-value="mindMapProps.branchLineStyle ?? 'curve'"
                @update:model-value="(value: string) => setMindMapField('branchLineStyle', value as MindMapProps['branchLineStyle'])"
              >
                <el-option label="贝塞尔曲线" value="curve" />
                <el-option label="直角括号折线（大纲风）" value="bracket" />
                <el-option label="直线" value="straight" />
              </el-select>
            </el-form-item>
            <el-form-item label="默认节点宽度">
              <el-input-number
                :model-value="mindMapProps.nodeWidth"
                :min="60"
                :max="400"
                :step="10"
                @update:model-value="(value: number | undefined) => setMindMapField('nodeWidth', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="默认节点高度">
              <el-input-number
                :model-value="mindMapProps.nodeHeight"
                :min="24"
                :max="200"
                :step="4"
                @update:model-value="(value: number | undefined) => setMindMapField('nodeHeight', Math.max(20, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="层级间距">
              <el-input-number
                :model-value="mindMapProps.levelGap"
                :min="20"
                :max="300"
                :step="4"
                @update:model-value="(value: number | undefined) => setMindMapField('levelGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="分支间距">
              <el-input-number
                :model-value="mindMapProps.branchGap"
                :min="0"
                :max="120"
                :step="2"
                @update:model-value="(value: number | undefined) => setMindMapField('branchGap', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="mindMapProps.lineColor"
                @update:model-value="(value: string | null) => setMindMapField('lineColor', toText(value) || '#c79a4b')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="mindMapProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setMindMapField('lineWidth', toNumber(value))"
              />
            </el-form-item>
            <el-form-item label="分区虚线框">
              <el-switch
                :model-value="mindMapProps.showSectionFrame"
                @update:model-value="(value: string | number | boolean) => setMindMapField('showSectionFrame', Boolean(value))"
              />
            </el-form-item>
          </template>

          <!-- 事件观点关系图配置 -->
          <template v-if="componentType === ComponentType.EventOpinionGraph">
            <div class="table-sub-title">
              样式配置
            </div>
            <el-form-item label="中心事件">
              <el-select
                :model-value="eventOpinionGraphProps.rootId"
                placeholder="留空使用第一个节点"
                @update:model-value="(value: string) => setEventOpinionGraphField('rootId', value)"
              >
                <el-option label="自动识别" value="" />
                <el-option
                  v-for="node in relationGraphProps.nodes"
                  :key="node.id"
                  :label="node.text || node.id"
                  :value="node.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="观点卡片宽">
              <el-input-number
                :model-value="eventOpinionGraphProps.nodeWidth"
                :min="60"
                :max="500"
                :step="10"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('nodeWidth', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="观点卡片高">
              <el-input-number
                :model-value="eventOpinionGraphProps.nodeHeight"
                :min="40"
                :max="400"
                :step="4"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('nodeHeight', Math.max(24, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="中心卡片宽">
              <el-input-number
                :model-value="eventOpinionGraphProps.centerWidth"
                :min="100"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('centerWidth', Math.max(60, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="中心卡片高">
              <el-input-number
                :model-value="eventOpinionGraphProps.centerHeight"
                :min="60"
                :max="600"
                :step="4"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('centerHeight', Math.max(40, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="列间距">
              <el-input-number
                :model-value="eventOpinionGraphProps.radiusGap"
                :min="12"
                :max="400"
                :step="4"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('radiusGap', Math.max(0, toNumber(value)))"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <el-color-picker
                :model-value="eventOpinionGraphProps.lineColor"
                @update:model-value="(value: string | null) => setEventOpinionGraphField('lineColor', toText(value) || '#6f9bd1')"
              />
            </el-form-item>
            <el-form-item label="标签颜色">
              <el-color-picker
                :model-value="eventOpinionGraphProps.lineFontColor"
                @update:model-value="(value: string | null) => setEventOpinionGraphField('lineFontColor', toText(value) || '#4c74a8')"
              />
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="eventOpinionGraphProps.lineWidth"
                :min="1"
                :max="10"
                @update:model-value="(value: number | undefined) => setEventOpinionGraphField('lineWidth', toNumber(value))"
              />
            </el-form-item>
          </template>
        </el-collapse-item>

        <el-collapse-item
          v-if="isMapRelationGraphComponent && mapRelationGraphProps"
          title="地图属性"
          name="mapRelationGraph"
        >
          <el-button
            class="add-button relation-restore-button"
            plain
            @click="restoreMapSample"
          >
            恢复示例数据
          </el-button>

          <div class="table-sub-title">
            底图设置
          </div>
          <el-form-item label="底图来源">
            <el-radio-group
              :model-value="mapRelationGraphProps.mapSource"
              @update:model-value="setMapSource"
            >
              <el-radio value="builtin-china">内置中国地图</el-radio>
              <el-radio value="custom">自定义图片</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="mapRelationGraphProps.mapSource === 'custom'"
            label="自定义底图"
          >
            <MediaUrlPicker
              :model-value="mapRelationGraphProps.mapImage"
              placeholder="底图网络 URL 或本地图片"
              @update:model-value="(value: string) => setMapField('mapImage', value)"
            />
          </el-form-item>
          <el-form-item
            v-else
            label="自定义底图"
          >
            <span class="table-color-hint">内置地图无需设置底图地址</span>
          </el-form-item>
          <el-form-item label="底图宽度">
            <el-input-number
              :model-value="mapRelationGraphProps.mapWidth"
              :min="100"
              :max="8000"
              :step="10"
              @update:model-value="(value: number | undefined) => setMapSize('mapWidth', value)"
            />
            <span class="table-color-hint">画布坐标系宽度，锚点与卡片坐标以底图左上角为原点</span>
          </el-form-item>
          <el-form-item label="底图高度">
            <el-input-number
              :model-value="mapRelationGraphProps.mapHeight"
              :min="100"
              :max="8000"
              :step="10"
              @update:model-value="(value: number | undefined) => setMapSize('mapHeight', value)"
            />
          </el-form-item>

          <div class="table-sub-title">
            组件样式
          </div>
          <el-form-item label="连线形状">
            <el-radio-group
              :model-value="mapRelationGraphProps.lineShape"
              @update:model-value="setMapLineShape"
            >
              <el-radio value="straight">直线</el-radio>
              <el-radio value="curve">曲线</el-radio>
              <el-radio value="orthogonal">折线</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="连线颜色">
            <el-color-picker
              :model-value="mapRelationGraphProps.lineColor"
              @update:model-value="(value: string | null) => setMapField('lineColor', toText(value) || '#303133')"
            />
          </el-form-item>
          <el-form-item label="连线粗细">
            <el-input-number
              :model-value="mapRelationGraphProps.lineWidth"
              :min="1"
              :max="20"
              @update:model-value="(value: number | undefined) => setMapField('lineWidth', Math.max(1, toNumber(value)))"
            />
          </el-form-item>
          <el-form-item label="标签颜色">
            <el-color-picker
              :model-value="mapRelationGraphProps.lineLabelColor"
              @update:model-value="(value: string | null) => setMapField('lineLabelColor', toText(value) || '#606266')"
            />
          </el-form-item>
          <el-form-item label="起始箭头">
            <el-switch
              :model-value="mapRelationGraphProps.lineStartArrow ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineStartArrow', value)"
            />
          </el-form-item>
          <el-form-item label="结束箭头">
            <el-switch
              :model-value="mapRelationGraphProps.lineEndArrow ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineEndArrow', value)"
            />
          </el-form-item>
          <el-form-item label="连线虚线">
            <el-switch
              :model-value="mapRelationGraphProps.lineDashed ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseFlag('lineDashed', value)"
            />
          </el-form-item>
          <el-form-item label="锚点直径">
            <el-input-number
              :model-value="mapRelationGraphProps.anchorSize"
              :min="4"
              :max="48"
              @update:model-value="(value: number | undefined) => setMapField('anchorSize', Math.max(4, toNumber(value)))"
            />
          </el-form-item>
          <el-form-item label="锚点颜色">
            <el-color-picker
              :model-value="mapRelationGraphProps.anchorColor"
              @update:model-value="(value: string | null) => setMapField('anchorColor', toText(value) || '#d03050')"
            />
          </el-form-item>
          <el-form-item label="锚点名称标签">
            <el-switch
              :model-value="mapRelationGraphProps.showAnchorLabel"
              @update:model-value="(value: boolean | string | number) => setMapField('showAnchorLabel', Boolean(value))"
            />
          </el-form-item>
          <el-form-item label="自适应缩放">
            <el-switch
              :model-value="mapRelationGraphProps.fitToBox ?? true"
              @update:model-value="setRelationFitToBox"
            />
          </el-form-item>
          <el-form-item label="只读缩放控件">
            <el-switch
              :model-value="mapRelationGraphProps.showControls ?? false"
              @update:model-value="(value: boolean | string | number) => setRelationBaseField('showControls', Boolean(value))"
            />
            <span class="table-color-hint">开启后预览页也显示 +/− 按钮</span>
          </el-form-item>
          <el-form-item label="自适应放大上限">
            <el-input-number
              :model-value="mapRelationGraphProps.maxFitScale ?? 1"
              :min="1"
              :max="3"
              :step="0.2"
              @update:model-value="(value: number | undefined) => setRelationBaseField('maxFitScale', value || 1)"
            />
            <span class="table-color-hint">1 为只缩不放；调大提升小屏可读性</span>
          </el-form-item>
          <el-form-item label="查看大图按钮">
            <el-switch
              :model-value="mapRelationGraphProps.clickZoom ?? true"
              @update:model-value="(value: boolean | string | number) => setRelationBaseField('clickZoom', Boolean(value))"
            />
            <span class="table-color-hint">预览态右上角点击弹窗放大</span>
          </el-form-item>

          <div class="table-sub-title">
            区域锚点（{{ mapRelationGraphProps.anchors.length }}）
          </div>
          <div
            v-for="(anchor, index) in mapRelationGraphProps.anchors"
            :key="anchor.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">锚点 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeMapAnchor(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="区域名称">
              <el-input
                :model-value="anchor.name"
                @update:model-value="(value: string) => setMapAnchorText(index, 'name', value)"
              />
            </el-form-item>
            <el-form-item label="X坐标(px)">
              <el-input-number
                :model-value="anchor.x"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setMapAnchorPosition(index, 'x', value)"
              />
            </el-form-item>
            <el-form-item label="Y坐标(px)">
              <el-input-number
                :model-value="anchor.y"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setMapAnchorPosition(index, 'y', value)"
              />
            </el-form-item>
            <el-form-item label="锚点颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="anchor.color || ''"
                  @update:model-value="(value: string | null) => setMapAnchorText(index, 'color', toText(value))"
                />
                <el-button link size="small" @click="setMapAnchorText(index, 'color', '')">
                  清除
                </el-button>
                <span class="table-color-hint">留空沿用组件默认</span>
              </div>
            </el-form-item>
            <el-form-item label="显示名称">
              <el-switch
                :model-value="anchor.showLabel"
                @update:model-value="(value: boolean | string | number) => setMapAnchorShowLabel(index, value)"
              />
            </el-form-item>
            <el-form-item label="锚点直径">
              <el-input-number
                :model-value="anchor.size"
                :min="4"
                :max="48"
                placeholder="沿用组件默认"
                @update:model-value="(value: number | undefined) => setMapAnchorSize(index, value)"
              />
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            @click="addMapAnchor"
          >
            添加锚点
          </el-button>

          <div class="table-sub-title">
            卡片列表（{{ mapRelationGraphProps.cards.length }}）
          </div>
          <div
            v-for="(card, index) in mapRelationGraphProps.cards"
            :key="card.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">卡片 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeMapCard(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="X坐标(px)">
              <el-input-number
                :model-value="card.x"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'x', value)"
              />
            </el-form-item>
            <el-form-item label="Y坐标(px)">
              <el-input-number
                :model-value="card.y"
                :min="-4000"
                :max="8000"
                :step="10"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'y', value)"
              />
            </el-form-item>
            <el-form-item label="卡片宽度">
              <el-input-number
                :model-value="card.width"
                :min="40"
                :max="800"
                :step="10"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'width', value)"
              />
            </el-form-item>
            <el-form-item label="背景色">
              <el-color-picker
                :model-value="card.backgroundColor"
                @update:model-value="(value: string | null) => setMapCardColor(index, 'backgroundColor', toText(value) || '#ffffff')"
              />
            </el-form-item>
            <el-form-item label="边框色">
              <el-color-picker
                :model-value="card.borderColor"
                @update:model-value="(value: string | null) => setMapCardColor(index, 'borderColor', toText(value) || '#e4e7ed')"
              />
            </el-form-item>
            <el-form-item label="边框宽度">
              <el-input-number
                :model-value="card.borderWidth"
                :min="0"
                :max="12"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'borderWidth', value)"
              />
            </el-form-item>
            <el-form-item label="圆角">
              <el-input-number
                :model-value="card.borderRadius"
                :min="0"
                :max="100"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'borderRadius', value)"
              />
            </el-form-item>
            <el-form-item label="内边距">
              <el-input-number
                :model-value="card.padding"
                :min="0"
                :max="48"
                @update:model-value="(value: number | undefined) => setMapCardNumber(index, 'padding', value)"
              />
            </el-form-item>

            <div class="node-style-subgroup">卡片图片</div>
            <template v-if="card.image">
              <el-form-item label="图片地址">
                <MediaUrlPicker
                  :model-value="card.image?.url ?? ''"
                  placeholder="图片网络 URL 或本地图片"
                  @update:model-value="(value: string) => setMapCardImageUrl(index, value)"
                />
              </el-form-item>
              <el-form-item label="图片宽度">
                <el-input-number
                  :model-value="card.image?.width ?? 120"
                  :min="1"
                  :max="2000"
                  :step="10"
                  @update:model-value="(value: number | undefined) => setMapCardImageNumber(index, 'width', value)"
                />
              </el-form-item>
              <el-form-item label="图片高度">
                <el-input-number
                  :model-value="card.image?.height ?? 80"
                  :min="1"
                  :max="2000"
                  :step="10"
                  @update:model-value="(value: number | undefined) => setMapCardImageNumber(index, 'height', value)"
                />
              </el-form-item>
              <el-form-item label="图片圆角">
                <el-input-number
                  :model-value="card.image?.borderRadius ?? 0"
                  :min="0"
                  :max="200"
                  @update:model-value="(value: number | undefined) => setMapCardImageNumber(index, 'borderRadius', value)"
                />
              </el-form-item>
              <el-form-item label="图片位置">
                <el-radio-group
                  :model-value="card.image?.position ?? 'top'"
                  @update:model-value="(value: string | number | boolean | undefined) => setMapCardImagePosition(index, String(value))"
                >
                  <el-radio value="top">上</el-radio>
                  <el-radio value="left">左</el-radio>
                  <el-radio value="right">右</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="填充方式">
                <el-radio-group
                  :model-value="card.image?.fit ?? 'cover'"
                  @update:model-value="(value: string | number | boolean | undefined) => setMapCardImageFit(index, String(value))"
                >
                  <el-radio value="cover">覆盖裁切</el-radio>
                  <el-radio value="contain">完整显示</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-button
                class="add-button"
                @click="removeMapCardImage(index)"
              >
                移除图片
              </el-button>
            </template>
            <el-button
              v-else
              class="add-button"
              @click="addMapCardImage(index)"
            >
              添加图片
            </el-button>

            <div class="node-style-subgroup">文本段（{{ card.blocks.length }}）</div>
            <div
              v-for="(block, blockIndex) in card.blocks"
              :key="block.id"
              class="list-item"
            >
              <div class="list-item-header">
                <span class="list-item-title">文本段 {{ blockIndex + 1 }}</span>
                <div class="list-item-actions">
                  <el-button
                    link
                    :disabled="blockIndex === 0"
                    @click="moveMapCardBlock(index, blockIndex, -1)"
                  >
                    上移
                  </el-button>
                  <el-button
                    link
                    :disabled="blockIndex === card.blocks.length - 1"
                    @click="moveMapCardBlock(index, blockIndex, 1)"
                  >
                    下移
                  </el-button>
                  <el-button
                    type="danger"
                    link
                    @click="removeMapCardBlock(index, blockIndex)"
                  >
                    删除
                  </el-button>
                </div>
              </div>
              <el-form-item label="文本内容">
                <el-input
                  type="textarea"
                  :rows="2"
                  :model-value="block.text"
                  @update:model-value="(value: string) => setMapCardBlockText(index, blockIndex, 'text', value)"
                />
              </el-form-item>
              <el-form-item label="字体">
                <el-select
                  :model-value="block.fontFamily"
                  @update:model-value="(value: string) => setMapCardBlockFontFamily(index, blockIndex, value)"
                >
                  <el-option
                    v-for="font in MAP_FONT_FAMILY_OPTIONS"
                    :key="font.value"
                    :label="font.label"
                    :value="font.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="字号">
                <el-input-number
                  :model-value="block.fontSize"
                  :min="8"
                  :max="96"
                  @update:model-value="(value: number | undefined) => setMapCardBlockNumber(index, blockIndex, 'fontSize', value)"
                />
              </el-form-item>
              <el-form-item label="文字颜色">
                <el-color-picker
                  :model-value="block.color"
                  @update:model-value="(value: string | null) => setMapCardBlockText(index, blockIndex, 'color', toText(value) || '#303133')"
                />
              </el-form-item>
              <el-form-item label="加粗">
                <el-switch
                  :model-value="block.bold"
                  @update:model-value="(value: boolean | string | number) => setMapCardBlockFlag(index, blockIndex, 'bold', value)"
                />
              </el-form-item>
              <el-form-item label="斜体">
                <el-switch
                  :model-value="block.italic"
                  @update:model-value="(value: boolean | string | number) => setMapCardBlockFlag(index, blockIndex, 'italic', value)"
                />
              </el-form-item>
              <el-form-item label="下划线">
                <el-switch
                  :model-value="block.underline"
                  @update:model-value="(value: boolean | string | number) => setMapCardBlockFlag(index, blockIndex, 'underline', value)"
                />
              </el-form-item>
              <el-form-item label="对齐方式">
                <el-radio-group
                  :model-value="block.align"
                  @update:model-value="(value: string | number | boolean | undefined) => setMapCardBlockAlign(index, blockIndex, String(value))"
                >
                  <el-radio value="left">左</el-radio>
                  <el-radio value="center">中</el-radio>
                  <el-radio value="right">右</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="行高">
                <el-input-number
                  :model-value="block.lineHeight"
                  :min="1"
                  :max="3"
                  :step="0.1"
                  :precision="1"
                  @update:model-value="(value: number | undefined) => setMapCardBlockNumber(index, blockIndex, 'lineHeight', value)"
                />
              </el-form-item>
            </div>
            <el-button
              class="add-button"
              @click="addMapCardBlock(index)"
            >
              添加文本段
            </el-button>
          </div>
          <el-button
            class="add-button"
            @click="addMapCard"
          >
            添加卡片
          </el-button>

          <div class="table-sub-title">
            连线列表（{{ mapRelationGraphProps.lines.length }}）
          </div>
          <div
            v-for="(line, index) in mapRelationGraphProps.lines"
            :key="line.id"
            class="list-item"
          >
            <div class="list-item-header">
              <span class="list-item-title">连线 {{ index + 1 }}</span>
              <el-button
                type="danger"
                link
                @click="removeMapLine(index)"
              >
                删除
              </el-button>
            </div>
            <el-form-item label="起点锚点">
              <el-select
                :model-value="line.anchorId"
                placeholder="请选择锚点"
                @update:model-value="(value: string) => setMapLineText(index, 'anchorId', value)"
              >
                <el-option
                  v-for="anchor in mapAnchorOptions"
                  :key="anchor.id"
                  :label="anchor.label"
                  :value="anchor.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="终点卡片">
              <el-select
                :model-value="line.cardId"
                placeholder="请选择卡片"
                @update:model-value="(value: string) => setMapLineText(index, 'cardId', value)"
              >
                <el-option
                  v-for="card in mapCardOptions"
                  :key="card.id"
                  :label="card.label"
                  :value="card.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="连线标签">
              <el-input
                :model-value="line.label"
                @update:model-value="(value: string) => setMapLineText(index, 'label', value)"
              />
            </el-form-item>
            <el-form-item label="连线颜色">
              <div class="table-color-field">
                <el-color-picker
                  :model-value="line.color || ''"
                  @update:model-value="(value: string | null) => setMapLineText(index, 'color', toText(value))"
                />
                <el-button link size="small" @click="setMapLineText(index, 'color', '')">
                  清除
                </el-button>
                <span class="table-color-hint">留空沿用组件默认</span>
              </div>
            </el-form-item>
            <el-form-item label="连线粗细">
              <el-input-number
                :model-value="line.width"
                :min="1"
                :max="20"
                placeholder="沿用组件默认"
                @update:model-value="(value: number | undefined) => setMapLineWidth(index, value)"
              />
            </el-form-item>
            <el-form-item label="连线形状">
              <el-select
                :model-value="line.shape ?? ''"
                @update:model-value="(value: string) => setMapLineShapeOverride(index, value)"
              >
                <el-option label="沿用组件默认" value="" />
                <el-option label="直线" value="straight" />
                <el-option label="曲线" value="curve" />
                <el-option label="折线" value="orthogonal" />
              </el-select>
            </el-form-item>
            <el-form-item label="虚线">
              <el-select
                :model-value="mapLineFlagValue(line.dashed)"
                @update:model-value="(value: string) => setMapLineFlag(index, 'dashed', value)"
              >
                <el-option label="沿用组件默认" value="" />
                <el-option label="开启" value="true" />
                <el-option label="关闭" value="false" />
              </el-select>
            </el-form-item>
            <el-form-item label="起始箭头">
              <el-select
                :model-value="mapLineFlagValue(line.startArrow)"
                @update:model-value="(value: string) => setMapLineFlag(index, 'startArrow', value)"
              >
                <el-option label="沿用组件默认" value="" />
                <el-option label="开启" value="true" />
                <el-option label="关闭" value="false" />
              </el-select>
            </el-form-item>
            <el-form-item label="结束箭头">
              <el-select
                :model-value="mapLineFlagValue(line.endArrow)"
                @update:model-value="(value: string) => setMapLineFlag(index, 'endArrow', value)"
              >
                <el-option label="沿用组件默认" value="" />
                <el-option label="开启" value="true" />
                <el-option label="关闭" value="false" />
              </el-select>
            </el-form-item>
          </div>
          <el-button
            class="add-button"
            :disabled="!canAddMapLine"
            @click="addMapLine"
          >
            添加连线
          </el-button>
          <div v-if="!canAddMapLine" class="flow-nested-hint">
            请先添加至少一个区域锚点与一张卡片，再新增连线
          </div>
        </el-collapse-item>
      </el-collapse>
    </el-form>
  </div>
</template>

<style scoped>
.property-form :deep(.el-input-number),
.property-form :deep(.el-select) {
  width: 100%;
}

.property-form :deep(.el-form-item) {
  --el-form-item-margin-bottom: 8px;
}

.spacing-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  width: 100%;
}

.spacing-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.spacing-caption {
  font-size: 12px;
  color: #909399;
}

.list-item {
  padding: 8px;
  margin-bottom: 8px;
  background-color: #f5f7fa;
  border-radius: 4px;
}

.list-item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.list-item-title {
  font-size: 12px;
  color: #909399;
}

.list-item-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.mb-6 {
  margin-bottom: 6px;
}

.flow-nested-hint {
  font-size: 12px;
  line-height: 1.5;
  color: #909399;
}

.source-select-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.add-button {
  width: 100%;
  margin-bottom: 12px;
}

.table-selection-hint {
  margin-bottom: 10px;
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.5;
  color: #2f6bff;
  background-color: #f3f7ff;
  border-radius: 4px;
}

.table-sub-title {
  margin: 12px 0 8px;
  padding-left: 6px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  color: #303133;
  border-left: 3px solid #2f6bff;
}

.table-color-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-color-hint {
  font-size: 12px;
  color: #909399;
}

.preset-button-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-button-wrap :deep(.el-button + .el-button) {
  margin-left: 0;
}

.relation-scene-presets {
  margin: -4px 0 10px;
}

.node-style-subgroup {
  margin: 8px 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: #409eff;
}

.chart-series-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.acc-field-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.acc-field-row > .el-select,
.acc-field-row > .el-input {
  flex: 1;
}

.acc-field-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.acc-field-label {
  font-size: 12px;
  color: #606266;
  flex-shrink: 0;
}

.chart-series-axis-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.chart-series-axis-row .el-select {
  flex: 1;
}

.chart-series-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  background: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}

.chart-series-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.chart-series-index {
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}

.chat-avatar-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.code-textarea :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.6;
}
</style>
