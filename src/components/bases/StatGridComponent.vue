<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { StatGridProps, StatItem } from '../../types/article';
import { resolveStatTrend } from '../../utils/statGrid';

const props = defineProps<{
  component: StatGridProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const contentWidth = ref(props.component.width || 900);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const items = computed(() => props.component.items ?? []);
const resolvedItems = computed(() =>
  items.value.map((item) => ({ item, trendResult: resolveStatTrend(item) })),
);
const variant = computed(() => props.component.variant ?? 'card');
const align = computed(() => props.component.align ?? 'center');
const accentColor = computed(() => props.component.accentColor?.trim() || '');
const isNarrow = computed(() => contentWidth.value < 480);

const effectiveColumns = computed(() => {
  const itemCount = items.value.length;
  if (itemCount === 0) return 1;

  const width = contentWidth.value;
  const setting = props.component.columns;
  let configCols = 4;
  let widthCols = 1;

  if (typeof setting === 'number' && Number.isFinite(setting)) {
    configCols = Math.max(1, Math.round(setting));
    if (width < 320) {
      widthCols = 1;
    } else if (width < 480) {
      widthCols = 2;
    } else if (width < 600) {
      widthCols = 2;
    } else if (width < 768) {
      widthCols = 3;
    } else {
      widthCols = configCols;
    }
  } else {
    if (width >= 860) {
      widthCols = 4;
    } else if (width >= 600) {
      widthCols = 3;
    } else if (width >= 380) {
      widthCols = 2;
    } else {
      widthCols = 1;
    }
  }

  return Math.max(1, Math.min(configCols, widthCols, itemCount));
});

const numberFontSize = computed(() => {
  if (variant.value === 'dark') return 40;
  return isNarrow.value ? 30 : 38;
});

const numberJustify = computed<'flex-start' | 'center' | 'flex-end'>(() => {
  if (align.value === 'left') return 'flex-start';
  if (align.value === 'right') return 'flex-end';
  return 'center';
});

const numberFontStyle = computed<CSSProperties>(() => {
  if (props.component.numberFont === 'serif') {
    return {
      fontFamily: "Georgia, 'Times New Roman', serif",
    };
  }
  if (props.component.numberFont === 'mono') {
    return {
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
      fontVariantNumeric: 'tabular-nums',
    };
  }
  return {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    fontVariantNumeric: 'tabular-nums',
  };
});

const numberFormatter = computed(() => {
  const options: Intl.NumberFormatOptions = {
    useGrouping: props.component.thousandSeparator !== false,
    maximumFractionDigits: 10,
  };
  const dec = props.component.decimals;
  if (dec !== null && dec !== undefined && Number.isFinite(dec)) {
    const normalizedDec = Math.min(20, Math.max(0, Math.round(dec)));
    options.minimumFractionDigits = normalizedDec;
    options.maximumFractionDigits = normalizedDec;
  }
  return new Intl.NumberFormat('en-US', options);
});

const palette = computed(() => {
  if (variant.value === 'dark') {
    return {
      labelColor: '#f8fafc',
      noteColor: 'rgba(248, 250, 252, 0.68)',
    };
  }
  return {
    labelColor: 'var(--article-ink, #1f2937)',
    noteColor: 'var(--article-muted, #6b7280)',
  };
});

function formatValue(value: StatItem['value']): string {
  if (typeof value === 'number') {
    return numberFormatter.value.format(value);
  }
  if (typeof value === 'string') {
    const numericText = value.replace(/,/g, '').trim();
    if (numericText !== '' && !isNaN(Number(numericText))) {
      return numberFormatter.value.format(Number(numericText));
    }
  }
  return String(value);
}

function numberColor(item: StatItem): string {
  const itemColor = item.color?.trim();
  if (itemColor) return itemColor;
  if (accentColor.value) return accentColor.value;
  return variant.value === 'dark' ? '#ffffff' : 'var(--article-accent, #2f6bff)';
}

function numberRowStyle(item: StatItem): CSSProperties {
  return {
    fontSize: `${numberFontSize.value}px`,
    justifyContent: numberJustify.value,
    color: numberColor(item),
    ...numberFontStyle.value,
  };
}

function itemStyle(index: number): CSSProperties {
  if (variant.value === 'plain') {
    const cols = effectiveColumns.value;
    const style: CSSProperties = {
      padding: '14px 16px',
      textAlign: align.value,
      backgroundColor: 'transparent',
    };
    if (index % cols !== 0) {
      style.borderLeft = '1px solid var(--article-line, #e5e7eb)';
    }
    if (index >= cols) {
      style.borderTop = '1px solid var(--article-line, #e5e7eb)';
    }
    return style;
  }

  if (variant.value === 'dark') {
    return {
      padding: '20px 16px',
      textAlign: align.value,
      backgroundColor: '#1c202b',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '12px',
      color: '#f8fafc',
    };
  }

  const customBg = props.component.backgroundColor?.trim();
  return {
    padding: '20px 16px',
    textAlign: align.value,
    backgroundColor: customBg && customBg.toLowerCase() !== 'transparent'
      ? customBg
      : 'var(--article-paper, #fff)',
    border: '1px solid var(--article-line, #e5e7eb)',
    borderRadius: '12px',
  };
}

function trendClass(direction: 'up' | 'down' | 'flat'): string {
  if (direction === 'up') return 'is-up';
  if (direction === 'down') return 'is-down';
  return 'is-flat';
}

function trendColor(direction: 'up' | 'down' | 'flat'): string {
  if (direction === 'up') return 'var(--article-success, #15803d)';
  if (direction === 'down') return 'var(--article-danger, #dc2626)';
  return 'var(--article-muted, #6b7280)';
}

function trendArrow(direction: 'up' | 'down' | 'flat'): string {
  if (direction === 'up') return '↑';
  if (direction === 'down') return '↓';
  return '→';
}

function measure(): void {
  if (disposed) return;
  const el = rootRef.value;
  if (!el) return;

  const rect = el.getBoundingClientRect();
  const measuredWidth = rect.width || el.clientWidth;
  if (measuredWidth > 0 && Math.abs(measuredWidth - contentWidth.value) >= 1) {
    contentWidth.value = measuredWidth;
    void nextTick(measure);
    return;
  }

  const height = Math.round(rect.height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

function scheduleMeasure(): void {
  void nextTick(measure);
}

onMounted(() => {
  measure();
  void nextTick(measure);
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      measure();
    });
    resizeObserver.observe(rootRef.value);
  }
});

