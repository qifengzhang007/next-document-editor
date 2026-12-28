<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  ComponentType,
  DEFAULT_ARTICLE_PAGE_CHROME,
  type ArticlePage,
  type ArticlePageChrome,
  type ComponentProps,
  type ContainerProps,
} from '../../types/article';
import { getPageContentMinHeight, getPagePreviewWidth } from '../../utils/articlePages';
import type { PaperDimensionLimits } from '../../utils/articlePages';
import { getTopLevelComponents } from '../../utils/layout';
import ComponentRenderer from '../bases/ComponentRenderer.vue';

const props = withDefaults(
  defineProps<{
    page: ArticlePage;
    allComponents: ComponentProps[];
    chrome?: ArticlePageChrome;
    pageIndex: number;
    totalPages: number;
    documentTitle: string;
    exportMode?: boolean;
    paperLimits?: PaperDimensionLimits;
  }>(),
  {
    chrome: () => ({ ...DEFAULT_ARTICLE_PAGE_CHROME }),
    exportMode: false,
  },
);

const emit = defineEmits<{
  'height-change': [pageId: string, height: number];
}>();

const sheetRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;

const topLevelComponents = computed(() => getTopLevelComponents(props.page.components ?? []));

const rootContainer = computed<ContainerProps | null>(() => {
  const found = topLevelComponents.value.find((item) => item.type === ComponentType.Container) as
    | ContainerProps
    | undefined;
  return found ?? props.page.containerConfig ?? null;
});

const isFlowRoot = computed(
  () => (rootContainer.value?.layoutMode ?? props.page.containerConfig?.layoutMode ?? 'flow') === 'flow',
);

const paperWidth = computed(() => getPagePreviewWidth(props.page));
const paperMinHeight = computed(() =>
  getPageContentMinHeight(props.page, props.paperLimits),
);

const sheetBackgroundColor = computed(() => {
  const bg = rootContainer.value?.backgroundColor;
  if (bg && bg.trim() && bg !== 'transparent') return bg;
  return rootContainer.value?.theme?.paper || '#ffffff';
});

function isDarkBackground(color: string): boolean {
  const hex = color.trim().replace(/^#/, '');
  let r = 255;
  let g = 255;
  let b = 255;
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
  } else if (/^[0-9a-f]{6}$/i.test(hex)) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else {
    const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color.trim());
    if (match) {
      r = Number(match[1]);
      g = Number(match[2]);
      b = Number(match[3]);
    }
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

const isDarkSheet = computed(() => isDarkBackground(sheetBackgroundColor.value));
const chromeTextColor = computed(() =>
  isDarkSheet.value ? 'rgba(226, 232, 240, 0.82)' : 'rgba(71, 85, 105, 0.85)',
);
const chromeBorderColor = computed(() =>
  isDarkSheet.value ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.18)',
);

const headerText = computed(() => props.chrome.headerText.trim() || props.documentTitle || '');

const sheetStyle = computed(() => ({
  position: 'relative' as const,
  width: `${paperWidth.value}px`,
  minHeight: `${paperMinHeight.value}px`,
  height: 'auto',
  padding: isFlowRoot.value ? '0px' : '20px',
  boxSizing: 'border-box' as const,
  backgroundColor: sheetBackgroundColor.value,
  colorScheme: isDarkSheet.value ? ('dark' as const) : ('light' as const),
  borderColor: isDarkSheet.value ? 'rgba(148, 163, 184, 0.22)' : undefined,
  overflow: 'visible',
}));

function reportHeight(): void {
  const el = sheetRef.value;
  if (!el) return;
  const height = el.offsetHeight;
  if (height > 0) {
    emit('height-change', props.page.id, height);
  }
}

onMounted(() => {
  reportHeight();
  if (typeof ResizeObserver !== 'undefined' && sheetRef.value) {
    resizeObserver = new ResizeObserver(() => reportHeight());
    resizeObserver.observe(sheetRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="sheetRef"
    class="preview-page-sheet"
    :class="{
      'is-flow-sheet': isFlowRoot,
      'is-absolute-sheet': !isFlowRoot,
      'is-export-mode': exportMode,
    }"
    :data-page-id="page.id"
    :style="sheetStyle"
  >
    <div
      v-if="chrome.showHeader"
      class="sheet-header export-print-keep"
      :style="{ color: chromeTextColor, borderBottomColor: chromeBorderColor }"
    >
      {{ headerText }}
    </div>

    <ComponentRenderer
      v-for="component in topLevelComponents"
      :key="component.id"
      :component="component"
      :all-components="allComponents"
      parent-layout-mode="absolute"
      readonly
    />

    <div
      v-if="chrome.showFooter"
      class="sheet-footer export-print-keep"
      :style="{ color: chromeTextColor, borderTopColor: chromeBorderColor }"
    >
      <span v-if="chrome.showPageNumber" class="sheet-page-number">
        第 {{ pageIndex + 1 }} / {{ totalPages }} 页
      </span>
    </div>
  </div>
</template>

<style scoped>
.preview-page-sheet {
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 2px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06), 0 14px 34px rgba(15, 23, 42, 0.1);
  text-align: left;
  color-scheme: light;
}

.preview-page-sheet.is-export-mode {
  box-shadow: none;
  border-color: transparent;
  border-radius: 0;
}

.sheet-header {
  position: absolute;
  top: 14px;
  left: 56px;
  right: 56px;
  height: 26px;
  display: flex;
  align-items: center;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(71, 85, 105, 0.85);
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  z-index: 30;
}

.sheet-footer {
  position: absolute;
  bottom: 14px;
  left: 56px;
  right: 56px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(71, 85, 105, 0.85);
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  pointer-events: none;
  z-index: 30;
}
</style>
