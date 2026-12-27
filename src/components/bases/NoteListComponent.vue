<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComponentProps, NoteListProps } from '../../types/article';
import { getSourceNumberMap, scrollAndFlash } from '../../utils/citations';
import { collectArticleNotes, getNoteNumberMap, getNoteShortLabel } from '../../utils/noteBadges';
import { ARTICLE_ROOT_KEY, escapeSelectorValue } from '../../utils/layout';
import {
  ARTICLE_DOCUMENT_COMPONENTS_KEY,
  ARTICLE_NAVIGATOR_KEY,
} from '../../utils/articleContext';

const props = defineProps<{
  component: NoteListProps;
  readonly?: boolean;
  allComponents?: ComponentProps[];
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const injectedRoot = inject(ARTICLE_ROOT_KEY, null);
const documentComponents = inject(ARTICLE_DOCUMENT_COMPONENTS_KEY, null);
const navHost = inject(ARTICLE_NAVIGATOR_KEY, null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;

const accentColor = computed(
  () => props.component.accentColor?.trim() || 'var(--article-accent, #2f6bff)',
);

const effectiveComponents = computed<ComponentProps[]>(() => {
  if (documentComponents?.value && documentComponents.value.length > 0) {
    return documentComponents.value;
  }
  if (props.allComponents && props.allComponents.length > 0) {
    return props.allComponents;
  }
  return [props.component];
});

const noteNumberMap = computed(() =>
  getNoteNumberMap(collectArticleNotes(effectiveComponents.value)),
);
const sourceNumberMap = computed(() => getSourceNumberMap(effectiveComponents.value));

const items = computed(() => props.component.items ?? []);

function getNoteNumber(id: string, index: number): number {
  return noteNumberMap.value.get(id) ?? index + 1;
}

function getBadgeLabel(item: NoteListProps['items'][number]): string {
  return getNoteShortLabel(item);
}

function getSourceNumber(sourceId: string | undefined): number | undefined {
  if (!sourceId) return undefined;
  return sourceNumberMap.value.get(sourceId);
}

function jumpToSource(sourceId: string | undefined): void {
  if (!sourceId) return;
  if (navHost) {
    void navHost.navigateToSource(sourceId);
    return;
  }
  const root =
    injectedRoot?.value ??
    (rootRef.value?.closest<HTMLElement>('.article-editor, .article-preview') || document.body);
  const target = root.querySelector<HTMLElement>(
    `[data-source-id="${escapeSelectorValue(sourceId)}"]`,
  );
  if (target) scrollAndFlash(target, { block: 'center' });
}

function locateInBody(noteId: string): void {
  if (navHost?.navigateToNoteReference) {
    void navHost.navigateToNoteReference(noteId);
    return;
  }
  const root =
    injectedRoot?.value ??
    (rootRef.value?.closest<HTMLElement>('.article-editor, .article-preview') || document.body);
  const target = root.querySelector<HTMLElement>(
    `.rich-text-note[data-note-id="${escapeSelectorValue(noteId)}"]`,
  );
  if (target) scrollAndFlash(target, { block: 'center' });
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
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => measure());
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
    class="note-list-component"
    :style="{ '--nl-accent': accentColor } as Record<string, string>"
  >
    <div class="nl-card">
      <div class="nl-header">
        <span class="nl-title">{{ component.title || '推断与未核实说明' }}</span>
        <span class="nl-count">{{ items.length }} 条</span>
      </div>

      <div class="nl-list">
        <div
          v-for="(item, index) in items"
          :key="item.id"
          class="nl-item"
          :data-note-item-id="item.id"
        >
          <div class="nl-badge-wrap">
            <span
              class="nl-type-badge"
              :class="item.kind === 'inference' ? 'is-inference' : 'is-unverified'"
            >
              {{ getBadgeLabel(item) }}
            </span>
            <span class="nl-number">[{{ getNoteNumber(item.id, index) }}]</span>
          </div>

          <div class="nl-content">
            <p class="nl-text">{{ item.content }}</p>
            <div class="nl-meta-row">
              <button
                v-if="component.showSource !== false && item.sourceId"
                type="button"
                class="nl-source-chip rich-text-no-drag"
                :class="{ 'is-missing': getSourceNumber(item.sourceId) === undefined }"
                :disabled="getSourceNumber(item.sourceId) === undefined"
                :title="getSourceNumber(item.sourceId) !== undefined ? '跳转到对应信源' : '关联信源不存在'"
                @mousedown.stop
                @click.stop="jumpToSource(item.sourceId)"
              >
                {{ getSourceNumber(item.sourceId) !== undefined ? `[信源 ${getSourceNumber(item.sourceId)}]` : '[信源缺失]' }}
              </button>
            </div>
          </div>

          <button
            v-if="component.showBodyLocate !== false"
            type="button"
            class="nl-locate-btn export-hide profile-no-drag rich-text-no-drag"
            title="跳转到正文首个引用该说明的位置"
            @mousedown.stop
            @click.stop="locateInBody(item.id)"
          >
            正文定位
          </button>
        </div>
        <div v-if="items.length === 0" class="nl-empty">暂无推断与未核实说明</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.note-list-component {
  width: 100%;
  box-sizing: border-box;
}

.nl-card {
  padding: 12px 18px;
  background-color: rgba(255, 255, 255, 0.82);
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: var(--article-radius, 12px);
  box-shadow: var(--article-card-shadow, none);
  box-sizing: border-box;
}

.nl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--article-line, #e5e7eb);
}

.nl-title {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--article-ink, #1f2937);
  word-break: break-word;
}

.nl-count {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--article-muted, #6b7280);
}

.nl-list {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
}

.nl-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 4px;
  border-radius: 4px;
  scroll-margin-top: 90px;
  transition: background-color 0.2s;
}

