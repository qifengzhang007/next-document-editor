<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComponentProps, RichTextProps, SourceListProps, SourceType, VerificationStatus } from '../../types/article';
import { ComponentType } from '../../types/article';
import { getSourceNumberMap, scrollAndFlash } from '../../utils/citations';
import { ARTICLE_ROOT_KEY, escapeSelectorValue } from '../../utils/layout';
import {
  ARTICLE_DOCUMENT_COMPONENTS_KEY,
  ARTICLE_NAVIGATOR_KEY,
} from '../../utils/articleContext';

const props = defineProps<{
  component: SourceListProps;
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

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? Math.min(max, Math.max(min, num)) : fallback;
}

const titleIconStyle = computed(() => ({
  width: `${clampNumber(props.component.titleIconWidth, 20, 8, 200)}px`,
  height: `${clampNumber(props.component.titleIconHeight, 20, 8, 200)}px`,
  borderRadius: `${clampNumber(props.component.titleIconBorderRadius, 0, 0, 100)}%`,
}));

const listIconStyle = computed(() => ({
  width: `${clampNumber(props.component.listIconWidth, 16, 8, 200)}px`,
  height: `${clampNumber(props.component.listIconHeight, 16, 8, 200)}px`,
  borderRadius: `${clampNumber(props.component.listIconBorderRadius, 0, 0, 100)}%`,
}));

const titleTextStyle = computed(() => ({
  fontFamily: props.component.titleFontFamily?.trim() || undefined,
  fontSize: `${clampNumber(props.component.titleFontSize, 14, 8, 72)}px`,
  color: props.component.titleColor?.trim() || 'var(--article-ink, #1f2937)',
}));

const listTextStyle = computed(() => ({
  fontFamily: props.component.listFontFamily?.trim() || undefined,
  fontSize: `${clampNumber(props.component.listFontSize, 13, 8, 72)}px`,
  color: props.component.listColor?.trim() || 'var(--article-ink, #1f2937)',
}));

const effectiveComponents = computed<ComponentProps[]>(() => {
  if (documentComponents?.value && documentComponents.value.length > 0) {
    return documentComponents.value;
  }
  if (props.allComponents && props.allComponents.length > 0) {
    return props.allComponents;
  }
  return [props.component];
});

const numberMap = computed(() => getSourceNumberMap(effectiveComponents.value));

const citedSourceIds = computed(() => {
  const ids = new Set<string>();
  const visit = (list: ComponentProps[]) => {
    for (const item of list) {
      if (item.type !== ComponentType.RichText) continue;
      const richText = item as RichTextProps;
      const html = richText.content || '';
      const regex = /data-cite-id=["']([^"']+)["']/g;
      let match: RegExpExecArray | null = regex.exec(html);
      while (match) {
        ids.add(match[1]);
        match = regex.exec(html);
      }
      if (Array.isArray(richText.embeds) && richText.embeds.length > 0) {
        visit(richText.embeds);
      }
    }
  };
  visit(effectiveComponents.value);
  return ids;
});

const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  media: '媒体报道',
  official: '官方发布',
  registry: '工商登记',
  financial: '财经披露',
  other: '其他',
};

const STATUS_META: Record<VerificationStatus, { label: string; cssVar: string; dashed?: boolean }> = {
  confirmed: { label: '已核实', cssVar: 'var(--article-success, #15803d)' },
  reported: { label: '已报道', cssVar: 'var(--article-accent, #2f6bff)' },
  disputed: { label: '有争议', cssVar: 'var(--article-warning, #b45309)' },
  unverified: { label: '未核实', cssVar: 'var(--article-muted, #6b7280)', dashed: true },
};

function getSourceNumber(id: string, index: number): number {
  return numberMap.value.get(id) ?? index + 1;
}

function statusStyle(status: VerificationStatus): Record<string, string> {
  const meta = STATUS_META[status] ?? STATUS_META.reported;
  return {
    color: meta.cssVar,
    borderColor: meta.cssVar,
    borderStyle: meta.dashed ? 'dashed' : 'solid',
  };
}

