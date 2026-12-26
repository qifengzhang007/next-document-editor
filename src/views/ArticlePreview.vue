<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  ArrowLeft,
  ArrowRight,
  CaretLeft,
  CaretRight,
  Download,
  EditPen,
  Expand,
  Fold,
  FullScreen,
  Grid,
  List,
  MoreFilled,
  Picture,
  Printer,
  Setting,
} from '@element-plus/icons-vue';
import html2canvas from 'html2canvas';
import { getArticleById, saveArticle, StorageQuotaError } from '../utils/storage';
import {
  ARTICLE_ROOT_KEY,
  collectOutlineHeadings,
  escapeSelectorValue,
} from '../utils/layout';
import { collectDocumentAnchorMap, dispatchAnchorExpand } from '../utils/anchors';
import { collectArticleNotes, syncNoteDom } from '../utils/noteBadges';
import {
  getSourceNumberMap,
  scrollAndFlash,
  syncCitationDom,
} from '../utils/citations';
import {
  DEFAULT_ARTICLE_PAGE_CHROME,
  type Article,
  type ArticlePage,
  type ArticlePageChrome,
  type ComponentProps,
  type NoteListProps,
  type RichTextProps,
  type SourceListProps,
} from '../types/article';
import { ComponentType, PagePaperPreset } from '../types/article';
import {
  COVER_DEFAULT_HEIGHT,
  COVER_DEFAULT_WIDTH,
  COVER_PAPER_LIMITS,
  flattenPageComponents,
  getPageContentMinHeight,
  getPagePreviewWidth,
} from '../utils/articlePages';
import {
  ARTICLE_DOCUMENT_COMPONENTS_KEY,
  ARTICLE_DOCUMENT_PAGES_KEY,
  ARTICLE_NAVIGATOR_KEY,
} from '../utils/articleContext';
import {
  buildStatusTransition,
  getArticleStatusMeta,
  type WorkflowAction,
} from '../utils/articleWorkflow';
import { downloadJsonFile } from '../utils/fileDownload';
import PageSheet from '../components/preview/PageSheet.vue';
import PageThumbnail from '../components/preview/PageThumbnail.vue';
import OutlineTree from '../components/preview/OutlineTree.vue';

type ViewMode = 'continuous' | 'slide';
type NavMode = 'toc' | 'thumbnails';
type ZoomMode = 'fit-width' | 'fit-page' | 'manual';
type ExportScope = 'current' | 'pages' | 'all';
type ExportRenderScope = 'none' | ExportScope;

const route = useRoute();
const router = useRouter();
const articleId = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id;

const article = ref<Article | null>(null);
const loading = ref(true);
const viewMode = ref<ViewMode>('continuous');
const activePageId = ref('');
const activeAnchorId = ref('');
const zoomMode = ref<ZoomMode>('fit-width');
const manualZoom = ref(100);

const isNavExpanded = ref(typeof window !== 'undefined' ? window.innerWidth > 900 : true);
const navMode = ref<NavMode>('toc');
const isNarrowViewport = ref(typeof window !== 'undefined' ? window.innerWidth <= 900 : false);
const readerOnly = ref(false);

const previewRootRef = ref<HTMLElement | null>(null);
const workspaceRef = ref<HTMLElement | null>(null);
const scrollRef = ref<HTMLElement | null>(null);
const pagesContainerRef = ref<HTMLElement | null>(null);
const thumbnailListRef = ref<HTMLElement | null>(null);

const scrollClientWidth = ref(1024);
const scrollClientHeight = ref(800);
const measuredHeights = reactive<Record<string, number>>({});

const isExporting = ref(false);
const exportDialogVisible = ref(false);
const exportFormat = ref<'png' | 'webp'>('png');
const exportScale = ref<1 | 2 | 3>(2);
const exportScope = ref<ExportScope>('current');
const exportRenderScope = ref<ExportRenderScope>('none');
const exportProgress = ref({ current: 0, total: 0 });
const imageExportStageRef = ref<HTMLElement | null>(null);

const printRenderAll = ref(false);
const isPrinting = ref(false);
const workflowBusy = ref(false);

let scrollRafId: number | null = null;
let scrollResizeObserver: ResizeObserver | null = null;
let lastThumbUserScrollAt = 0;
let printCleanupTimer: number | null = null;
let printFallbackTimer: number | null = null;
let afterPrintHandler: (() => void) | null = null;

provide(ARTICLE_ROOT_KEY, pagesContainerRef);

const pages = computed<ArticlePage[]>(() => article.value?.pages ?? []);
const allDocumentComponents = computed<ComponentProps[]>(() =>
  flattenPageComponents(
    article.value?.cover ? [article.value.cover, ...pages.value] : pages.value,
  ),
);
const coverPreviewVisible = ref(false);
const coverMeasuredHeight = ref(0);
const COVER_PREVIEW_CHROME: ArticlePageChrome = {
  showHeader: false,
  headerText: '',
  showFooter: false,
  showPageNumber: false,
};
const coverPreviewWidth = computed(() =>
  article.value?.cover
    ? getPagePreviewWidth(article.value.cover, COVER_PAPER_LIMITS)
    : COVER_DEFAULT_WIDTH,
);
const coverPreviewHeight = computed(() =>
  coverMeasuredHeight.value > 0
    ? coverMeasuredHeight.value
    : article.value?.cover
      ? getPageContentMinHeight(article.value.cover, COVER_PAPER_LIMITS)
      : COVER_DEFAULT_HEIGHT,
);
const coverPreviewScale = computed(() =>
  Math.min(
    1.8,
    340 / Math.max(1, coverPreviewWidth.value),
    460 / Math.max(1, coverPreviewHeight.value),
  ),
);
const pageChrome = computed<ArticlePageChrome>(() => ({
  ...DEFAULT_ARTICLE_PAGE_CHROME,
  ...(article.value?.pageChrome ?? {}),
}));

provide(ARTICLE_DOCUMENT_PAGES_KEY, pages);
provide(ARTICLE_DOCUMENT_COMPONENTS_KEY, allDocumentComponents);

const activePage = computed<ArticlePage | null>(() => {
  if (pages.value.length === 0) return null;
  return pages.value.find((item) => item.id === activePageId.value) ?? pages.value[0];
});

const currentPageIndex = computed(() => {
  if (pages.value.length === 0) return 0;
  const idx = pages.value.findIndex((item) => item.id === activePageId.value);
  return idx >= 0 ? idx : 0;
});

const currentPageNumber = computed(() => (pages.value.length > 0 ? currentPageIndex.value + 1 : 0));

const statusMeta = computed(() =>
  getArticleStatusMeta(article.value?.status ?? 'draft'),
);

const zoomSelectValue = computed<string>({
  get() {
    if (zoomMode.value === 'fit-width') return 'fit-width';
    if (zoomMode.value === 'fit-page') return 'fit-page';
    return String(manualZoom.value);
  },
  set(value: string) {
    if (value === 'fit-width') {
      zoomMode.value = 'fit-width';
    } else if (value === 'fit-page') {
      zoomMode.value = 'fit-page';
    } else {
      const num = Number(value);
      if (Number.isFinite(num) && num > 0) {
        manualZoom.value = num;
        zoomMode.value = 'manual';
      }
    }
  },
});

const manualZoomOptions = [50, 75, 100, 125, 150, 200];

const currentExportPage = computed<ArticlePage | null>(() => {
  if (!activePage.value) return pages.value[0] ?? null;
  return activePage.value;
});

const exportPagesForStage = computed<ArticlePage[]>(() => {
  if (exportRenderScope.value === 'current') {
    return currentExportPage.value ? [currentExportPage.value] : [];
  }
  if (exportRenderScope.value === 'all' || exportRenderScope.value === 'pages') {
    return pages.value;
  }
  return [];
});

const exportStackWidth = computed(() => {
  const list = exportPagesForStage.value;
  if (list.length === 0) return 800;
  return Math.max(...list.map((page) => getPagePreviewWidth(page)));
});

const estimatedExportInfo = computed(() => {
  if (exportScope.value === 'current' && currentExportPage.value) {
    const page = currentExportPage.value;
    const w = getPagePreviewWidth(page);
    const h = measuredHeights[page.id] ?? getPageContentMinHeight(page);
    return { width: w, height: h };
  }
  const maxWidth = pages.value.length > 0 ? Math.max(...pages.value.map((p) => getPagePreviewWidth(p))) : 800;
  if (exportScope.value === 'pages') {
    const maxHeight =
      pages.value.length > 0
        ? Math.max(
            ...pages.value.map(
              (page) => measuredHeights[page.id] ?? getPageContentMinHeight(page),
            ),
          )
        : 1200;
    return { width: maxWidth, height: maxHeight };
  }
  const totalHeight = pages.value.reduce(
    (sum, page) => sum + (measuredHeights[page.id] ?? getPageContentMinHeight(page)),
    0,
  );
  return { width: maxWidth, height: totalHeight || 1200 };
});

function formatDateTime(iso?: string): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  return new Date(time).toLocaleString('zh-CN', { hour12: false });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

async function nextTwoFrames(): Promise<void> {
  await nextTick();
  await nextFrame();
  await nextFrame();
}

function findAnchorPageId(anchorId: string): string | null {
  if (!anchorId) return null;
  return collectDocumentAnchorMap(pages.value).get(anchorId)?.pageId ?? null;
}

function findSourcePageId(sourceId: string): string | null {
  if (!sourceId) return null;
  for (const page of pages.value) {
    const found = (page.components ?? []).some((item) => {
      if (item.type !== ComponentType.SourceList) return false;
      const list = item as SourceListProps;
      return list.id === sourceId || (list.items ?? []).some((source) => source.id === sourceId);
    });
    if (found) return page.id;
  }
  return null;
}

