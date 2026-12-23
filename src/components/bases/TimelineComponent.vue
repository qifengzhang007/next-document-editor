<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  DEFAULT_TIMELINE_LOGO_BORDER_RADIUS,
  DEFAULT_TIMELINE_LOGO_HEIGHT,
  DEFAULT_TIMELINE_LOGO_WIDTH,
  DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS,
  DEFAULT_TIMELINE_MEDIA_HEIGHT,
  DEFAULT_TIMELINE_MEDIA_WIDTH,
} from '../../types/article';
import type {
  ComponentProps,
  TimelineMediaPosition,
  TimelineNode,
  TimelineNodeStatus,
  TimelineProps,
} from '../../types/article';
import { getSourceNumberMap } from '../../utils/citations';
import { sortTimelineNodes } from '../../utils/timeline';

const props = defineProps<{
  component: TimelineProps;
  readonly?: boolean;
  allComponents?: ComponentProps[];
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastMeasuredHeight = 0;

/** 组件内排序状态（支持预览态点击切换正倒序，不回写文章内容） */
const localSortOrder = ref<'asc' | 'desc'>(props.component.sortOrder ?? 'asc');
watch(
  () => props.component.sortOrder,
  (value) => {
    localSortOrder.value = value === 'desc' ? 'desc' : 'asc';
  },
);

function toggleSortOrder(): void {
  localSortOrder.value = localSortOrder.value === 'asc' ? 'desc' : 'asc';
}

const orientation = computed(() => props.component.orientation ?? 'vertical');
const isAlternate = computed(() => Boolean(props.component.alternate));
const rawTimePosition = computed(() => props.component.timePosition ?? 'axis-below');
/** 水平方向下 beside-dot / opposite-side 退化为卡片顶部时间，避免绝对定位重叠 */
const timePosition = computed<'axis-below' | 'beside-dot' | 'content-top' | 'opposite-side'>(() => {
  if (orientation.value === 'horizontal') {
    return rawTimePosition.value === 'axis-below' ? 'axis-below' : 'content-top';
  }
  return rawTimePosition.value;
});

type NodePosition = NonNullable<TimelineNode['position']>;

const sortedNodes = computed(() =>
  sortTimelineNodes(props.component.nodes ?? [], localSortOrder.value),
);

const expandedIds = ref<Set<string>>(new Set());
const sourceNumberMap = computed(() => getSourceNumberMap(props.allComponents ?? []));
const isCardMode = computed(() => (props.component.cardMode ?? 'plain') !== 'plain');

function resolveSourceNumber(sourceId: string): number {
  return sourceNumberMap.value.get(sourceId) || 0;
}

function isUncertainStatus(status?: TimelineNodeStatus): boolean {
  return status === 'rumor' || status === 'unverified';
}

function getStatusLabel(status: TimelineNodeStatus): string {
  if (status === 'confirmed') return '已确认';
  if (status === 'rumor') return '传闻';
  return '待核实';
}

function isExpanded(id: string): boolean {
  return expandedIds.value.has(id);
}

function toggleDetail(id: string): void {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedIds.value = next;
}

function getNodePosition(node: TimelineNode, index = 0): NodePosition {
  const pos = node.position;
  if (orientation.value === 'horizontal') {
    if (isAlternate.value) return index % 2 === 0 ? 'bottom' : 'top';
    return pos === 'top' ? 'top' : 'bottom';
  }
  if (isAlternate.value) {
    return index % 2 === 0 ? 'right' : 'left';
  }
  return pos === 'left' ? 'left' : 'right';
}

function getNodeContentAlign(node: TimelineNode): 'left' | 'center' | 'right' {
  return node.contentAlign ?? 'left';
}

function getNodeTitleRowStyle(node: TimelineNode): Record<string, string> {
  const align = getNodeContentAlign(node);
  return {
    justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
  };
}

function isNodeBefore(node: TimelineNode, index = 0): boolean {
  const pos = getNodePosition(node, index);
  return pos === 'left' || pos === 'top';
}

/** 是否启用三列/三行共享轴网格（左右交替，或时间放在对侧） */
const hasMixedSides = computed(() => {
  if (orientation.value === 'vertical' && timePosition.value === 'opposite-side') {
    return true;
  }
  const positions = sortedNodes.value.map((node, index) => getNodePosition(node, index));
  if (orientation.value === 'horizontal') {
    return positions.includes('top') && positions.includes('bottom');
  }
  return positions.includes('left') && positions.includes('right');
});

/** 节点内容卡片样式：支持无边框、胶囊、节点级覆盖 */
function getNodeContentStyle(node: TimelineNode): Record<string, string> {
  const hasCard =
    props.component.cardMode === 'card' ||
    Boolean(node.cardBackgroundColor) ||
    typeof node.cardBackgroundColor === 'string';
  const style: Record<string, string> = {
    textAlign: getNodeContentAlign(node),
  };
  if (hasCard) {
    const borderWidth =
      node.cardBorderWidth ??
      props.component.cardBorderWidth ??
      1;
    const defaultRadius = props.component.cardVariant === 'capsule' ? 24 : 8;
    style.backgroundColor = node.cardBackgroundColor || props.component.cardBackgroundColor || '#ffffff';
    style.border =
      borderWidth > 0
        ? `${borderWidth}px solid ${node.cardBorderColor || props.component.cardBorderColor || '#e4e7ed'}`
        : 'none';
    style.borderRadius = `${Math.max(0, node.cardBorderRadius ?? props.component.cardBorderRadius ?? defaultRadius)}px`;
    style.padding = `${Math.max(0, props.component.cardPadding ?? 12)}px`;
    style.color = node.cardTextColor || props.component.cardTextColor || '';
  }
  return style;
}

function hasCardStyle(node: TimelineNode): boolean {
  return (
    props.component.cardMode === 'card' ||
    Boolean(node.cardBackgroundColor) ||
    typeof node.cardBorderWidth === 'number'
  );
}

function getNodeMediaPosition(node: TimelineNode): TimelineMediaPosition {
  const pos = node.mediaPosition;
  return pos === 'top' || pos === 'left' || pos === 'right' ? pos : 'bottom';
}

function getNodeMediaStyle(node: TimelineNode): Record<string, string> {
  const parsedWidth = parseNumericValue(node.mediaWidth, DEFAULT_TIMELINE_MEDIA_WIDTH);
  const parsedHeight = parseNumericValue(node.mediaHeight, DEFAULT_TIMELINE_MEDIA_HEIGHT);
  const parsedRadius = parseNumericValue(node.mediaBorderRadius, DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS);
  const width = parsedWidth > 0 ? parsedWidth : DEFAULT_TIMELINE_MEDIA_WIDTH;
  const height = parsedHeight > 0 ? parsedHeight : DEFAULT_TIMELINE_MEDIA_HEIGHT;
  return {
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: `${Math.max(0, parsedRadius)}px`,
  };
}

const rootStyle = computed(() => ({
  width: '100%',
  ...(orientation.value === 'horizontal'
    ? { columnGap: `${props.component.nodeGap}px` }
    : { rowGap: `${props.component.nodeGap}px` }),
}));

const horizontalLineStyle = computed(() => {
  const { lineColor, lineWidth, nodeSize, nodeGap, lineStyle } = props.component;
  const dashed = lineStyle === 'dashed';
  return {
    height: dashed ? '0px' : `${lineWidth}px`,
    borderTop: dashed ? `${lineWidth}px dashed ${lineColor}` : undefined,
    backgroundColor: dashed ? 'transparent' : lineColor,
    top: `${nodeSize / 2}px`,
    left: `${nodeSize}px`,
    width: `max(0px, calc(100% + ${nodeGap}px - ${nodeSize}px))`,
  };
});

function getVerticalSegmentStyle(
  position: 'upper' | 'lower',
  visible: boolean,
): Record<string, string | undefined> {
  const { lineColor, lineWidth, nodeGap, lineStyle, continuousLine } = props.component;
  const dashed = lineStyle === 'dashed';
  const style: Record<string, string | undefined> = {
    width: dashed ? '0px' : `${lineWidth}px`,
    borderLeft: dashed ? `${lineWidth}px dashed ${visible ? lineColor : 'transparent'}` : undefined,
    backgroundColor: !dashed && visible ? lineColor : 'transparent',
    ...(position === 'upper'
      ? { marginBottom: '4px' }
      : { marginTop: '8px', marginBottom: `${-nodeGap}px` }),
  };
  // 贯通模式：首尾各向外延伸 28px 轴线
  if (continuousLine) {
    if (position === 'upper' && !visible) {
      style.minHeight = '28px';
      style.backgroundColor = dashed ? 'transparent' : lineColor;
      if (dashed) style.borderLeft = `${lineWidth}px dashed ${lineColor}`;
    }
    if (position === 'lower' && !visible) {
      style.minHeight = '28px';
      style.marginBottom = '0px';
      style.backgroundColor = dashed ? 'transparent' : lineColor;
      if (dashed) style.borderLeft = `${lineWidth}px dashed ${lineColor}`;
    }
  }
  return style;
}

function parseNumericValue(value: unknown, fallback: number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value.replace('%', '').trim());
    return Number.isFinite(num) ? num : fallback;
  }
  return fallback;
}

