<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ConnectionLineProps } from '../../types/article';

const props = defineProps<{
  component: ConnectionLineProps;
  readonly?: boolean;
}>();

const rootRef = ref<HTMLElement | null>(null);
const boxSize = ref({ width: 0, height: 0 });
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  const update = (): void => {
    const el = rootRef.value;
    if (el) {
      boxSize.value = { width: el.clientWidth, height: el.clientHeight };
    }
  };
  update();
  if (rootRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

/** 线粗：优先独立 lineWidth；兼容旧数据 width 直接存线粗的情况（<=12 视为线粗） */
const strokeWidth = computed(() => {
  const c = props.component;
  if (typeof c.lineWidth === 'number' && Number.isFinite(c.lineWidth) && c.lineWidth > 0) {
    return c.lineWidth;
  }
  if (typeof c.width === 'number' && c.width > 0 && c.width <= 12) {
    return c.width;
  }
  return 2;
});

const uid = `cl_${props.component.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${Math.random().toString(36).slice(2, 7)}`;

const geometry = computed(() => {
  const isVertical = props.component.direction !== 'horizontal';
  const pad = Math.max(8, strokeWidth.value * 2);
  const rawW = boxSize.value.width;
  const rawH = boxSize.value.height;
  // 保持连线严格居中于外壳（兼容旧数据 width=2 的细窄外壳）
  const axisCenterX = rawW > 0 ? rawW / 2 : props.component.width / 2;
  const axisCenterY = rawH > 0 ? rawH / 2 : props.component.height / 2;
  const w = isVertical ? Math.max(rawW, axisCenterX * 2, 1) : Math.max(rawW, 100, props.component.height || 100);
  const h = isVertical ? Math.max(rawH, 80, props.component.height || 100) : Math.max(rawH, axisCenterY * 2, 1);
  const shape = props.component.lineShape ?? 'straight';
  const inset = Math.min(pad, Math.max(0, Math.min(w, h) * 0.2));
  const sx = isVertical ? axisCenterX : inset;
  const sy = isVertical ? inset : axisCenterY;
  const ex = isVertical ? axisCenterX : w - inset;
  const ey = isVertical ? h - inset : axisCenterY;
  let d = '';
  if (shape === 'straight') {
    d = `M ${sx} ${sy} L ${ex} ${ey}`;
  } else if (shape === 'curve') {
    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2;
    const span = Math.min(isVertical ? h : w, 120) * 0.35;
    const cx = isVertical ? mx + span : mx;
    const cy = isVertical ? my : my + span;
    d = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
  } else if (shape === 'elbow') {
    // Z 形直角折线：起点先沿轴向走 35%，横向偏移后再走到底
    const jog = isVertical
      ? Math.min(60, Math.max(24, w * 0.35 || 32))
      : -Math.min(60, Math.max(24, h * 0.35 || 32));
    if (isVertical) {
      const y1 = sy + (ey - sy) * 0.35;
      const y2 = sy + (ey - sy) * 0.65;
      const midX = sx + jog;
      d = `M ${sx} ${sy} L ${sx} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${sx} ${y2} L ${sx} ${ey}`;
    } else {
      const x1 = sx + (ex - sx) * 0.35;
      const x2 = sx + (ex - sx) * 0.65;
      const midY = sy + jog;
      d = `M ${sx} ${sy} L ${x1} ${sy} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${sy} L ${ex} ${sy}`;
    }
  } else {
    // bracket 括号总线：画矩形括号框线（[] 或 -=-），用于跨区间标注或汇流
    if (isVertical) {
      const span = 44;
      const y1 = sy + (ey - sy) * 0.18;
      const y2 = sy + (ey - sy) * 0.82;
      const rightX = sx + span;
      const midY = (y1 + y2) / 2;
      d = `M ${sx} ${sy} L ${sx} ${y1} L ${rightX} ${y1} L ${rightX} ${y2} L ${sx} ${y2} L ${sx} ${ey} M ${rightX} ${midY} L ${ex + span} ${midY}`;
    } else {
      const span = 36;
      const x1 = sx + (ex - sx) * 0.18;
      const x2 = sx + (ex - sx) * 0.82;
      const botY = sy + span;
      const midX = (x1 + x2) / 2;
      d = `M ${sx} ${sy} L ${x1} ${sy} L ${x1} ${botY} L ${x2} ${botY} L ${x2} ${sy} L ${ex} ${sy} M ${midX} ${botY} L ${midX} ${ey + span}`;
    }
  }
  return { sx, sy, ex, ey, d, w, h };
});

const markerIdStart = `${uid}_start`;
const markerIdEnd = `${uid}_end`;
const markerIdStartHollow = `${uid}_start_h`;
const markerIdEndHollow = `${uid}_end_h`;

function endMarker(): string | undefined {
  if (!props.component.endArrow) return undefined;
  return `url(#${props.component.arrowStyle === 'hollow' ? markerIdEndHollow : markerIdEnd})`;
}
function startMarker(): string | undefined {
  if (!props.component.startArrow) return undefined;
  return `url(#${props.component.arrowStyle === 'hollow' ? markerIdStartHollow : markerIdStart})`;
}

const labelAngle = computed(() => {
  if (!props.component.labelRotate) return 0;
  const { sx, sy, ex, ey } = geometry.value;
  let deg = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg < -90) deg += 180;
  return Math.round(deg);
});
</script>

