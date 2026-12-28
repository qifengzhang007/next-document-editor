<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { Close } from '@element-plus/icons-vue';
import { ElMessageBox } from 'element-plus';
import { CHART_PROPS_COMPONENT_TYPES } from '../../types/article';
import type {
  ComponentProps,
  AccordionProps,
  AudioProps,
  CalloutProps,
  ChatDialogProps,
  ChartProps,
  CodeBlockProps,
  ComparisonBoardProps,
  CoverProps,
  GanttChartProps,
  QuadrantBubbleChartProps,
  SankeyChartProps,
  ImageGalleryProps,
  ConnectionLineProps,
  ContainerProps,
  EventOpinionGraphProps,
  EventStreamProps,
  FamilyTreeProps,
  HandDrawnRelationGraphProps,
  HorizontalHierarchyProps,
  MapRelationGraphProps,
  MindMapProps,
  NoteListProps,
  ProfileGroupGraphProps,
  IconAggregationProps,
  ImageProps,
  OrgRelationGraphProps,
  PersonMultiRelationProps,
  PersonRelationGraphProps,
  ProfileCardProps,
  QuoteCardProps,
  QRCodeProps,
  StatGridProps,
  RichTextProps,
  SectionHeadingProps,
  SocialPostCardProps,
  SourceListProps,
  TableProps,
  TableSelection,
  TextProps,
  TimelineProps,
  TocProps,
  TreeRelationProps,
  VideoProps,
} from '../../types/article';
import { ComponentType, RELATION_GRAPH_TYPES } from '../../types/article';
import {
  AUTO_HEIGHT_COMPONENT_TYPES,
  getContainedComponents,
  getContainerEffectiveHeight,
  getDirectContainerChildren,
} from '../../utils/layout';
import { buildThemeCssVars } from '../../utils/themePresets';
import ContainerComponent from './ContainerComponent.vue';
import TextComponent from './TextComponent.vue';
import ImageComponent from './ImageComponent.vue';
import VideoComponent from './VideoComponent.vue';
import TimelineComponent from './TimelineComponent.vue';
import ConnectionLineComponent from './ConnectionLineComponent.vue';
import QRCodeComponent from './QRCodeComponent.vue';
import IconAggregationComponent from './IconAggregationComponent.vue';
import RichTextComponent from './RichTextComponent.vue';
import TableComponent from './TableComponent.vue';
import PersonRelationGraph from '../relations/PersonRelationGraph.vue';
import PersonMultiRelation from '../relations/PersonMultiRelation.vue';
import OrgRelationGraph from '../relations/OrgRelationGraph.vue';
import HorizontalHierarchy from '../relations/HorizontalHierarchy.vue';
import TreeRelation from '../relations/TreeRelation.vue';
import HandDrawnRelationGraph from '../relations/HandDrawnRelationGraph.vue';
import FamilyTree from '../relations/FamilyTree.vue';
import ProfileGroupGraph from '../relations/ProfileGroupGraph.vue';
import MindMap from '../relations/MindMap.vue';
import EventOpinionGraph from '../relations/EventOpinionGraph.vue';
import MapRelationGraph from '../relations/MapRelationGraph.vue';
import EventStreamComponent from './EventStreamComponent.vue';
import ComparisonBoardComponent from './ComparisonBoardComponent.vue';
import SocialPostCardComponent from './SocialPostCardComponent.vue';
import ChatDialogComponent from './ChatDialogComponent.vue';
import ProfileCardComponent from './ProfileCardComponent.vue';
import SectionHeadingComponent from './SectionHeadingComponent.vue';
import TocComponent from './TocComponent.vue';
import SourceListComponent from './SourceListComponent.vue';
import NoteListComponent from './NoteListComponent.vue';
import StatGridComponent from './StatGridComponent.vue';
import QuoteCardComponent from './QuoteCardComponent.vue';
const ChartComponent = defineAsyncComponent(() => import('./ChartComponent.vue'));
const QuadrantBubbleChartComponent = defineAsyncComponent(() => import('./QuadrantBubbleChartComponent.vue'));
const GanttChartComponent = defineAsyncComponent(() => import('./GanttChartComponent.vue'));
const SankeyChartComponent = defineAsyncComponent(() => import('./SankeyChartComponent.vue'));
const CodeBlockComponent = defineAsyncComponent(() => import('./CodeBlockComponent.vue'));
import CalloutComponent from './CalloutComponent.vue';
import AccordionComponent from './AccordionComponent.vue';
import ImageGalleryComponent from './ImageGalleryComponent.vue';
import AudioComponent from './AudioComponent.vue';
import CoverComponent from './CoverComponent.vue';