function getNodeLogoStyle(node: TimelineNode): Record<string, string> {
  const parsedWidth = parseNumericValue(node.imageWidth, DEFAULT_TIMELINE_LOGO_WIDTH);
  const parsedHeight = parseNumericValue(node.imageHeight, DEFAULT_TIMELINE_LOGO_HEIGHT);
  const width = parsedWidth > 0 ? parsedWidth : DEFAULT_TIMELINE_LOGO_WIDTH;
  const height = parsedHeight > 0 ? parsedHeight : DEFAULT_TIMELINE_LOGO_HEIGHT;
  const radius = parseNumericValue(node.imageBorderRadius, DEFAULT_TIMELINE_LOGO_BORDER_RADIUS);
  return {
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: `${Math.max(0, Math.min(100, radius))}%`,
  };
}

function resolveNodeColor(node?: TimelineNode): string {
  return node?.nodeColor || props.component.nodeColor || '#409EFF';
}

function getDotStyle(node?: TimelineNode): Record<string, string> {
  const { nodeShape, nodeSize } = props.component;
  const color = resolveNodeColor(node);
  const base: Record<string, string> = {
    width: `${nodeSize}px`,
    height: `${nodeSize}px`,
    borderRadius: getDotBorderRadius(nodeShape),
  };
  if (nodeShape === 'hollowCircle') {
    const ringWidth = Math.max(2, Math.round(nodeSize / 10));
    return {
      ...base,
      backgroundColor: 'transparent',
      border: `${ringWidth}px solid ${color}`,
    };
  }
  if (nodeShape === 'raindrop' || nodeShape === 'clock' || nodeShape === 'arrow') {
    return { ...base, backgroundColor: 'transparent', boxShadow: 'none' };
  }
  return { ...base, backgroundColor: color };
}

