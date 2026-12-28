<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from 'echarts/core';
import {
  BarChart,
  CandlestickChart,
  GaugeChart,
  LineChart,
  PictorialBarChart,
  PieChart,
  RadarChart,
  TreemapChart,
} from 'echarts/charts';
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MatrixComponent,
  RadarComponent,
  TooltipComponent,
} from 'echarts/components';
import { LegacyGridContainLabel } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import type { ChartProps } from '../../types/article';

echarts.use([
  LineChart,
  BarChart,
  CandlestickChart,
  TreemapChart,
  PieChart,
  RadarChart,
  GaugeChart,
  PictorialBarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  RadarComponent,
  MatrixComponent,
  AriaComponent,
  LegacyGridContainLabel,
  CanvasRenderer,
]);

const props = defineProps<{
  component: ChartProps;
  readonly?: boolean;
}>();

const DEFAULT_PALETTE = ['#2f6bff', '#13c2c2', '#fa8c16', '#52c41a', '#eb2f96', '#722ed1', '#f5222d', '#faad14'];

const chartRef = ref<HTMLElement | null>(null);
let chartInstance: EChartsType | null = null;
let resizeObserver: ResizeObserver | null = null;
let disposed = false;

const titleText = computed(() => (props.component.title ?? '').trim());
const subtitleText = computed(() => (props.component.subtitle ?? '').trim());
const hasHeader = computed(() => Boolean(titleText.value || subtitleText.value));
const sourceNoteText = computed(() => (props.component.sourceNote ?? '').trim());
const rawSourceUrl = computed(() => (props.component.sourceUrl ?? '').trim());
const safeSourceUrl = computed(() => {
  const normalized = rawSourceUrl.value.replace(/^[\s\u0000-\u0020]+/, '').toLowerCase();
  if (!normalized || normalized.startsWith('javascript:') || normalized.startsWith('vbscript:')) {
    return '';
  }
  return rawSourceUrl.value;
});
const hasFooter = computed(() => Boolean(sourceNoteText.value || safeSourceUrl.value));

