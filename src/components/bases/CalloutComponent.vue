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
let resizeObserver: ResizeObserver | null = null;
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

const rootStyle = computed<CSSProperties>(() => ({
  '--callout-accent': accentColor.value,
  '--callout-bg': variant.value.bg,
  '--callout-border': variant.value.border,
  backgroundColor: variant.value.bg,
  borderColor: variant.value.border,
}));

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
  nextTick(() => {
    measure();
    setupResizeObserver();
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
