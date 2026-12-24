<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowDown, CaretRight, Document } from '@element-plus/icons-vue';
import type { ArticlePage } from '../../types/article';
import { collectOutlineHeadings } from '../../utils/layout';
import type { OutlineHeadingItem } from '../../utils/layout';

interface OutlineGroup {
  page: ArticlePage;
  pageIndex: number;
  title: string;
  headings: OutlineHeadingItem[];
}

const props = defineProps<{
  pages: ArticlePage[];
  activePageId: string;
  activeAnchorId: string;
  documentTitle: string;
}>();

const emit = defineEmits<{
  'navigate-page': [pageId: string];
  'navigate-anchor': [anchorId: string];
}>();

const expandedMap = ref<Record<string, boolean>>({});

const groups = computed<OutlineGroup[]>(() =>
  props.pages.map((page, pageIndex) => {
    const headings = collectOutlineHeadings(page.components ?? [], 3, true).filter(
      (heading) => heading.level === 2 || heading.level === 3,
    );
    const title =
      page.title?.trim() || headings[0]?.title?.trim() || '未命名页面';
    return { page, pageIndex, title, headings };
  }),
);

const isSinglePage = computed(() => props.pages.length <= 1);

function initExpanded(): void {
  const prev = expandedMap.value;
  const hadPrevious = Object.keys(prev).length > 0;
  const next: Record<string, boolean> = {};
  const defaultOpenOnlyCurrent = props.pages.length > 20;
  for (const page of props.pages) {
    if (hadPrevious && page.id in prev) {
      next[page.id] = prev[page.id];
    } else {
      next[page.id] = defaultOpenOnlyCurrent ? page.id === props.activePageId : true;
    }
  }
  expandedMap.value = next;
}

watch(() => props.pages, initExpanded, { immediate: true });

watch(
  () => props.activePageId,
  (pageId) => {
    if (props.pages.length > 20 && pageId && !expandedMap.value[pageId]) {
      expandedMap.value = { ...expandedMap.value, [pageId]: true };
    }
  },
);

function isExpanded(pageId: string): boolean {
  return expandedMap.value[pageId] !== false;
}

function toggleGroup(pageId: string): void {
  expandedMap.value = { ...expandedMap.value, [pageId]: !isExpanded(pageId) };
}

function expandAll(): void {
  const next: Record<string, boolean> = {};
  for (const page of props.pages) next[page.id] = true;
  expandedMap.value = next;
}

function collapseAll(): void {
  const next: Record<string, boolean> = {};
  for (const page of props.pages) next[page.id] = false;
  expandedMap.value = next;
}

function handlePageClick(pageId: string): void {
  emit('navigate-page', pageId);
}

function handleAnchorClick(anchorId: string): void {
  if (anchorId) emit('navigate-anchor', anchorId);
}
</script>

<template>
  <div class="outline-panel">
    <div class="outline-toolbar">
      <span class="outline-summary">
        {{ isSinglePage ? '章节大纲' : `共 ${pages.length} 页` }}
      </span>
      <div class="outline-toolbar-actions">
        <button type="button" class="outline-mini-btn" @click="expandAll">全部展开</button>
        <span class="outline-toolbar-sep">·</span>
        <button type="button" class="outline-mini-btn" @click="collapseAll">全部收起</button>
      </div>
    </div>

    <div class="outline-tree-body">
      <!-- 单页：文档标题 + 回到顶部 + 扁平 H2/H3 -->
      <template v-if="isSinglePage && groups.length > 0">
        <div class="outline-doc-title" :title="documentTitle">{{ documentTitle || '未命名文档' }}</div>
        <div
          class="outline-top-item"
          :class="{ 'is-active-page': activePageId === groups[0].page.id && !activeAnchorId }"
          :data-outline-page-id="groups[0].page.id"
          role="button"
          tabindex="0"
          @click="handlePageClick(groups[0].page.id)"
          @keydown.enter="handlePageClick(groups[0].page.id)"
        >
          <el-icon class="outline-doc-icon"><Document /></el-icon>
          <span class="outline-item-label">第 1 页 · 回到页面顶部</span>
        </div>
        <div class="outline-flat-headings">
          <div
            v-for="heading in groups[0].headings"
            :key="heading.id"
            class="outline-heading-item"
            :class="{ 'is-level-3': heading.level === 3, 'is-active': activeAnchorId === heading.anchorId }"
            :data-anchor-id="heading.anchorId"
            :title="heading.title"
            role="link"
            tabindex="0"
            @click="handleAnchorClick(heading.anchorId)"
            @keydown.enter="handleAnchorClick(heading.anchorId)"
          >
            <span class="outline-heading-dot" />
            <span class="outline-item-label">{{ heading.title }}</span>
          </div>
        </div>
      </template>

      <!-- 多页：按页分组 -->
      <template v-else>
        <div v-for="group in groups" :key="group.page.id" class="outline-page-group">
          <div
            class="outline-group-row"
            :class="{ 'is-current-page': activePageId === group.page.id }"
            :data-outline-page-id="group.page.id"
          >
            <button
              type="button"
              class="outline-group-toggle"
              :aria-label="isExpanded(group.page.id) ? '收起本页章节' : '展开本页章节'"
              @click.stop="toggleGroup(group.page.id)"
            >
              <el-icon :size="12">
                <ArrowDown v-if="isExpanded(group.page.id)" />
                <CaretRight v-else />
              </el-icon>
            </button>
            <button
              type="button"
              class="outline-group-link"
              :title="`跳转到第 ${group.pageIndex + 1} 页：${group.title}`"
              @click="handlePageClick(group.page.id)"
            >
              <span class="outline-page-badge">第 {{ group.pageIndex + 1 }} 页</span>
              <span class="outline-group-title">{{ group.title }}</span>
            </button>
          </div>

          <div v-show="isExpanded(group.page.id)" class="outline-group-children">
            <div
              v-for="heading in group.headings"
              :key="heading.id"
              class="outline-heading-item"
              :class="{ 'is-level-3': heading.level === 3, 'is-active': activeAnchorId === heading.anchorId }"
              :data-anchor-id="heading.anchorId"
              :title="heading.title"
              role="link"
              tabindex="0"
              @click="handleAnchorClick(heading.anchorId)"
              @keydown.enter="handleAnchorClick(heading.anchorId)"
            >
              <span class="outline-heading-dot" />
              <span class="outline-item-label">{{ heading.title }}</span>
            </div>
            <div v-if="group.headings.length === 0" class="outline-empty-hint">
              本页暂无章节标题，点击上方页面跳转
            </div>
          </div>
        </div>
      </template>

      <div v-if="pages.length === 0" class="outline-empty">暂无页面</div>
    </div>
  </div>