function parsePalette(): string[] {
  const custom = (props.component.colorPalette ?? '')
    .split(/[,，\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const palette = custom.length > 0 ? custom : [...DEFAULT_PALETTE];
  const accent = (props.component.accentColor ?? '').trim();
  if (accent) {
    palette[0] = accent;
  }
  return palette;
}

function numericValues(): number[] {
  const values: number[] = [];
  for (const series of props.component.series ?? []) {
    for (const value of series.data ?? []) {
      if (typeof value === 'number' && Number.isFinite(value)) values.push(value);
    }
  }
  for (const row of props.component.ohlc ?? []) {
    for (const value of row ?? []) {
      if (typeof value === 'number' && Number.isFinite(value)) values.push(value);
    }
  }
  return values;
}

function formatNumber(value: number): string {
  const unit = props.component.unit ?? '';
  return `${value}${unit}`;
}

function buildCartesianOption(
  kind: 'line' | 'bar' | 'area',
  palette: string[],
): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const horizontal = kind === 'bar' && Boolean(props.component.horizontal);
  const dualEnabled = props.component.dualYAxis === true && !horizontal;

  const buildValueAxis = (
    axisType: ChartProps['yAxisType'],
    axisName: string | undefined,
    isRightAxis = false,
  ) => {
    const isLog = axisType === 'log';
    const showDualAxisLine = dualEnabled;
    return {
      type: isLog ? 'log' : 'value',
      ...(isLog ? { logBase: 10 } : {}),
      ...(isRightAxis ? { position: 'right' } : {}),
      name: axisName || undefined,
      nameTextStyle: { color: '#6b7280', fontSize: 11 },
      axisLine: showDualAxisLine
        ? { show: true, lineStyle: { color: '#d1d5db' } }
        : { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#6b7280', fontSize: 11 },
      splitLine: {
        show: isRightAxis ? false : props.component.showGrid !== false,
        lineStyle: { color: '#eef1f6', type: 'dashed' },
      },
    };
  };

  const series = (props.component.series ?? []).map((item) => {
    const seriesAxisIndex = dualEnabled && item.yAxisIndex === 1 ? 1 : 0;
    const stackName = props.component.stacked
      ? dualEnabled
        ? `total-y${seriesAxisIndex}`
        : 'total'
      : undefined;
    if (kind === 'bar') {
      return {
        id: item.id,
        name: item.name,
        type: 'bar',
        barMaxWidth: 42,
        yAxisIndex: seriesAxisIndex,
        stack: stackName,
        itemStyle: { borderRadius: horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0] },
        label: props.component.showLabel
          ? { show: true, position: horizontal ? 'right' : 'top', color: '#4b5563', fontSize: 11 }
          : { show: false },
        data: item.data ?? [],
      };
    }
    return {
      id: item.id,
      name: item.name,
      type: 'line',
      smooth: props.component.smooth !== false,
      symbol: 'circle',
      symbolSize: 6,
      yAxisIndex: seriesAxisIndex,
      stack: stackName,
      areaStyle: kind === 'area' ? { opacity: 0.22 } : undefined,
      lineStyle: { width: 2.5 },
      label: props.component.showLabel
        ? { show: true, position: 'top', color: '#4b5563', fontSize: 11 }
        : { show: false },
      data: item.data ?? [],
    };
  });

  const categoryAxis = {
    type: 'category',
    data: categories,
    boundaryGap: kind === 'bar',
    axisLine: { lineStyle: { color: '#d1d5db' } },
    axisTick: { show: false },
    axisLabel: { color: '#6b7280', fontSize: 11, interval: 'auto', hideOverlap: true },
  };
  const leftAxis = buildValueAxis(props.component.yAxisType, props.component.unit);
  const rightAxis = buildValueAxis(
    props.component.secondaryYAxisType,
    props.component.secondaryUnit,
    true,
  );

  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false
      ? {
          trigger: 'axis',
          axisPointer: { type: kind === 'bar' ? 'shadow' : 'line' },
          valueFormatter: (value: unknown) =>
            typeof value === 'number' ? formatNumber(value) : String(value ?? ''),
        }
      : { show: false },
    legend: props.component.showLegend !== false
      ? { show: true, top: 0, type: 'scroll', textStyle: { color: '#4b5563', fontSize: 12 } }
      : { show: false },
    grid: {
      left: 8,
      right: 16,
      top: props.component.showLegend !== false ? 36 : 12,
      bottom: 8,
      containLabel: true,
    },
    xAxis: horizontal ? leftAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : dualEnabled ? [leftAxis, rightAxis] : leftAxis,
    series,
  };
}

function buildCandlestickOption(palette: string[]): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const data = (props.component.ohlc ?? []).map((row) => row.slice(0, 4));
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false ? { trigger: 'axis' } : { show: false },
    legend: { show: false },
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      boundaryGap: true,
      axisLine: { lineStyle: { color: '#d1d5db' } },
      axisTick: { show: false },
      axisLabel: { color: '#6b7280', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#6b7280', fontSize: 11 },
      splitLine: {
        show: props.component.showGrid !== false,
        lineStyle: { color: '#eef1f6', type: 'dashed' },
      },
    },
    series: [
      {
        type: 'candlestick',
        name: props.component.series?.[0]?.name || 'K线',
        data,
        itemStyle: {
          color: '#ef4444',
          color0: '#22c55e',
          borderColor: '#ef4444',
          borderColor0: '#22c55e',
        },
      },
    ],
  };
}

function buildPieOption(palette: string[]): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const values = props.component.series?.[0]?.data ?? [];
  const data = categories.map((name, index) => ({
    name: name || `项目 ${index + 1}`,
    value: values[index] ?? 0,
  }));
  if (data.length === 0) {
    data.push({ name: '暂无数据', value: 0 });
  }
  const donut = Boolean(props.component.donut);
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false
      ? { trigger: 'item', formatter: '{b}<br/>{c} ({d}%)' }
      : { show: false },
    legend: props.component.showLegend !== false
      ? { show: true, bottom: 0, type: 'scroll', textStyle: { color: '#4b5563', fontSize: 12 } }
      : { show: false },
    series: [
      {
        type: 'pie',
        name: props.component.series?.[0]?.name || '占比',
        radius: donut ? ['42%', '68%'] : '64%',
        center: ['50%', props.component.showLegend !== false ? '45%' : '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
        label: props.component.showLabel !== false
          ? { show: true, formatter: '{b}\n{d}%', color: '#4b5563', fontSize: 11 }
          : { show: false },
        labelLine: { show: props.component.showLabel !== false },
        data,
      },
    ],
  };
}

