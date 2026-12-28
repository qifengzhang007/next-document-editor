<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { ComponentType } from '../../types/article';
import type { AccordionGroup, AccordionItem, AccordionProps, SectionHeadingProps } from '../../types/article';
import { ARTICLE_DOCUMENT_PAGES_KEY, ARTICLE_NAVIGATOR_KEY } from '../../utils/articleContext';
import { ANCHOR_EXPAND_EVENT, dispatchAnchorExpand } from '../../utils/anchors';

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

const navHost = inject(ARTICLE_NAVIGATOR_KEY, undefined);
const documentPages = inject(ARTICLE_DOCUMENT_PAGES_KEY, undefined);

const items = computed(() => props.component.items ?? []);
const normalizedGroups = computed<AccordionGroup[]>(() => {
  const result: AccordionGroup[] = [];
  const seen = new Set<string>();
  for (const group of props.component.groups ?? []) {
    if (!group || typeof group.id !== 'string' || !group.id || seen.has(group.id)) continue;
    seen.add(group.id);
    result.push(group);
  }
  return result;
});
const hasGroups = computed(() => normalizedGroups.value.length > 0);

const groupedEntries = computed<Array<{
  key: string;
  group: AccordionGroup | null;
  entries: Array<{ item: AccordionItem; index: number }>;
}>>(() => {
  const groups = normalizedGroups.value;
  if (groups.length === 0) return [];
  const groupIds = new Set(groups.map((group) => group.id));
  const blocks: Array<{
    key: string;
    group: AccordionGroup | null;
    entries: Array<{ item: AccordionItem; index: number }>;
  }> = [];
  for (const group of groups) {
    const entries = items.value
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.groupId === group.id);
    if (entries.length > 0) {
      blocks.push({ key: group.id, group, entries });
    }
  }
  const ungrouped = items.value
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !item.groupId || !groupIds.has(item.groupId));
  if (ungrouped.length > 0) {
    blocks.push({ key: '__ungrouped__', group: null, entries: ungrouped });
  }
  return blocks;
});

const variant = computed(() => props.component.variant ?? 'card');
const accentColor = computed(() => (props.component.accentColor ?? '').trim() || 'var(--article-accent, #2f6bff)');
const allowMultiple = computed(() => Boolean(props.component.allowMultiple));

const rootStyle = computed<CSSProperties>(() => ({
  '--acc-accent': accentColor.value,
}));

const anchorTitleMap = computed(() => {
  const map = new Map<string, string>();
  const pages = documentPages?.value ?? [];
  for (const page of pages) {
    for (const comp of page.components ?? []) {
      if (comp.type === ComponentType.SectionHeading) {
        const section = comp as SectionHeadingProps;
        if (section.anchorId && !map.has(section.anchorId)) {
          map.set(section.anchorId, section.title || section.anchorId);
        }
      } else if (comp.type === ComponentType.Accordion) {
        const acc = comp as AccordionProps;
        if (acc.anchorId && !map.has(acc.anchorId)) map.set(acc.anchorId, acc.name || '折叠面板');
        for (const group of acc.groups ?? []) {
          if (group.anchorId && !map.has(group.anchorId)) map.set(group.anchorId, group.title || group.anchorId);
        }
        for (const entry of acc.items ?? []) {
          if (entry.anchorId && !map.has(entry.anchorId)) map.set(entry.anchorId, entry.title || entry.anchorId);
        }
      } else if ('items' in comp && Array.isArray((comp as { items?: unknown }).items)) {
        for (const raw of (comp as { items: Array<{ anchorId?: string; title?: string }> }).items) {
          if (raw && typeof raw.anchorId === 'string' && raw.anchorId && !map.has(raw.anchorId)) {
            map.set(raw.anchorId, raw.title || raw.anchorId);
          }
        }
      }
    }
  }
  return map;
});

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

function resolveAnchorLabel(target: string): string {
  const clean = (target || '').trim();
  if (!clean) return target;
  const known = anchorTitleMap.value.get(clean);
  if (known) return known;
  if (typeof document !== 'undefined') {
    const el = document.getElementById(clean);
    const text = el?.textContent?.replace(/\s+/g, ' ').trim();
    if (text) return text.length > 40 ? `${text.slice(0, 40)}…` : text;
  }
  return clean;
}