.nl-item:not(:last-child) {
  border-bottom: 1px solid var(--article-line, #eceef2);
}

.nl-badge-wrap {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding-top: 1px;
}

.nl-type-badge {
  display: inline-block;
  padding: 0 6px;
  font-size: 11px;
  line-height: 1.6;
  font-weight: 600;
  border-radius: 999px;
  border: 1px solid transparent;
  white-space: nowrap;
}

.nl-type-badge.is-inference {
  color: var(--nl-accent);
  background-color: rgba(47, 107, 255, 0.09);
  border-color: rgba(47, 107, 255, 0.25);
}

.nl-type-badge.is-unverified {
  color: var(--article-warning, #b45309);
  background-color: rgba(180, 83, 9, 0.09);
  border-color: rgba(180, 83, 9, 0.28);
}

.nl-number {
  font-size: 12px;
  font-weight: 700;
  line-height: 1.6;
  color: var(--nl-accent);
}

.nl-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.nl-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--article-ink, #1f2937);
  word-break: break-word;
}

.nl-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.nl-source-chip {
  padding: 0 6px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--article-accent, #2f6bff);
  background-color: rgba(47, 107, 255, 0.06);
  border: 1px solid rgba(47, 107, 255, 0.22);
  border-radius: 4px;
  cursor: pointer;
}

.nl-source-chip:hover {
  background-color: rgba(47, 107, 255, 0.12);
}

.nl-source-chip.is-missing,
.nl-source-chip:disabled {
  color: var(--article-muted, #9ca3af);
  background-color: rgba(127, 127, 127, 0.06);
  border-color: var(--article-line, #e5e7eb);
  cursor: not-allowed;
}

.nl-locate-btn {
  flex-shrink: 0;
  align-self: center;
  padding: 1px 7px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--nl-accent);
  cursor: pointer;
  background-color: transparent;
  border: 1px solid var(--nl-accent);
  border-radius: 4px;
}

.nl-empty {
  padding: 8px 4px;
  font-size: 12px;
  color: var(--article-muted, #6b7280);
}
</style>