function buildTreemapOption(palette: string[]): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const values = props.component.series?.[0]?.data ?? [];
  const data = categories.map((name, index) => ({
    name: name || `项目 ${index + 1}`,
    value: values[index] ?? 0,
  }));
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false
      ? { trigger: 'item', formatter: '{b}<br/>{c}' }
      : { show: false },
    series: [
      {
        type: 'treemap',
        name: props.component.series?.[0]?.name || '占比',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        roam: false,
        nodeClick: false,
        breadcrumb: { show: Boolean(props.component.treemapShowBreadcrumb) },
        itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2, borderRadius: 6 },
        label: props.component.showLabel !== false
          ? { show: true, formatter: '{b}\n{c}', color: '#fff', fontSize: 12, fontWeight: 500 }
          : { show: false },
        data,
      },
    ],
  };
}

function buildRadarOption(palette: string[]): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const allValues = numericValues();
  const maxValue = allValues.length > 0 ? Math.max(...allValues) : 100;
  const indicatorMax = maxValue > 0 ? Math.ceil(maxValue * 1.2) : 100;
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false ? { trigger: 'item' } : { show: false },
    legend: props.component.showLegend !== false
      ? { show: true, bottom: 0, type: 'scroll', textStyle: { color: '#4b5563', fontSize: 12 } }
      : { show: false },
    radar: {
      indicator: categories.map((name) => ({ name, max: indicatorMax })),
      radius: props.component.showLegend !== false ? '64%' : '72%',
      center: ['50%', props.component.showLegend !== false ? '46%' : '52%'],
      axisName: { color: '#4b5563', fontSize: 12 },
      splitLine: { lineStyle: { color: '#e5e7eb' } },
      splitArea: { show: props.component.showGrid !== false, areaStyle: { color: ['#fff', '#f8fafc'] } },
      axisLine: { lineStyle: { color: '#e5e7eb' } },
    },
    series: [
      {
        type: 'radar',
        symbolSize: 5,
        areaStyle: { opacity: 0.18 },
        data: (props.component.series ?? []).map((item) => ({
          name: item.name,
          value: (item.data ?? []).slice(0, categories.length),
        })),
      },
    ],
  };
}

function buildGaugeOption(palette: string[]): Record<string, unknown> {
  const value = props.component.series?.[0]?.data?.[0] ?? 0;
  const min = typeof props.component.gaugeMin === 'number' ? props.component.gaugeMin : 0;
  const max = typeof props.component.gaugeMax === 'number' && props.component.gaugeMax > min
    ? props.component.gaugeMax
    : 100;
  const unit = props.component.unit ?? '';
  return {
    color: palette,
    animation: false,
    tooltip: { show: false },
    series: [
      {
        type: 'gauge',
        min,
        max,
        startAngle: 210,
        endAngle: -30,
        radius: '86%',
        center: ['50%', '56%'],
        progress: { show: true, width: 16, roundCap: true },
        axisLine: { lineStyle: { width: 16, color: [[1, '#eef1f6']] } },
        pointer: { show: true, width: 4, length: '58%' },
        axisTick: { show: false },
        splitLine: { length: 10, lineStyle: { color: '#d1d5db', width: 2 } },
        axisLabel: { color: '#6b7280', fontSize: 11, distance: 18 },
        title: {
          show: Boolean(props.component.categories?.[0]),
          offsetCenter: [0, '32%'],
          color: '#6b7280',
          fontSize: 12,
        },
        detail: {
          show: props.component.showLabel !== false,
          valueAnimation: false,
          offsetCenter: [0, '8%'],
          fontSize: 26,
          fontWeight: 600,
          color: '#1f2937',
          formatter: (val: number) => `${val}${unit}`,
        },
        data: [
          {
            value,
            name: props.component.categories?.[0] || props.component.series?.[0]?.name || '',
          },
        ],
      },
    ],
  };
}