const props = withDefaults(
  defineProps<{
    component: ComponentProps;
    selectedId?: string;
    readonly?: boolean;
    /** 同画布中所有组件（用于检测子组件） */
    allComponents?: ComponentProps[];
    /** 父级容器的坐标原点（画布绝对坐标），用于嵌套渲染时换算相对定位 */
    origin?: { x: number; y: number };
    /** 祖先组件ID，防止异常数据导致嵌套渲染死循环 */
    ancestorIds?: string[];
    /** 正在被拖拽的组件ID（由编辑器统一维护，保证组件跨容器重挂载后拖拽不中断） */
    draggingId?: string;
    /** 表格组件当前选中的表头或单元格（由编辑器统一维护） */
    tableSelection?: TableSelection | null;
    /** 父级容器布局模式（顶层组件按 absolute 摆放自身） */
    parentLayoutMode?: 'absolute' | 'flow';
    /** 父级流式容器的流方向 */
    parentFlowDirection?: 'vertical' | 'horizontal';
  }>(),
  {
    parentLayoutMode: 'absolute',
    parentFlowDirection: 'vertical',
  },
);

const emit = defineEmits<{
  select: [id: string];
  delete: [id: string];
  move: [id: string, x: number, y: number];
  moveBatch: [moves: Array<{ id: string; x: number; y: number }>];
  resize: [id: string, width: number, height: number];
  update: [component: ComponentProps];
  selectTableTarget: [id: string, target: TableSelection];
  autoHeight: [id: string, height: number];
  dragStart: [id: string, clientX: number, clientY: number];
  resizeStart: [];
  resizeEnd: [];
}>();

/** 组件外壳 DOM 引用（用于自适应高度组件缩放时读取实际渲染尺寸） */
const wrapperRef = ref<HTMLElement | null>(null);
/** flow 容器内部 flex 内容层 */
const flowContentRef = ref<HTMLElement | null>(null);

/** 当前组件是否正在拖拽中 */
const isDragging = computed(() => props.draggingId === props.component.id);

/** 拖拽调整尺寸状态 */
const isResizing = ref(false);
const resizeStartX = ref(0);
const resizeStartY = ref(0);
const resizeStartWidth = ref(0);
const resizeStartHeight = ref(0);

const componentType = computed(() => props.component.type);

const containerProps = computed(() => props.component as ContainerProps);
const textProps = computed(() => props.component as TextProps);
const imageProps = computed(() => props.component as ImageProps);
const videoProps = computed(() => props.component as VideoProps);
const timelineProps = computed(() => props.component as TimelineProps);
const connectionLineProps = computed(() => props.component as ConnectionLineProps);
const qrCodeProps = computed(() => props.component as QRCodeProps);
const iconAggregationProps = computed(() => props.component as IconAggregationProps);
const richTextProps = computed(() => props.component as RichTextProps);
const tableProps = computed(() => props.component as TableProps);
const personRelationGraphProps = computed(() => props.component as PersonRelationGraphProps);
const personMultiRelationProps = computed(() => props.component as PersonMultiRelationProps);
const orgRelationGraphProps = computed(() => props.component as OrgRelationGraphProps);
const horizontalHierarchyProps = computed(() => props.component as HorizontalHierarchyProps);
const treeRelationProps = computed(() => props.component as TreeRelationProps);
const handDrawnRelationGraphProps = computed(() => props.component as HandDrawnRelationGraphProps);
const familyTreeProps = computed(() => props.component as FamilyTreeProps);
const profileGroupGraphProps = computed(() => props.component as ProfileGroupGraphProps);
const mindMapProps = computed(() => props.component as MindMapProps);
const mapRelationGraphProps = computed(() => props.component as MapRelationGraphProps);
const eventStreamProps = computed(() => props.component as EventStreamProps);
const comparisonBoardProps = computed(() => props.component as ComparisonBoardProps);
const socialPostCardProps = computed(() => props.component as SocialPostCardProps);
const chatDialogProps = computed(() => props.component as ChatDialogProps);
const eventOpinionGraphProps = computed(() => props.component as EventOpinionGraphProps);
const profileCardProps = computed(() => props.component as ProfileCardProps);
const sectionHeadingProps = computed(() => props.component as SectionHeadingProps);
const tocProps = computed(() => props.component as TocProps);
const sourceListProps = computed(() => props.component as SourceListProps);
const noteListProps = computed(() => props.component as NoteListProps);
const statGridProps = computed(() => props.component as StatGridProps);
const quoteCardProps = computed(() => props.component as QuoteCardProps);
const chartProps = computed(() => props.component as ChartProps);
const codeBlockProps = computed(() => props.component as CodeBlockProps);
const calloutProps = computed(() => props.component as CalloutProps);
const accordionProps = computed(() => props.component as AccordionProps);
const imageGalleryProps = computed(() => props.component as ImageGalleryProps);
const audioProps = computed(() => props.component as AudioProps);
const coverProps = computed(() => props.component as CoverProps);
const isChartComponent = computed(() =>
  (CHART_PROPS_COMPONENT_TYPES as string[]).includes(props.component.type),
);
const quadrantBubbleChartProps = computed(() => props.component as QuadrantBubbleChartProps);
const ganttChartProps = computed(() => props.component as GanttChartProps);
const sankeyChartProps = computed(() => props.component as SankeyChartProps);

