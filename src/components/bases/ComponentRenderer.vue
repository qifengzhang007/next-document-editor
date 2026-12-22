<script setup lang="ts">
import { computed, ref } from 'vue';
import { Close } from '@element-plus/icons-vue';
import { ElMessageBox } from 'element-plus';
import type {
  ComponentProps,
  ComparisonBoardProps,
  ConnectionLineProps,
  ContainerProps,
  EventOpinionGraphProps,
  EventStreamProps,
  FamilyTreeProps,
  HandDrawnRelationGraphProps,
  HorizontalHierarchyProps,
  MindMapProps,
  ProfileGroupGraphProps,
  IconAggregationProps,
  ImageProps,
  OrgRelationGraphProps,
  PersonMultiRelationProps,
  PersonRelationGraphProps,
  QRCodeProps,
  RichTextProps,
  SocialPostCardProps,
  TableProps,
  TableSelection,
  TextProps,
  TimelineProps,
  TreeRelationProps,
  VideoProps,
} from '../../types/article';
import { ComponentType } from '../../types/article';
import {
  getContainedComponents,
  getContainerEffectiveHeight,
  getDirectContainerChildren,
} from '../../utils/layout';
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
import EventStreamComponent from './EventStreamComponent.vue';
import ComparisonBoardComponent from './ComparisonBoardComponent.vue';
import SocialPostCardComponent from './SocialPostCardComponent.vue';

const props = defineProps<{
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
}>();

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

/** 组件外壳 DOM 引用（用于自适应高度组件缩放时读取实际渲染高度） */
const wrapperRef = ref<HTMLElement | null>(null);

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
const eventStreamProps = computed(() => props.component as EventStreamProps);
const comparisonBoardProps = computed(() => props.component as ComparisonBoardProps);
const socialPostCardProps = computed(() => props.component as SocialPostCardProps);
const eventOpinionGraphProps = computed(() => props.component as EventOpinionGraphProps);

/** 当前组件是否选中 */
const isSelected = computed(() => props.selectedId === props.component.id);

