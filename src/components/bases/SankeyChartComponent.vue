<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { SankeyChartProps } from '../../types/article';
import {
  buildSankeyModel,
  buildSankeyOption,
  computeSankeyBalance,
  formatSankeyBalanceSummary,
} from '../../utils/sankeyOption';
import { isDarkBackgroundColor, sanitizeChartSourceUrl } from '../../utils/chartCommon';
import type { ChartRenderEnv } from '../../utils/chartCommon';
import EChartCanvas from './EChartCanvas.vue';

const props = withDefaults(
  defineProps<{
    component: SankeyChartProps;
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
  '--chart-warn': isDarkCard.value ? '#fcd34d' : '#b45309',
  '--chart-warn-bg': isDarkCard.value ? 'rgba(217, 119, 6, 0.22)' : 'rgba(217, 119, 6, 0.1)',
}));
const option = computed(() => buildSankeyOption(props.component, renderEnv.value));
const balanceSummary = computed(() => {
  const model = buildSankeyModel(props.component.nodes, props.component.links);
  return formatSankeyBalanceSummary(computeSankeyBalance(model), props.component.unit || '');
});
</script>

<template>
  <div ref="rootRef" class="skc-root" :style="rootStyle">
    <div v-if="component.title || component.subtitle" class="skc-header">
      <div v-if="component.title" class="skc-title" :title="component.title">{{ component.title }}</div>
      <div v-if="component.subtitle" class="skc-subtitle" :title="component.subtitle">{{ component.subtitle }}</div>
    </div>
    <div class="skc-canvas-wrap">
      <EChartCanvas
        :option="option"
        :readonly="readonly"
        :aria-label="component.title || '桑基流向图'"
        @size-change="(s) => (canvasWidth = s.width)"
      />
    </div>
    <div
      v-if="component.showBalanceHint !== false"
      class="skc-balance"
      :class="{ 'is-imbalanced': balanceSummary.hasImbalance }"
      :title="balanceSummary.title"
    >{{ balanceSummary.text }}</div>
    <div v-if="component.sourceNote || safeSourceUrl" class="skc-footer">
      <span v-if="component.sourceNote" class="skc-source-note">{{ component.sourceNote }}</span>
      <a
        v-if="safeSourceUrl"
        class="skc-source-link rich-text-no-drag"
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
.skc-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
}

.skc-header {
  flex-shrink: 0;
  padding-bottom: 4px;
}

.skc-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--chart-ink, #1f2937);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.skc-subtitle {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.35;
  color: var(--chart-muted, #6b7280);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.skc-canvas-wrap {
  flex: 1;
  width: 100%;
  min-height: 0;
}

.skc-balance {
  flex-shrink: 0;
  margin-top: 2px;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.4;
  max-height: 40px;
  color: var(--chart-muted, #6b7280);
  background: rgba(148, 163, 184, 0.09);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.skc-balance.is-imbalanced {
  color: var(--chart-warn, #b45309);
  background: var(--chart-warn-bg, rgba(217, 119, 6, 0.1));
}

.skc-footer {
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

.skc-source-note {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.skc-source-link {
  flex-shrink: 0;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  text-decoration: none;
}

.skc-source-link:hover {
  text-decoration: underline;
}
</style>
