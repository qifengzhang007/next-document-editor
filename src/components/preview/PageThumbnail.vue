<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  ComponentType,
  DEFAULT_ARTICLE_PAGE_CHROME,
  RELATION_GRAPH_TYPES,
  type ArticlePage,
  type ArticlePageChrome,
  type ComponentProps,
  type ContainerProps,
  type RichTextProps,
  type VideoProps,
} from '../../types/article';
import { getPageContentMinHeight, getPagePreviewWidth } from '../../utils/articlePages';
import { getTopLevelComponents } from '../../utils/layout';
import ComponentRenderer from '../bases/ComponentRenderer.vue';

const props = withDefaults(
  defineProps<{
    page: ArticlePage;
    pageIndex: number;
    totalPages?: number;
    active?: boolean;
    chrome?: ArticlePageChrome;
    thumbWidth?: number;
  }>(),
  {
    totalPages: 1,
    active: false,
    chrome: () => ({ ...DEFAULT_ARTICLE_PAGE_CHROME }),
    thumbWidth: 192,
  },
);

const emit = defineEmits<{
  select: [pageId: string];
}>();

const cardRef = ref<HTMLElement | null>(null);
const isNearViewport = ref(props.pageIndex < 3);
let intersectionObserver: IntersectionObserver | null = null;

const clonedComponents = computed<ComponentProps[]>(() => {
  const cloned = JSON.parse(JSON.stringify(props.page.components ?? [])) as ComponentProps[];
  const walk = (list: ComponentProps[]) => {
    for (const item of list) {
      if (!item) continue;
      item.flowSticky = false;
      if (item.type === ComponentType.Video) {
        (item as VideoProps).autoplay = false;
      }
      if (RELATION_GRAPH_TYPES.includes(item.type)) {
        const rel = item as ComponentProps & { showControls?: boolean; clickZoom?: boolean };
        rel.showControls = false;
        rel.clickZoom = false;
      }
      if (item.type === ComponentType.RichText) {
        const embeds = (item as RichTextProps).embeds;
        if (Array.isArray(embeds) && embeds.length > 0) walk(embeds);
      }
    }
  };
  walk(cloned);
  return cloned;
});

const topLevelComponents = computed(() => getTopLevelComponents(clonedComponents.value));

const paperWidth = computed(() => Math.max(1, getPagePreviewWidth(props.page)));
const paperMinHeight = computed(() =>
  Math.max(getPageContentMinHeight(props.page), props.page.containerConfig?.minHeight ?? 0, 1),
);
const thumbHeight = computed(() => Math.round((props.thumbWidth * paperMinHeight.value) / paperWidth.value));
const thumbScale = computed(() => props.thumbWidth / paperWidth.value);

const thumbBackground = computed(() => {
  const root = topLevelComponents.value.find((item) => item.type === ComponentType.Container) as
    | ContainerProps
    | undefined;
  const bg = root?.backgroundColor || props.page.containerConfig?.backgroundColor;
  return bg && bg !== 'transparent' ? bg : '#ffffff';
});

const headerText = computed(
  () => props.chrome.headerText.trim() || props.page.title || `第 ${props.pageIndex + 1} 页`,
);
const displayTitle = computed(() => props.page.title?.trim() || `第 ${props.pageIndex + 1} 页`);

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !cardRef.value) return;
  const scrollRoot = cardRef.value.closest<HTMLElement>('.thumbnail-panel-list');
  intersectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        isNearViewport.value = entry.isIntersecting;
      }
    },
    {
      root: scrollRoot ?? null,
      rootMargin: '350px 0px',
      threshold: 0,
    },
  );
  intersectionObserver.observe(cardRef.value);
});

onBeforeUnmount(() => {
  intersectionObserver?.disconnect();
  intersectionObserver = null;
});
</script>