/** 关系图只读态「查看大图」弹窗（统一覆盖全部 10 种关系图组件） */
const isRelationGraphType = computed(() => RELATION_GRAPH_TYPES.includes(props.component.type));
const isRelationGraphZoomEnabled = computed(() => {
  const raw = (props.component as { clickZoom?: boolean }).clickZoom;
  return raw ?? true;
});
const relationZoomVisible = ref(false);
const relationZoomComponent = ref<ComponentProps | null>(null);
const relationZoomStageSize = ref({ width: 1200, height: 640 });

function openRelationZoomDialog(): void {
  const dialogWidth = Math.min(1400, Math.max(860, Math.floor(window.innerWidth * 0.92) - 64));
  const dialogHeight = Math.max(420, Math.min(860, Math.floor(window.innerHeight * 0.72)));
  const copy = JSON.parse(JSON.stringify(props.component)) as ComponentProps & {
    showControls?: boolean;
    clickZoom?: boolean;
  };
  copy.x = 0;
  copy.y = 0;
  copy.width = dialogWidth;
  copy.height = dialogHeight;
  copy.margin = { top: 0, right: 0, bottom: 0, left: 0 };
  copy.padding = { top: 0, right: 0, bottom: 0, left: 0 };
  copy.borderWidth = 0;
  copy.boxShadow = 'none';
  copy.showControls = true;
  copy.clickZoom = false;
  relationZoomStageSize.value = { width: dialogWidth, height: dialogHeight };
  relationZoomComponent.value = copy;
  relationZoomVisible.value = true;
}

/** 当前组件是否选中 */
const isSelected = computed(() => props.selectedId === props.component.id);
const isContainer = computed(() => componentType.value === ComponentType.Container);
const isFlowContainer = computed(
  () => isContainer.value && containerProps.value.layoutMode === 'flow',
);
/** 根级 flow 容器：以普通文档流参与画布/预览高度撑开 */
const isRootFlowContainer = computed(
  () => isFlowContainer.value && props.parentLayoutMode !== 'flow',
);
/** 当前组件是否作为流内子项排列 */
const isFlowItem = computed(
  () => props.parentLayoutMode === 'flow' && (props.component.flowPlacement ?? 'flow') !== 'absolute',
);
const isFlowLocalAbsolute = computed(
  () => props.parentLayoutMode === 'flow' && props.component.flowPlacement === 'absolute',
);
const isAutoHeightType = computed(() => AUTO_HEIGHT_COMPONENT_TYPES.includes(props.component.type));
const flowDirection = computed(() => containerProps.value.flowDirection ?? 'vertical');
const isNarrowStacked = ref(false);

/** 页面容器背景图片样式 */
const containerBackgroundStyle = computed<Record<string, string>>(() => {
  if (!isContainer.value) {
    return {};
  }
  const imageUrl = containerProps.value.backgroundImage?.trim();
  if (!imageUrl) {
    return {};
  }
  const baseStyle = {
    backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'center',
    backgroundSize: 'auto',
  };
  switch (containerProps.value.backgroundImageMode ?? 'normal') {
    case 'tile':
      return { ...baseStyle, backgroundRepeat: 'repeat', backgroundPosition: 'left top' };
    case 'stretch':
      return { ...baseStyle, backgroundSize: '100% 100%' };
    case 'cover':
      return { ...baseStyle, backgroundSize: 'cover' };
    case 'contain':
      return { ...baseStyle, backgroundSize: 'contain' };
    default:
      return baseStyle;
  }
});

/** 容器主题令牌 → CSS 变量（沿 DOM 树自然级联到嵌套子组件与富文本 v-html） */
const themeCssVars = computed<Record<string, string>>(() =>
  isContainer.value ? buildThemeCssVars(containerProps.value.theme) : {},
);

const originX = computed(() => props.origin?.x ?? 0);
const originY = computed(() => props.origin?.y ?? 0);

const renderHeight = computed(() => {
  if (isContainer.value) {
    return isFlowContainer.value ? 0 : getContainerEffectiveHeight(containerProps.value);
  }
  if (isFlowItem.value && isAutoHeightType.value) {
    return 0;
  }
  return props.component.height;
});

