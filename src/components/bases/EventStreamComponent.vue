<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { EventStreamItem, EventStreamProps } from '../../types/article';
import { compareTimelineSortKeys } from '../../utils/timeline';

const props = defineProps<{
  component: EventStreamProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = 0;

const localActiveCategory = ref<string | null>(null);
const activeCategoryId = computed(() => localActiveCategory.value ?? props.component.activeCategoryId ?? '');
const localSortOrder = ref<'asc' | 'desc'>(props.component.sortOrder === 'asc' ? 'asc' : 'desc');
const expandedIds = ref<Set<string>>(new Set());

watch(
  () => props.component.sortOrder,
  (value) => {
    localSortOrder.value = value === 'asc' ? 'asc' : 'desc';
  },
);

const categories = computed(() => props.component.categories ?? []);
const totalCount = computed(() => (props.component.items ?? []).length);

const categoryCountMap = computed(() => {
  const counts: Record<string, number> = {};
  for (const item of props.component.items ?? []) {
    if (!item.categoryId) continue;
    counts[item.categoryId] = (counts[item.categoryId] ?? 0) + 1;
  }
  return counts;
});

function selectCategory(categoryId: string): void {
  localActiveCategory.value = categoryId;
  if (props.component.syncCategoryQuery === false) return;

  const params = new URLSearchParams(window.location.search);
  const key = `es_${props.component.id}`;
  if (categoryId === '') {
    params.delete(key);
  } else {
    params.set(key, categoryId);
  }
  const paramsStr = params.toString();
  window.history.replaceState(
    null,
    '',
    window.location.pathname + (paramsStr ? '?' + paramsStr : '') + window.location.hash,
  );
}

function initCategoryFromQuery(): void {
  if (props.component.syncCategoryQuery === false || props.component.showCategories === false) return;
  const queryCategory = new URLSearchParams(window.location.search).get(`es_${props.component.id}`);
  if (queryCategory !== null && categories.value.some((category) => category.id === queryCategory)) {
    localActiveCategory.value = queryCategory;
  }
}

function isExpanded(id: string): boolean {
  return expandedIds.value.has(id);
}

function toggleDetail(id: string): void {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedIds.value = next;
}

function handleAnchorClick(item: EventStreamItem): void {
  const anchorId = item.anchorId;
  if (!anchorId) return;

  const hash = `#${encodeURIComponent(anchorId)}`;
  window.history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search + hash,
  );
  document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  } catch {
    // 剪贴板权限受限时静默忽略
  }
}

function toggleSortOrder(): void {
  localSortOrder.value = localSortOrder.value === 'asc' ? 'desc' : 'asc';
}

const visibleItems = computed(() => {
  const allItems = props.component.items ?? [];
  const activeId = activeCategoryId.value;
  const filtered = activeId ? allItems.filter((item) => item.categoryId === activeId) : allItems;
  return [...filtered].sort((a, b) =>
    compareTimelineSortKeys(a.time ?? '', b.time ?? '', a.sortTime, b.sortTime, localSortOrder.value),
  );
});

function getSourceInitial(name: string | undefined): string {
  const trimmed = (name ?? '').trim();
  return trimmed ? Array.from(trimmed)[0] : '源';
}

function resolveMediaPosition(item: EventStreamItem): 'left' | 'bottom' {
  return item.mediaPosition ?? props.component.mediaPosition ?? 'bottom';
}

function getMediaStyle(item: EventStreamItem): Record<string, string> {
  const style: Record<string, string> = {
    borderRadius: `${item.imageBorderRadius ?? 8}px`,
  };
  if (typeof item.imageWidth === 'number' && item.imageWidth > 0) {
    style.width = `${item.imageWidth}px`;
    style.maxWidth = '100%';
  } else if (resolveMediaPosition(item) === 'left') {
    style.width = '112px';
  }
  if (typeof item.imageHeight === 'number' && item.imageHeight > 0) {
    style.height = `${item.imageHeight}px`;
  } else if (resolveMediaPosition(item) === 'left') {
    style.height = '84px';
  }
  return style;
}