function collectRichTextHtml(components: ComponentProps[]): string[] {
  const result: string[] = [];
  const visit = (list: ComponentProps[]) => {
    for (const item of list) {
      if (!item || item.type !== ComponentType.RichText) continue;
      const rich = item as RichTextProps;
      if (typeof rich.content === 'string') result.push(rich.content);
      if (Array.isArray(rich.embeds) && rich.embeds.length > 0) visit(rich.embeds);
    }
  };
  visit(components);
  return result;
}

function htmlHasCitation(html: string, sourceId: string): boolean {
  if (!html || !html.includes('data-cite-id')) return false;
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nodes = doc.querySelectorAll('[data-cite-id]');
      for (const node of nodes) {
        if (node.getAttribute('data-cite-id') === sourceId) return true;
      }
      return false;
    } catch {
      // 回退正则匹配
    }
  }
  const escaped = sourceId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`data-cite-id\\s*=\\s*["']${escaped}["']`).test(html);
}

function findCitationPageId(sourceId: string): string | null {
  if (!sourceId) return null;
  for (const page of pages.value) {
    const htmlList = collectRichTextHtml(page.components ?? []);
    if (htmlList.some((html) => htmlHasCitation(html, sourceId))) {
      return page.id;
    }
  }
  return null;
}

function findNotePageId(noteId: string): string | null {
  if (!noteId) return null;
  for (const page of pages.value) {
    const found = (page.components ?? []).some((item) => {
      if (item.type !== ComponentType.NoteList) return false;
      return (item as NoteListProps).items?.some((note) => note.id === noteId);
    });
    if (found) return page.id;
  }
  return null;
}

function htmlHasNoteId(html: string, noteId: string): boolean {
  if (!html || !html.includes('data-note-id')) return false;
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nodes = doc.querySelectorAll('[data-note-id]');
      for (const node of nodes) {
        if (node.getAttribute('data-note-id') === noteId) return true;
      }
      return false;
    } catch {
      // 回退正则匹配
    }
  }
  const escaped = noteId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`data-note-id\\s*=\\s*["']${escaped}["']`).test(html);
}

function findNoteReferencePageId(noteId: string): string | null {
  if (!noteId) return null;
  for (const page of pages.value) {
    const htmlList = collectRichTextHtml(page.components ?? []);
    if (htmlList.some((html) => htmlHasNoteId(html, noteId))) return page.id;
  }
  return null;
}

function getVisibleSheetRoot(pageId?: string): HTMLElement | null {
  const container = pagesContainerRef.value;
  if (!container) return null;
  if (pageId) {
    const el = container.querySelector<HTMLElement>(
      `.preview-page-sheet[data-page-id="${escapeSelectorValue(pageId)}"]`,
    );
    if (el) return el;
  }
  return container.querySelector<HTMLElement>('.preview-page-sheet');
}

async function ensurePageRendered(pageId: string, updateUrl = false): Promise<void> {
  const page = pages.value.find((item) => item.id === pageId);
  if (!page) return;
  activePageId.value = pageId;
  if (updateUrl) {
    await syncPageQuery(pageId);
  }
  if (viewMode.value === 'slide') {
    await nextTwoFrames();
    if (scrollRef.value) {
      scrollRef.value.scrollTop = 0;
      scrollRef.value.scrollLeft = 0;
    }
  } else {
    await nextTick();
  }
  nextTick(() => syncPreviewCitations());
}

function syncPageQuery(pageId: string): Promise<unknown> {
  const index = pages.value.findIndex((item) => item.id === pageId);
  if (index < 0) return Promise.resolve();
  const targetPageNum = String(index + 1);
  if (String(route.query.page ?? '') === targetPageNum) return Promise.resolve();
  return router
    .replace({
      path: route.path,
      query: { ...route.query, page: targetPageNum },
      hash: route.hash,
    })
    .catch(() => undefined);
}

function syncModeQuery(mode: ViewMode): void {
  if (route.query.mode === mode) return;
  void router
    .replace({
      path: route.path,
      query: { ...route.query, mode },
      hash: route.hash,
    })
    .catch(() => undefined);
}

function scrollToElementTop(el: HTMLElement, behavior: ScrollBehavior = 'smooth'): void {
  const scroller = scrollRef.value;
  if (!scroller) {
    el.scrollIntoView({ behavior, block: 'start' });
    return;
  }
  const scrollerRect = scroller.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const topOffset = elRect.top - scrollerRect.top + scroller.scrollTop - 24;
  scroller.scrollTo({ top: Math.max(0, topOffset), behavior });
}

async function navigateToPage(pageId: string, updateUrl = true): Promise<void> {
  const exists = pages.value.some((item) => item.id === pageId);
  if (!exists) return;
  activePageId.value = pageId;
  if (isNarrowViewport.value) {
    isNavExpanded.value = false;
  }
  await ensurePageRendered(pageId, false);
  if (viewMode.value === 'continuous') {
    await nextFrame();
    const sheet = getVisibleSheetRoot(pageId);
    if (sheet) scrollToElementTop(sheet, 'smooth');
  }
  if (updateUrl) {
    await syncPageQuery(pageId);
  }
  nextTick(() => {
    syncPreviewCitations();
    scheduleScrollTracking();
  });
}

async function navigateToAnchor(anchorId: string): Promise<void> {
  let cleanId = (anchorId || '').replace(/^#/, '').trim();
  try {
    cleanId = decodeURIComponent(cleanId);
  } catch {
    // 保留原始字符串
  }
  if (!cleanId) return;

  const ownerPageId = findAnchorPageId(cleanId);
  if (ownerPageId) {
    if (viewMode.value === 'slide' && ownerPageId !== activePageId.value) {
      activePageId.value = ownerPageId;
      await syncPageQuery(ownerPageId);
      await nextTwoFrames();
    } else {
      activePageId.value = ownerPageId;
      await nextTick();
    }
  } else {
    await nextTick();
  }

  dispatchAnchorExpand(cleanId);
  await nextTick();

  let target: HTMLElement | null = null;
  const currentSheet = getVisibleSheetRoot(activePageId.value);
  target =
    currentSheet?.querySelector<HTMLElement>('#' + escapeSelectorValue(cleanId)) ??
    pagesContainerRef.value?.querySelector<HTMLElement>('#' + escapeSelectorValue(cleanId)) ??
    null;

  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    activeAnchorId.value = cleanId;
    try {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}#${encodeURIComponent(cleanId)}`,
      );
    } catch {
      // 部分环境禁止修改 history 时忽略
    }
  } else if (ownerPageId) {
    await navigateToPage(ownerPageId);
  }

  if (isNarrowViewport.value) {
    isNavExpanded.value = false;
  }
  nextTick(() => syncPreviewCitations());
}

async function navigateToSource(sourceId: string): Promise<void> {
  if (!sourceId) return;
  const ownerPageId = findSourcePageId(sourceId);
  if (ownerPageId) {
    if (viewMode.value === 'slide' && ownerPageId !== activePageId.value) {
      await ensurePageRendered(ownerPageId, true);
      await nextFrame();
    } else {
      await nextTick();
    }
  }

  const selector = `[data-source-id="${escapeSelectorValue(sourceId)}"]`;
  const currentSheet = getVisibleSheetRoot(activePageId.value);
  const target =
    currentSheet?.querySelector<HTMLElement>(selector) ??
    pagesContainerRef.value?.querySelector<HTMLElement>(selector) ??
    null;
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  }
}

async function navigateToCitation(sourceId: string): Promise<void> {
  if (!sourceId) return;
  const ownerPageId = findCitationPageId(sourceId);
  if (ownerPageId) {
    if (viewMode.value === 'slide' && ownerPageId !== activePageId.value) {
      await ensurePageRendered(ownerPageId, true);
      await nextFrame();
    } else {
      await nextTick();
    }
  }

  const selector = `sup[data-cite-id="${escapeSelectorValue(sourceId)}"], .rich-text-cite[data-cite-id="${escapeSelectorValue(sourceId)}"]`;
  const currentSheet = getVisibleSheetRoot(activePageId.value);
  const target =
    currentSheet?.querySelector<HTMLElement>(selector) ??
    pagesContainerRef.value?.querySelector<HTMLElement>(selector) ??
    null;
  if (target) {
    scrollAndFlash(target, { block: 'center' });
  }
}

async function navigateToNote(noteId: string): Promise<void> {
  if (!noteId) return;
  const ownerPageId = findNotePageId(noteId);
  if (ownerPageId) {
    if (viewMode.value === 'slide' && ownerPageId !== activePageId.value) {
      await ensurePageRendered(ownerPageId, true);
      await nextTwoFrames();
    } else {
      await nextTick();
    }
  }
  syncPreviewCitations();
  const selector = `[data-note-item-id="${escapeSelectorValue(noteId)}"]`;
  const currentSheet = getVisibleSheetRoot(ownerPageId ?? activePageId.value);
  const target =
    currentSheet?.querySelector<HTMLElement>(selector) ??
    pagesContainerRef.value?.querySelector<HTMLElement>(selector) ??
    null;
  if (target) scrollAndFlash(target, { block: 'center' });
}

