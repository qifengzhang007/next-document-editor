<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from 'echarts/core';
import { CustomChart, SankeyChart, ScatterChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';

echarts.use([
  ScatterChart,
  CustomChart,
  SankeyChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
  LabelLayout,
  CanvasRenderer,
]);

const props = withDefaults(
  defineProps<{
    option: EChartsCoreOption;
    readonly?: boolean;
    ariaLabel?: string;
  }>(),
  {
    readonly: false,
    ariaLabel: '图表',
  },
);

const emit = defineEmits<{
  'size-change': [size: { width: number; height: number }];
}>();

const chartRef = ref<HTMLElement | null>(null);
let chartInstance: EChartsType | null = null;
let resizeObserver: ResizeObserver | null = null;
let disposed = false;
let lastEmittedWidth = -1;
let lastEmittedHeight = -1;

function renderOption(): void {
  if (disposed) return;
  const el = chartRef.value;
  if (!el) return;
  if (!chartInstance) {
    if (el.clientWidth === 0 || el.clientHeight === 0) return;
    chartInstance = echarts.init(el, undefined, { renderer: 'canvas', devicePixelRatio: 2 });
  }
  chartInstance.setOption(props.option, { notMerge: true });
}

onMounted(() => {
  nextTick(() => {
    renderOption();
    const el = chartRef.value;
    if (!el) return;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        if (disposed) return;
        const entry = entries[0];
        const width = entry ? Math.round(entry.contentRect.width) : Math.round(el.clientWidth);
        const height = entry ? Math.round(entry.contentRect.height) : Math.round(el.clientHeight);
        if (width <= 0 || height <= 0) return;
        if (!chartInstance) renderOption();
        chartInstance?.resize();
        if (width !== lastEmittedWidth || height !== lastEmittedHeight) {
          lastEmittedWidth = width;
          lastEmittedHeight = height;
          emit('size-change', { width, height });
        }
      });
      resizeObserver.observe(el);
    }
  });
});

watch(
  () => props.option,
  () => {
    nextTick(() => {
      renderOption();
      chartInstance?.resize();
    });
  },
  { deep: true },
);

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<template>
  <div
    ref="chartRef"
    class="echart-canvas"
    :class="{ 'is-readonly': readonly }"
    role="img"
    :aria-label="ariaLabel"
  ></div>
</template>

<style scoped>
.echart-canvas {
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

.echart-canvas:not(.is-readonly) {
  pointer-events: none;
}
</style>
