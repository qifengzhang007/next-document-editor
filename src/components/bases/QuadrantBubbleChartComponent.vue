<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { QuadrantBubbleChartProps } from '../../types/article';
import { buildQuadrantBubbleOption, computeQuadrantSizeLegend } from '../../utils/quadrantBubbleOption';
import { formatNumber, isDarkBackgroundColor, sanitizeChartSourceUrl } from '../../utils/chartCommon';
import type { ChartRenderEnv } from '../../utils/chartCommon';
import EChartCanvas from './EChartCanvas.vue';

const props = withDefaults(
  defineProps<{
    component: QuadrantBubbleChartProps;
    readonly?: boolean;
  }>(),
  { readonly: false },
);

const rootRef = ref<HTMLElement | null>(null);
const canvasWidth = ref(0);
const containerAccent = ref('#2f6bff');

onMounted(() => {
  if (rootRef.value) {
    const cssAccent = getComputedStyle(rootRef.value).getPropertyValue('--article-accent').trim();
    if (cssAccent) containerAccent.value = cssAccent;
  }
});

const isDarkCard = computed(() => isDarkBackgroundColor(props.component.backgroundColor));
const safeSourceUrl = computed(() => sanitizeChartSourceUrl(props.component.sourceUrl));

const renderEnv = computed<ChartRenderEnv>(() => ({
  width: canvasWidth.value,
  accent: (props.component.accentColor || containerAccent.value).trim(),
  ink: isDarkCard.value ? '#F3F4F6' : '#1F2937',
  muted: isDarkCard.value ? 'rgba(255,255,255,0.7)' : '#6B7280',
  line: isDarkCard.value ? 'rgba(255,255,255,0.16)' : '#E5E7EB',
  labelBg: isDarkCard.value ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.88)',
}));

const rootStyle = computed(() => ({
  '--chart-ink': renderEnv.value.ink,
  '--chart-muted': renderEnv.value.muted,
  '--chart-line': renderEnv.value.line,
}));
const option = computed(() => buildQuadrantBubbleOption(props.component, renderEnv.value));
const legendData = computed(() => computeQuadrantSizeLegend(Array.isArray(props.component.points) ? props.component.points : []));
const dotBaseColor = computed(() => (props.component.accentColor || containerAccent.value).trim());
</script>

<template>
  <div ref="rootRef" class="qbc-root" :style="rootStyle">
    <div v-if="component.title || component.subtitle" class="qbc-header">
      <div v-if="component.title" class="qbc-title" :title="component.title">{{ component.title }}</div>
      <div v-if="component.subtitle" class="qbc-subtitle" :title="component.subtitle">{{ component.subtitle }}</div>
    </div>
    <div class="qbc-canvas-wrap">
      <EChartCanvas
        :option="option"
        :readonly="readonly"
        :aria-label="component.title || '象限气泡图'"
        @size-change="(s) => (canvasWidth = s.width)"
      />
    </div>
    <div v-if="component.sizeLegend !== false" class="qbc-size-legend">
      <span class="qbc-size-label">{{ component.sizeName || '投入规模' }}</span>
      <template v-if="legendData.hasPositiveSize">
        <span v-for="(item, idx) in legendData.items" :key="idx" class="qbc-size-item">
          <span
            class="qbc-size-dot"
            :style="{
              width: `${Math.round(item.diameter * 0.56)}px`,
              height: `${Math.round(item.diameter * 0.56)}px`,
              backgroundColor: dotBaseColor,
            }"
          ></span>
          <span>{{ formatNumber(item.size) }}</span>
        </span>
      </template>
      <span v-else class="qbc-size-empty">默认点径（正数 size 按比例映射气泡大小）</span>
    </div>
    <div v-if="component.sourceNote || safeSourceUrl" class="qbc-footer">
      <span v-if="component.sourceNote" class="qbc-source-note">{{ component.sourceNote }}</span>
      <a
        v-if="safeSourceUrl"
        class="qbc-source-link rich-text-no-drag"
        :href="safeSourceUrl"
        target="_blank"
        rel="noopener noreferrer"
        @click.stop
        @mousedown.stop
      >原文链接 ↗</a>
    </div>
  </div>
</template>

<style scoped>
.qbc-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
}

.qbc-header {
  flex-shrink: 0;
  padding-bottom: 4px;
}

.qbc-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--chart-ink, #1f2937);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qbc-subtitle {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.35;
  color: var(--chart-muted, #6b7280);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qbc-canvas-wrap {
  flex: 1;
  width: 100%;
  min-height: 0;
}

.qbc-size-legend {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  height: 32px;
  padding-top: 2px;
  overflow: hidden;
  white-space: nowrap;
  font-size: 11px;
  color: var(--chart-muted, #6b7280);
}

.qbc-size-label {
  font-weight: 500;
  color: var(--chart-ink, #1f2937);
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 36%;
}

.qbc-size-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.qbc-size-dot {
  display: inline-block;
  border-radius: 50%;
  opacity: 0.55;
  border: 1px solid rgba(255, 255, 255, 0.8);
}

.qbc-size-empty {
  overflow: hidden;
  text-overflow: ellipsis;
}

.qbc-footer {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--chart-line, #e5e7eb);
  color: var(--chart-muted, #6b7280);
  font-size: 12px;
  line-height: 1.45;
  max-height: 42px;
  overflow: hidden;
}

.qbc-source-note {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.qbc-source-link {
  flex-shrink: 0;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  text-decoration: none;
}

.qbc-source-link:hover {
  text-decoration: underline;
}
</style>
