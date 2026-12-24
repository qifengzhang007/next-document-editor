<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { AccordionProps } from '../../types/article';

const props = defineProps<{
  component: AccordionProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const openIds = ref<string[]>([]);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const items = computed(() => props.component.items ?? []);
const variant = computed(() => props.component.variant ?? 'card');
const accentColor = computed(() => (props.component.accentColor ?? '').trim() || 'var(--article-accent, #2f6bff)');
const allowMultiple = computed(() => Boolean(props.component.allowMultiple));

const rootStyle = computed<CSSProperties>(() => ({
  '--acc-accent': accentColor.value,
}));

let lastItemKey = '';

function initOpenState(): void {
  const key = items.value.map((item) => item.id).join('|');
  if (key === lastItemKey) {
    const ids = new Set(items.value.map((item) => item.id));
    openIds.value = openIds.value.filter((id) => ids.has(id));
    return;
  }
  lastItemKey = key;
  if (props.component.defaultOpenFirst !== false && items.value[0]) {
    openIds.value = [items.value[0].id];
  } else {
    openIds.value = [];
  }
}

function toggleItem(id: string): void {
  if (openIds.value.includes(id)) {
    openIds.value = openIds.value.filter((entry) => entry !== id);
  } else if (allowMultiple.value) {
    openIds.value = [...openIds.value, id];
  } else {
    openIds.value = [id];
  }
  nextTick(() => measure());
}

function isOpen(id: string): boolean {
  return openIds.value.includes(id);
}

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
  initOpenState();
  nextTick(() => {
    measure();
    setupResizeObserver();
  });
});

watch(
  () => props.component,
  () => {
    initOpenState();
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
  <div ref="rootRef" class="acc-root" :class="`is-${variant}`" :style="rootStyle">
    <div v-for="(item, index) in items" :key="item.id" class="acc-item">
      <button
        type="button"
        class="acc-header export-hide"
        :aria-expanded="isOpen(item.id)"
        @mousedown.stop
        @click.stop="toggleItem(item.id)"
      >
        <span class="acc-index">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="acc-title">{{ item.title || '未命名条目' }}</span>
        <span class="acc-arrow" :class="{ 'is-open': isOpen(item.id) }" aria-hidden="true">⌄</span>
      </button>
      <div
        class="acc-body"
        :class="{ 'is-collapsed': !isOpen(item.id) }"
      >
        <div class="acc-body-title">{{ item.title || '未命名条目' }}</div>
        <div class="acc-content">{{ item.content }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.acc-root {
  width: 100%;
  box-sizing: border-box;
}

.acc-root.is-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.acc-root.is-card .acc-item {
  overflow: hidden;
  background: #ffffff;
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: 10px;
}

.acc-root.is-plain .acc-item {
  border-bottom: 1px solid var(--article-line, #e5e7eb);
}

.acc-root.is-plain .acc-item:last-child {
  border-bottom: none;
}

.acc-root.is-separator {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.acc-root.is-separator .acc-item {
  padding-left: 12px;
  border-left: 3px solid var(--acc-accent, #2f6bff);
}

.acc-header {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  font-size: 14px;
  font-weight: 600;
  color: var(--article-ink, #1f2937);
  text-align: left;
  background: transparent;
  border: none;
  cursor: pointer;
}

.acc-root.is-card .acc-header {
  background: #f8fafc;
}

.acc-header:hover {
  color: var(--acc-accent, #2f6bff);
}

.acc-index {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: var(--acc-accent, #2f6bff);
  letter-spacing: 0.4px;
}

.acc-title {
  flex: 1;
  min-width: 0;
  line-height: 1.5;
}

.acc-arrow {
  flex-shrink: 0;
  font-size: 16px;
  line-height: 1;
  color: var(--article-muted, #6b7280);
  transition: transform 0.18s ease;
}

.acc-arrow.is-open {
  transform: rotate(180deg);
}

.acc-body {
  padding: 4px 14px 14px;
}

.acc-body.is-collapsed {
  display: none;
}

.acc-body-title {
  display: none;
}

.acc-content {
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--article-ink, #374151);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