/** 组件流内/绝对定位外壳样式 */
const wrapperStyle = computed<CSSProperties>(() => {
  const c = props.component;
  const m = c.margin;
  const base: CSSProperties = {
    width: c.width > 0 ? `${c.width}px` : 'auto',
    padding: `${c.padding.top}px ${c.padding.right}px ${c.padding.bottom}px ${c.padding.left}px`,
    border: `${c.borderWidth}px ${c.borderStyle} ${c.borderColor}`,
    borderRadius: c.boxBorderRadius ? `${c.boxBorderRadius}px` : undefined,
    boxShadow: c.boxShadow || undefined,
    backgroundColor: c.backgroundColor !== 'transparent' ? c.backgroundColor : undefined,
    ...containerBackgroundStyle.value,
    ...themeCssVars.value,
    zIndex: c.zIndex,
    boxSizing: 'border-box',
    cursor: props.readonly ? 'default' : 'move',
  };

  if (isRootFlowContainer.value) {
    return {
      ...base,
      position: 'relative',
      left: 'auto',
      top: 'auto',
      width: c.width > 0 ? `${c.width}px` : '100%',
      maxWidth: '100%',
      height: 'auto',
      minHeight: containerProps.value.minHeight > 0 ? `${containerProps.value.minHeight}px` : undefined,
      margin: `${m.top}px 0 ${m.bottom}px ${Math.max(0, c.x)}px`,
      cursor: props.readonly ? 'default' : 'default',
    };
  }

  if (isFlowItem.value) {
    const stickyTop = c.flowSticky ? `${c.flowStickyTop ?? 16}px` : 'auto';
    const heightStyle = isContainer.value
      ? 'auto'
      : isAutoHeightType.value
        ? 'auto'
        : c.height > 0
          ? `${c.height}px`
          : 'auto';
    if (props.parentFlowDirection === 'horizontal') {
      return {
        ...base,
        position: c.flowSticky ? 'sticky' : 'relative',
        top: stickyTop,
        left: 'auto',
        flex: `${Math.max(1, c.width || 100)} 1 0px`,
        width: 'auto',
        minWidth: '0px',
        maxWidth: '100%',
        height: heightStyle,
        minHeight:
          isContainer.value && containerProps.value.minHeight > 0
            ? `${containerProps.value.minHeight}px`
            : undefined,
        margin: `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
        alignSelf: c.flowSticky ? 'flex-start' : undefined,
      };
    }
    const marginLeft = c.flowFullBleed
      ? `calc(${m.left}px - var(--flow-inset-x, 0px))`
      : `${m.left}px`;
    const marginRight = c.flowFullBleed
      ? `calc(${m.right}px - var(--flow-inset-x, 0px))`
      : `${m.right}px`;
    return {
      ...base,
      position: c.flowSticky ? 'sticky' : 'relative',
      top: stickyTop,
      left: 'auto',
      width: c.flowFullBleed ? 'auto' : c.width > 0 ? `${c.width}px` : '100%',
      maxWidth: c.flowFullBleed ? undefined : `calc(100% - ${m.left + m.right}px)`,
      height: heightStyle,
      minHeight:
        isContainer.value && containerProps.value.minHeight > 0
          ? `${containerProps.value.minHeight}px`
          : undefined,
      margin: `${m.top}px ${marginRight} ${m.bottom}px ${marginLeft}`,
      alignSelf: 'stretch',
    };
  }

  if (isFlowLocalAbsolute.value) {
    return {
      ...base,
      position: 'absolute',
      left: `${c.x}px`,
      top: `${c.y}px`,
      height: renderHeight.value > 0 ? `${renderHeight.value}px` : 'auto',
      margin: `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
    };
  }

  return {
    ...base,
    position: 'absolute',
    left: `${c.x - originX.value}px`,
    top: `${c.y - originY.value}px`,
    height: renderHeight.value > 0 ? `${renderHeight.value}px` : 'auto',
    margin: `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
  };
});

/** flow 内容层 flex 样式与通栏偏移变量 */
const flowContentStyle = computed(() => {
  const c = containerProps.value;
  const insetX = Math.max(c.padding.left, c.padding.right) + c.borderWidth;
  return {
    display: 'flex',
    flexDirection:
      isNarrowStacked.value || flowDirection.value !== 'horizontal' ? 'column' : 'row',
    flexWrap: 'nowrap',
    gap: `${c.flowGap ?? 24}px`,
    '--flow-inset-x': `${insetX}px`,
  } as CSSProperties;
});

const childComponents = computed(() =>
  getContainedComponents(props.component, props.allComponents ?? []),
);

const directChildComponents = computed(() => {
  if (!isContainer.value || !props.allComponents) {
    return [];
  }
  const ancestors = props.ancestorIds ?? [];
  return getDirectContainerChildren(containerProps.value, props.allComponents).filter(
    (child) => !ancestors.includes(child.id),
  );
});

/** 容器内部坐标原点（仅 absolute 子项用于换算 left/top） */
const containerInnerOrigin = computed(() => ({
  x:
    props.component.x +
    props.component.margin.left +
    props.component.borderWidth +
    props.component.padding.left,
  y:
    props.component.y +
    props.component.margin.top +
    props.component.borderWidth +
    props.component.padding.top,
}));

/** 传递给子组件的渲染原点 */
const childOrigin = computed(() =>
  isFlowContainer.value ? { x: 0, y: 0 } : containerInnerOrigin.value,
);

let flowResizeObserver: ResizeObserver | null = null;
let lastEmittedContainerHeight = -1;

function measureFlowContainer(): void {
  if (!isFlowContainer.value) return;
  const content = flowContentRef.value;
  if (content) {
    const narrow =
      flowDirection.value === 'horizontal' &&
      (containerProps.value.flowStackOnNarrow ?? true) &&
      content.clientWidth < 640;
    isNarrowStacked.value = narrow;
    const verticalExtra =
      containerProps.value.padding.top +
      containerProps.value.padding.bottom +
      containerProps.value.borderWidth * 2;
    const totalHeight = Math.ceil(content.getBoundingClientRect().height + verticalExtra);
    if (totalHeight > 0 && Math.abs(totalHeight - lastEmittedContainerHeight) >= 1) {
      lastEmittedContainerHeight = totalHeight;
      emit('autoHeight', props.component.id, totalHeight);
    }
  }
}

function setupFlowObserver(): void {
  flowResizeObserver?.disconnect();
  flowResizeObserver = null;
  if (!isFlowContainer.value || typeof ResizeObserver === 'undefined') return;
  flowResizeObserver = new ResizeObserver(() => measureFlowContainer());
  if (flowContentRef.value) {
    flowResizeObserver.observe(flowContentRef.value);
  }
  if (wrapperRef.value) {
    flowResizeObserver.observe(wrapperRef.value);
  }
  measureFlowContainer();
}

onMounted(() => {
  setupFlowObserver();
});

watch(
  () => [isFlowContainer.value, flowDirection.value, flowContentRef.value],
  () => {
    setupFlowObserver();
  },
);

onBeforeUnmount(() => {
  flowResizeObserver?.disconnect();
  flowResizeObserver = null;
});

function handleClick(): void {
  if (!props.readonly) {
    emit('select', props.component.id);
  }
}

function onDragStart(event: MouseEvent): void {
  if (props.readonly || isRootFlowContainer.value) return;
  const target = event.target as HTMLElement | null;
  if (
    target?.closest('.component-delete-btn') ||
    target?.closest('.rich-text-no-drag') ||
    target?.closest('.relation-no-drag') ||
    target?.closest('.profile-no-drag')
  ) {
    return;
  }

  emit('dragStart', props.component.id, event.clientX, event.clientY);
  event.preventDefault();
  event.stopPropagation();
}

function onResizeStart(event: MouseEvent): void {
  if (props.readonly) return;
  isResizing.value = true;
  resizeStartX.value = event.clientX;
  resizeStartY.value = event.clientY;
  const renderedWidth = wrapperRef.value?.offsetWidth ?? 0;
  const renderedHeight = wrapperRef.value?.offsetHeight ?? 0;
  resizeStartWidth.value =
    props.component.width > 0 ? props.component.width : renderedWidth > 0 ? renderedWidth : 100;
  resizeStartHeight.value =
    props.component.height > 0 ? props.component.height : renderedHeight > 0 ? renderedHeight : 100;
  emit('resizeStart');

  document.addEventListener('mousemove', onResizeMove);
  document.addEventListener('mouseup', onResizeEnd);
  event.preventDefault();
  event.stopPropagation();
}

function onResizeMove(event: MouseEvent): void {
  if (!isResizing.value) return;
  const dx = event.clientX - resizeStartX.value;
  const dy = event.clientY - resizeStartY.value;
  const newWidth = Math.max(20, resizeStartWidth.value + dx);
  const newHeight = Math.max(20, resizeStartHeight.value + dy);
  emit('resize', props.component.id, newWidth, newHeight);
}

function onResizeEnd(): void {
  isResizing.value = false;
  document.removeEventListener('mousemove', onResizeMove);
  document.removeEventListener('mouseup', onResizeEnd);
  emit('resizeEnd');
}

function forwardSelect(id: string): void {
  emit('select', id);
}

function forwardDelete(id: string): void {
  emit('delete', id);
}

function forwardMove(id: string, x: number, y: number): void {
  emit('move', id, x, y);
}

function forwardMoveBatch(moves: Array<{ id: string; x: number; y: number }>): void {
  emit('moveBatch', moves);
}

function forwardResize(id: string, width: number, height: number): void {
  emit('resize', id, width, height);
}

function forwardUpdate(component: ComponentProps): void {
  emit('update', component);
}

function forwardSelectTableTarget(id: string, target: TableSelection): void {
  emit('selectTableTarget', id, target);
}

function handleTableSelectTarget(target: TableSelection): void {
  emit('selectTableTarget', props.component.id, target);
}

function forwardAutoHeight(id: string, height: number): void {
  emit('autoHeight', id, height);
}

function handleRichTextAutoHeight(height: number): void {
  emit('autoHeight', props.component.id, height);
}

function handleTableAutoHeight(height: number): void {
  emit('autoHeight', props.component.id, height);
}

function handleInnerAutoHeight(height: number): void {
  emit('autoHeight', props.component.id, height);
}

function forwardDragStart(id: string, clientX: number, clientY: number): void {
  emit('dragStart', id, clientX, clientY);
}

function forwardResizeStart(): void {
  emit('resizeStart');
}

function forwardResizeEnd(): void {
  emit('resizeEnd');
}

async function handleDelete(): Promise<void> {
  if (props.readonly) return;
  const children = childComponents.value;
  if (children.length > 0) {
    try {
      await ElMessageBox.confirm(
        `该组件已有 ${children.length} 个子组件，是否全部删除？`,
        '确认删除',
        {
          confirmButtonText: '全部删除',
          cancelButtonText: '取消',
          type: 'warning',
        },
      );
    } catch {
      return;
    }
  }
  emit('delete', props.component.id);
}
</script>

<template>
  <div
    ref="wrapperRef"
    class="component-wrapper"
    :class="{
      'is-selected': isSelected && !readonly,
      'is-dragging': isDragging,
      'has-border': !readonly && componentType !== ComponentType.Container,
      'has-container-border': !readonly && componentType === ComponentType.Container,
      'is-flow-item': isFlowItem,
      'is-root-flow-container': isRootFlowContainer,
      'is-readonly': readonly,
    }"
    :style="wrapperStyle"
    :data-component-id="component.id"
    :data-container-flow="isFlowContainer ? 'flow' : undefined"
    :data-theme-decor="isContainer ? containerProps.theme?.headingDecor : undefined"
    @mousedown.stop="onDragStart"
    @click.stop="handleClick"
  >
    <!-- 组件名称标签 + 删除按钮（非预览模式） -->
    <div v-if="!readonly" class="component-toolbar export-hide">
      <span class="component-name-label">{{ component.name }}</span>
      <el-icon class="component-delete-btn" @click.stop="handleDelete">
        <Close />
      </el-icon>
    </div>

    <!-- 右下角尺寸调整手柄（非预览模式） -->
    <div
      v-if="!readonly"
      class="resize-handle export-hide"
      @mousedown.stop="onResizeStart"
    />

    <ContainerComponent
      v-if="componentType === ComponentType.Container"
      :component="containerProps"
      :readonly="readonly"
    >
      <div
        v-if="isFlowContainer"
        ref="flowContentRef"
        class="flow-content"
        :class="{ 'is-narrow-stacked': isNarrowStacked }"
        :style="flowContentStyle"
      >
        <ComponentRenderer
          v-for="child in directChildComponents"
          :key="child.id"
          :component="child"
          :selected-id="selectedId"
          :readonly="readonly"
          :all-components="allComponents"
          :origin="childOrigin"
          :ancestor-ids="[...(ancestorIds ?? []), component.id]"
          :dragging-id="draggingId"
          :table-selection="tableSelection"
          parent-layout-mode="flow"
          :parent-flow-direction="flowDirection"
          @select="forwardSelect"
          @delete="forwardDelete"
          @move="forwardMove"
          @moveBatch="forwardMoveBatch"
          @resize="forwardResize"
          @update="forwardUpdate"
          @selectTableTarget="forwardSelectTableTarget"
          @autoHeight="forwardAutoHeight"
          @dragStart="forwardDragStart"
          @resizeStart="forwardResizeStart"
          @resizeEnd="forwardResizeEnd"
        />
      </div>
      <template v-else>
        <ComponentRenderer
          v-for="child in directChildComponents"
          :key="child.id"
          :component="child"
          :selected-id="selectedId"
          :readonly="readonly"
          :all-components="allComponents"
          :origin="childOrigin"
          :ancestor-ids="[...(ancestorIds ?? []), component.id]"
          :dragging-id="draggingId"
          :table-selection="tableSelection"
          parent-layout-mode="absolute"
          parent-flow-direction="vertical"
          @select="forwardSelect"
          @delete="forwardDelete"
          @move="forwardMove"
          @moveBatch="forwardMoveBatch"
          @resize="forwardResize"
          @update="forwardUpdate"
          @selectTableTarget="forwardSelectTableTarget"
          @autoHeight="forwardAutoHeight"
          @dragStart="forwardDragStart"
          @resizeStart="forwardResizeStart"
          @resizeEnd="forwardResizeEnd"
        />
      </template>
    </ContainerComponent>
    <TextComponent v-else-if="componentType === ComponentType.Text" :component="textProps" :readonly="readonly" />
    <ImageComponent v-else-if="componentType === ComponentType.Image" :component="imageProps" :readonly="readonly" />
    <VideoComponent v-else-if="componentType === ComponentType.Video" :component="videoProps" :readonly="readonly" />
    <TimelineComponent v-else-if="componentType === ComponentType.Timeline" :component="timelineProps" :all-components="allComponents" :readonly="readonly" @autoHeight="handleInnerAutoHeight" />
    <ConnectionLineComponent v-else-if="componentType === ComponentType.ConnectionLine" :component="connectionLineProps" :readonly="readonly" />
    <QRCodeComponent v-else-if="componentType === ComponentType.QRCode" :component="qrCodeProps" :readonly="readonly" />
    <IconAggregationComponent v-else-if="componentType === ComponentType.IconAggregation" :component="iconAggregationProps" :readonly="readonly" @autoHeight="handleInnerAutoHeight" />
    <RichTextComponent
      v-else-if="componentType === ComponentType.RichText"
      :component="richTextProps"
      :readonly="readonly"
      :selected-id="selectedId"
      :all-components="allComponents"
      @update="forwardUpdate"
      @select="forwardSelect"
      @autoHeight="handleRichTextAutoHeight"
    />
    <TableComponent
      v-else-if="componentType === ComponentType.Table"
      :component="tableProps"
      :readonly="readonly"
      :table-selection="selectedId === component.id ? tableSelection : null"
      @update="forwardUpdate"
      @selectTarget="handleTableSelectTarget"
      @autoHeight="handleTableAutoHeight"
    />
    <EventStreamComponent
      v-else-if="componentType === ComponentType.EventStream"
      :component="eventStreamProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <ComparisonBoardComponent
      v-else-if="componentType === ComponentType.ComparisonBoard"
      :component="comparisonBoardProps"
      :readonly="readonly"
      :selected-id="selectedId"
      @autoHeight="handleInnerAutoHeight"
      @select="forwardSelect"
    />
    <SocialPostCardComponent
      v-else-if="componentType === ComponentType.SocialPostCard"
      :component="socialPostCardProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <ChatDialogComponent
      v-else-if="componentType === ComponentType.ChatDialog"
      :component="chatDialogProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <ProfileCardComponent
      v-else-if="componentType === ComponentType.ProfileCard"
      :component="profileCardProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <SectionHeadingComponent
      v-else-if="componentType === ComponentType.SectionHeading"
      :component="sectionHeadingProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <TocComponent
      v-else-if="componentType === ComponentType.Toc"
      :component="tocProps"
      :readonly="readonly"
      :all-components="allComponents"
      @autoHeight="handleInnerAutoHeight"
    />
    <SourceListComponent
      v-else-if="componentType === ComponentType.SourceList"
      :component="sourceListProps"
      :readonly="readonly"
      :all-components="allComponents"
      @autoHeight="handleInnerAutoHeight"
    />
    <NoteListComponent
      v-else-if="componentType === ComponentType.NoteList"
      :component="noteListProps"
      :readonly="readonly"
      :all-components="allComponents"
      @autoHeight="handleInnerAutoHeight"
    />
    <StatGridComponent
      v-else-if="componentType === ComponentType.StatGrid"
      :component="statGridProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <QuoteCardComponent
      v-else-if="componentType === ComponentType.QuoteCard"
      :component="quoteCardProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <ChartComponent
      v-else-if="isChartComponent"
      :component="chartProps"
      :readonly="readonly"
    />
    <QuadrantBubbleChartComponent
      v-else-if="componentType === ComponentType.QuadrantBubbleChart"
      :component="quadrantBubbleChartProps"
      :readonly="readonly"
    />
    <GanttChartComponent
      v-else-if="componentType === ComponentType.GanttChart"
      :component="ganttChartProps"
      :readonly="readonly"
    />
    <SankeyChartComponent
      v-else-if="componentType === ComponentType.SankeyChart"
      :component="sankeyChartProps"
      :readonly="readonly"
    />
    <CodeBlockComponent
      v-else-if="componentType === ComponentType.CodeBlock"
      :component="codeBlockProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <CalloutComponent
      v-else-if="componentType === ComponentType.Callout"
      :component="calloutProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <AccordionComponent
      v-else-if="componentType === ComponentType.Accordion"
      :component="accordionProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <ImageGalleryComponent
      v-else-if="componentType === ComponentType.ImageGallery"
      :component="imageGalleryProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <AudioComponent
      v-else-if="componentType === ComponentType.Audio"
      :component="audioProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
    />
    <CoverComponent
      v-else-if="componentType === ComponentType.Cover"
      :component="coverProps"
      :readonly="readonly"
    />
    <PersonRelationGraph
      v-else-if="componentType === ComponentType.PersonRelationGraph"
      :component="personRelationGraphProps"
      :readonly="readonly"
      @update="forwardUpdate"
    />
    <PersonMultiRelation
      v-else-if="componentType === ComponentType.PersonMultiRelation"
      :component="personMultiRelationProps"
      :readonly="readonly"
      @update="forwardUpdate"
    />
    <OrgRelationGraph
      v-else-if="componentType === ComponentType.OrgRelationGraph"
      :component="orgRelationGraphProps"
      :readonly="readonly"
    />
    <HorizontalHierarchy
      v-else-if="componentType === ComponentType.HorizontalHierarchy"
      :component="horizontalHierarchyProps"
      :readonly="readonly"
    />
    <TreeRelation
      v-else-if="componentType === ComponentType.TreeRelation"
      :component="treeRelationProps"
      :readonly="readonly"
    />
    <HandDrawnRelationGraph
      v-else-if="componentType === ComponentType.HandDrawnRelationGraph"
      :component="handDrawnRelationGraphProps"
      :readonly="readonly"
    />
    <FamilyTree
      v-else-if="componentType === ComponentType.FamilyTree"
      :component="familyTreeProps"
      :readonly="readonly"
    />
    <ProfileGroupGraph
      v-else-if="componentType === ComponentType.ProfileGroupGraph"
      :component="profileGroupGraphProps"
      :readonly="readonly"
    />
    <MindMap
      v-else-if="componentType === ComponentType.MindMap"
      :component="mindMapProps"
      :readonly="readonly"
    />
    <EventOpinionGraph
      v-else-if="componentType === ComponentType.EventOpinionGraph"
      :component="eventOpinionGraphProps"
      :readonly="readonly"
    />
    <MapRelationGraph
      v-else-if="componentType === ComponentType.MapRelationGraph"
      :component="mapRelationGraphProps"
      :readonly="readonly"
      @update="forwardUpdate"
    />

    <!-- 关系图只读态大图入口与弹窗 -->
    <button
      v-if="readonly && isRelationGraphType && (isRelationGraphZoomEnabled)"
      type="button"
      class="relation-zoom-open-btn export-hide relation-no-drag"
      title="放大查看关系图"
      aria-label="放大查看关系图"
      @mousedown.stop
      @click.stop="openRelationZoomDialog"
    >
      ⛶ 大图
    </button>
    <el-dialog
      v-model="relationZoomVisible"
      :title="`${component.name || '关系图'} · 大图查看`"
      width="min(1440px, 94vw)"
      top="3vh"
      append-to-body
      destroy-on-close
      class="relation-zoom-dialog"
    >
      <div
        class="relation-zoom-stage"
        :style="{
          position: 'relative',
          width: `${relationZoomStageSize.width}px`,
          height: `${relationZoomStageSize.height}px`,
          maxWidth: '100%',
          margin: '0 auto',
        }"
      >
        <ComponentRenderer
          v-if="relationZoomComponent"
          :component="relationZoomComponent"
          :readonly="true"
          :all-components="allComponents"
          :origin="{ x: 0, y: 0 }"
        />
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.component-wrapper {
  box-sizing: border-box;
}

.flow-content.is-narrow-stacked > .component-wrapper {
  flex: none !important;
  width: 100% !important;
  max-width: 100% !important;
}

/* 非容器组件默认显示蓝色虚线边框 */
.component-wrapper.has-border {
  outline: 1px dashed #409eff;
  outline-offset: 1px;
}

/* 容器组件默认显示蓝色实线边框 */
.component-wrapper.has-container-border {
  outline: 2px solid #409eff;
  outline-offset: 1px;
}

.component-wrapper:not(.is-readonly):hover {
  outline: 1px dashed #409eff;
  outline-offset: 1px;
}

.component-wrapper.is-selected {
  outline: 2px solid #409eff !important;
  outline-offset: 1px;
}

.component-wrapper.is-dragging {
  opacity: 0.8;
  outline: 2px dashed #409eff !important;
  outline-offset: 2px;
  z-index: 9999 !important;
}

/* 流内重排拖拽时组件实时跟随鼠标位移（不占用布局空间，松手后一次性落位） */
.component-wrapper.is-dragging.is-flow-item {
  transform: translate(var(--flow-drag-dx, 0px), var(--flow-drag-dy, 0px));
  opacity: 0.85;
  box-shadow: 0 8px 24px rgba(31, 42, 68, 0.18);
}

.component-wrapper.is-root-flow-container {
  z-index: auto;
}

.component-toolbar {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  background-color: rgba(255, 255, 255, 0.92);
  border-bottom-left-radius: 4px;
  z-index: 60;
  pointer-events: auto;
}

.component-name-label {
  font-size: 11px;
  color: #909399;
  line-height: 1.4;
  user-select: none;
  cursor: grab;
}

.component-name-label:active {
  cursor: grabbing;
}

.component-delete-btn {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: #909399;
  cursor: pointer;
  line-height: 1;
  transition: color 0.2s;
}

.component-delete-btn:hover {
  color: #f56c6c;
}

.resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 14px;
  height: 14px;
  cursor: nwse-resize;
  z-index: 9999;
}

.resize-handle::before {
  content: '';
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 8px;
  height: 8px;
  border-right: 2px solid #909399;
  border-bottom: 2px solid #909399;
}

.resize-handle:hover::before {
  border-color: #409eff;
}

.relation-zoom-open-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 25;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--article-ink, #1f2937);
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid var(--article-line, #dcdfe6);
  border-radius: 6px;
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 0.2s, border-color 0.2s;
  backdrop-filter: blur(4px);
}

.relation-zoom-open-btn:hover {
  opacity: 1;
  border-color: var(--article-accent, #409eff);
}
</style>

<style>
.relation-zoom-dialog .el-dialog__body {
  padding-top: 8px;
  padding-bottom: 16px;
  overflow: hidden;
}
</style>