function getRaindropStyle(node?: TimelineNode): Record<string, string> {
  const size = Math.max(0, props.component.nodeSize * 0.72);
  return {
    width: `${size}px`,
    height: `${size}px`,
    backgroundColor: resolveNodeColor(node),
  };
}

/** 对侧时间块的文字对齐：在轴左侧靠右（贴近轴），在轴右侧靠左 */
function getOppositeTimeStyle(before: boolean): Record<string, string> {
  return {
    textAlign: before ? 'right' : 'left',
    justifyContent: before ? 'flex-end' : 'flex-start',
  };
}

function getTickStyle(before: boolean): Record<string, string> {
  const len = Math.max(4, props.component.connectorTickLength ?? 12);
  const { lineColor, lineWidth, nodeSize } = props.component;
  return {
    width: `${len}px`,
    height: `${Math.max(1, lineWidth)}px`,
    backgroundColor: lineColor,
    top: `${nodeSize / 2 - Math.max(1, lineWidth) / 2}px`,
    ...(before
      ? { right: '100%', marginRight: '4px' }
      : { left: '100%', marginLeft: '4px' }),
  };
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
  const height = Math.ceil(root.getBoundingClientRect().height);
  if (height > 0 && height !== lastMeasuredHeight) {
    lastMeasuredHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  measureHeight();
  if (rootRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureHeight());
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div ref="rootRef" class="timeline-root">
    <header
      v-if="component.headerTitle || component.headerSubtitle || component.showSortToggle"
      class="timeline-header"
    >
      <div class="timeline-header-text">
        <div v-if="component.headerTitle" class="timeline-header-title">{{ component.headerTitle }}</div>
        <div v-if="component.headerSubtitle" class="timeline-header-subtitle">{{ component.headerSubtitle }}</div>
      </div>
      <button
        v-if="component.showSortToggle"
        type="button"
        class="timeline-sort-btn"
        @mousedown.stop
        @click.stop="toggleSortOrder"
      >
        ⇅ {{ localSortOrder === 'asc' ? '时间正序' : '时间倒序' }}
      </button>
    </header>

    <div
      class="timeline-component"
      :class="[
        orientation === 'horizontal' ? 'is-horizontal' : 'is-vertical',
        { 'has-mixed-sides': hasMixedSides },
      ]"
      :style="rootStyle"
    >
      <div v-if="sortedNodes.length === 0" class="timeline-empty">
        请添加时间节点
      </div>

      <div
        v-for="(node, index) in sortedNodes"
        :key="node.id"
        class="timeline-node"
        :class="[isNodeBefore(node, index) ? 'node-before' : 'node-after', `tp-${timePosition}`]"
      >
        <!-- 对侧时间：轴左侧 -->
        <div
          v-if="orientation === 'vertical' && timePosition === 'opposite-side' && isNodeBefore(node, index)"
          class="timeline-opposite-time"
          :style="getOppositeTimeStyle(true)"
        >
          <span class="timeline-time" :style="{ color: node.timeColor || undefined }">{{ node.time }}</span>
          <span
            v-if="node.badge"
            class="timeline-badge"
            :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
          >{{ node.badge }}</span>
        </div>

        <div class="timeline-axis">
          <div
            v-if="orientation === 'vertical'"
            class="timeline-v-segment"
            :style="getVerticalSegmentStyle('upper', index > 0)"
          />
          <div class="timeline-dot-wrap">
            <div
              class="timeline-dot"
              :class="{
                'is-diamond': component.nodeShape === 'diamond',
                'is-hollow-circle': component.nodeShape === 'hollowCircle',
              }"
              :style="getDotStyle(node)"
            >
              <svg
                v-if="component.nodeShape === 'clock'"
                class="dot-clock"
                viewBox="0 0 24 24"
                fill="none"
                :stroke="resolveNodeColor(node)"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M12.1 2.7c5 .1 9.2 4.2 9.1 9.2-.1 5-4.2 9.1-9.2 9.1-5 0-9.1-4.1-9.1-9.2 0-4.9 4.2-9 9.2-9.1Z" />
                <path d="M12 7v5.4l3.4 2.1" />
              </svg>
              <span
                v-else-if="component.nodeShape === 'raindrop'"
                class="dot-raindrop"
                :style="getRaindropStyle(node)"
              />
              <span
                v-else-if="component.nodeShape === 'arrow'"
                class="dot-arrow"
                :style="{ backgroundColor: resolveNodeColor(node) }"
              />
              <span
                v-else-if="component.nodeShape === 'hollowCircle'"
                class="dot-hollow-center"
                :style="{ backgroundColor: resolveNodeColor(node) }"
              />
            </div>
            <!-- 短引线 -->
            <span
              v-if="component.showConnectorTick"
              class="timeline-tick"
              :style="getTickStyle(isNodeBefore(node, index))"
            />
            <!-- 贴圆点外侧时间（放在圆点外侧，与圆点垂直居中对齐） -->
            <div
              v-if="timePosition === 'beside-dot'"
              class="timeline-time-beside"
            >
              <span class="timeline-time" :style="{ color: node.timeColor || undefined }">{{ node.time }}</span>
              <span
                v-if="node.badge"
                class="timeline-badge"
                :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
              >{{ node.badge }}</span>
            </div>
          </div>

          <!-- 圆点下方时间（兼容旧版默认） -->
          <div v-if="timePosition === 'axis-below'" class="timeline-time-row">
            <span class="timeline-time" :style="{ color: node.timeColor || undefined }">{{ node.time }}</span>
            <span
              v-if="node.badge"
              class="timeline-badge"
              :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
            >{{ node.badge }}</span>
          </div>

          <div
            v-if="orientation === 'vertical'"
            class="timeline-v-segment"
            :style="getVerticalSegmentStyle('lower', index < sortedNodes.length - 1)"
          />
          <div
            v-else-if="index < sortedNodes.length - 1"
            class="timeline-line"
            :style="horizontalLineStyle"
          />
        </div>

        <!-- 对侧时间：轴右侧（当前内容在左时） -->
        <div
          v-if="orientation === 'vertical' && timePosition === 'opposite-side' && !isNodeBefore(node, index)"
          class="timeline-opposite-time is-right"
          :style="getOppositeTimeStyle(false)"
        >
          <span class="timeline-time" :style="{ color: node.timeColor || undefined }">{{ node.time }}</span>
          <span
            v-if="node.badge"
            class="timeline-badge"
            :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
          >{{ node.badge }}</span>
        </div>

        <div
          class="timeline-node-content"
          :class="{
            'has-card': hasCardStyle(node),
            'is-uncertain': isUncertainStatus(node.status),
            'is-card-mode': isCardMode,
            'is-plain-mode': !isCardMode,
          }"
          :style="getNodeContentStyle(node)"
        >
          <!-- 卡片顶部时间 -->
          <div v-if="timePosition === 'content-top'" class="timeline-content-time-row">
            <span class="timeline-time" :style="{ color: node.timeColor || undefined }">{{ node.time }}</span>
            <span
              v-if="node.badge"
              class="timeline-badge"
              :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
            >{{ node.badge }}</span>
          </div>

          <img
            v-if="node.mediaUrl && getNodeMediaPosition(node) === 'top'"
            class="timeline-content-media is-top"
            :src="node.mediaUrl"
            :alt="node.title"
            :style="getNodeMediaStyle(node)"
            draggable="false"
          />
          <div
            class="timeline-content-main"
            :class="{
              'has-side-media':
                Boolean(node.mediaUrl) &&
                (getNodeMediaPosition(node) === 'left' || getNodeMediaPosition(node) === 'right'),
            }"
          >
            <img
              v-if="node.mediaUrl && getNodeMediaPosition(node) === 'left'"
              class="timeline-content-media is-left"
              :src="node.mediaUrl"
              :alt="node.title"
              :style="getNodeMediaStyle(node)"
              draggable="false"
            />
            <div class="timeline-text-block">
              <div class="timeline-title-row" :style="getNodeTitleRowStyle(node)">
                <img
                  v-if="node.imageUrl"
                  :src="node.imageUrl"
                  class="timeline-title-logo"
                  :style="getNodeLogoStyle(node)"
                  :alt="node.title"
                />
                <span
                  class="timeline-title"
                  :style="{
                    color: node.titleColor || node.cardTextColor || component.cardTextColor || undefined,
                    fontSize: component.titleFontSize ? `${component.titleFontSize}px` : undefined,
                    fontWeight: component.titleFontWeight ?? undefined,
                  }"
                >{{ node.title }}</span>
                <span
                  v-if="node.sourceId"
                  class="timeline-source-cite rich-text-cite"
                  :data-cite-id="node.sourceId"
                  :class="{ 'is-dangling': !resolveSourceNumber(node.sourceId) }"
                  @mousedown.stop
                >{{ resolveSourceNumber(node.sourceId) ? '[' + resolveSourceNumber(node.sourceId) + ']' : '[!]' }}</span>
                <span
                  v-if="component.showStatusLabel !== false && node.status"
                  class="timeline-status-label"
                  :class="`is-${node.status}`"
                >{{ getStatusLabel(node.status) }}</span>
              </div>
              <div
                v-if="node.description"
                class="timeline-desc"
                :style="{
                  color: node.descriptionColor || undefined,
                  fontSize: component.descFontSize ? `${component.descFontSize}px` : undefined,
                }"
              >{{ node.description }}</div>
              <button
                v-if="component.expandable !== false && node.detail?.trim()"
                type="button"
                class="tl-detail-toggle export-hide rich-text-no-drag"
                @mousedown.stop
                @click.stop="toggleDetail(node.id)"
              >{{ isExpanded(node.id) ? '收起详情' : '详情' }}</button>
              <div
                v-if="node.detail?.trim()"
                class="tl-detail"
                :class="{ 'is-collapsed': !isExpanded(node.id) }"
              >{{ node.detail }}</div>
            </div>
            <img
              v-if="node.mediaUrl && getNodeMediaPosition(node) === 'right'"
              class="timeline-content-media is-right"
              :src="node.mediaUrl"
              :alt="node.title"
              :style="getNodeMediaStyle(node)"
              draggable="false"
            />
          </div>
          <img
            v-if="node.mediaUrl && getNodeMediaPosition(node) === 'bottom'"
            class="timeline-content-media is-bottom"
            :src="node.mediaUrl"
            :alt="node.title"
            :style="getNodeMediaStyle(node)"
            draggable="false"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