function getBadgeStyle(item: EventStreamItem): Record<string, string> {
  const color = item.badgeColor || '#e8475b';
  if (props.component.badgeVariant === 'outline') {
    return {
      backgroundColor: 'transparent',
      border: `1px solid ${color}`,
      color: props.component.badgeTextColor || color,
      height: '19px',
    };
  }
  return {
    backgroundColor: color,
    color: props.component.badgeTextColor || '#ffffff',
  };
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
  const height = Math.ceil(root.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  initCategoryFromQuery();
  measureHeight();
  if (rootRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureHeight());
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="event-stream-component"
    :style="{
      '--es-accent': component.accentColor || 'var(--article-accent, #2f6bff)',
    } as Record<string, string>"
  >
    <!-- 分类筛选 -->
    <div
      v-if="component.showCategories && categories.length > 0"
      class="es-tabs"
      :class="{ 'is-plain': component.tabVariant === 'plain' }"
    >
      <button
        type="button"
        class="es-tab"
        :class="{ active: activeCategoryId === '' }"
        @mousedown.stop
        @click.stop="selectCategory('')"
      >
        <span class="es-tab-name">全部</span>
        <span class="es-tab-count">{{ totalCount }}</span>
      </button>
      <button
        v-for="category in categories"
        :key="category.id"
        type="button"
        class="es-tab"
        :class="{ active: activeCategoryId === category.id }"
        @mousedown.stop
        @click.stop="selectCategory(category.id)"
      >
        <span class="es-tab-name">{{ category.name }}</span>
        <span class="es-tab-count">{{ categoryCountMap[category.id] ?? 0 }}</span>
      </button>
    </div>

    <div
      v-if="component.showSortHint"
      class="es-sort-hint"
      title="点击切换时间正/倒序"
      @mousedown.stop
      @click.stop="toggleSortOrder"
    >
      <span class="es-sort-text">
        {{ localSortOrder === 'asc' ? '时间正序' : '时间倒序' }}
      </span>
    </div>

    <div v-if="visibleItems.length === 0" class="es-empty">
      暂无事件内容
    </div>

    <div
      v-else
      class="es-list"
      :class="{ 'has-line': component.showTimelineLine }"
    >
      <span
        v-if="component.showTimelineLine"
        class="es-line"
        :style="
          component.lineDashed
            ? { borderLeft: `2px dashed ${component.lineColor || '#d9e1f2'}`, width: '0px' }
            : { backgroundColor: component.lineColor || '#d9e1f2' }
        "
      />

      <div
        v-for="item in visibleItems"
        :key="item.id"
        :id="item.anchorId ? item.anchorId : undefined"
        class="es-item"
      >
        <span
          v-if="component.showTimelineLine"
          class="es-dot"
          :style="{ borderColor: component.nodeColor || '#5b7bd5' }"
        />

        <div class="es-body">
          <div class="es-meta">
            <span
              class="es-time"
              :style="{ color: item.timeColor || component.timeColor || '#909399' }"
            >{{ item.time }}</span>
            <span
              v-if="item.badge"
              class="es-badge"
              :style="getBadgeStyle(item)"
            >{{ item.badge }}</span>
            <button
              v-if="item.anchorId"
              type="button"
              class="es-anchor-btn export-hide rich-text-no-drag"
              title="复制/定位到该条目锚点"
              @mousedown.stop
              @click.stop="handleAnchorClick(item)"
            >#</button>
          </div>

          <div
            class="es-title"
            :style="{ color: item.titleColor || component.titleColor || '#303133' }"
          >{{ item.title }}</div>

          <div
            v-if="item.description"
            class="es-desc"
            :style="{ color: item.descriptionColor || component.descriptionColor || '#606266' }"
          >{{ item.description }}</div>

          <button
            v-if="component.expandable !== false && item.detail?.trim()"
            type="button"
            class="es-detail-toggle export-hide rich-text-no-drag"
            @mousedown.stop
            @click.stop="toggleDetail(item.id)"
          >{{ isExpanded(item.id) ? '收起详情' : '展开详情' }}</button>
          <div
            v-if="item.detail?.trim()"
            class="es-detail"
            :class="{ 'is-collapsed': !isExpanded(item.id) }"
          >{{ item.detail }}</div>

          <!-- 左图右文布局 -->
          <div
            v-if="item.imageUrl && resolveMediaPosition(item) === 'left'"
            class="es-media-row"
          >
            <img
              class="es-media-image is-left"
              :src="item.imageUrl"
              :alt="item.title"
              :style="getMediaStyle(item)"
              draggable="false"
            />
            <div class="es-source-wrap">
              <a
                v-if="(item.sourceName || item.sourceAvatar || item.sourceText) && item.sourceUrl?.trim()"
                class="es-source es-source-link rich-text-no-drag"
                :href="item.sourceUrl"
                target="_blank"
                rel="noopener noreferrer"
                :style="{ backgroundColor: component.cardBackgroundColor || '#f5f6f8' }"
                @mousedown.stop
                @click.stop
              >
                <span class="es-source-avatar">
                  <img
                    v-if="item.sourceAvatar"
                    :src="item.sourceAvatar"
                    :alt="item.sourceName || '来源'"
                    draggable="false"
                  />
                  <template v-else>{{ getSourceInitial(item.sourceName) }}</template>
                </span>
                <div class="es-source-content">
                  <span v-if="item.sourceName" class="es-source-name">{{ item.sourceName }}<span class="es-source-external">↗</span>：</span>
                  <span class="es-source-text">{{ item.sourceText }}</span>
                </div>
              </a>
              <div
                v-else-if="item.sourceName || item.sourceAvatar || item.sourceText"
                class="es-source"
                :style="{ backgroundColor: component.cardBackgroundColor || '#f5f6f8' }"
              >
                <span class="es-source-avatar">
                  <img
                    v-if="item.sourceAvatar"
                    :src="item.sourceAvatar"
                    :alt="item.sourceName || '来源'"
                    draggable="false"
                  />
                  <template v-else>{{ getSourceInitial(item.sourceName) }}</template>
                </span>
                <div class="es-source-content">
                  <span v-if="item.sourceName" class="es-source-name">{{ item.sourceName }}：</span>
                  <span class="es-source-text">{{ item.sourceText }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="item.imageUrl && resolveMediaPosition(item) !== 'left'" class="es-media">
            <img
              class="es-media-image"
              :src="item.imageUrl"
              :alt="item.title"
              :style="getMediaStyle(item)"
              draggable="false"
            />
          </div>

          <a
            v-if="(item.sourceName || item.sourceAvatar || item.sourceText) && (!item.imageUrl || resolveMediaPosition(item) !== 'left') && item.sourceUrl?.trim()"
            class="es-source es-source-link rich-text-no-drag"
            :href="item.sourceUrl"
            target="_blank"
            rel="noopener noreferrer"
            :style="{ backgroundColor: component.cardBackgroundColor || '#f5f6f8' }"
            @mousedown.stop
            @click.stop
          >
            <span class="es-source-avatar">
              <img
                v-if="item.sourceAvatar"
                :src="item.sourceAvatar"
                :alt="item.sourceName || '来源'"
                draggable="false"
              />
              <template v-else>{{ getSourceInitial(item.sourceName) }}</template>
            </span>
            <div class="es-source-content">
              <span v-if="item.sourceName" class="es-source-name">{{ item.sourceName }}<span class="es-source-external">↗</span>：</span>
              <span class="es-source-text">{{ item.sourceText }}</span>
            </div>
          </a>
          <div
            v-else-if="(item.sourceName || item.sourceAvatar || item.sourceText) && (!item.imageUrl || resolveMediaPosition(item) !== 'left')"
            class="es-source"
            :style="{ backgroundColor: component.cardBackgroundColor || '#f5f6f8' }"
          >
            <span class="es-source-avatar">
              <img
                v-if="item.sourceAvatar"
                :src="item.sourceAvatar"
                :alt="item.sourceName || '来源'"
                draggable="false"
              />
              <template v-else>{{ getSourceInitial(item.sourceName) }}</template>
            </span>
            <div class="es-source-content">
              <span
                v-if="item.sourceName"
                class="es-source-name"
              >{{ item.sourceName }}：</span>
              <span class="es-source-text">{{ item.sourceText }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.event-stream-component {
  width: 100%;
  height: auto;
  min-height: 60px;
  padding: 16px 20px;
  box-sizing: border-box;
  user-select: none;
}

.es-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.es-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  color: #4b5563;
  font-size: 13px;
  line-height: 1.4;
  background-color: #f2f3f5;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition: color 0.2s, background-color 0.2s, border-color 0.2s;
}

.es-tab:hover {
  color: var(--es-accent);
}

.es-tab.active {
  color: var(--es-accent);
  background-color: rgba(127, 127, 127, 0.08);
  border-color: var(--es-accent);
}

.es-tabs.is-plain {
  gap: 18px;
  border-bottom: 1px solid var(--article-line, #e5e7eb);
}

.es-tabs.is-plain .es-tab {
  padding: 6px 2px 10px;
  background-color: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  border-radius: 0;
}

.es-tabs.is-plain .es-tab.active {
  color: var(--es-accent);
  background-color: transparent;
  border-bottom-color: var(--es-accent);
}

.es-tab-count {
  color: inherit;
  font-size: 12px;
  opacity: 0.72;
}

.es-sort-hint {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  color: var(--es-accent);
  font-size: 12px;
  cursor: pointer;
}

.es-sort-text::before {
  content: '⇅ ';
  font-size: 13px;
}

.es-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  color: #909399;
  font-size: 13px;
  background-color: rgba(245, 247, 250, 0.85);
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  box-sizing: border-box;
}

.es-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.es-line {
  position: absolute;
  top: 6px;
  bottom: 10px;
  left: 6px;
  width: 2px;
  pointer-events: none;
}

.es-item {
  position: relative;
  min-width: 0;
  scroll-margin-top: 80px;
}

.es-list.has-line .es-item {
  padding-left: 24px;
}

.es-dot {
  position: absolute;
  top: 5px;
  left: 1px;
  width: 10px;
  height: 10px;
  background-color: #ffffff;
  border: 2px solid #5b7bd5;
  border-radius: 50%;
  box-sizing: border-box;
  z-index: 1;
}

.es-body {
  min-width: 0;
}

.es-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 3px;
}

.es-time {
  font-size: 12px;
  line-height: 1.4;
}

.es-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 6px;
  color: #ffffff;
  font-size: 11px;
  line-height: 1;
  border-radius: 9px;
  box-sizing: border-box;
}

