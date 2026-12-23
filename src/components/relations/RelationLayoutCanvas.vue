<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { Minus, Plus, RefreshRight } from '@element-plus/icons-vue';
import type { RelationLayoutLine, RelationLayoutResult } from '../../utils/relationLayouts';
import { withColorAlpha } from '../../utils/relationGraph';
import RelationNodeView from './RelationNodeView.vue';

const props = defineProps<{
  layout: RelationLayoutResult;
  /** 组件宽度（px），用于计算适配缩放 */
  boxWidth?: number;
  /** 组件高度（px），用于计算适配缩放 */
  boxHeight?: number;
  /** 是否自动缩放适配组件尺寸 */
  fitToBox?: boolean;
  /** 唯一前缀（用于 SVG marker id 避免多实例冲突） */
  markerPrefix: string;
  /** 连线标签颜色 */
  labelColor?: string;
  /** 是否显示缩放控件（默认 true） */
  showControls?: boolean;
  /** 自适应缩放上限倍数（默认 1，只缩不放；不影响手动放大） */
  maxFitScale?: number;
  /** 是否为只读预览态 */
  readonly?: boolean;
  /** 画布无障碍说明标签 */
  ariaLabel?: string;
}>();

const CANVAS_PADDING = 8;
const ZOOM_STEP = 1.2;
const MIN_USER_ZOOM = 0.2;
const MAX_USER_ZOOM = 5;

const rootRef = ref<HTMLElement | null>(null);
const userZoom = ref(1);
const panOffset = ref({ x: 0, y: 0 });
const isPanning = ref(false);
let panStart = { x: 0, y: 0, ox: 0, oy: 0 };

function startPan(event: MouseEvent): void {
  if (event.button !== 0) return;
  rootRef.value?.focus({ preventScroll: true });
  isPanning.value = true;
  panStart = {
    x: event.clientX,
    y: event.clientY,
    ox: panOffset.value.x,
    oy: panOffset.value.y,
  };
  window.addEventListener('mousemove', movePan);
  window.addEventListener('mouseup', endPan);
  event.preventDefault();
}

function movePan(event: MouseEvent): void {
  if (!isPanning.value) return;
  panOffset.value = {
    x: panStart.ox + (event.clientX - panStart.x),
    y: panStart.oy + (event.clientY - panStart.y),
  };
}

function endPan(): void {
  isPanning.value = false;
  window.removeEventListener('mousemove', movePan);
  window.removeEventListener('mouseup', endPan);
}

onBeforeUnmount(() => {
  endPan();
});

const availableWidth = computed(() => {
  const box = props.boxWidth && props.boxWidth > 0 ? props.boxWidth : 0;
  if (box > 0) {
    return Math.max(20, box - CANVAS_PADDING * 2);
  }
  return props.layout.width || 1;
});

const availableHeight = computed(() => {
  const box = props.boxHeight && props.boxHeight > 0 ? props.boxHeight : 0;
  if (box > 0) {
    return Math.max(20, box - CANVAS_PADDING * 2);
  }
  return props.layout.height || 1;
});

const fitScaleCap = computed(() =>
  props.maxFitScale && props.maxFitScale > 0 ? props.maxFitScale : 1,
);

const baseScale = computed(() => {
  if (props.fitToBox === false) {
    return 1;
  }
  const cap = fitScaleCap.value;
  const width =
    props.layout.width > 0 ? Math.min(cap, availableWidth.value / props.layout.width) : cap;
  const height =
    props.boxHeight && props.boxHeight > 0 && props.layout.height > 0
      ? Math.min(cap, availableHeight.value / props.layout.height)
      : cap;
  return Math.max(0.15, Math.min(width, height));
});

const scale = computed(() => baseScale.value * userZoom.value);

function updateUserZoom(nextValue: number): void {
  const clamped = Math.min(MAX_USER_ZOOM, Math.max(MIN_USER_ZOOM, nextValue));
  userZoom.value = Math.round(clamped * 1000) / 1000;
}

function zoomIn(): void {
  updateUserZoom(userZoom.value * ZOOM_STEP);
}

function zoomOut(): void {
  updateUserZoom(userZoom.value / ZOOM_STEP);
}

function resetView(): void {
  userZoom.value = 1;
  panOffset.value = { x: 0, y: 0 };
}