watch(() => props.component, scheduleMeasure, { deep: true });

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="stat-grid-component"
    :class="[`variant-${variant}`, { 'is-narrow': isNarrow }]"
  >
    <div v-if="component.title && component.title.trim()" class="sg-title">
      {{ component.title }}
    </div>

    <div
      v-if="items.length > 0"
      class="sg-grid"
      :class="{ 'is-plain': variant === 'plain', 'is-narrow': isNarrow }"
      :style="{ gridTemplateColumns: `repeat(${effectiveColumns}, minmax(0, 1fr))` }"
    >
      <div
        v-for="({ item, trendResult }, index) in resolvedItems"
        :key="item.id || index"
        class="sg-item"
        :style="itemStyle(index)"
      >
        <div class="sg-number-row" :style="numberRowStyle(item)">
          <span v-if="item.prefix" class="sg-prefix">{{ item.prefix }}</span>
          <span class="sg-value">{{ formatValue(item.value) }}</span>
          <span v-if="item.unit" class="sg-unit">{{ item.unit }}</span>
        </div>

        <div v-if="item.label" class="sg-label" :style="{ color: palette.labelColor }">
          {{ item.label }}
        </div>

        <div v-if="trendResult" class="sg-trend-row">
          <span class="sg-trend" :class="trendClass(trendResult.direction)" :style="{ color: trendColor(trendResult.direction) }">
            <span class="sg-trend-arrow" aria-hidden="true">{{ trendArrow(trendResult.direction) }}</span>
            <span class="sg-trend-text">{{ trendResult.text }}</span>
          </span>
        </div>

        <div v-if="item.note" class="sg-note" :style="{ color: palette.noteColor }">
          {{ item.note }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-grid-component {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  padding: 0;
  background: transparent;
}

.sg-title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--article-ink, #1f2937);
  word-break: break-word;
  overflow-wrap: anywhere;
}

.sg-grid {
  display: grid;
  gap: 16px;
  width: 100%;
  min-width: 0;
}

.sg-grid.is-narrow {
  gap: 12px;
}

.sg-grid.is-plain {
  gap: 0;
}

.sg-item {
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  border: 0;
}

.sg-number-row {
  display: inline-flex;
  align-items: baseline;
  max-width: 100%;
  line-height: 1.2;
  letter-spacing: -0.02em;
  column-gap: 3px;
}

.sg-prefix {
  flex-shrink: 0;
  font-size: 0.62em;
  font-weight: 600;
  line-height: 1.2;
}

.sg-value {
  min-width: 0;
  font-size: 1em;
  font-weight: 700;
  line-height: 1.15;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.sg-unit {
  flex-shrink: 0;
  font-size: 0.42em;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0;
}

.sg-label {
  margin-top: 10px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.sg-trend-row {
  margin-top: 8px;
  line-height: 1.4;
}

.sg-trend {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  border-radius: 999px;
  column-gap: 3px;
  vertical-align: top;
}

.sg-trend.is-up {
  background-color: rgba(21, 128, 61, 0.1);
}

.sg-trend.is-down {
  background-color: rgba(220, 38, 38, 0.1);
}

.sg-trend.is-flat {
  background-color: rgba(107, 114, 128, 0.1);
}

.variant-plain .sg-trend {
  padding-right: 0;
  padding-left: 0;
  background-color: transparent;
}

.sg-trend-arrow {
  flex-shrink: 0;
}

.sg-trend-text {
  min-width: 0;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.sg-note {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
</style>