async function navigateToNoteReference(noteId: string): Promise<void> {
  if (!noteId) return;
  const ownerPageId = findNoteReferencePageId(noteId);
  if (ownerPageId) {
    if (viewMode.value === 'slide' && ownerPageId !== activePageId.value) {
      await ensurePageRendered(ownerPageId, true);
      await nextTwoFrames();
    } else {
      await nextTick();
    }
  }
  syncPreviewCitations();
  const escaped = escapeSelectorValue(noteId);
  const selector = `sup[data-note-id="${escaped}"], .rich-text-note[data-note-id="${escaped}"]`;
  const currentSheet = getVisibleSheetRoot(ownerPageId ?? activePageId.value);
  const target =
    currentSheet?.querySelector<HTMLElement>(selector) ??
    pagesContainerRef.value?.querySelector<HTMLElement>(selector) ??
    null;
  if (target) scrollAndFlash(target, { block: 'center' });
}

provide(ARTICLE_NAVIGATOR_KEY, {
  navigateToPage: (pageId: string) => navigateToPage(pageId),
  navigateToAnchor,
  navigateToSource,
  navigateToCitation,
  navigateToNote,
  navigateToNoteReference,
});

function syncPreviewCitations(): void {
  if (!article.value) return;
  const numberMap = getSourceNumberMap(allDocumentComponents.value);
  const citationRoot = previewRootRef.value ?? pagesContainerRef.value;
  if (citationRoot) {
    syncCitationDom(citationRoot, numberMap, new Set(numberMap.keys()));
  }
  syncNoteDom(
    previewRootRef.value ?? pagesContainerRef.value,
    collectArticleNotes(allDocumentComponents.value),
  );
}

function openCoverPreview(): void {
  const cover = article.value?.cover;
  if (!cover) return;
  coverMeasuredHeight.value = getPageContentMinHeight(cover, COVER_PAPER_LIMITS);
  coverPreviewVisible.value = true;
  nextTick(() => syncPreviewCitations());
}

function handleCoverHeightChange(pageId: string, height: number): void {
  if (article.value?.cover?.id === pageId && height > 0) {
    coverMeasuredHeight.value = height;
  }
}

watch(printRenderAll, (renderAll) => {
  if (renderAll) nextTick(() => syncPreviewCitations());
});

function handlePreviewCaptureClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target || typeof target.closest !== 'function') return;
  const sup = target.closest<HTMLElement>('sup[data-cite-id], .rich-text-cite[data-cite-id]');
  if (sup) {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = sup.dataset.citeId ?? '';
    if (!sourceId || sup.classList.contains('is-dangling')) return;
    void navigateToSource(sourceId);
    return;
  }
  const noteEl = target.closest<HTMLElement>('sup[data-note-id], .rich-text-note[data-note-id]');
  if (noteEl) {
    event.preventDefault();
    event.stopPropagation();
    const noteId = noteEl.dataset.noteId ?? '';
    if (!noteId || noteEl.classList.contains('is-dangling')) return;
    void navigateToNote(noteId);
    return;
  }
  const hashLink = target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (hashLink) {
    const rawHref = hashLink.getAttribute('href') ?? '';
    const cleanHash = rawHref.slice(1).trim();
    if (!cleanHash) return;
    event.preventDefault();
    event.stopPropagation();
    void navigateToAnchor(cleanHash);
  }
}

/** 缩放与外层占位 */
function getSheetMeasuredHeight(page: ArticlePage): number {
  return measuredHeights[page.id] ?? getPageContentMinHeight(page);
}

function getPageScale(page: ArticlePage): number {
  const paperW = Math.max(1, getPagePreviewWidth(page));
  const sheetH = Math.max(1, getSheetMeasuredHeight(page));
  const availW = Math.max(120, scrollClientWidth.value);

  if (viewMode.value === 'slide') {
    if (zoomMode.value === 'fit-page') {
      const availH = Math.max(160, scrollClientHeight.value);
      return Math.max(0.05, Math.min((availW - 48) / paperW, (availH - 72) / sheetH, 1.5));
    }
    if (zoomMode.value === 'fit-width') {
      return Math.max(0.05, Math.min(1, (availW - 56) / paperW));
    }
    return manualZoom.value / 100;
  }

  if (zoomMode.value === 'fit-width' || zoomMode.value === 'fit-page') {
    return Math.max(0.05, Math.min(1, (availW - 56) / paperW));
  }
  return manualZoom.value / 100;
}

function getFrameStyle(page: ArticlePage): Record<string, string> {
  const w = getPagePreviewWidth(page);
  const h = getSheetMeasuredHeight(page);
  const scale = getPageScale(page);
  return {
    width: `${Math.max(1, w * scale)}px`,
    height: `${Math.max(1, h * scale)}px`,
    position: 'relative',
    flexShrink: '0',
  };
}

