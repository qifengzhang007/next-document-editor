<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { CalloutProps } from '../../types/article';

const props = defineProps<{
  component: CalloutProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const VARIANTS: Record<
  CalloutProps['variant'],
  { label: string; icon: string; color: string; bg: string; border: string }
> = {
  info: { label: '提示', icon: 'i', color: '#2f6bff', bg: '#eff5ff', border: '#c9dcff' },
  tip: { label: '建议', icon: '✦', color: '#0f766e', bg: '#ecfdf5', border: '#a7f3d0' },
  warning: { label: '注意', icon: '!', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
  danger: { label: '警告', icon: '✕', color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' },
  success: { label: '结论', icon: '✓', color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0' },
};

const rootRef = ref<HTMLElement | null>(null);
const isDarkSurface = ref(false);
let resizeObserver: ResizeObserver | null = null;
let themeObserver: MutationObserver | null = null;
const observedAncestors: HTMLElement[] = [];
let lastHeight = -1;
let disposed = false;

const variantKey = computed<CalloutProps['variant']>(() => {
  const raw = props.component.variant;
  return raw && VARIANTS[raw] ? raw : 'info';
});
const variant = computed(() => VARIANTS[variantKey.value]);
const accentColor = computed(() => (props.component.accentColor ?? '').trim() || variant.value.color);
const titleText = computed(() => (props.component.title ?? '').trim());
const contentText = computed(() => props.component.content ?? '');
const showIcon = computed(() => props.component.showIcon !== false);

function colorLuminance(color: string): number | null {
  const text = color.trim();
  const hex = text.replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(text);
  if (match) {
    return (0.299 * Number(match[1]) + 0.587 * Number(match[2]) + 0.114 * Number(match[3])) / 255;
  }
  return null;
}

function alphaColor(color: string, alpha: number): string {
  const hex = color.trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}, ${alpha})`;
  }
  return variant.value.bg;
}

function refreshSurfaceTone(): void {
  const el = rootRef.value;
  if (!el) return;
  const paper = getComputedStyle(el).getPropertyValue('--article-paper').trim();
  const luminance = colorLuminance(paper);
  isDarkSurface.value = luminance !== null && luminance < 0.45;
}

const rootStyle = computed<CSSProperties>(() => {
  const bg = isDarkSurface.value ? alphaColor(accentColor.value, 0.16) : variant.value.bg;
  const border = isDarkSurface.value ? alphaColor(accentColor.value, 0.42) : variant.value.border;
  return {
    '--callout-accent': accentColor.value,
    '--callout-bg': bg,
    '--callout-border': border,
    backgroundColor: bg,
    borderColor: border,
  };
});

function measure(): void {
  if (disposed) return;
  const el = rootRef.value;
  if (!el) return;
  const height = Math.round(el.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

function setupResizeObserver(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (typeof ResizeObserver === 'undefined' || !rootRef.value) return;
  resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(rootRef.value);
}

onMounted(() => {
  refreshSurfaceTone();
  nextTick(() => {
    refreshSurfaceTone();
    measure();
    setupResizeObserver();
    if (typeof MutationObserver !== 'undefined' && rootRef.value) {
      themeObserver = new MutationObserver(() => {
        refreshSurfaceTone();
        nextTick(measure);
      });
      let current: HTMLElement | null = rootRef.value.parentElement;
      while (current && current !== document.body) {
        observedAncestors.push(current);
        themeObserver.observe(current, { attributes: true, attributeFilter: ['style'] });
        current = current.parentElement;
      }
    }
  });
});

watch(
  () => props.component,
  () => {
    nextTick(() => measure());
  },
  { deep: true },
);

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
  themeObserver?.disconnect();
  themeObserver = null;
  observedAncestors.length = 0;
});
</script>

<template>
  <div
    ref="rootRef"
    class="callout-card"
    :class="`is-${variantKey}`"
    :style="rootStyle"
    role="note"
  >
    <div v-if="showIcon" class="callout-icon" aria-hidden="true">
      {{ variant.icon }}
    </div>
    <div class="callout-main">
      <div v-if="titleText" class="callout-title">{{ titleText }}</div>
      <div class="callout-content">{{ contentText }}</div>
    </div>
  </div>
</template>

<style scoped>
.callout-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--callout-border, #c9dcff);
  border-left: 4px solid var(--callout-accent, #2f6bff);
  border-radius: var(--article-radius, 10px);
  box-shadow: var(--article-card-shadow, none);
  background: var(--callout-bg, #eff5ff);
  box-sizing: border-box;
}

.callout-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-top: 1px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: var(--callout-accent, #2f6bff);
  border-radius: 50%;
}

.callout-main {
  flex: 1;
  min-width: 0;
}

.callout-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--article-ink, #1f2937);
}

.callout-content {
  margin-top: 3px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--article-ink, #374151);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
