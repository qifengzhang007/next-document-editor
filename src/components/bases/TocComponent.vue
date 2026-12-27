<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import type { TocProps } from '../../types/article';
import type { ComponentProps } from '../../types/article';
import { ARTICLE_ROOT_KEY, collectOutlineHeadings, escapeSelectorValue } from '../../utils/layout';
import type { OutlineHeadingItem } from '../../utils/layout';
import {
  ARTICLE_DOCUMENT_COMPONENTS_KEY,
  ARTICLE_DOCUMENT_PAGES_KEY,
  ARTICLE_NAVIGATOR_KEY,
  collectDocumentHeadings,
} from '../../utils/articleContext';

const props = defineProps<{
  component: TocProps;
  readonly?: boolean;
  allComponents?: ComponentProps[];
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const injectedRoot = inject(ARTICLE_ROOT_KEY, null);
const documentPages = inject(ARTICLE_DOCUMENT_PAGES_KEY, null);
const documentComponents = inject(ARTICLE_DOCUMENT_COMPONENTS_KEY, null);
const navHost = inject(ARTICLE_NAVIGATOR_KEY, null);
const activeAnchorId = ref('');
const progressPercent = ref(0);
const pointerDownPos = ref<{ x: number; y: number } | null>(null);

let resizeObserver: ResizeObserver | null = null;
let rafId: number | null = null;
let lastHeight = -1;

const accentColor = computed(
  () => props.component.accentColor?.trim() || 'var(--article-accent, #2f6bff)',
);

const headings = computed<OutlineHeadingItem[]>(() => {
  const maxLevel = props.component.maxLevel ?? 3;
  const includeRichText = props.component.includeRichTextHeadings !== false;
  if (documentPages?.value) {
    return collectDocumentHeadings(documentPages.value, maxLevel, includeRichText);
  }
  const source =
    documentComponents?.value && documentComponents.value.length > 0
      ? documentComponents.value
      : props.allComponents ?? [];
  return collectOutlineHeadings(source, maxLevel, includeRichText);
});

function getRootElement(): HTMLElement | null {
  if (injectedRoot?.value) return injectedRoot.value;
  const closest = rootRef.value?.closest<HTMLElement>('.preview-content, .canvas');
  return closest ?? rootRef.value?.parentElement ?? null;
}

function findAnchorElement(anchorId: string): HTMLElement | null {
  const root = getRootElement();
  if (!root || !anchorId) return null;
  return root.querySelector<HTMLElement>('#' + escapeSelectorValue(anchorId));
}

function updateScrollState(): void {
  rafId = null;
  const root = getRootElement();
  const list = headings.value;
  if (list.length > 0) {
    const readingLine = 140;
    let firstVisibleId = '';
    let currentId = '';
    for (const heading of list) {
      const el = findAnchorElement(heading.anchorId);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (el.offsetParent === null && rect.width === 0 && rect.height === 0) continue;
      if (rect.width === 0 || rect.height === 0) continue;
      if (!firstVisibleId) firstVisibleId = heading.anchorId;
      if (rect.top <= readingLine) {
        currentId = heading.anchorId;
      }
    }
    activeAnchorId.value = currentId || firstVisibleId;
  } else {
    activeAnchorId.value = '';
  }

  if (root) {
    const rootRect = root.getBoundingClientRect();
    const anchor = window.innerHeight * 0.35;
    const ratio = (anchor - rootRect.top) / Math.max(1, rootRect.height);
    progressPercent.value = Math.min(100, Math.max(0, Math.round(ratio * 100)));
  }
}

function scheduleScrollUpdate(): void {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(updateScrollState);
}

function handleItemClick(heading: OutlineHeadingItem, event: MouseEvent | KeyboardEvent): void {
  event.preventDefault();
  event.stopPropagation();
  if (event instanceof MouseEvent && pointerDownPos.value) {
    const dx = Math.abs(event.clientX - pointerDownPos.value.x);
    const dy = Math.abs(event.clientY - pointerDownPos.value.y);
    pointerDownPos.value = null;
    if (dx > 5 || dy > 5) return; // 拖拽后松手不触发目录跳转
  }
  if (navHost) {
    void navHost.navigateToAnchor(heading.anchorId);
    activeAnchorId.value = heading.anchorId;
    return;
  }
  const target = findAnchorElement(heading.anchorId);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    window.history.replaceState(null, '', `#${heading.anchorId}`);
  } catch {
    // 部分沙箱环境禁止修改 history 时忽略
  }
  activeAnchorId.value = heading.anchorId;
  scheduleScrollUpdate();
}