function mixColor(from: [number, number, number], to: [number, number, number], ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  const r = Math.round(from[0] + (to[0] - from[0]) * t);
  const g = Math.round(from[1] + (to[1] - from[1]) * t);
  const b = Math.round(from[2] + (to[2] - from[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function buildMatrixOption(palette: string[]): Record<string, unknown> {
  const xData = (props.component.categories ?? []).length > 0 ? props.component.categories : ['列 1', '列 2'];
  const yData = (props.component.yCategories ?? []).length > 0 ? props.component.yCategories : ['行 1', '行 2'];
  const values = props.component.series?.[0]?.data ?? [];
  const numeric = values.filter((value) => Number.isFinite(value));
  const min = numeric.length > 0 ? Math.min(...numeric) : 0;
  const max = numeric.length > 0 ? Math.max(...numeric) : 100;
  const range = max - min || 1;
  const accent = palette[0] || '#2f6bff';
  const accentRgb = hexToRgb(accent);
  const lightRgb: [number, number, number] = [235, 243, 255];
  const cells: Array<Record<string, unknown>> = [];
  for (let y = 0; y < yData.length; y += 1) {
    for (let x = 0; x < xData.length; x += 1) {
      const value = values[y * xData.length + x] ?? 0;
      const ratio = (value - min) / range;
      cells.push({
        coord: [x, y],
        value: String(value),
        itemStyle: {
          color: mixColor(lightRgb, accentRgb, ratio),
        },
        label: {
          color: ratio >= 0.48 ? '#ffffff' : '#1f2937',
        },
      });
    }
  }
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false ? { trigger: 'item' } : { show: false },
    matrix: {
      x: {
        data: xData,
        label: { show: true, color: '#4b5563', fontSize: 12 },
        dividerLineStyle: { color: '#e5e7eb' },
      },
      y: {
        data: yData,
        label: { show: true, color: '#4b5563', fontSize: 12 },
        dividerLineStyle: { color: '#e5e7eb' },
      },
      body: {
        data: cells,
        label: {
          show: props.component.showLabel !== false,
          color: '#ffffff',
          fontSize: 12,
          fontWeight: 500,
        },
        itemStyle: { borderColor: '#ffffff', borderWidth: 2 },
      },
      backgroundStyle: { color: '#ffffff', borderColor: '#e5e7eb', borderWidth: 1 },
    },
  };
}

function hexToRgb(color: string): [number, number, number] {
  const hex = color.trim();
  const shortMatch = /^#([0-9a-f]{3})$/i.exec(hex);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return [parseInt(r + r, 16), parseInt(g + g, 16), parseInt(b + b, 16)];
  }
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (match) {
    return [
      parseInt(match[1].slice(0, 2), 16),
      parseInt(match[1].slice(2, 4), 16),
      parseInt(match[1].slice(4, 6), 16),
    ];
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(hex);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return [47, 107, 255];
}

function buildPictorialBarOption(palette: string[]): Record<string, unknown> {
  const categories = props.component.categories ?? [];
  const values = props.component.series?.[0]?.data ?? [];
  const size = Math.max(6, props.component.pictorialSymbolSize ?? 18);
  return {
    color: palette,
    animation: false,
    tooltip: props.component.showTooltip !== false ? { trigger: 'axis' } : { show: false },
    legend: { show: false },
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      axisLine: { lineStyle: { color: '#d1d5db' } },
      axisTick: { show: false },
      axisLabel: { color: '#6b7280', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#6b7280', fontSize: 11 },
      splitLine: {
        show: props.component.showGrid !== false,
        lineStyle: { color: '#eef1f6', type: 'dashed' },
      },
    },
    series: [
      {
        type: 'pictorialBar',
        name: props.component.series?.[0]?.name || '数值',
        symbol: props.component.pictorialSymbol || 'roundRect',
        symbolRepeat: true,
        symbolMargin: 2,
        symbolClip: true,
        symbolSize: [size, Math.max(4, Math.round(size / 2))],
        itemStyle: { opacity: 0.92 },
        label: props.component.showLabel !== false
          ? { show: true, position: 'top', color: '#4b5563', fontSize: 11 }
          : { show: false },
        data: values,
      },
    ],
  };
}

function buildOption(): EChartsCoreOption {
  const chartType = props.component.chartType;
  const palette = parsePalette();
  switch (chartType) {
    case 'line':
    case 'bar':
    case 'area':
      return buildCartesianOption(chartType, palette) as EChartsCoreOption;
    case 'candlestick':
      return buildCandlestickOption(palette) as EChartsCoreOption;
    case 'pie':
      return buildPieOption(palette) as EChartsCoreOption;
    case 'treemap':
      return buildTreemapOption(palette) as EChartsCoreOption;
    case 'radar':
      return buildRadarOption(palette) as EChartsCoreOption;
    case 'gauge':
      return buildGaugeOption(palette) as EChartsCoreOption;
    case 'matrix':
      return buildMatrixOption(palette) as EChartsCoreOption;
    case 'pictorialBar':
      return buildPictorialBarOption(palette) as EChartsCoreOption;
    default:
      return {};
  }
}

function renderChart(): void {
  if (disposed) return;
  const el = chartRef.value;
  if (!el) return;
  if (!chartInstance) {
    if (el.clientWidth === 0 || el.clientHeight === 0) {
      return;
    }
    chartInstance = echarts.init(el, undefined, { renderer: 'canvas' });
  }
  chartInstance.setOption(buildOption(), { notMerge: true });
  chartInstance.resize();
}

function setupResizeObserver(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (typeof ResizeObserver === 'undefined' || !chartRef.value) return;
  resizeObserver = new ResizeObserver(() => {
    if (chartInstance) {
      chartInstance.resize();
    } else {
      renderChart();
    }
  });
  resizeObserver.observe(chartRef.value);
}

onMounted(() => {
  nextTick(() => {
    renderChart();
    setupResizeObserver();
  });
});

watch(
  () => props.component,
  () => {
    nextTick(() => renderChart());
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
  <div class="chart-component" :class="{ 'has-header': hasHeader, 'has-footer': hasFooter }">
    <div v-if="hasHeader" class="chart-header">
      <div v-if="titleText" class="chart-title">{{ titleText }}</div>
      <div v-if="subtitleText" class="chart-subtitle">{{ subtitleText }}</div>
    </div>
    <div
      ref="chartRef"
      class="chart-canvas"
      :class="{ 'is-readonly': readonly }"
      role="img"
      :aria-label="titleText || component.name || '图表'"
    ></div>
    <div v-if="hasFooter" class="chart-footer">
      <span v-if="sourceNoteText" class="chart-source-note">{{ sourceNoteText }}</span>
      <a
        v-if="safeSourceUrl"
        class="chart-source-link rich-text-no-drag"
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
.chart-component {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 240px;
  box-sizing: border-box;
}

.chart-header {
  flex-shrink: 0;
  padding-bottom: 8px;
}

.chart-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--article-ink, #1f2937);
  line-height: 1.4;
}

.chart-subtitle {
  margin-top: 2px;
  font-size: 12px;
  color: var(--article-muted, #6b7280);
  line-height: 1.4;
}

.chart-canvas {
  flex: 1;
  width: 100%;
  min-height: 180px;
  height: 100%;
}

.has-footer .chart-canvas {
  min-height: 140px;
}

.chart-footer {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--article-line, #e5e7eb);
  color: var(--article-muted, #6b7280);
  font-size: 12px;
  line-height: 1.5;
}

.chart-source-note {
  flex: 1;
  min-width: 0;
  white-space: pre-line;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.chart-source-link {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  text-decoration: none;
}

.chart-source-link:hover {
  text-decoration: underline;
}

.chart-canvas:not(.is-readonly) {
  pointer-events: none;
}
</style>