function openRelatedAnchor(target: string): void {
  const clean = (target || '').trim();
  if (!clean) return;
  if (navHost?.navigateToAnchor) {
    void navHost.navigateToAnchor(clean);
    return;
  }
  dispatchAnchorExpand(clean);
  void nextTick(() => {
    if (typeof document !== 'undefined') {
      document.getElementById(clean)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function handleAnchorExpandEvent(event: Event): void {
  const anchorId = (event as CustomEvent<{ anchorId?: string }>).detail?.anchorId?.trim();
  if (!anchorId) return;
  const matched = items.value.find((item) => item.anchorId === anchorId);
  if (!matched) return;
  if (allowMultiple.value) {
    if (!openIds.value.includes(matched.id)) {
      openIds.value = [...openIds.value, matched.id];
    }
  } else {
    openIds.value = [matched.id];
  }
  void nextTick(() => measure());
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
  if (typeof window !== 'undefined') {
    window.addEventListener(ANCHOR_EXPAND_EVENT, handleAnchorExpandEvent);
  }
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
  if (typeof window !== 'undefined') {
    window.removeEventListener(ANCHOR_EXPAND_EVENT, handleAnchorExpandEvent);
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div ref="rootRef" class="acc-root" :id="component.anchorId || undefined" :class="`is-${variant}`" :style="rootStyle">
    <template v-if="!hasGroups">
      <div v-for="(item, index) in items" :key="item.id" class="acc-item" :id="item.anchorId || undefined">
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
        <div v-if="item.relatedAnchors && item.relatedAnchors.length > 0" class="acc-related-links export-hide">
          <span class="acc-related-label">相关：</span>
          <button
            v-for="target in item.relatedAnchors"
            :key="target"
            type="button"
            class="acc-related-chip rich-text-no-drag"
            @click.stop="openRelatedAnchor(target)"
            @mousedown.stop
          >{{ resolveAnchorLabel(target) }}</button>
        </div>
      </div>
    </template>
    <template v-else>
      <template v-for="block in groupedEntries" :key="block.key">
        <div v-if="block.group" class="acc-group-header" :id="block.group.anchorId || undefined">
          <span class="acc-group-dot" aria-hidden="true"></span>
          <span class="acc-group-title">{{ block.group.title || '未命名分组' }}</span>
        </div>
        <div v-for="({ item, index }) in block.entries" :key="item.id" class="acc-item" :id="item.anchorId || undefined">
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
          <div v-if="item.relatedAnchors && item.relatedAnchors.length > 0" class="acc-related-links export-hide">
            <span class="acc-related-label">相关：</span>
            <button
              v-for="target in item.relatedAnchors"
              :key="target"
              type="button"
              class="acc-related-chip rich-text-no-drag"
              @click.stop="openRelatedAnchor(target)"
              @mousedown.stop
            >{{ resolveAnchorLabel(target) }}</button>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.acc-root {
  width: 100%;
  box-sizing: border-box;
  scroll-margin-top: 80px;
}

.acc-group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--article-ink, #1f2937);
  background: rgba(47, 107, 255, 0.07);
  border-left: 3px solid var(--acc-accent, #2f6bff);
  border-radius: 4px;
  scroll-margin-top: 80px;
}

.acc-root > .acc-group-header:first-child {
  margin-top: 0;
}

.acc-group-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--acc-accent, #2f6bff);
}

.acc-group-title {
  min-width: 0;
  word-break: break-word;
}

.acc-related-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 0 14px 10px;
}

.acc-related-label {
  font-size: 12px;
  color: var(--article-muted, #6b7280);
}

.acc-related-chip {
  max-width: 100%;
  padding: 2px 9px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--acc-accent, #2f6bff);
  background: rgba(47, 107, 255, 0.08);
  border: 1px solid rgba(47, 107, 255, 0.25);
  border-radius: 999px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.acc-related-chip:hover {
  background: rgba(47, 107, 255, 0.16);
}

.acc-item {
  scroll-margin-top: 80px;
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
  border-radius: var(--article-radius, 10px);
  box-shadow: var(--article-card-shadow, none);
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
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  color: var(--article-ink, #1f2937);
}

.acc-content {
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--article-ink, #374151);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