/** 页面容器背景图片样式（设置了背景图时生效，按缩放模式映射为 CSS background 属性） */
const containerBackgroundStyle = computed<Record<string, string>>(() => {
  if (componentType.value !== ComponentType.Container) {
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

/** 当前渲染原点（画布绝对坐标），顶层组件为 (0, 0) */
const originX = computed(() => props.origin?.x ?? 0);
const originY = computed(() => props.origin?.y ?? 0);

/** 组件实际渲染高度：容器按高度/最小高度/自动扩展高度计算 */
const renderHeight = computed(() => {
  if (componentType.value === ComponentType.Container) {
    return getContainerEffectiveHeight(containerProps.value);
  }
  return props.component.height;
});

/** 检测位于当前组件边界范围内的子组件（用于拖拽同步移动、删除确认） */
const childComponents = computed(() =>
  getContainedComponents(props.component, props.allComponents ?? []),
);

/** 容器的直接子组件（用于嵌套渲染） */
const directChildComponents = computed(() => {
  if (componentType.value !== ComponentType.Container || !props.allComponents) {
    return [];
  }
  const ancestors = props.ancestorIds ?? [];
  return getDirectContainerChildren(containerProps.value, props.allComponents).filter(
    (child) => !ancestors.includes(child.id),
  );
});

/** 容器内部坐标原点（画布绝对坐标），子组件据此换算相对定位 */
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

function handleClick(): void {
  if (!props.readonly) {
    emit('select', props.component.id);
  }
}

/**
 * 开始拖拽移动组件：
 * 仅通知编辑器拖拽起点，后续 mousemove / mouseup 由编辑器统一监听并更新位置，
 * 避免拖动过程中组件跨容器切换渲染归属（实例销毁重建）导致拖拽中断。
 */
function onDragStart(event: MouseEvent): void {
  if (props.readonly) return;
  const target = event.target as HTMLElement | null;
  // 点击删除按钮、富文本或关系图内部交互区时，不触发拖拽；组件名称标签栏可拖动
  if (
    target?.closest('.component-delete-btn') ||
    target?.closest('.rich-text-no-drag') ||
    target?.closest('.relation-no-drag')
  ) {
    return;
  }

  emit('dragStart', props.component.id, event.clientX, event.clientY);
  event.preventDefault();
  event.stopPropagation();
}

/** 开始拖拽调整尺寸 */
function onResizeStart(event: MouseEvent): void {
  if (props.readonly) return;
  isResizing.value = true;
  resizeStartX.value = event.clientX;
  resizeStartY.value = event.clientY;
  // height/width 为 0 表示自适应，缩放起点应以当前实际渲染尺寸为准，避免从 0 开始导致高度骤减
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

/** 拖拽调整尺寸中 */
function onResizeMove(event: MouseEvent): void {
  if (!isResizing.value) return;
  const dx = event.clientX - resizeStartX.value;
  const dy = event.clientY - resizeStartY.value;
  const newWidth = Math.max(20, resizeStartWidth.value + dx);
  const newHeight = Math.max(20, resizeStartHeight.value + dy);
  emit('resize', props.component.id, newWidth, newHeight);
}

/** 结束拖拽调整尺寸 */
function onResizeEnd(): void {
  isResizing.value = false;
  document.removeEventListener('mousemove', onResizeMove);
  document.removeEventListener('mouseup', onResizeEnd);
  emit('resizeEnd');
}

/** 向父级转发嵌套子组件的事件 */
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

/** 通用内部组件自动高度回写 */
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
      return; // 用户取消
    }
    const childIds = children.map((c) => c.id);
    emit('delete', props.component.id);
    for (const childId of childIds) {
      emit('delete', childId);
    }
  } else {
    emit('delete', props.component.id);
  }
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
    }"
    :style="{
      position: 'absolute',
      left: `${component.x - originX}px`,
      top: `${component.y - originY}px`,
      width: component.width > 0 ? `${component.width}px` : 'auto',
      height: renderHeight > 0 ? `${renderHeight}px` : 'auto',
      margin: `${component.margin.top}px ${component.margin.right}px ${component.margin.bottom}px ${component.margin.left}px`,
      padding: `${component.padding.top}px ${component.padding.right}px ${component.padding.bottom}px ${component.padding.left}px`,
      border: `${component.borderWidth}px ${component.borderStyle} ${component.borderColor}`,
      borderRadius: component.boxBorderRadius ? `${component.boxBorderRadius}px` : undefined,
      boxShadow: component.boxShadow || undefined,
      backgroundColor: component.backgroundColor !== 'transparent' ? component.backgroundColor : undefined,
      ...containerBackgroundStyle,
      zIndex: component.zIndex,
      boxSizing: 'border-box',
      cursor: readonly ? 'default' : 'move',
    }"
    @mousedown.stop="onDragStart"
    @click.stop="handleClick"
  >
    <!-- 组件名称标签 + 删除按钮（非预览模式） -->
    <div v-if="!readonly" class="component-toolbar">
      <span class="component-name-label">{{ component.name }}</span>
      <el-icon class="component-delete-btn" @click.stop="handleDelete">
        <Close />
      </el-icon>
    </div>

    <!-- 右下角尺寸调整手柄（非预览模式） -->
    <div
      v-if="!readonly"
      class="resize-handle"
      @mousedown.stop="onResizeStart"
    />

    <ContainerComponent
      v-if="componentType === ComponentType.Container"
      :component="containerProps"
      :readonly="readonly"
    >
      <ComponentRenderer
        v-for="child in directChildComponents"
        :key="child.id"
        :component="child"
        :selected-id="selectedId"
        :readonly="readonly"
        :all-components="allComponents"
        :origin="containerInnerOrigin"
        :ancestor-ids="[...(ancestorIds ?? []), component.id]"
        :dragging-id="draggingId"
        :table-selection="tableSelection"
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
    </ContainerComponent>
    <TextComponent v-else-if="componentType === ComponentType.Text" :component="textProps" :readonly="readonly" />
    <ImageComponent v-else-if="componentType === ComponentType.Image" :component="imageProps" :readonly="readonly" />
    <VideoComponent v-else-if="componentType === ComponentType.Video" :component="videoProps" :readonly="readonly" />
    <TimelineComponent v-else-if="componentType === ComponentType.Timeline" :component="timelineProps" :readonly="readonly" @autoHeight="handleInnerAutoHeight" />
    <ConnectionLineComponent v-else-if="componentType === ComponentType.ConnectionLine" :component="connectionLineProps" :readonly="readonly" />
    <QRCodeComponent v-else-if="componentType === ComponentType.QRCode" :component="qrCodeProps" :readonly="readonly" />
    <IconAggregationComponent v-else-if="componentType === ComponentType.IconAggregation" :component="iconAggregationProps" :readonly="readonly" />
    <RichTextComponent
      v-else-if="componentType === ComponentType.RichText"
      :component="richTextProps"
      :readonly="readonly"
      :selected-id="selectedId"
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
      @autoHeight="handleInnerAutoHeight"
    />
    <SocialPostCardComponent
      v-else-if="componentType === ComponentType.SocialPostCard"
      :component="socialPostCardProps"
      :readonly="readonly"
      @autoHeight="handleInnerAutoHeight"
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
  </div>
</template>

<style scoped>
.component-wrapper {
  box-sizing: border-box;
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

.component-wrapper:not(.readonly):hover {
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

.component-toolbar {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  background-color: rgba(255, 255, 255, 0.9);
  border-bottom-left-radius: 4px;
  z-index: 9999;
  pointer-events: auto;
}

.component-name-label {
  font-size: 11px;
  color: #909399;
  line-height: 1;
  user-select: none;
}

.component-delete-btn {
  font-size: 14px;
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
</style>