function getDotBorderRadius(shape: string): string {
  switch (shape) {
    case 'circle':
    case 'hollowCircle':
    case 'clock':
    case 'raindrop':
      return '50%';
    case 'diamond':
    case 'square':
      return '4px';
    default:
      return '0';
  }
}
</script>

<style scoped>
.timeline-root {
  width: 100%;
  box-sizing: border-box;
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.timeline-header-title {
  color: #1f2937;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.3;
}

.timeline-header-subtitle {
  margin-top: 4px;
  color: #909399;
  font-size: 13px;
}

.timeline-sort-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  background: #ecf5ff;
  border: 1px solid #d9ecff;
  border-radius: 14px;
}

.timeline-component {
  display: flex;
  box-sizing: border-box;
}

.timeline-component.is-vertical {
  flex-direction: column;
}

.timeline-component.is-horizontal {
  flex-direction: row;
  align-items: stretch;
}

.timeline-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 120px;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 14px;
}

.timeline-node {
  position: relative;
  display: flex;
  min-width: 0;
}

.is-vertical .timeline-node {
  flex-direction: row;
  gap: 16px;
}

.is-vertical .timeline-node.node-before {
  flex-direction: row-reverse;
}

/* 垂直三列共享轴网格 */
.is-vertical.has-mixed-sides .timeline-node {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: stretch;
  gap: 16px;
}