function locateInBody(sourceId: string): void {
  if (navHost) {
    void navHost.navigateToCitation(sourceId);
    return;
  }
  const root =
    injectedRoot?.value ??
    (rootRef.value?.closest<HTMLElement>('.article-editor, .article-preview') || document.body);
  const target = root.querySelector<HTMLElement>(
    `sup[data-cite-id="${escapeSelectorValue(sourceId)}"]`,
  );
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  }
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
    class="source-list-component"
    :style="{ '--sl-accent': accentColor } as Record<string, string>"
  >
    <div class="sl-card">
      <div class="sl-header">
        <div class="sl-heading">
          <img
            v-if="component.titleIcon?.trim()"
            :src="component.titleIcon"
            :style="titleIconStyle"
            class="sl-title-icon"
            alt=""
          />
          <span class="sl-title" :style="titleTextStyle">{{ component.title || '参考来源' }}</span>
        </div>
        <span class="sl-count">{{ component.items.length }} 条</span>
      </div>

      <div class="sl-list">
        <div
          v-for="(item, index) in component.items"
          :key="item.id"
          class="sl-item"
          :data-source-id="item.id"
        >
          <div v-if="component.showNumber !== false" class="sl-number" :style="{ color: listTextStyle.color }">
            [{{ getSourceNumber(item.id, index) }}]
          </div>
          <img
            v-if="component.listIcon?.trim()"
            :src="component.listIcon"
            :style="listIconStyle"
            class="sl-item-icon"
            alt=""
          />
          <div class="sl-content">
            <div class="sl-item-main">
              <a
                v-if="item.url"
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                class="sl-item-title is-link profile-no-drag"
                :style="listTextStyle"
                @mousedown.stop
                @click.stop
              >
                {{ item.title }}
              </a>
              <span v-else class="sl-item-title" :style="listTextStyle">{{ item.title }}</span>
            </div>

            <div
              v-if="
                (component.showPublisher !== false && (item.publisher || item.date)) ||
                component.showType !== false ||
                component.showVerificationStatus !== false
              "
              class="sl-meta-row"
            >
              <span v-if="component.showPublisher !== false && item.publisher" class="sl-publisher">
                {{ item.publisher }}
              </span>
              <span v-if="component.showPublisher !== false && item.date" class="sl-date">
                {{ item.date }}
              </span>
              <span
                v-if="component.showType !== false"
                class="sl-type-badge"
              >
                {{ SOURCE_TYPE_LABELS[item.type] ?? '其他' }}
              </span>
              <span
                v-if="component.showVerificationStatus !== false"
                class="sl-status-badge"
                :style="statusStyle(item.verificationStatus)"
              >
                {{ (STATUS_META[item.verificationStatus] ?? STATUS_META.reported).label }}
              </span>
            </div>

            <p v-if="item.note" class="sl-note">{{ item.note }}</p>
          </div>

          <button
            type="button"
            class="sl-locate-btn export-hide profile-no-drag rich-text-no-drag"
            :disabled="!citedSourceIds.has(item.id)"
            :title="citedSourceIds.has(item.id) ? '跳转到正文引用位置' : '正文暂未引用该信源'"
            @mousedown.stop
            @click.stop="locateInBody(item.id)"
          >
            正文定位
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.source-list-component {
  width: 100%;
  box-sizing: border-box;
}

.sl-card {
  padding: 12px 18px;
  background-color: rgba(255, 255, 255, 0.78);
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: var(--article-radius, 12px);
  box-shadow: var(--article-card-shadow, none);
  box-sizing: border-box;
}

.sl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--article-line, #e5e7eb);
}

.sl-heading {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.sl-title-icon {
  flex-shrink: 0;
  object-fit: contain;
}

.sl-title {
  min-width: 0;
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
}

.sl-count {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--article-muted, #6b7280);
}

.sl-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 6px;
}

.sl-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 4px 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
  scroll-margin-top: 90px;
}

.sl-item:not(:last-child) {
  border-bottom: 1px solid var(--article-line, #eceef2);
}

.sl-number {
  flex-shrink: 0;
  min-width: 32px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.5;
}

.sl-item-icon {
  flex-shrink: 0;
  align-self: center;
  object-fit: contain;
}

.sl-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
  row-gap: 2px;
}

.sl-item-main {
  line-height: 1.5;
}

.sl-item-title {
  font-weight: 600;
  word-break: break-word;
}

.sl-item-title.is-link {
  text-decoration: none;
  border-bottom: 1px solid transparent;
}

.sl-item-title.is-link:hover {
  text-decoration: underline;
}

.sl-meta-row {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--article-muted, #6b7280);
}

.sl-type-badge {
  padding: 0 5px;
  font-size: 10px;
  line-height: 1.6;
  color: var(--article-muted, #6b7280);
  background-color: rgba(127, 127, 127, 0.08);
  border-radius: 3px;
}

.sl-status-badge {
  padding: 0 4px;
  font-size: 10px;
  line-height: 1.5;
  border: 1px solid;
  border-radius: 3px;
}

.sl-note {
  flex-basis: 100%;
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: var(--article-muted, #6b7280);
}

.sl-locate-btn {
  flex-shrink: 0;
  align-self: center;
  padding: 1px 7px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sl-accent);
  cursor: pointer;
  background-color: transparent;
  border: 1px solid var(--sl-accent);
  border-radius: 4px;
}

.sl-locate-btn:disabled {
  color: var(--article-muted, #9ca3af);
  border-color: var(--article-line, #e5e7eb);
  cursor: not-allowed;
  opacity: 0.65;
}
</style>