function measure(): void {
  const el = rootRef.value;
  if (!el) return;
  const height = Math.ceil(el.getBoundingClientRect().height);
  if (height > 0 && Math.abs(height - lastHeight) >= 1) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  measure();
  updateScrollState();
  window.addEventListener('scroll', scheduleScrollUpdate, { capture: true, passive: true });
  window.addEventListener('resize', scheduleScrollUpdate, { passive: true });
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      measure();
      scheduleScrollUpdate();
    });
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', scheduleScrollUpdate, true);
  window.removeEventListener('resize', scheduleScrollUpdate);
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
});
</script>

<template>
  <div ref="rootRef" class="toc-component">
    <div
      class="toc-card profile-no-drag"
      :class="{ 'is-sticky': component.sticky }"
      :style="{
        '--toc-accent': accentColor,
      } as Record<string, string>"
    >
      <div class="toc-head">
        <span class="toc-title">{{ component.title || '本文目录' }}</span>
        <span v-if="headings.length > 0" class="toc-count">{{ headings.length }} 节</span>
      </div>

      <div v-if="component.showProgress" class="toc-progress-track">
        <div class="toc-progress-bar" :style="{ width: `${progressPercent}%` }" />
      </div>

      <div v-if="headings.length > 0" class="toc-list">
        <div
          v-for="heading in headings"
          :key="heading.id"
          class="toc-item"
          :class="{ 'is-active': activeAnchorId === heading.anchorId, 'is-sub': heading.level === 3 }"
          :data-anchor-id="heading.anchorId"
          role="link"
          tabindex="0"
          @mousedown="pointerDownPos = { x: $event.clientX, y: $event.clientY }"
          @click="handleItemClick(heading, $event)"
          @keydown.enter="handleItemClick(heading, $event)"
        >
          <span class="toc-item-dot" />
          <span class="toc-item-text">{{ heading.title }}</span>
        </div>
      </div>
      <div v-else class="toc-empty">正文中添加「章节标题」或富文本 H2/H3 后自动生成目录</div>
    </div>
  </div>
</template>

<style scoped>
.toc-component {
  width: 100%;
  box-sizing: border-box;
}

.toc-card {
  padding: 18px 22px;
  background-color: var(--toc-surface, rgba(255, 255, 255, 0.75));
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: var(--article-radius, 12px);
  box-shadow: var(--article-card-shadow, none);
  box-sizing: border-box;
}

.toc-card.is-sticky {
  position: sticky;
  top: 16px;
  z-index: 15;
}

.toc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.toc-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--article-ink, #1f2937);
  letter-spacing: 0.5px;
}

.toc-count {
  font-size: 12px;
  color: var(--article-muted, #6b7280);
}

.toc-progress-track {
  height: 3px;
  margin-top: 12px;
  background-color: rgba(127, 127, 127, 0.14);
  border-radius: 3px;
  overflow: hidden;
}

.toc-progress-bar {
  height: 100%;
  background-color: var(--toc-accent);
  transition: width 0.15s linear;
}

.toc-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 6px 24px;
  margin-top: 12px;
}

.toc-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--article-ink, #374151);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.toc-item.is-sub {
  padding-left: 20px;
  font-size: 13px;
}

.toc-item:hover {
  background-color: rgba(127, 127, 127, 0.08);
  color: var(--toc-accent);
}

.toc-item.is-active {
  color: var(--toc-accent);
  font-weight: 700;
  background-color: rgba(127, 127, 127, 0.07);
}

.toc-item-dot {
  flex-shrink: 0;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
}

.toc-item.is-active .toc-item-dot {
  opacity: 1;
}

.toc-item-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toc-empty {
  margin-top: 10px;
  font-size: 13px;
  color: var(--article-muted, #6b7280);
}
</style>