.es-title {
  font-size: 16px;
  font-weight: 500;
  line-height: 1.5;
  word-break: break-word;
}

.es-desc {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-line;
  word-break: break-word;
}

.es-anchor-btn {
  padding: 0 4px;
  color: var(--es-accent, var(--article-accent, #2f6bff));
  font-size: 12px;
  line-height: 1.4;
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  opacity: 0.65;
}

.es-anchor-btn:hover {
  opacity: 1;
}

.es-detail-toggle {
  display: block;
  margin-top: 4px;
  padding: 0;
  color: var(--es-accent, var(--article-accent, #2f6bff));
  font-size: 12px;
  line-height: 1.5;
  background: transparent;
  border: none;
  cursor: pointer;
}

.es-detail {
  margin-top: 6px;
  padding: 8px 10px;
  color: var(--article-ink, #4b5563);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-line;
  word-break: break-word;
  background-color: rgba(127, 127, 127, 0.06);
  border-left: 2px solid var(--es-accent, var(--article-accent, #2f6bff));
  border-radius: 4px;
}

.es-detail.is-collapsed {
  display: none;
}

.es-media {
  margin-top: 8px;
}

.es-media-row {
  display: flex;
  align-items: stretch;
  gap: 12px;
  margin-top: 8px;
}

.es-media-image {
  display: block;
  max-width: 100%;
  object-fit: cover;
}

.es-media-image.is-left {
  flex-shrink: 0;
}

.es-source-wrap {
  flex: 1;
  min-width: 0;
}

.es-source-wrap .es-source {
  margin-top: 0;
  height: 100%;
}

.es-source {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  box-sizing: border-box;
}

.es-source-avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  overflow: hidden;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  background-color: #5b7bd5;
  border-radius: 50%;
}

.es-source-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.es-source-content {
  display: -webkit-box;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #606266;
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.es-source-link {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.es-source-name {
  color: #4b5563;
  font-weight: 600;
}

.es-source-external {
  margin-left: 2px;
  font-size: 10px;
  font-weight: 400;
  opacity: 0.75;
}

.es-source-text {
  color: inherit;
}
</style>