.is-vertical.has-mixed-sides .timeline-axis {
  grid-column: 2;
  grid-row: 1;
}

.is-vertical.has-mixed-sides .timeline-node-content {
  grid-row: 1;
  flex: none;
}

.is-vertical.has-mixed-sides .timeline-node.node-after .timeline-node-content {
  grid-column: 3;
}

.is-vertical.has-mixed-sides .timeline-node.node-before .timeline-node-content {
  grid-column: 1;
}

/* 对侧时间模式：左列/右列放时间，对侧留空占位 */
.is-vertical .timeline-node.tp-opposite-side .timeline-opposite-time {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: start;
  padding-top: 2px;
}

.is-vertical .timeline-node.tp-opposite-side.node-before .timeline-opposite-time {
  grid-column: 3;
}

/* 水平布局 */
.is-horizontal .timeline-node {
  flex: 1 1 0;
  flex-direction: column;
}

.is-horizontal .timeline-node.node-before {
  flex-direction: column-reverse;
}

.is-horizontal.has-mixed-sides .timeline-node {
  display: grid;
  grid-template-rows: 1fr auto 1fr;
}

.is-horizontal.has-mixed-sides .timeline-axis {
  grid-row: 2;
}

.is-horizontal.has-mixed-sides .timeline-node.node-before .timeline-node-content {
  grid-row: 1;
  align-self: end;
  padding-top: 0;
  padding-bottom: 8px;
}