function getScalerStyle(page: ArticlePage): Record<string, string> {
  const scale = getPageScale(page);
  return {
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${getPagePreviewWidth(page)}px`,
    transform: `scale(${scale})`,
    transformOrigin: 'top left',
  };
}

function handleSheetHeightChange(pageId: string, height: number): void {
  if (!Number.isFinite(height) || height <= 0) return;
  if (measuredHeights[pageId] !== height) {
    measuredHeights[pageId] = height;
    if (viewMode.value === 'slide' && pageId === activePageId.value) {
      scheduleScrollTracking();
    }
  }
}

/** 当前页与章节追踪 */
function handleScrollTracking(): void {
  scrollRafId = null;
  if (!article.value || viewMode.value !== 'continuous') return;
  const scroller = scrollRef.value;
  const container = pagesContainerRef.value;
  if (!scroller || !container) return;

  const scrollerRect = scroller.getBoundingClientRect();
  const readingLine = scrollerRect.top + Math.min(150, scrollerRect.height * 0.25);

  let currentId = pages.value[0]?.id ?? '';
  for (const page of pages.value) {
    const el = container.querySelector<HTMLElement>(
      `.preview-page-sheet[data-page-id="${escapeSelectorValue(page.id)}"]`,
    );
    if (!el) continue;
    if (el.getBoundingClientRect().top <= readingLine) {
      currentId = page.id;
    }
  }
  if (currentId && currentId !== activePageId.value) {
    activePageId.value = currentId;
  }

  updateActiveAnchorFromDom(scrollerRect, readingLine);
}

function updateActiveAnchorFromDom(scrollerRect?: DOMRect, readingLineOverride?: number): void {
  const container = pagesContainerRef.value;
  const scroller = scrollRef.value;
  if (!container || !scroller) return;
  const sRect = scrollerRect ?? scroller.getBoundingClientRect();
  const readingLine = readingLineOverride ?? sRect.top + Math.min(140, sRect.height * 0.25);

  let scope: ParentNode = container;
  if (viewMode.value === 'slide') {
    scope = getVisibleSheetRoot(activePageId.value) ?? container;
  }
  const outlineAnchors = new Set<string>();
  const scopePages = pages.value.filter((page) =>
    viewMode.value !== 'slide' || page.id === activePageId.value,
  );
  for (const page of scopePages) {
    for (const heading of collectOutlineHeadings(page.components ?? [], 3, true)) {
      outlineAnchors.add(heading.anchorId);
    }
  }
  const headings = Array.from(
    scope.querySelectorAll<HTMLElement>('.section-heading[id], h2[id], h3[id], [data-toc-level][id]'),
  ).filter(
    (el) => el.getBoundingClientRect().height > 0 && (el.classList.contains('section-heading') || outlineAnchors.has(el.id)),
  );
  if (headings.length === 0) {
    activeAnchorId.value = '';
    return;
  }
  let currentAnchor = '';
  for (const el of headings) {
    if (el.getBoundingClientRect().top <= readingLine) {
      currentAnchor = el.id;
    }
  }
  activeAnchorId.value = currentAnchor;
}

function scheduleScrollTracking(): void {
  if (viewMode.value === 'slide') {
    nextTick(() => {
      const scroller = scrollRef.value;
      if (!scroller) return;
      const sRect = scroller.getBoundingClientRect();
      updateActiveAnchorFromDom(sRect, sRect.top + 120);
    });
    return;
  }
  if (scrollRafId !== null) return;
  scrollRafId = requestAnimationFrame(handleScrollTracking);
}

function handleViewModeChange(mode: ViewMode | string | number | boolean | undefined): void {
  if (mode !== 'continuous' && mode !== 'slide') return;
  if (mode === viewMode.value) return;
  const preservedPageId = activePage.value?.id ?? activePageId.value;
  viewMode.value = mode;
  if (mode === 'slide') {
    if (zoomMode.value === 'fit-width') zoomMode.value = 'fit-page';
  } else if (zoomMode.value === 'fit-page') {
    zoomMode.value = 'fit-width';
  }
  syncModeQuery(mode);

  nextTick(async () => {
    syncPreviewCitations();
    if (mode === 'continuous' && preservedPageId) {
      await nextFrame();
      const sheet = getVisibleSheetRoot(preservedPageId);
      if (sheet) {
        scrollToElementTop(sheet, 'auto');
        const scroller = scrollRef.value;
        if (scroller) {
          const sRect = scroller.getBoundingClientRect();
          updateActiveAnchorFromDom(sRect, sRect.top + 140);
        }
      }
    } else if (scrollRef.value) {
      scrollRef.value.scrollTop = 0;
      scrollRef.value.scrollLeft = 0;
      scheduleScrollTracking();
    }
  });
}

function goToPageOffset(offset: number): void {
  if (pages.value.length === 0) return;
  const nextIndex = Math.min(pages.value.length - 1, Math.max(0, currentPageIndex.value + offset));
  const target = pages.value[nextIndex];
  if (target) void navigateToPage(target.id);
}

function handleSelectPage(value: number | string): void {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > pages.value.length) return;
  const target = pages.value[num - 1];
  if (target) void navigateToPage(target.id);
}

function handleThumbnailSelect(pageId: string): void {
  void navigateToPage(pageId);
}

function handleNavIconClick(mode: NavMode): void {
  if (isNavExpanded.value && navMode.value === mode) {
    isNavExpanded.value = false;
  } else {
    navMode.value = mode;
    isNavExpanded.value = true;
  }
}

function toggleNavigator(): void {
  isNavExpanded.value = !isNavExpanded.value;
}

/** 缩略图选中项跟随（仅在卡片完全不可见且非用户主动滚动列表时带入视野） */
watch(activePageId, async (pageId) => {
  if (!pageId) return;
  if (viewMode.value === 'slide') {
    scheduleScrollTracking();
  }
  nextTick(() => {
    if (navMode.value !== 'thumbnails' || !isNavExpanded.value) return;
    if (Date.now() - lastThumbUserScrollAt < 600) return;
    const listEl = thumbnailListRef.value;
    if (!listEl) return;
    const card = listEl.querySelector<HTMLElement>(
      `.page-thumbnail-card[data-page-id="${escapeSelectorValue(pageId)}"]`,
    );
    if (!card) return;
    const listRect = listEl.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const completelyOutside = cardRect.bottom <= listRect.top || cardRect.top >= listRect.bottom;
    if (completelyOutside) {
      card.scrollIntoView({ block: 'nearest' });
    }
  });
});

/** 键盘翻页 */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    Boolean(target.closest('.el-dialog, .el-message-box, [contenteditable="true"]'))
  );
}

function handleKeydown(event: KeyboardEvent): void {
  if (!article.value || viewMode.value !== 'slide') return;
  if (isPrinting.value || isExporting.value || exportDialogVisible.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(event.target)) return;

  if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
    event.preventDefault();
    goToPageOffset(-1);
  } else if (event.key === 'ArrowRight' || event.key === 'PageDown') {
    event.preventDefault();
    goToPageOffset(1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    if (pages.value[0]) void navigateToPage(pages.value[0].id);
  } else if (event.key === 'End') {
    event.preventDefault();
    const last = pages.value[pages.value.length - 1];
    if (last) void navigateToPage(last.id);
  }
}

/** 全屏演示 */
const isFullscreen = ref(false);

async function handleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    const target = workspaceRef.value ?? previewRootRef.value ?? document.documentElement;
    if (typeof target.requestFullscreen !== 'function') {
      throw new Error('fullscreen not supported');
    }
    await target.requestFullscreen();
  } catch {
    if (viewMode.value === 'slide') {
      zoomMode.value = 'fit-page';
    }
    ElMessage.warning('当前浏览器不支持或拒绝了全屏请求，已保留舞台放大视图');
  }
}

function handleFullscreenChange(): void {
  isFullscreen.value = Boolean(document.fullscreenElement);
  nextTick(() => updateScrollMetrics());
}

function updateScrollMetrics(): void {
  const el = scrollRef.value;
  if (!el) return;
  scrollClientWidth.value = el.clientWidth || 1024;
  scrollClientHeight.value = el.clientHeight || 800;
}

function handleWindowResize(): void {
  const narrow = window.innerWidth <= 900;
  if (narrow !== isNarrowViewport.value) {
    isNarrowViewport.value = narrow;
    isNavExpanded.value = !narrow;
  }
  updateScrollMetrics();
}

/** 打印 / 导出 PDF：临时挂载全部页面未缩放渲染 */
function cleanupPrintState(): void {
  if (afterPrintHandler) {
    window.removeEventListener('afterprint', afterPrintHandler);
    afterPrintHandler = null;
  }
  if (printCleanupTimer !== null) {
    window.clearTimeout(printCleanupTimer);
    printCleanupTimer = null;
  }
  if (printFallbackTimer !== null) {
    window.clearTimeout(printFallbackTimer);
    printFallbackTimer = null;
  }
  printRenderAll.value = false;
  isPrinting.value = false;
}

async function handlePrintPdf(): Promise<void> {
  if (!article.value || isPrinting.value) return;
  exportDialogVisible.value = false;
  isPrinting.value = true;
  printRenderAll.value = true;

  await nextTick();
  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    // 忽略字体加载异常
  }
  await nextTwoFrames();
  await new Promise((resolve) => window.setTimeout(resolve, 100));

  cleanupPrintListenersOnly();
  afterPrintHandler = () => cleanupPrintState();
  window.addEventListener('afterprint', afterPrintHandler);
  printCleanupTimer = window.setTimeout(cleanupPrintState, 60_000);

  try {
    window.print();
  } catch {
    cleanupPrintState();
    ElMessage.error('当前环境无法调起打印');
    return;
  }

  // 兼容部分非阻塞 window.print 实现：返回后延迟检查焦点恢复并清理
  printFallbackTimer = window.setTimeout(() => {
    if (printRenderAll.value && document.hasFocus()) {
      cleanupPrintState();
    }
  }, 1500);
}

function cleanupPrintListenersOnly(): void {
  if (afterPrintHandler) {
    window.removeEventListener('afterprint', afterPrintHandler);
    afterPrintHandler = null;
  }
  if (printCleanupTimer !== null) {
    window.clearTimeout(printCleanupTimer);
    printCleanupTimer = null;
  }
  if (printFallbackTimer !== null) {
    window.clearTimeout(printFallbackTimer);
    printFallbackTimer = null;
  }
}

/** 导出图片 */
function openExportDialog(): void {
  exportDialogVisible.value = true;
}

/**
 * 导出前修正 relation-graph 的连线 SVG：
 * 库把连线画在 10×10 的 svg 盒之外（overflow: visible），html2canvas 会按元素盒裁剪，
 * 且序列化 SVG 时丢失外部 CSS（描边颜色来自 CSS 变量），导致导出长图缺连线。
 * 这里把 svg 盒扩展到内容包围盒并把计算后的描边/填充内联为呈现属性。
 */
function normalizeRelationGraphLineSvgs(clonedDoc: Document): void {
  const view = clonedDoc.defaultView;
  if (!view) return;
  const paintAttrs = [
    'stroke',
    'stroke-width',
    'stroke-dasharray',
    'stroke-dashoffset',
    'stroke-linecap',
    'stroke-linejoin',
    'stroke-opacity',
    'fill',
    'fill-opacity',
    'opacity',
  ];
  const textAttrs = ['font-size', 'font-family', 'font-weight', 'text-anchor'];
  clonedDoc
    .querySelectorAll<SVGSVGElement>('#image-export-stage svg.rg-lines-svg')
    .forEach((svg) => {
      let bbox: { x: number; y: number; width: number; height: number } | null = null;
      try {
        bbox = svg.getBBox();
      } catch {
        bbox = null;
      }
      if (!bbox || (bbox.width <= 0 && bbox.height <= 0)) return;
      const pad = 12;
      const minX = Math.min(0, bbox.x) - pad;
      const minY = Math.min(0, bbox.y) - pad;
      const width = bbox.x + bbox.width - minX + pad;
      const height = bbox.y + bbox.height - minY + pad;
      svg.setAttribute('viewBox', `${minX} ${minY} ${width} ${height}`);
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));
      svg.style.position = 'absolute';
      svg.style.left = `${minX}px`;
      svg.style.top = `${minY}px`;
      svg.style.width = `${width}px`;
      svg.style.height = `${height}px`;
      svg.style.overflow = 'visible';
      svg
        .querySelectorAll<SVGElement>('path, line, polyline, polygon, circle, ellipse, rect, text')
        .forEach((shape) => {
          const style = view.getComputedStyle(shape);
          for (const attr of paintAttrs) {
            const value = style.getPropertyValue(attr);
            if (value) shape.setAttribute(attr, value.trim());
          }
          if (shape.tagName.toLowerCase() === 'text') {
            for (const attr of textAttrs) {
              const value = style.getPropertyValue(attr);
              if (value) shape.setAttribute(attr, value.trim());
            }
          }
        });
    });
}

function resolveExportScale(width: number, height: number): number {
  const ratioByDim = 15800 / Math.max(1, width, height);
  const ratioByArea = Math.sqrt(250_000_000 / Math.max(1, width * height));
  const maxSafeScale = Math.min(ratioByDim, ratioByArea);
  if (exportScale.value <= maxSafeScale) return exportScale.value;
  return Math.max(0.5, Math.floor(maxSafeScale * 10) / 10);
}

function resolvePageExportBg(page?: ArticlePage | null): string {
  const bg = page?.containerConfig?.backgroundColor;
  return bg && bg !== 'transparent' ? bg : '#ffffff';
}

function createExportCanvasOptions(scale: number, backgroundColor: string) {
  return {
    backgroundColor,
    scale,
    useCORS: true,
    logging: false,
    scrollX: 0,
    scrollY: 0,
    ignoreElements: (element: Element) =>
      element.classList.contains('relation-zoom-controls') ||
      element.classList.contains('relation-zoom-open-btn') ||
      element.classList.contains('export-hide') ||
      element.classList.contains('image-export-mask') ||
      element.classList.contains('component-toolbar') ||
      element.classList.contains('rich-text-toolbar') ||
      element.classList.contains('rich-text-embed-toolbar') ||
      element.classList.contains('resize-handle'),
    onclone: (clonedDoc: Document) => {
      const clonedStage = clonedDoc.querySelector<HTMLElement>('#image-export-stage');
      if (clonedStage) {
        clonedStage.style.position = 'absolute';
        clonedStage.style.left = '0px';
        clonedStage.style.top = '0px';
        clonedStage.style.zIndex = 'auto';
        clonedStage.style.margin = '0px';
        clonedStage.style.padding = '0px';
        clonedStage.style.overflow = 'visible';
        clonedStage.style.height = 'auto';
        clonedStage.style.maxHeight = 'none';
        clonedStage.style.backgroundColor = '#ffffff';
      }
      const clonedStack = clonedDoc.querySelector<HTMLElement>('.image-export-stack');
      if (clonedStack) {
        clonedStack.style.margin = '0px';
        clonedStack.style.padding = '0px';
        clonedStack.style.boxShadow = 'none';
      }
      clonedDoc
        .querySelectorAll<HTMLElement>('.image-export-stage .preview-page-sheet')
        .forEach((sheet) => {
          sheet.style.transform = 'none';
          sheet.style.margin = exportScope.value === 'all' ? '0 auto' : '0';
          sheet.style.boxShadow = 'none';
          sheet.style.border = 'none';
          sheet.style.borderRadius = '0';
          sheet.style.maxWidth = 'none';
          sheet.style.overflow = 'visible';
        });
      clonedDoc
        .querySelectorAll<HTMLElement>(
          '.image-export-stage .container-component, .image-export-stage .rich-text-body, .image-export-stage .rich-text-editor, .image-export-stage .table-scroll-box, .image-export-stage .chat-dialog-root, .image-export-stage .cd-messages',
        )
        .forEach((el) => {
          el.style.overflow = 'visible';
          el.style.overflowX = 'visible';
          el.style.overflowY = 'visible';
          el.style.maxHeight = 'none';
          if (!el.classList.contains('is-flow')) {
            el.style.height = 'auto';
          }
        });
      clonedDoc.querySelectorAll<HTMLElement>('.image-export-stage .es-detail, .image-export-stage .tl-detail, .image-export-stage .acc-body').forEach((el) => {
        el.classList.remove('is-collapsed');
        el.style.display = 'block';
      });
      clonedDoc.querySelectorAll<HTMLElement>('.image-export-stage .acc-body-title').forEach((el) => {
        el.style.display = 'block';
      });
      clonedDoc.querySelectorAll<HTMLElement>('.image-export-stage .component-wrapper').forEach((el) => {
        if (el.style.position === 'sticky') {
          el.style.position = 'relative';
          el.style.top = 'auto';
        }
      });
      clonedDoc.querySelectorAll<HTMLElement>('.image-export-stage .toc-card').forEach((el) => {
        el.style.position = 'relative';
        el.style.top = 'auto';
      });
      clonedDoc.querySelectorAll('.image-export-stage .cite-flash-highlight').forEach((el) => {
        el.classList.remove('cite-flash-highlight');
      });
      normalizeRelationGraphLineSvgs(clonedDoc);
    },
  };
}

function triggerImageDownload(canvas: HTMLCanvasElement, filename: string): void {
  const mime = exportFormat.value === 'webp' ? 'image/webp' : 'image/png';
  const dataUrl =
    exportFormat.value === 'webp' ? canvas.toDataURL(mime, 0.92) : canvas.toDataURL(mime);
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function handleExportImage(): Promise<void> {
  if (!article.value || isExporting.value) return;
  isExporting.value = true;
  exportRenderScope.value = exportScope.value;
  const safeTitle = (article.value.title || 'article').replace(/[\\/:*?"<>|]/g, '_');

  try {
    await nextTick();
    try {
      if (document.fonts?.ready) await document.fonts.ready;
    } catch {
      // 忽略字体异常
    }
    await nextTwoFrames();
    await new Promise((resolve) => window.setTimeout(resolve, 200));

    const stageEl = imageExportStageRef.value;
    if (!stageEl) throw new Error('导出容器未就绪');

    if (exportScope.value === 'pages') {
      const sheets = Array.from(
        stageEl.querySelectorAll<HTMLElement>('.image-export-stack .preview-page-sheet'),
      );
      if (sheets.length === 0) throw new Error('未找到导出目标页面');
      exportProgress.value = { current: 0, total: sheets.length };
      let adjustedScale = 0;
      for (let i = 0; i < sheets.length; i += 1) {
        exportProgress.value = { current: i + 1, total: sheets.length };
        const sheet = sheets[i];
        const width = sheet.offsetWidth || 800;
        const height = sheet.offsetHeight || 1200;
        const scale = resolveExportScale(width, height);
        if (scale < exportScale.value) adjustedScale = scale;
        const canvas = await html2canvas(
          sheet,
          createExportCanvasOptions(scale, resolvePageExportBg(pages.value[i])),
        );
        triggerImageDownload(canvas, `${safeTitle}_第${i + 1}页_${scale}x.${exportFormat.value}`);
        if (i < sheets.length - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 200));
        }
      }
      if (adjustedScale > 0) {
        ElMessage.warning(`部分页面尺寸较大，清晰度已自动调整为 ${adjustedScale}x`);
      }
      exportDialogVisible.value = false;
      ElMessage.success(`已按分页导出 ${sheets.length} 张 ${exportFormat.value.toUpperCase()} 图片`);
      return;
    }

    const targetEl =
      exportScope.value === 'current'
        ? stageEl.querySelector<HTMLElement>('.preview-page-sheet')
        : stageEl.querySelector<HTMLElement>('.image-export-stack');
    if (!targetEl) throw new Error('未找到导出目标页面');

    const exportWidth = targetEl.offsetWidth || exportStackWidth.value || 800;
    const exportHeight = targetEl.offsetHeight || estimatedExportInfo.value.height || 1200;

    let scale: number = exportScale.value;
    const safeScale = resolveExportScale(exportWidth, exportHeight);
    if (safeScale < scale) {
      scale = safeScale;
      ElMessage.warning(`图片尺寸较大，为避免浏览器画布超限，清晰度已自动调整为 ${scale}x`);
    }
    const safeScaleNotice = scale;

    const canvas = await html2canvas(
      targetEl,
      createExportCanvasOptions(
        scale,
        exportScope.value === 'all' ? '#ffffff' : resolvePageExportBg(currentExportPage.value),
      ),
    );

    const suffix =
      exportScope.value === 'current'
        ? `_第${currentPageNumber.value || 1}页`
        : `_全${pages.value.length}页长图`;
    triggerImageDownload(canvas, `${safeTitle}${suffix}_${safeScaleNotice}x.${exportFormat.value}`);

    exportDialogVisible.value = false;
    ElMessage.success(
      `${exportFormat.value.toUpperCase()} 导出成功（${canvas.width}×${canvas.height}px）`,
    );
  } catch {
    ElMessage.error('图片导出失败，请尝试降低清晰度或缩小导出范围');
  } finally {
    exportProgress.value = { current: 0, total: 0 };
    exportRenderScope.value = 'none';
    isExporting.value = false;
  }
}

/** 审核状态操作 */
const WORKFLOW_SUCCESS_TEXT: Record<WorkflowAction, string> = {
  submit: '已提交审核',
  publish: '已通过并发布',
  reject: '已驳回为草稿',
  'withdraw-review': '已撤回送审',
  unpublish: '已撤回发布',
};

function applyWorkflow(action: WorkflowAction, comment?: string): void {
  const current = article.value;
  if (!current || workflowBusy.value) return;
  workflowBusy.value = true;
  try {
    const next = buildStatusTransition(current, action, comment);
    saveArticle(next);
    article.value = next;
    ElMessage.success(WORKFLOW_SUCCESS_TEXT[action] ?? '状态已更新');
  } catch (error) {
    if (error instanceof StorageQuotaError) {
      ElMessage.error('本地存储空间不足，已自动下载当前文档 JSON 备份');
      try {
        downloadJsonFile(
          current,
          `${(current.title || 'article').replace(/[\\/:*?"<>|]/g, '_')}_备份.json`,
        );
      } catch {
        // 下载失败忽略，已给出容量提示
      }
    } else {
      const message = error instanceof Error && error.message ? error.message : '状态操作失败';
      ElMessage.error(message);
    }
  } finally {
    workflowBusy.value = false;
  }
}