</template>

<style scoped>
.outline-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  font-size: 13px;
  color: #1f2937;
}

.outline-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 8px;
  border-bottom: 1px solid #eef1f5;
}

.outline-summary {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.outline-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.outline-mini-btn {
  padding: 0;
  font-size: 11px;
  color: #64748b;
  background: transparent;
  border: none;
  cursor: pointer;
}

.outline-mini-btn:hover {
  color: #2f6bff;
}

.outline-toolbar-sep {
  font-size: 11px;
  color: #cbd5e1;
}

.outline-tree-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 8px 16px;
}

.outline-doc-title {
  padding: 4px 8px 8px;
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.45;
  word-break: break-word;
}

.outline-top-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 5px;
  color: #334155;
  cursor: pointer;
  font-weight: 600;
}

.outline-top-item:hover {
  background-color: #f1f5f9;
}

.outline-top-item.is-active-page {
  color: #2563eb;
  background-color: #eff6ff;
}

.outline-doc-icon {
  flex-shrink: 0;
  font-size: 14px;
}

.outline-flat-headings {
  margin-top: 4px;
}

.outline-page-group {
  margin-bottom: 2px;
}

.outline-group-row {
  display: flex;
  align-items: center;
  border-radius: 5px;
  min-height: 32px;
  transition: background-color 0.15s;
}

.outline-group-row:hover {
  background-color: #f5f7fa;
}

.outline-group-row.is-current-page {
  background-color: #eff6ff;
}

.outline-group-toggle {
  flex-shrink: 0;
  width: 24px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: #64748b;
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.outline-group-toggle:hover {
  color: #1e293b;
  background-color: rgba(15, 23, 42, 0.06);
}

.outline-group-link {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px 4px 0;
  background: transparent;
  border: none;
  text-align: left;
  cursor: pointer;
  color: inherit;
}

.outline-page-badge {
  flex-shrink: 0;
  padding: 1px 5px;
  font-size: 11px;
  line-height: 1.4;
  color: #475569;
  background-color: rgba(100, 116, 139, 0.1);
  border-radius: 4px;
  white-space: nowrap;
}

.outline-group-row.is-current-page .outline-page-badge {
  color: #1d4ed8;
  background-color: rgba(47, 107, 255, 0.14);
}

.outline-group-title {
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.outline-group-row.is-current-page .outline-group-title {
  color: #1d4ed8;
}

.outline-group-children {
  padding: 1px 0 3px;
}

.outline-heading-item {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 1px 0;
  padding: 5px 8px 5px 26px;
  border-radius: 5px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #475569;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.outline-heading-item.is-level-3 {
  padding-left: 40px;
  font-size: 12px;
  color: #64748b;
}

.outline-heading-item:hover {
  background-color: #f1f5f9;
  color: #1d4ed8;
}

.outline-heading-item.is-active {
  background-color: #e8f0ff;
  color: #1d4ed8;
  font-weight: 600;
}

.outline-heading-dot {
  flex-shrink: 0;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.55;
}

.outline-heading-item.is-active .outline-heading-dot {
  opacity: 1;
}

.outline-item-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.outline-empty-hint {
  padding: 2px 8px 4px 26px;
  font-size: 11px;
  color: #94a3b8;
}

.outline-empty {
  padding: 24px 12px;
  text-align: center;
  color: #94a3b8;
  font-size: 12px;
}
</style>