.is-horizontal.has-mixed-sides .timeline-node.node-after .timeline-node-content {
  grid-row: 3;
  align-self: start;
}

.timeline-axis {
  position: relative;
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
}

.is-vertical .timeline-axis {
  align-items: center;
  align-self: stretch;
  min-width: 32px;
}

.timeline-dot-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.timeline-tick {
  position: absolute;
  border-radius: 2px;
}

.timeline-v-segment {
  flex: 1 1 0;
  min-height: 8px;
  border-radius: 2px;
}

.is-horizontal .timeline-axis {
  align-items: flex-start;
  width: 100%;
}

.timeline-dot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;
  color: #fff;
  font-size: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.timeline-dot.is-diamond {
  transform: rotate(45deg);
}

.timeline-dot.is-hollow-circle {
  box-shadow: none;
}

.dot-hollow-center {
  width: 40%;
  height: 40%;
  border-radius: 50%;
}

.dot-clock {
  display: block;
  width: 74%;
  height: 74%;
}

.dot-raindrop {
  display: block;
  border-radius: 0 50% 50% 50%;
  transform: rotate(45deg);
}

.dot-arrow {
  display: block;
  width: 86%;
  height: 86%;
  clip-path: polygon(0 0, 100% 50%, 0 100%, 24% 50%);
}