function handleSubmitReview(): void {
  applyWorkflow('submit');
}

function handleApprovePublish(): void {
  applyWorkflow('publish');
}

function handleWithdrawReview(): void {
  applyWorkflow('withdraw-review');
}

async function handleRejectToDraft(): Promise<void> {
  try {
    const result = await ElMessageBox.prompt('请填写驳回意见（必填，将反馈给作者修改）', '驳回为草稿', {
      confirmButtonText: '确认驳回',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：第 2 页数据来源需补充统计日期',
      inputType: 'textarea',
      inputValidator: (value: string) => {
        if (!value || !value.trim()) return '审核意见不能为空';
        return true;
      },
      inputErrorMessage: '审核意见不能为空',
    });
    applyWorkflow('reject', result.value.trim());
  } catch {
    // 用户取消
  }
}

async function handleUnpublish(): Promise<void> {
  try {
    await ElMessageBox.confirm(
      '撤回后本文档将不再以「已发布」标识展示，状态回到草稿。确定撤回发布吗？',
      '撤回发布',
      {
        confirmButtonText: '确认撤回',
        cancelButtonText: '取消',
        type: 'warning',
      },
    );
    applyWorkflow('unpublish');
  } catch {
    // 用户取消
  }
}

function handleMoreCommand(command: string | number | object): void {
  if (command === 'unpublish') void handleUnpublish();
}

function goToEditor(): void {
  if (!article.value) return;
  void router.push(`/editor/${encodeURIComponent(article.value.id)}`);
}