<template>
  <div
    ref="cardRef"
    class="page-thumbnail-card"
    :class="{ 'is-active': active }"
    :data-page-id="page.id"
    data-testid="page-thumbnail-card"
    :title="`第 ${pageIndex + 1} 页 · ${displayTitle}`"
    role="button"
    tabindex="0"
    @click="emit('select', page.id)"
    @keydown.enter.prevent="emit('select', page.id)"
  >
    <div class="thumb-viewport" :style="{ width: `${thumbWidth}px`, height: `${thumbHeight}px` }">
      <div
        v-if="isNearViewport"
        class="thumb-surface"
        :style="{
          width: `${paperWidth}px`,
          minHeight: `${paperMinHeight}px`,
          backgroundColor: thumbBackground,
          transform: `scale(${thumbScale})`,
        }"
      >
        <div v-if="chrome.showHeader" class="thumb-header">{{ headerText }}</div>
        <ComponentRenderer
          v-for="component in topLevelComponents"
          :key="component.id"
          :component="component"
          :all-components="clonedComponents"
          parent-layout-mode="absolute"
          readonly
        />
        <div v-if="chrome.showFooter && chrome.showPageNumber" class="thumb-footer">
          第 {{ pageIndex + 1 }} / {{ totalPages }} 页
        </div>
      </div>
      <div v-else class="thumb-skeleton" :style="{ width: `${thumbWidth}px`, height: `${thumbHeight}px` }">
        <span class="thumb-skeleton-bar is-wide" />
        <span class="thumb-skeleton-bar" />
        <span class="thumb-skeleton-bar is-short" />
      </div>
      <span class="thumb-page-badge">{{ pageIndex + 1 }}</span>
    </div>
    <div class="thumb-card-caption">
      <span class="thumb-caption-text">{{ displayTitle }}</span>
    </div>
  </div>
</template>

<style scoped>
.page-thumbnail-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 6px 7px;
  margin: 0 auto 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  background-color: transparent;
  transition: background-color 0.15s, border-color 0.15s;
  outline: none;
}

.page-thumbnail-card:hover {
  background-color: #f3f6fb;
}

.page-thumbnail-card:focus-visible {
  border-color: rgba(47, 107, 255, 0.45);
}

.page-thumbnail-card.is-active {
  background-color: #eef4ff;
  border-color: #2f6bff;
}

.thumb-viewport {
  position: relative;
  overflow: hidden;
  background-color: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 2px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
}

.page-thumbnail-card.is-active .thumb-viewport {
  border-color: rgba(47, 107, 255, 0.45);
}

.thumb-surface {
  position: relative;
  transform-origin: top left;
  pointer-events: none;
  overflow: hidden;
  user-select: none;
  color-scheme: light;
}

.thumb-surface :deep(.component-wrapper) {
  pointer-events: none;
}

.thumb-header {
  position: absolute;
  top: 14px;
  left: 56px;
  right: 56px;
  font-size: 12px;
  color: rgba(71, 85, 105, 0.7);
  pointer-events: none;
  z-index: 30;
  white-space: nowrap;
  overflow: hidden;
}

.thumb-footer {
  position: absolute;
  bottom: 14px;
  right: 56px;
  font-size: 12px;
  color: rgba(71, 85, 105, 0.7);
  pointer-events: none;
  z-index: 30;
}

.thumb-page-badge {
  position: absolute;
  left: 6px;
  top: 6px;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  color: #334155;
  background-color: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.1);
  border-radius: 5px;
  pointer-events: none;
  box-sizing: border-box;
}

.page-thumbnail-card.is-active .thumb-page-badge {
  color: #ffffff;
  background-color: #2f6bff;
  border-color: #2f6bff;
}

.thumb-skeleton {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 10px;
  padding: 28px 14px;
  background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
  box-sizing: border-box;
}

.thumb-skeleton-bar {
  display: block;
  height: 8px;
  width: 75%;
  border-radius: 4px;
  background-color: #e2e8f0;
}

.thumb-skeleton-bar.is-wide {
  width: 92%;
  height: 11px;
}

.thumb-skeleton-bar.is-short {
  width: 55%;
}

.thumb-card-caption {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.4;
  color: #475569;
}

.page-thumbnail-card.is-active .thumb-card-caption {
  color: #1d4ed8;
  font-weight: 600;
}

.thumb-caption-badge {
  flex-shrink: 0;
  min-width: 20px;
  height: 18px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
  background-color: rgba(15, 23, 42, 0.06);
  border-radius: 4px;
  box-sizing: border-box;
}

.page-thumbnail-card.is-active .thumb-caption-badge {
  color: #ffffff;
  background-color: #2f6bff;
}

.thumb-caption-text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