const KEY_PAN_STEP = 40;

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
      panOffset.value = { x: panOffset.value.x, y: panOffset.value.y + KEY_PAN_STEP };
      break;
    case 'ArrowDown':
      event.preventDefault();
      panOffset.value = { x: panOffset.value.x, y: panOffset.value.y - KEY_PAN_STEP };
      break;
    case 'ArrowLeft':
      event.preventDefault();
      panOffset.value = { x: panOffset.value.x + KEY_PAN_STEP, y: panOffset.value.y };
      break;
    case 'ArrowRight':
      event.preventDefault();
      panOffset.value = { x: panOffset.value.x - KEY_PAN_STEP, y: panOffset.value.y };
      break;
    case '+':
    case '=':
      event.preventDefault();
      zoomIn();
      break;
    case '-':
    case '_':
      event.preventDefault();
      zoomOut();
      break;
    case '0':
      event.preventDefault();
      resetView();
      break;
    default:
      break;
  }
}

const stageWidth = computed(() => props.layout.width * scale.value);
const stageHeight = computed(() => props.layout.height * scale.value);

const markerSafePrefix = computed(() =>
  props.markerPrefix.replace(/[^a-zA-Z0-9_-]/g, ''),
);

function markerId(lineId: string, kind: 'start' | 'end'): string {
  return `arrow_${kind}_${markerSafePrefix.value}_${lineId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

const markerDefs = computed(() => {
  const defs: Array<{ id: string; color: string; side: 'start' | 'end' }> = [];
  for (const line of props.layout.lines) {
    const color = line.color || '#8a93a8';
    if (line.endArrow) {
      defs.push({ id: markerId(line.id, 'end'), color, side: 'end' });
    }
    if (line.startArrow) {
      defs.push({ id: markerId(line.id, 'start'), color, side: 'start' });
    }
  }
  return defs;
});

function strokeDasharray(line: RelationLayoutLine): string | undefined {
  return line.dashed ? '6 5' : undefined;
}

function endMarkerUrl(line: RelationLayoutLine): string | undefined {
  return line.endArrow && line.d ? `url(#${markerId(line.id, 'end')})` : undefined;
}

function startMarkerUrl(line: RelationLayoutLine): string | undefined {
  return line.startArrow && line.d ? `url(#${markerId(line.id, 'start')})` : undefined;
}

/** 解析路径首段角度，用于标签随线旋转 */
function labelAngle(line: RelationLayoutLine): number {
  if (!line.labelRotate || !line.d) return 0;
  const nums = line.d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (nums.length < 4) return 0;
  let deg = (Math.atan2(nums[3] - nums[1], nums[2] - nums[0]) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg < -90) deg += 180;
  return Math.round(deg);
}
</script>

<template>
  <div
    ref="rootRef"
    class="relation-layout-canvas relation-no-drag"
    :class="{ 'is-panning': isPanning, 'is-readonly': readonly }"
    role="application"
    :aria-label="ariaLabel || '关系图布局画布'"
    tabindex="0"
    @mousedown="startPan"
    @keydown="handleKeydown"
  >
    <div
      class="layout-stage"
      :style="{
        width: `${stageWidth}px`,
        height: `${stageHeight}px`,
        transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
      }"
    >
      <div
        class="layout-content"
        :style="{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `scale(${scale})`,
        }"
      >
        <!-- 分组面板（人物分组档案图） -->
        <div
          v-for="panel in layout.panels"
          :key="panel.id"
          class="layout-panel"
          :class="{ 'is-ribbon-panel': panel.headerStyle === 'ribbon' }"
          :style="{
            left: `${panel.x}px`,
            top: `${panel.y}px`,
            width: `${panel.width}px`,
            height: `${panel.height}px`,
            borderColor: withColorAlpha(panel.color, 0.38),
            backgroundColor: panel.headerStyle === 'ribbon' ? 'rgba(255,255,255,0.88)' : undefined,
          }"
        >
          <div
            v-if="panel.headerStyle !== 'ribbon'"
            class="layout-panel-header"
            :style="{
              height: `${panel.titleHeight}px`,
              backgroundColor: panel.color,
            }"
          >
            {{ panel.title }}
          </div>
          <div v-else class="layout-panel-ribbon-wrap" :style="{ height: `${panel.titleHeight}px` }">
            <span class="layout-panel-ribbon" :style="{ backgroundColor: panel.color }">
              {{ panel.title }}
            </span>
          </div>
        </div>

        <!-- 分区框与连线 -->
        <svg
          class="layout-svg"
          :width="layout.width"
          :height="layout.height"
          :viewBox="`0 0 ${layout.width} ${layout.height}`"
        >
          <defs>
            <marker
              v-for="marker in markerDefs"
              :id="marker.id"
              :key="marker.id"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 0 L 10 5 L 0 10 z"
                :fill="marker.color"
              />
            </marker>
          </defs>
          <rect
            v-for="frame in layout.frames"
            :key="frame.id"
            :x="frame.x"
            :y="frame.y"
            :width="frame.width"
            :height="frame.height"
            rx="12"
            ry="12"
            :fill="withColorAlpha(frame.color, 0.08)"
            :stroke="withColorAlpha(frame.color, 0.55)"
            stroke-width="1.5"
            stroke-dasharray="7 5"
          />
          <path
            v-for="line in layout.lines"
            :key="line.id"
            v-show="line.d"
            :d="line.d"
            fill="none"
            :stroke="line.color || '#8a93a8'"
            :stroke-width="line.width || 2"
            :stroke-dasharray="strokeDasharray(line)"
            stroke-linecap="round"
            stroke-linejoin="round"
            :marker-start="startMarkerUrl(line)"
            :marker-end="endMarkerUrl(line)"
          />
        </svg>

        <!-- 节点 -->
        <div
          v-for="box in layout.nodes"
          :key="box.id"
          class="layout-node"
          :style="{
            left: `${box.x}px`,
            top: `${box.y}px`,
            width: `${box.width}px`,
            height: `${box.height}px`,
          }"
        >
          <RelationNodeView
            :node="box.node"
            :shape="box.shape"
          />
        </div>

        <!-- 连线标签 -->
        <div
          v-for="line in layout.lines"
          :key="`label_${line.id}`"
          v-show="line.label"
          class="layout-line-label"
          :style="{
            left: `${line.labelX ?? 0}px`,
            top: `${line.labelY ?? 0}px`,
            color: line.fontColor || labelColor || '#606266',
            backgroundColor: line.labelBgColor || 'rgba(255, 255, 255, 0.92)',
            transform: `translate(-50%, -50%) rotate(${labelAngle(line)}deg)`,
          }"
        >
          {{ line.label }}
        </div>
      </div>
    </div>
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
        aria-label="放大关系图"
        @click="zoomIn"
      >
        <el-icon><Plus /></el-icon>
      </button>
      <button
        type="button"
        class="relation-zoom-btn"
        title="缩小"
        aria-label="缩小关系图"
        @click="zoomOut"
      >
        <el-icon><Minus /></el-icon>
      </button>
      <button
        type="button"
        class="relation-zoom-btn"
        title="重置视图"
        aria-label="重置关系图视图"
        @click="resetView"
      >
        <el-icon><RefreshRight /></el-icon>
      </button>
    </div>
  </div>