function loadArticleData(): void {
  loading.value = true;
  const data = getArticleById(articleId);
  if (data && data.pages.length > 0) {
    article.value = data;
    const queryMode = route.query.mode;
    if (queryMode === 'continuous' || queryMode === 'slide') {
      viewMode.value = queryMode;
    } else {
      const firstPreset = data.pages[0]?.paperPreset;
      viewMode.value =
        firstPreset === PagePaperPreset.Slide16x9 || firstPreset === PagePaperPreset.Slide4x3
          ? 'slide'
          : 'continuous';
    }
    zoomMode.value = viewMode.value === 'slide' ? 'fit-page' : 'fit-width';

    const queryPage = Number(route.query.page);
    if (Number.isInteger(queryPage) && queryPage >= 1 && queryPage <= data.pages.length) {
      activePageId.value = data.pages[queryPage - 1].id;
    } else {
      activePageId.value = data.pages[0].id;
    }
  } else {
    article.value = null;
    activePageId.value = '';
  }
  loading.value = false;

  if (article.value) {
    nextTick(async () => {
      updateScrollMetrics();
      syncPreviewCitations();
      if (route.hash) {
        window.setTimeout(() => {
          void navigateToAnchor(route.hash);
        }, 100);
      } else if (viewMode.value === 'continuous' && activePageId.value && currentPageIndex.value > 0) {
        await nextFrame();
        const sheet = getVisibleSheetRoot(activePageId.value);
        if (sheet) scrollToElementTop(sheet, 'auto');
      }
      scheduleScrollTracking();
    });
  }
}

watch(
  () => route.query.page,
  (raw) => {
    if (!article.value || loading.value) return;
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > pages.value.length) return;
    const targetPage = pages.value[num - 1];
    if (targetPage && targetPage.id !== activePageId.value) {
      void navigateToPage(targetPage.id, false);
    }
  },
);

watch(
  () => route.query.mode,
  (mode) => {
    if (mode === 'continuous' || mode === 'slide') {
      if (mode !== viewMode.value) handleViewModeChange(mode);
    }
  },
);

watch(
  () => article.value?.pages,
  () => {
    nextTick(() => syncPreviewCitations());
  },
  { deep: true },
);

onMounted(() => {
  loadArticleData();
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleWindowResize);
  document.addEventListener('fullscreenchange', handleFullscreenChange);

  if (typeof ResizeObserver !== 'undefined') {
    scrollResizeObserver = new ResizeObserver(() => {
      updateScrollMetrics();
      scheduleScrollTracking();
    });
    nextTick(() => {
      if (scrollRef.value) scrollResizeObserver?.observe(scrollRef.value);
    });
  }

  window.setTimeout(() => {
    if (scrollRef.value) {
      updateScrollMetrics();
      if (scrollResizeObserver) scrollResizeObserver.observe(scrollRef.value);
      syncPreviewCitations();
    }
  }, 50);
});

watch(scrollRef, (el, oldEl) => {
  if (oldEl) scrollResizeObserver?.unobserve(oldEl);
  if (el) {
    scrollResizeObserver?.observe(el);
    updateScrollMetrics();
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleWindowResize);
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
  scrollResizeObserver?.disconnect();
  scrollResizeObserver = null;
  if (scrollRafId !== null) {
    cancelAnimationFrame(scrollRafId);
    scrollRafId = null;
  }
  cleanupPrintListenersOnly();
});
</script>