<template>
  <div ref="rootRef" class="connection-line-component">
    <svg
      class="connection-line-svg"
      :style="{ overflow: 'visible' }"
    >
      <defs>
        <!-- 实心 / 三角箭头 -->
        <marker
          :id="markerIdEnd"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path
            v-if="component.arrowStyle === 'dot'"
            d="M 5 5 m -3.5 0 a 3.5 3.5 0 1 0 7 0 a 3.5 3.5 0 1 0 -7 0"
            :fill="component.color"
          />
          <path
            v-else-if="component.arrowStyle === 'solid'"
            d="M 0 0 L 10 5 L 0 10 L 2.8 5 z"
            :fill="component.color"
          />
          <path
            v-else
            d="M 0 0 L 10 5 L 0 10 z"
            :fill="component.color"
          />
        </marker>
        <marker
          :id="markerIdStart"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path
            v-if="component.arrowStyle === 'dot'"
            d="M 5 5 m -3.5 0 a 3.5 3.5 0 1 0 7 0 a 3.5 3.5 0 1 0 -7 0"
            :fill="component.color"
          />
          <path
            v-else-if="component.arrowStyle === 'solid'"
            d="M 0 0 L 10 5 L 0 10 L 2.8 5 z"
            :fill="component.color"
          />
          <path
            v-else
            d="M 0 0 L 10 5 L 0 10 z"
            :fill="component.color"
          />
        </marker>
        <!-- 空心箭头 -->
        <marker
          :id="markerIdEndHollow"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" :stroke="component.color" :stroke-width="strokeWidth * 0.55" />
        </marker>
        <marker
          :id="markerIdStartHollow"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" :stroke="component.color" :stroke-width="strokeWidth * 0.55" />
        </marker>
      </defs>
      <path
        :d="geometry.d"
        fill="none"
        :stroke="component.color"
        :stroke-width="strokeWidth"
        :stroke-dasharray="component.lineDashed ? '6 4' : undefined"
        stroke-linecap="round"
        stroke-linejoin="round"
        :marker-start="startMarker()"
        :marker-end="endMarker()"
      />
    </svg>
    <span
      v-if="component.label"
      class="connection-line-label"
      :style="{
        left: `${(geometry.sx + geometry.ex) / 2}px`,
        top: `${(geometry.sy + geometry.ey) / 2}px`,
        color: component.labelColor || '#606266',
        backgroundColor: component.labelBgColor || 'rgba(255,255,255,0.92)',
        transform: `translate(-50%, -50%) rotate(${labelAngle}deg)`,
      }"
    >{{ component.label }}</span>
  </div>
</template>

<style scoped>
.connection-line-component {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.connection-line-svg {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.connection-line-label {
  position: absolute;
  padding: 1px 6px;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  border-radius: 4px;
  pointer-events: none;
}
</style>