</template>

<style scoped>
.relation-layout-canvas {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 8px;
  overflow: hidden;
  cursor: grab;
  box-sizing: border-box;
}

.relation-layout-canvas.is-panning {
  cursor: grabbing;
}

.relation-layout-canvas:focus:not(:focus-visible) {
  outline: none;
}

.relation-layout-canvas:focus-visible {
  outline: 2px solid var(--article-accent, #409eff);
  outline-offset: -2px;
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

.layout-stage {
  position: relative;
  flex-shrink: 0;
}

.layout-content {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
}

.layout-svg {
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
  pointer-events: none;
  z-index: 1;
}

.layout-panel {
  position: absolute;
  z-index: 0;
  overflow: hidden;
  background-color: rgba(255, 255, 255, 0.72);
  border: 1px solid;
  border-radius: 12px;
  box-sizing: border-box;
  box-shadow: 0 2px 10px rgba(31, 42, 68, 0.04);
}

.layout-panel-header {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1px;
}

.layout-panel-ribbon-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
}

.layout-panel-ribbon {
  display: inline-flex;
  align-items: center;
  padding: 4px 24px;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 2px;
  clip-path: polygon(0 50%, 10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%);
}

.layout-node {
  position: absolute;
  z-index: 2;
}

.layout-line-label {
  position: absolute;
  z-index: 3;
  padding: 0 4px;
  font-size: 11px;
  line-height: 1.5;
  white-space: nowrap;
  border-radius: 3px;
  pointer-events: none;
}
</style>