<template>
  <div ref="previewRootRef" class="article-preview" :class="{ 'is-reader-only': readerOnly }">
    <header class="preview-header export-hide">
      <div class="preview-header-left">
        <el-tooltip content="展开 / 收起导航栏" placement="bottom">
          <el-button
            class="header-nav-toggle"
            text
            :icon="isNavExpanded ? Fold : Expand"
            aria-label="切换导航栏"
            @click="toggleNavigator"
          />
        </el-tooltip>
        <h1 class="preview-title" :title="article?.title || '文章预览'">
          {{ article?.title || '文章预览' }}
        </h1>
        <el-tooltip
          v-if="article"
          :disabled="article.status !== 'published' || !article.publishedAt"
          :content="`发布时间：${formatDateTime(article.publishedAt)}`"
          placement="bottom"
        >
          <el-tag :type="statusMeta.tagType" effect="light" round size="small" class="status-tag">
            {{ statusMeta.label }}
          </el-tag>
        </el-tooltip>
      </div>

      <div v-if="article" class="preview-header-right">
        <el-radio-group
          class="view-mode-switch"
          :model-value="viewMode"
          size="small"
          aria-label="预览模式"
          @change="handleViewModeChange"
        >
          <el-radio-button value="continuous">连续阅读</el-radio-button>
          <el-radio-button value="slide">分页演示</el-radio-button>
        </el-radio-group>

        <div class="preview-page-pager">
          <el-button
            class="preview-prev-page"
            size="small"
            :icon="ArrowLeft"
            :disabled="currentPageNumber <= 1"
            aria-label="上一页"
            title="上一页"
            @click="goToPageOffset(-1)"
          />
          <span class="preview-page-indicator">{{ currentPageNumber }} / {{ pages.length }}</span>
          <el-button
            class="preview-next-page"
            size="small"
            :icon="ArrowRight"
            :disabled="currentPageNumber >= pages.length"
            aria-label="下一页"
            title="下一页"
            @click="goToPageOffset(1)"
          />
          <el-select
            v-if="viewMode === 'slide'"
            class="preview-page-select"
            size="small"
            :model-value="currentPageNumber"
            aria-label="选择页码"
            @change="handleSelectPage"
          >
            <el-option
              v-for="(page, idx) in pages"
              :key="page.id"
              :label="`第 ${idx + 1} 页`"
              :value="idx + 1"
            />
          </el-select>
        </div>

        <el-select
          v-model="zoomSelectValue"
          class="zoom-select"
          size="small"
          aria-label="缩放比例"
          title="缩放比例"
        >
          <el-option label="适应宽度" value="fit-width" />
          <el-option v-if="viewMode === 'slide'" label="适应页面" value="fit-page" />
          <el-option
            v-for="z in manualZoomOptions"
            :key="z"
            :label="`${z}%`"
            :value="String(z)"
          />
        </el-select>

        <el-tooltip :content="isFullscreen ? '退出全屏' : '全屏演示'" placement="bottom">
          <el-button
            class="fullscreen-btn"
            size="small"
            :icon="FullScreen"
            aria-label="全屏演示"
            title="全屏演示"
            @click="handleFullscreen"
          />
        </el-tooltip>

        <el-button
          size="small"
          :icon="Printer"
          :loading="isPrinting"
          @click="handlePrintPdf"
        >
          打印 / 导出 PDF
        </el-button>

        <el-button
          v-if="article.cover"
          size="small"
          :icon="Picture"
          title="查看文档封面图"
          data-testid="preview-cover-btn"
          @click="openCoverPreview"
        >
          封面图
        </el-button>

        <el-button size="small" :icon="Setting" title="导出设置" @click="openExportDialog">
          <span class="header-btn-label">导出设置</span>
        </el-button>

        <el-button
          type="primary"
          size="small"
          :icon="Download"
          :loading="isExporting"
          @click="openExportDialog"
        >
          导出长图
        </el-button>

        <template v-if="!readerOnly">
          <el-button size="small" :icon="EditPen" @click="goToEditor">编辑</el-button>
          <el-dropdown
            v-if="article.status === 'published'"
            trigger="click"
            @command="handleMoreCommand"
          >
            <el-button size="small" :icon="MoreFilled" aria-label="更多操作" title="更多操作" />
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="unpublish">撤回发布</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>

        <el-button
          size="small"
          :type="readerOnly ? 'primary' : 'default'"
          :plain="readerOnly"
          title="只读阅读模式：隐藏审核与编辑入口"
          @click="readerOnly = !readerOnly"
        >
          {{ readerOnly ? '退出只读' : '只读阅读' }}
        </el-button>
      </div>
    </header>

    <!-- 审核操作条 -->
    <div
      v-if="article && !readerOnly && article.status !== 'published'"
      class="preview-review-bar preview-review-banner export-hide"
      :class="{ 'is-pending': article.status === 'pending_review', 'is-draft': article.status === 'draft' }"
    >
      <template v-if="article.status === 'pending_review'">
        <div class="review-bar-info">
          <span class="review-dot is-pending" />
          <span class="review-text">
            本文档待审核<template v-if="formatDateTime(article.submittedAt)"> · 提交于 {{ formatDateTime(article.submittedAt) }}</template>
          </span>
        </div>
        <div class="review-bar-actions">
          <el-button
            type="success"
            size="small"
            :loading="workflowBusy"
            @click="handleApprovePublish"
          >
            通过并发布
          </el-button>
          <el-button
            type="warning"
            size="small"
            plain
            :disabled="workflowBusy"
            @click="handleRejectToDraft"
          >
            驳回为草稿
          </el-button>
          <el-button
            text
            size="small"
            :disabled="workflowBusy"
            @click="handleWithdrawReview"
          >
            撤回送审
          </el-button>
        </div>
      </template>

      <template v-else-if="article.status === 'draft'">
        <div class="review-bar-info">
          <span class="review-dot is-draft" />
          <span class="review-text">草稿</span>
          <span v-if="article.reviewComment" class="review-comment" :title="article.reviewComment">
            上次审核意见：{{ article.reviewComment }}
          </span>
        </div>
        <div class="review-bar-actions">
          <el-button
            type="primary"
            size="small"
            :loading="workflowBusy"
            @click="handleSubmitReview"
          >
            提交审核
          </el-button>
        </div>
      </template>
    </div>

    <div v-if="loading" class="preview-loading">
      <el-skeleton :rows="10" animated />
    </div>

    <div v-else-if="!article" class="preview-empty">
      <div class="preview-empty-card">
        <el-empty description="文章不存在或已被删除">
          <el-button type="primary" @click="$router.push('/')">返回文章列表</el-button>
        </el-empty>
      </div>
    </div>

    <div v-else class="preview-workspace" :class="{ 'is-nav-expanded': isNavExpanded }">
      <!-- 窄屏抽屉遮罩 -->
      <div
        v-if="isNavExpanded"
        class="preview-nav-drawer-mask export-hide"
        aria-hidden="true"
        @click="isNavExpanded = false"
      />

      <!-- 左侧导航 -->
      <aside
        class="preview-navigator export-hide"
        :class="{ 'is-collapsed': !isNavExpanded }"
        :style="{ width: isNavExpanded ? '272px' : '48px' }"
      >
        <nav class="nav-icon-rail" aria-label="导航切换">
          <el-tooltip content="目录结构预览" placement="right" :show-after="200">
            <button
              type="button"
              class="nav-rail-btn nav-mode-toc"
              :class="{ 'is-active': isNavExpanded && navMode === 'toc' }"
              aria-label="目录结构预览"
              title="目录结构预览"
              @click="handleNavIconClick('toc')"
            >
              <el-icon :size="19"><List /></el-icon>
            </button>
          </el-tooltip>

          <el-tooltip content="缩略图预览" placement="right" :show-after="200">
            <button
              type="button"
              class="nav-rail-btn nav-mode-thumbnails"
              :class="{ 'is-active': isNavExpanded && navMode === 'thumbnails' }"
              aria-label="缩略图预览"
              title="缩略图预览"
              @click="handleNavIconClick('thumbnails')"
            >
              <el-icon :size="18"><Grid /></el-icon>
            </button>
          </el-tooltip>

          <div class="nav-rail-spacer" />

          <el-tooltip :content="isNavExpanded ? '收起导航' : '展开导航'" placement="right" :show-after="200">
            <button
              type="button"
              class="nav-rail-btn nav-collapse-btn"
              :aria-label="isNavExpanded ? '收起导航' : '展开导航'"
              :title="isNavExpanded ? '收起导航' : '展开导航'"
              @click="toggleNavigator"
            >
              <el-icon :size="16">
                <CaretLeft v-if="isNavExpanded" />
                <CaretRight v-else />
              </el-icon>
            </button>
          </el-tooltip>
        </nav>

        <div v-show="isNavExpanded" class="nav-side-panel">
          <div class="nav-panel-header">
            <span class="nav-panel-title">{{ navMode === 'toc' ? '目录结构' : '页面缩略图' }}</span>
            <button
              type="button"
              class="nav-panel-close"
              aria-label="收起导航面板"
              title="收起面板"
              @click="isNavExpanded = false"
            >
              ×
            </button>
          </div>
          <div class="nav-panel-body">
            <OutlineTree
              v-if="navMode === 'toc'"
              :pages="pages"
              :active-page-id="activePageId"
              :active-anchor-id="activeAnchorId"
              :document-title="article.title"
              @navigate-page="(id) => void navigateToPage(id)"
              @navigate-anchor="(id) => void navigateToAnchor(id)"
            />
            <div v-else ref="thumbnailListRef" class="thumbnail-panel">
              <div class="thumbnail-panel-summary">
                共 {{ pages.length }} 页 · 点击切换页面
              </div>
              <div
                class="thumbnail-panel-list"
                @scroll.passive="lastThumbUserScrollAt = Date.now()"
              >
                <PageThumbnail
                  v-for="(page, index) in pages"
                  :key="page.id"
                  :page="page"
                  :page-index="index"
                  :total-pages="pages.length"
                  :active="activePageId === page.id"
                  :chrome="pageChrome"
                  @select="handleThumbnailSelect"
                />
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- 右侧纸张 / 舞台区 -->
      <main class="preview-main">
        <div
          ref="scrollRef"
          class="preview-scroll"
          :class="[`is-${viewMode}`, `zoom-${zoomMode}`]"
          @scroll.passive="scheduleScrollTracking"
          @click.capture="handlePreviewCaptureClick"
        >
          <!-- 连续模式：全部纸张纵向排列 -->
          <div
            v-if="viewMode === 'continuous'"
            ref="pagesContainerRef"
            class="preview-pages-container preview-pages-stack"
          >
            <div
              v-for="(page, pageIndex) in pages"
              :key="page.id"
              class="preview-sheet-frame"
              :style="getFrameStyle(page)"
            >
              <div class="preview-sheet-scaler" :style="getScalerStyle(page)">
                <PageSheet
                  :page="page"
                  :all-components="allDocumentComponents"
                  :chrome="pageChrome"
                  :page-index="pageIndex"
                  :total-pages="pages.length"
                  :document-title="article.title"
                  @height-change="handleSheetHeightChange"
                />
              </div>
            </div>
          </div>

          <!-- 分页演示模式：仅展示当前页 -->
          <div
            v-else
            class="preview-slide-stage"
          >
            <div
              v-if="activePage"
              :key="activePage.id"
              ref="pagesContainerRef"
              class="preview-pages-container preview-slide-pages-root"
            >
              <div class="preview-sheet-frame" :style="getFrameStyle(activePage)">
                <div class="preview-sheet-scaler" :style="getScalerStyle(activePage)">
                  <PageSheet
                    :page="activePage"
                    :all-components="allDocumentComponents"
                    :chrome="pageChrome"
                    :page-index="currentPageIndex"
                    :total-pages="pages.length"
                    :document-title="article.title"
                    @height-change="handleSheetHeightChange"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>

    <!-- 文档封面图预览（独立属性，不计入正文页码） -->
    <el-dialog
      v-model="coverPreviewVisible"
      title="文档封面图"
      width="420px"
      :teleported="false"
      class="cover-preview-dialog export-hide"
    >
      <div v-if="article?.cover" class="cover-preview-backdrop">
        <div
          class="cover-preview-scale"
          :style="{
            width: `${Math.round(coverPreviewWidth * coverPreviewScale)}px`,
            height: `${Math.round(coverPreviewHeight * coverPreviewScale)}px`,
          }"
        >
          <div
            class="cover-preview-inner"
            :style="{
              width: `${coverPreviewWidth}px`,
              transform: `scale(${coverPreviewScale})`,
            }"
          >
            <PageSheet
              :page="article.cover"
              :all-components="allDocumentComponents"
              :chrome="COVER_PREVIEW_CHROME"
              :page-index="0"
              :total-pages="pages.length"
              :document-title="article.title"
              :paper-limits="COVER_PAPER_LIMITS"
              @height-change="handleCoverHeightChange"
            />
          </div>
        </div>
      </div>
      <p class="cover-preview-tip">
        尺寸 {{ coverPreviewWidth }} × {{ Math.round(coverPreviewHeight) }} px · 封面内容保存在文档 cover 属性中，不计入正文页码
      </p>
      <template #footer>
        <el-button @click="coverPreviewVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 导出设置对话框 -->
    <el-dialog v-model="exportDialogVisible" title="导出图片设置" width="460px" class="export-hide">
      <el-form label-width="88px" label-position="left">
        <el-form-item label="导出范围">
          <el-radio-group v-model="exportScope">
            <el-radio-button value="current">当前页</el-radio-button>
            <el-radio-button value="pages">分页导出</el-radio-button>
            <el-radio-button value="all">全部页面拼接长图</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="图片格式">
          <el-radio-group v-model="exportFormat">
            <el-radio-button value="png">PNG 无损</el-radio-button>
            <el-radio-button value="webp">WebP 高压缩</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="清晰度">
          <el-radio-group v-model="exportScale">
            <el-radio-button :value="1">1x 标清</el-radio-button>
            <el-radio-button :value="2">2x 高清</el-radio-button>
            <el-radio-button :value="3">3x 超清</el-radio-button>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <p class="export-tip">
        <template v-if="exportScope === 'current'">
          导出当前追踪页（第 {{ currentPageNumber }} 页，共 {{ pages.length }} 页），按纸张原始宽度输出。
        </template>
        <template v-else-if="exportScope === 'pages'">
          按 1 → {{ pages.length }} 页顺序逐页导出 {{ pages.length }} 张图片（每页一张），按纸张原始宽度输出。
        </template>
        <template v-else>
          按 1 → {{ pages.length }} 页顺序纵向拼接全部 {{ pages.length }} 页。
        </template>
        <template v-if="exportScope === 'all'">
          预计输出像素约 {{ Math.round(estimatedExportInfo.width * exportScale) }} ×
          {{ Math.round(estimatedExportInfo.height * exportScale) }} px（超限时自动降倍率）。
        </template>
        <template v-else>
          单页预计输出像素约 {{ Math.round(estimatedExportInfo.width * exportScale) }} ×
          {{ Math.round(estimatedExportInfo.height * exportScale) }} px（超限时自动降倍率）。
        </template>
        矢量文字 / 打印需求建议使用「打印 / 导出 PDF」。
      </p>
      <template #footer>
        <el-button :disabled="isExporting" @click="exportDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="isExporting" @click="handleExportImage">
          导出图片
        </el-button>
      </template>
    </el-dialog>

    <!-- 屏幕隐藏、打印时完整展开的未缩放全页渲染区（必须位于 .article-preview 直接子级） -->
    <div v-if="printRenderAll" class="print-all-pages" aria-hidden="true">
      <PageSheet
        v-for="(page, index) in pages"
        :key="`print-${page.id}`"
        :page="page"
        :all-components="allDocumentComponents"
        :chrome="pageChrome"
        :page-index="index"
        :total-pages="pages.length"
        :document-title="article?.title || ''"
        export-mode
      />
    </div>

    <!-- 导出图片专用未缩放渲染区与遮罩提示 -->
    <div
      v-if="exportRenderScope !== 'none'"
      id="image-export-stage"
      ref="imageExportStageRef"
      class="image-export-stage"
    >
      <div class="image-export-stack" :style="{ width: `${exportStackWidth}px`, backgroundColor: '#ffffff' }">
        <PageSheet
          v-for="(page, idx) in exportPagesForStage"
          :key="`export-${page.id}`"
          :page="page"
          :all-components="allDocumentComponents"
          :chrome="pageChrome"
          :page-index="idx"
          :total-pages="pages.length"
          :document-title="article?.title || ''"
          :export-mode="true"
          :data-export-index="idx"
        />
      </div>
    </div>
    <div v-if="exportRenderScope !== 'none'" class="image-export-mask export-hide">
      <div class="image-export-mask-card">
        <el-icon class="is-loading" :size="26"><Setting /></el-icon>
        <div class="image-export-mask-title">
          <template v-if="exportProgress.total > 1">
            正在生成高清图片（{{ exportProgress.current }} / {{ exportProgress.total }}）…
          </template>
          <template v-else>正在生成高清图片，请稍候…</template>
        </div>
        <div class="image-export-mask-sub">
          {{
            exportScope === 'pages'
              ? '正在逐页渲染未缩放页面并等待字体与图像加载完成'
              : '正在渲染未缩放页面并等待字体与图像加载完成'
          }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.article-preview {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  overflow: hidden;
  background-color: #e9edf3;
  text-align: left;
  font-size: 14px;
  color: #1f2937;
  color-scheme: light;
}

.preview-header {
  flex-shrink: 0;
  height: 56px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, auto) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 0 14px;
  background-color: #ffffff;
  border-bottom: 1px solid #e4e7ed;
  position: relative;
  z-index: 700;
}