.is-horizontal .timeline-line {
  position: absolute;
  border-radius: 2px;
  transform: translateY(-50%);
}

.timeline-node-content {
  flex: 1;
  min-width: 0;
  padding-bottom: 8px;
}

.is-horizontal .timeline-node-content {
  padding-top: 8px;
}

.timeline-time-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 100%;
  margin-top: 5px;
}

.timeline-content-time-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.timeline-node-content .timeline-content-time-row .timeline-time {
  text-align: left;
  font-weight: 700;
  color: #303133;
}

.timeline-time-beside {
  position: absolute;
  right: calc(100% + 10px);
  top: 50%;
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  transform: translateY(-50%);
}

.timeline-node.node-before .timeline-time-beside {
  right: auto;
  left: calc(100% + 10px);
}

.timeline-time {
  font-size: 12px;
  line-height: 1.4;
  color: #909399;
  white-space: nowrap;
}

.timeline-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border-radius: 9px;
  box-sizing: border-box;
}

.timeline-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 4px;
}

.timeline-title-logo {
  display: block;
  flex-shrink: 0;
  object-fit: contain;
}

.timeline-title {
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  line-height: 1.45;
}

.timeline-desc {
  margin-bottom: 8px;
  font-size: 14px;
  color: #606266;
  line-height: 1.6;
  white-space: pre-line;
}

.timeline-source-cite {
  flex-shrink: 0;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.timeline-source-cite.is-dangling {
  color: var(--article-danger, #dc2626);
}

.timeline-status-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: 20px;
  padding: 0 6px;
  font-size: 11px;
  line-height: 1;
  border: 1px solid currentColor;
  border-radius: 10px;
  box-sizing: border-box;
}

.timeline-status-label.is-confirmed {
  color: var(--article-success, #15803d);
  background-color: rgba(21, 128, 61, 0.08);
}

.timeline-status-label.is-rumor {
  color: var(--article-warning, #b45309);
  background-color: rgba(180, 83, 9, 0.08);
}

.timeline-status-label.is-unverified {
  color: var(--article-muted, #6b7280);
  background-color: rgba(107, 114, 128, 0.08);
}

.timeline-node-content.is-uncertain.is-card-mode {
  border-style: dashed !important;
}

.timeline-node-content.is-uncertain.is-plain-mode {
  padding: 6px 10px;
  border: 1px dashed var(--article-warning, #b45309);
  border-radius: 8px;
}

.tl-detail-toggle {
  display: block;
  margin-bottom: 6px;
  padding: 0;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  line-height: 1.5;
  background: transparent;
  border: none;
  cursor: pointer;
}

.tl-detail {
  margin-top: 6px;
  margin-bottom: 6px;
  padding: 8px 10px;
  color: var(--article-ink, #4b5563);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-line;
  word-break: break-word;
  background-color: rgba(127, 127, 127, 0.06);
  border-left: 2px solid var(--article-accent, #2f6bff);
  border-radius: 4px;
}

.tl-detail.is-collapsed {
  display: none;
}

.timeline-node-content.has-card {
  box-sizing: border-box;
}

.timeline-node-content.has-card .timeline-desc:last-child,
.timeline-node-content.has-card .tl-detail-toggle:last-child,
.timeline-node-content.has-card .tl-detail:last-child {
  margin-bottom: 0;
}

.timeline-content-main {
  min-width: 0;
}

.timeline-content-main.has-side-media {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.timeline-text-block {
  flex: 1;
  min-width: 0;
}

.timeline-content-media {
  display: block;
  flex-shrink: 0;
  max-width: 100%;
  object-fit: cover;
}

.timeline-content-media.is-top {
  margin-bottom: 8px;
}

.timeline-content-media.is-bottom {
  margin-top: 8px;
}
</style>