.preview-header-left {
  grid-column: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.header-nav-toggle {
  flex-shrink: 0;
  margin-right: 2px;
}

.preview-title {
  margin: 0;
  letter-spacing: 0;
  min-width: 0;
  max-width: 300px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-tag {
  flex-shrink: 0;
}

.preview-header-right {
  grid-column: 2;
  justify-self: center;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
}

.preview-header-right::-webkit-scrollbar {
  display: none;
}

.preview-header-right .el-button + .el-button {
  margin-left: 0;
}

.preview-header-right .el-button {
  margin-left: 0;
  font-weight: 500;
}

.view-mode-switch {
  flex-shrink: 0;
}

.preview-page-pager {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.preview-page-indicator {
  min-width: 46px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.preview-page-select {
  width: 88px;
  margin-left: 2px;
}

.zoom-select {
  width: 112px;
  flex-shrink: 0;
}

.preview-review-bar {
  flex-shrink: 0;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 18px;
  font-size: 13px;
  background-color: #fffbeb;
  border-bottom: 1px solid #fde68a;
  color: #92400e;
  z-index: 690;
}

.preview-review-bar.is-draft {
  background-color: #f8fafc;
  border-bottom-color: #e2e8f0;
  color: #475569;
}

.review-bar-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.review-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #94a3b8;
}

.review-dot.is-pending {
  background-color: #f59e0b;
}

.review-dot.is-draft {
  background-color: #94a3b8;
}

.review-text {
  font-weight: 600;
  white-space: nowrap;
}

.review-comment {
  font-size: 12px;
  color: #b45309;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.review-bar-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.review-bar-actions .el-button + .el-button {
  margin-left: 0;
}

.preview-workspace {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: row;
  overflow: hidden;
}

.preview-navigator {
  flex-shrink: 0;
  height: 100%;
  display: flex;
  background-color: #ffffff;
  border-right: 1px solid #e4e7ed;
  overflow: hidden;
  transition: width 0.18s ease;
  z-index: 650;
}

.nav-icon-rail {
  flex-shrink: 0;
  width: 48px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 0;
  gap: 6px;
  background-color: #f8fafc;
  border-right: 1px solid #eef1f5;
  box-sizing: border-box;
}

.preview-navigator.is-collapsed .nav-icon-rail {
  border-right: none;
}

.nav-rail-btn {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 7px;
  background-color: transparent;
  color: #475569;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.nav-rail-btn:hover {
  background-color: #eaf1ff;
  color: #2563eb;
}

.nav-rail-btn.is-active {
  background-color: #e3edff;
  color: #2563eb;
  border-color: rgba(37, 99, 235, 0.18);
}

.nav-rail-spacer {
  flex: 1;
}

.nav-side-panel {
  flex: 1;
  width: 224px;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #ffffff;
}

.nav-panel-header {
  flex-shrink: 0;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid #eef1f5;
}

.nav-panel-title {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.nav-panel-close {
  width: 22px;
  height: 22px;
  padding: 0;
  font-size: 16px;
  line-height: 1;
  color: #94a3b8;
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.nav-panel-close:hover {
  color: #1e293b;
  background-color: #f1f5f9;
}

.nav-panel-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.nav-panel-body :deep(.outline-panel) {
  flex: 1;
}

.thumbnail-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.thumbnail-panel-summary {
  flex-shrink: 0;
  padding: 8px 12px;
  font-size: 11px;
  color: #64748b;
  border-bottom: 1px solid #f1f5f9;
}

.thumbnail-panel-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 6px 16px;
  box-sizing: border-box;
}

.preview-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.preview-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background-color: #e9edf3;
  scrollbar-gutter: stable;
}

.preview-scroll.is-slide {
  background-color: #dfe4ec;
  padding: 0;
}

.preview-pages-container {
  box-sizing: border-box;
}

.preview-pages-stack {
  display: block;
  width: 100%;
  padding: 28px 0;
}

.preview-pages-stack .preview-sheet-frame {
  margin: 0 auto 26px;
}

.preview-pages-stack .preview-sheet-frame:last-child {
  margin-bottom: 0;
}

.preview-slide-stage {
  min-height: 100%;
  width: 100%;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.preview-slide-pages-root {
  margin: auto;
  flex-shrink: 0;
}

.preview-loading,
.preview-empty {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
  background-color: #f3f5f8;
}

.preview-loading {
  align-items: flex-start;
}

.cover-preview-backdrop {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  min-height: 280px;
  padding: 20px;
  overflow: auto;
  background-color: #f3f5f8;
  border-radius: 8px;
  box-sizing: border-box;
}

.cover-preview-scale {
  flex-shrink: 0;
  position: relative;
}

.cover-preview-inner {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
}

.cover-preview-tip {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
  text-align: center;
}

.preview-loading :deep(.el-skeleton) {
  max-width: 860px;
  width: 100%;
  margin: 0 auto;
  padding: 36px;
  background: #fff;
  border-radius: 8px;
  box-sizing: border-box;
}

.preview-empty-card {
  width: min(560px, 100%);
  padding: 28px 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(15, 23, 42, 0.05);
}

.export-tip {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: #909399;
}

/* 打印专用容器：屏幕态保留在渲染树供测量，但不可见且不占布局 */
.print-all-pages {
  position: fixed;
  left: 0;
  top: 0;
  width: max-content;
  opacity: 0;
  pointer-events: none;
  z-index: -1;
  background: #ffffff;
}

/* 导出图片舞台：屏幕可见、未缩放，上方覆盖提示遮罩（截图目标不含遮罩） */
.image-export-stage {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 2600;
  background-color: #ffffff;
  padding: 0;
  margin: 0;
}

.image-export-stack .preview-page-sheet {
  margin: 0 auto;
}

.image-export-mask {
  position: fixed;
  inset: 0;
  z-index: 2700;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(2px);
}

.image-export-mask-card {
  min-width: 280px;
  padding: 28px 32px;
  border-radius: 10px;
  background: #ffffff;
  color: #1e293b;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.2);
}

.image-export-mask-card .el-icon {
  color: #2f6bff;
}

.image-export-mask-title {
  font-size: 15px;
  font-weight: 600;
}

.image-export-mask-sub {
  font-size: 12px;
  color: #64748b;
}

@media (max-width: 1200px) {
  .header-btn-label {
    display: none;
  }

  .preview-title {
    max-width: 200px;
  }
}

@media (max-width: 900px) {
  .preview-header {
    height: 56px;
    display: flex;
    justify-content: space-between;
    padding: 0 8px;
    gap: 6px;
  }

  .preview-title {
    max-width: 110px;
    font-size: 13px;
  }

  .status-tag {
    display: none;
  }

  .preview-header-left {
    flex: 0 1 auto;
  }

  .header-nav-toggle {
    display: none;
  }

  .preview-header-right {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 100%;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .preview-header-right::-webkit-scrollbar {
    display: none;
  }

  .preview-page-select,
  .zoom-select,
  .preview-header-right .fullscreen-btn {
    display: none;
  }

  .preview-page-indicator {
    min-width: 38px;
    font-size: 12px;
  }

  .preview-navigator,
  .preview-navigator.is-collapsed {
    position: fixed;
    left: 0;
    top: 56px;
    bottom: 0;
    height: auto;
    width: 48px !important;
    z-index: 660;
    box-shadow: none;
    transition: none;
  }

  .preview-navigator.is-nav-expanded,
  .preview-workspace.is-nav-expanded .preview-navigator {
    width: 272px !important;
    box-shadow: 8px 0 28px rgba(15, 23, 42, 0.2);
  }

  .preview-nav-drawer-mask {
    display: block;
    position: fixed;
    left: 0;
    right: 0;
    top: 56px;
    bottom: 0;
    z-index: 640;
    background-color: rgba(15, 23, 42, 0.34);
  }

  .preview-review-bar {
    padding: 6px 10px;
    flex-wrap: wrap;
    gap: 6px;
  }

  .review-comment {
    max-width: 140px;
  }

  .preview-pages-stack {
    padding: 20px 0;
  }

  .preview-pages-stack .preview-sheet-frame {
    margin-bottom: 20px;
  }
}

@media (min-width: 901px) {
  .preview-nav-drawer-mask {
    display: none;
  }
}
</style>
