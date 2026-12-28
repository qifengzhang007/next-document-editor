import { v4 as uuidv4 } from 'uuid';
import DOMPurify from 'dompurify';
import {
  ArticleStatus,
  CURRENT_ARTICLE_SCHEMA_VERSION,
  DEFAULT_ARTICLE_PAGE_CHROME,
  PagePaperPreset,
  ComponentType,
  isComparisonCellEmbeddableType,
} from '../types/article';
import type {
  AccordionItem,
  AccordionProps,
  Article,
  ArticlePage,
  ArticlePageChrome,
  BoxSpacing,
  ChartProps,
  ComparisonCellData,
  ComparisonColumn,
  ComparisonRow,
  ComparisonSection,
  ComponentProps,
  ContainerProps,
  NoteItem,
  NoteListProps,
  PageOrientation,
  PagePaperPreset as PagePaperPresetType,
  RichTextProps,
  SectionHeadingProps,
  SourceItem,
  SourceListProps,
  TableCell,
} from '../types/article';
import {
  COVER_DEFAULT_HEIGHT,
  COVER_DEFAULT_WIDTH,
  COVER_PAPER_LIMITS,
  createDefaultPropsForComponentType,
  createRootContainerForPaper,
  inferPagePaperPreset,
  resolvePaperDimensions,
} from './articlePages';
import type { PaperDimensionLimits } from './articlePages';
import { ensureRichTextHeadingAnchorIds, getTopLevelComponents } from './layout';
import { collectDocumentAnchorMap } from './anchors';
import { getSourceNumberMap, normalizeCitationHtml } from './citations';
import { collectArticleNotes, normalizeNoteHtml } from './noteBadges';
import { mergeThemeTokens } from './themePresets';
import {
  QUADRANT_BUBBLE_PROP_KEYS,
  normalizeQuadrantBubblePropsForImport,
  normalizeQuadrantBubblePropsLossless,
} from './quadrantBubbleOption';
import {
  GANTT_PROP_KEYS,
  normalizeGanttPropsForImport,
  normalizeGanttPropsLossless,
} from './ganttOption';
import {
  SANKEY_PROP_KEYS,
  normalizeSankeyPropsForImport,
  normalizeSankeyPropsLossless,
} from './sankeyOption';
import type {
  GanttChartProps,
  QuadrantBubbleChartProps,
  SankeyChartProps,
} from '../types/article';

export { DEFAULT_ARTICLE_PAGE_CHROME, CURRENT_ARTICLE_SCHEMA_VERSION } from '../types/article';

export const SUPPORTED_ARTICLE_SCHEMA_VERSION = CURRENT_ARTICLE_SCHEMA_VERSION;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepClone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function isValidPagePaperPreset(value: unknown): value is PagePaperPreset {
  return (
    typeof value === 'string' &&
    (Object.values(PagePaperPreset) as string[]).includes(value)
  );
}

function isValidArticleStatus(value: unknown): value is ArticleStatus {
  return (
    typeof value === 'string' &&
    (Object.values(ArticleStatus) as string[]).includes(value)
  );
}

function normalizeOptionalDateString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

function normalizePageChrome(raw: unknown): ArticlePageChrome {
  const record = isPlainObject(raw) ? raw : {};
  return {
    showHeader:
      typeof record.showHeader === 'boolean'
        ? record.showHeader
        : DEFAULT_ARTICLE_PAGE_CHROME.showHeader,
    headerText:
      typeof record.headerText === 'string'
        ? record.headerText
        : DEFAULT_ARTICLE_PAGE_CHROME.headerText,
    showFooter:
      typeof record.showFooter === 'boolean'
        ? record.showFooter
        : DEFAULT_ARTICLE_PAGE_CHROME.showFooter,
    showPageNumber:
      typeof record.showPageNumber === 'boolean'
        ? record.showPageNumber
        : DEFAULT_ARTICLE_PAGE_CHROME.showPageNumber,
  };
}

function mergeDefaultSpacing(defaults: BoxSpacing, raw: unknown): BoxSpacing {
  const record = isPlainObject(raw) ? raw : {};
  const pick = (key: keyof BoxSpacing): number =>
    typeof record[key] === 'number' && Number.isFinite(record[key])
      ? (record[key] as number)
      : defaults[key];
  return { top: pick('top'), right: pick('right'), bottom: pick('bottom'), left: pick('left') };
}

function hydrateComponentDefaults(rawItem: unknown): ComponentProps | null {
  if (!isPlainObject(rawItem)) return null;
  const raw = deepClone(rawItem) as Record<string, unknown>;
  if (typeof raw.type !== 'string' || !(Object.values(ComponentType) as string[]).includes(raw.type)) {
    return raw as unknown as ComponentProps;
  }
  const type = raw.type as ComponentType;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : `${type}_${uuidv4()}`;
  const defaults = createDefaultPropsForComponentType(type, id);
  const merged = { ...defaults, ...raw, id } as ComponentProps;
  merged.margin = mergeDefaultSpacing(defaults.margin, raw.margin);
  merged.padding = mergeDefaultSpacing(defaults.padding, raw.padding);
  if (type === ComponentType.RichText && Array.isArray((merged as RichTextProps).embeds)) {
    (merged as RichTextProps).embeds = (merged as RichTextProps)
      .embeds.map((embed) => hydrateComponentDefaults(embed))
      .filter((embed): embed is ComponentProps => Boolean(embed))
      .map((embed) => {
        delete embed.parentId;
        return embed;
      });
  }
  if (type === ComponentType.QuadrantBubbleChart) {
    return normalizeQuadrantBubblePropsLossless(merged as QuadrantBubbleChartProps);
  }
  if (type === ComponentType.GanttChart) {
    return normalizeGanttPropsLossless(merged as GanttChartProps);
  }
  if (type === ComponentType.SankeyChart) {
    return normalizeSankeyPropsLossless(merged as SankeyChartProps);
  }
  return merged;
}

function sanitizeComponentList(raw: unknown): ComponentProps[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => hydrateComponentDefaults(item))
    .filter((item): item is ComponentProps => Boolean(item));
}

function findFirstTopLevelRoot(components: ComponentProps[]): ContainerProps | undefined {
  return getTopLevelComponents(components).find(
    (item): item is ContainerProps => item.type === ComponentType.Container,
  );
}

function normalizePageOrientation(value: unknown): PageOrientation {
  return value === 'landscape' ? 'landscape' : 'portrait';
}

/**
 * 无顶层根容器时，基于原 containerConfig 与纸张默认属性合并生成 containerConfig。
 * 不会向 components 中插入新组件，保持原组件数组兼容旧数据。
 */
function buildFallbackContainerConfig(
  rawContainerConfig: unknown,
  paperPreset: PagePaperPreset,
  orientation: PageOrientation,
  limits?: PaperDimensionLimits,
): ContainerProps {
  const rawCc = isPlainObject(rawContainerConfig)
    ? (rawContainerConfig as unknown as Partial<ContainerProps>)
    : undefined;
  const id = rawCc?.id ? rawCc.id : `container_${uuidv4()}`;

  const base = createRootContainerForPaper(id, paperPreset, orientation, {
    width: typeof rawCc?.width === 'number' ? rawCc.width : undefined,
    minHeight: typeof rawCc?.minHeight === 'number' ? rawCc.minHeight : undefined,
    sourceContainer: rawCc as ContainerProps | undefined,
    limits,
  });

  const merged: ContainerProps = {
    ...base,
    ...(deepClone(rawCc ?? {}) as Partial<ContainerProps>),
    id,
    type: ComponentType.Container,
    name: typeof rawCc?.name === 'string' && rawCc.name ? rawCc.name : base.name,
    padding: {
      ...base.padding,
      ...(rawCc?.padding && isPlainObject(rawCc.padding) ? deepClone(rawCc.padding) : {}),
    },
    margin: {
      ...base.margin,
      ...(rawCc?.margin && isPlainObject(rawCc.margin) ? deepClone(rawCc.margin) : {}),
    },
  };

  if (rawCc?.theme || base.theme) {
    merged.theme = mergeThemeTokens(base.theme, rawCc?.theme);
  }

  if (typeof merged.width !== 'number' || !Number.isFinite(merged.width)) merged.width = base.width;
  if (typeof merged.minWidth !== 'number' || !Number.isFinite(merged.minWidth)) {
    merged.minWidth = base.minWidth;
  }
  if (typeof merged.minHeight !== 'number' || !Number.isFinite(merged.minHeight)) {
    merged.minHeight = base.minHeight;
  }
  if (typeof merged.height !== 'number' || !Number.isFinite(merged.height)) merged.height = base.height;
  if (merged.layoutMode !== 'flow' && merged.layoutMode !== 'absolute') {
    merged.layoutMode = base.layoutMode;
  }
  if (merged.terminal !== 'pc' && merged.terminal !== 'mobile') {
    merged.terminal = paperPreset === PagePaperPreset.Mobile ? 'mobile' : 'pc';
  }

  return merged;
}

/** 规范化显式 pages 数组中的单页：补齐页基础字段并同步 containerConfig */
function normalizeExplicitPage(
  rawPage: unknown,
  options?: { limits?: PaperDimensionLimits; defaultTitle?: string; fallbackSize?: { width: number; minHeight: number } },
): ArticlePage {
  const record = isPlainObject(rawPage) ? rawPage : {};
  const components = sanitizeComponentList(record.components);
  const root = findFirstTopLevelRoot(components);
  const rawCc = isPlainObject(record.containerConfig)
    ? (record.containerConfig as unknown as ContainerProps)
    : undefined;

  const paperPreset = isValidPagePaperPreset(record.paperPreset)
    ? record.paperPreset
    : options?.limits
      ? PagePaperPreset.Custom
      : inferPagePaperPreset(
          root ?? rawCc,
          root?.width ?? rawCc?.width,
          root?.minHeight ?? rawCc?.minHeight,
        );
  const orientation = normalizePageOrientation(record.orientation);
  const fallbackContainer = buildFallbackContainerConfig(
    record.containerConfig,
    paperPreset,
    orientation,
    options?.limits,
  );
  if (options?.fallbackSize && paperPreset === PagePaperPreset.Custom) {
    if (typeof rawCc?.width !== 'number' && !root) {
      fallbackContainer.width = options.fallbackSize.width;
      fallbackContainer.minWidth = options.fallbackSize.width;
    }
    if (typeof rawCc?.minHeight !== 'number' && !root) {
      fallbackContainer.minHeight = options.fallbackSize.minHeight;
    }
  }

  return {
    id: typeof record.id === 'string' && record.id ? record.id : `page_${uuidv4()}`,
    title: typeof record.title === 'string' ? record.title : (options?.defaultTitle ?? ''),
    paperPreset,
    orientation,
    containerConfig: root ? deepClone(root) : fallbackContainer,
    components,
  };
}

/** 归一化文档封面图独立编辑区（不在正文 pages 中重复存放） */
function normalizeCoverPage(rawPage: unknown): ArticlePage | undefined {
  if (!isPlainObject(rawPage)) return undefined;
  const page = normalizeExplicitPage(rawPage, {
    limits: COVER_PAPER_LIMITS,
    defaultTitle: '封面图',
    fallbackSize: { width: COVER_DEFAULT_WIDTH, minHeight: COVER_DEFAULT_HEIGHT },
  });
  let root = findFirstTopLevelRoot(page.components);
  if (!root) {
    root = deepClone(page.containerConfig);
    page.components.unshift(root);
  }
  if (page.paperPreset === PagePaperPreset.Custom) {
    const dims = resolvePaperDimensions(
      page.paperPreset,
      page.orientation,
      { width: root.width, minHeight: root.minHeight },
      COVER_PAPER_LIMITS,
    );
    root.width = dims.width;
    root.minWidth = dims.width;
    root.minHeight = dims.minHeight;
    if (root.layoutMode === 'flow') root.height = 0;
  }
  page.containerConfig = deepClone(root);
  return page;
}

/** 将旧版单页 components + containerConfig 包装为单页（无组件时补默认根容器） */
function wrapLegacySinglePage(
  record: Record<string, unknown>,
  articleTitle: string,
): ArticlePage[] {
  const components = sanitizeComponentList(record.components);
  const rawCc = isPlainObject(record.containerConfig)
    ? (record.containerConfig as unknown as ContainerProps)
    : undefined;
  const legacyTopRoot = findFirstTopLevelRoot(components);
  const inferSource = legacyTopRoot ?? rawCc;
  const paperPreset = inferPagePaperPreset(
    inferSource,
    inferSource?.width,
    inferSource?.minHeight,
  );
  const orientation: PageOrientation = 'portrait';

  if (components.length === 0) {
    const root = createRootContainerForPaper(`container_${uuidv4()}`, paperPreset, orientation, {
      width: typeof rawCc?.width === 'number' ? rawCc.width : undefined,
      minHeight: typeof rawCc?.minHeight === 'number' ? rawCc.minHeight : undefined,
      sourceContainer: rawCc,
    });
    if (rawCc?.layoutMode === 'absolute') {
      root.layoutMode = 'absolute';
    }
    return [
      {
        id: `page_${uuidv4()}`,
        title: articleTitle,
        paperPreset,
        orientation,
        containerConfig: deepClone(root),
        components: [root],
      },
    ];
  }

  return [
    {
      id: `page_${uuidv4()}`,
      title: articleTitle,
      paperPreset,
      orientation,
      containerConfig: legacyTopRoot
        ? deepClone(legacyTopRoot)
        : buildFallbackContainerConfig(record.containerConfig, paperPreset, orientation),
      components,
    },
  ];
}

/**
 * 将任意来源文章数据归一化为 canonical v2 结构。
 * - 纯函数式深拷贝，绝不修改传入对象（含模块级预置 JSON）；
 * - pages 为唯一组件数据源，返回值不包含顶层 components / containerConfig；
 * - 严格导入校验与安全清洗在 Task 6 单独实现。
 */
export function normalizeArticle(raw: unknown): Article {
  const record: Record<string, unknown> = isPlainObject(raw) ? raw : {};

  if (
    typeof record.schemaVersion === 'number' &&
    Number.isFinite(record.schemaVersion) &&
    record.schemaVersion > SUPPORTED_ARTICLE_SCHEMA_VERSION
  ) {
    throw new Error('不支持的文章 schemaVersion');
  }

  const title =
    typeof record.title === 'string' && record.title.trim().length > 0
      ? record.title
      : '未命名文档';
  const id = typeof record.id === 'string' && record.id ? record.id : uuidv4();
  const creator = typeof record.creator === 'string' ? record.creator : '';
  const nowIso = new Date().toISOString();
  const createdAt = normalizeOptionalDateString(record.createdAt) ?? nowIso;
  const updatedAt = normalizeOptionalDateString(record.updatedAt) ?? createdAt;
  const status: ArticleStatus = isValidArticleStatus(record.status)
    ? record.status
    : ArticleStatus.Draft;
  const reviewComment =
    typeof record.reviewComment === 'string' ? record.reviewComment : '';
  const submittedAt = normalizeOptionalDateString(record.submittedAt);
  const reviewedAt = normalizeOptionalDateString(record.reviewedAt);
  const publishedAt = normalizeOptionalDateString(record.publishedAt);
  const origin = record.origin === 'ai' || record.origin === 'manual' ? record.origin : undefined;
  const pageChrome = normalizePageChrome(record.pageChrome);

  const pages: ArticlePage[] =
    Array.isArray(record.pages) && record.pages.length > 0
      ? record.pages.map((rawPage) => normalizeExplicitPage(rawPage))
      : wrapLegacySinglePage(record, title);
  const cover = normalizeCoverPage(record.cover);

  // 通过解构排除旧顶层 components / containerConfig 与被规范化的顶层字段
  const {
    components: _legacyComponents,
    containerConfig: _legacyContainerConfig,
    pages: _rawPages,
    cover: _rawCover,
    schemaVersion: _rawSchemaVersion,
    id: _rawId,
    title: _rawTitle,
    creator: _rawCreator,
    createdAt: _rawCreatedAt,
    updatedAt: _rawUpdatedAt,
    status: _rawStatus,
    reviewComment: _rawReviewComment,
    submittedAt: _rawSubmittedAt,
    reviewedAt: _rawReviewedAt,
    publishedAt: _rawPublishedAt,
    origin: _rawOrigin,
    pageChrome: _rawPageChrome,
    ...rest
  } = record;

  const result: Article = {
    ...rest,
    id,
    title,
    creator,
    createdAt,
    updatedAt,
    schemaVersion: CURRENT_ARTICLE_SCHEMA_VERSION,
    pages,
    status,
    reviewComment,
    pageChrome,
  };

  if (submittedAt) result.submittedAt = submittedAt;
  if (reviewedAt) result.reviewedAt = reviewedAt;
  if (publishedAt) result.publishedAt = publishedAt;
  if (origin) result.origin = origin;
  if (cover) result.cover = cover;

  return result;
}

/* ==========================================================================
 * 严格导入校验、DOMPurify 安全清洗与规范化（不影响上方既有 normalizeArticle）
 * ========================================================================== */

export interface ImportIssue {
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ImportValidationResult {
  ok: boolean;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  normalized: Article | null;
  summary: {
    title: string;
    pageCount: number;
    componentCount: number;
    sourceCount: number;
    typeCounts: Record<string, number>;
    warningCount: number;
    errorCount: number;
  };
}

const VALID_COMPONENT_TYPE_SET = new Set<string>(Object.values(ComponentType));
const NUMERIC_BASE_FIELDS = ['x', 'y', 'width', 'height', 'zIndex'] as const;
const BOX_FIELD_NAMES = ['margin', 'padding'] as const;
const SPACING_DIRECTIONS = ['top', 'right', 'bottom', 'left'] as const;
const ANCHOR_ID_REGEX = /^[A-Za-z0-9_-]+$/;
const DATA_CITE_ID_REGEX = /data-cite-id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;

const SOURCE_TYPE_VALUES = new Set(['media', 'official', 'registry', 'financial', 'other']);
const VERIFICATION_STATUS_VALUES = new Set(['confirmed', 'reported', 'disputed', 'unverified']);

const URL_FIELD_NAMES = new Set([
  'src',
  'url',
  'link',
  'sourceUrl',
  'videoUrl',
  'coverImage',
  'backgroundImage',
  'avatar',
  'authorAvatar',
  'imageUrl',
  'mediaUrl',
  'iconUrl',
  'logo',
  'titleIcon',
  'listIcon',
  'sourceAvatar',
  'fileUrl',
  'videoCover',
  'cover',
]);

/** 图表组件类型到 chartType 的固定映射 */
const CHART_KIND_BY_TYPE: Partial<Record<ComponentType, string>> = {
  [ComponentType.LineChart]: 'line',
  [ComponentType.BarChart]: 'bar',
  [ComponentType.AreaChart]: 'area',
  [ComponentType.CandlestickChart]: 'candlestick',
  [ComponentType.TreemapChart]: 'treemap',
  [ComponentType.PieChart]: 'pie',
  [ComponentType.RadarChart]: 'radar',
  [ComponentType.GaugeChart]: 'gauge',
  [ComponentType.MatrixChart]: 'matrix',
  [ComponentType.PictorialBarChart]: 'pictorialBar',
};

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === 'string' ? item : String(item ?? '')));
}

const DOMPURIFY_CONFIG = {
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'form', 'base'],
  FORBID_ATTR: ['srcdoc', 'formaction'],
  ADD_ATTR: ['data-cite-id', 'data-embed-id', 'data-note-id', 'id', 'data-toc-level', 'contenteditable', 'target'],
  ALLOW_DATA_ATTR: true,
};

type DomPurifyInstance = typeof DOMPurify;

function resolveDOMPurify(): DomPurifyInstance | null {
  const candidate = DOMPurify as unknown as DomPurifyInstance & {
    (win?: unknown): DomPurifyInstance;
  };
  if (candidate && typeof candidate.sanitize === 'function') {
    return candidate;
  }
  if (typeof window !== 'undefined' && typeof candidate === 'function') {
    try {
      const instance = candidate(window);
      if (instance && typeof instance.sanitize === 'function') return instance;
    } catch {
      return null;
    }
  }
  return null;
}

function isDangerousUrl(value: string): boolean {
  const normalized = value.replace(/^[\s\u0000-\u0020]+/, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

function readTagAttr(tagHtml: string, attr: string): string | null {
  const re = new RegExp(`${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i');
  const match = tagHtml.match(re);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? '';
}

function removeTagAttr(tagHtml: string, attr: string): string {
  const re = new RegExp(
    `\\s+${attr}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>"']+))?`,
    'gi',
  );
  return tagHtml.replace(re, '');
}

function setTagAttr(tagHtml: string, attr: string, value: string): string {
  const stripped = removeTagAttr(tagHtml, attr);
  return stripped.replace(/\/?>$/, (end) => ` ${attr}="${value}"${end}`);
}

/** 判断 rel 值是否已包含 noopener 与 noreferrer */
function hasSafeRelTokens(rel: string | null): boolean {
  if (!rel) return false;
  const tokens = rel.toLowerCase().split(/\s+/);
  return tokens.includes('noopener') && tokens.includes('noreferrer');
}

/** 正则后处理链接 target/rel 与危险 href/src（无 DOM 环境也执行） */
function postProcessHtmlLinksByRegex(html: string): string {
  let result = html.replace(/<a\b[^>]*>/gi, (tag) => {
    let next = tag;
    const href = readTagAttr(next, 'href');
    if (href !== null && isDangerousUrl(href)) {
      next = removeTagAttr(next, 'href');
    }
    if (href && !isDangerousUrl(href) && /^https?:\/\//i.test(href)) {
      next = setTagAttr(next, 'target', '_blank');
    }
    const target = readTagAttr(next, 'target');
    if (target && target.toLowerCase() === '_blank') {
      const tokens = (readTagAttr(next, 'rel') || '')
        .split(/\s+/)
        .filter(Boolean);
      for (const required of ['noopener', 'noreferrer']) {
        if (!tokens.includes(required)) tokens.push(required);
      }
      next = setTagAttr(next, 'rel', tokens.join(' '));
    }
    return next;
  });

  result = result.replace(/<(?:img|video|audio|source)\b[^>]*>/gi, (tag) => {
    const src = readTagAttr(tag, 'src');
    return src !== null && isDangerousUrl(src) ? removeTagAttr(tag, 'src') : tag;
  });

  return result;
}

/** 纯 Node（无 DOMPurify window）测试环境的降级清洗，仅兜底使用 */
function fallbackSanitizeHtmlByRegex(html: string): string {
  let result = html;
  for (let i = 0; i < 4; i += 1) {
    const next = result.replace(
      /<(script|style|iframe|object|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      '',
    );
    if (next === result) break;
    result = next;
  }
  result = result.replace(
    /<\/?(?:script|style|iframe|object|embed|link|meta|form|base)\b[^>]*>/gi,
    '',
  );
  result = result.replace(
    /\s+(?:on[a-z0-9_-]+|srcdoc|formaction)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?(?=\s|\/?>)/gi,
    '',
  );
  return result;
}

/**
 * 富文本 HTML 安全清洗：DOMPurify 移除脚本/危险标签与 on* 属性，保留内联样式与引用/嵌入锚点属性；
 * 后处理补全 target="_blank" 的 rel="noopener noreferrer" 并剔除危险协议链接。
 */
export function sanitizeRichTextHtml(html: string): { html: string; changed: boolean } {
  const source = typeof html === 'string' ? html : '';
  if (!source) return { html: source || '', changed: false };

  const purifier = resolveDOMPurify();
  let cleaned: string;

  if (purifier) {
    const sanitizedByPurify = String(purifier.sanitize(source, DOMPURIFY_CONFIG));
    const purifyRemovedCount = Array.isArray(purifier.removed) ? purifier.removed.length : 0;
    if (typeof document !== 'undefined') {
      const baseline = document.createElement('div');
      baseline.innerHTML = sanitizedByPurify;

      const wrapper = document.createElement('div');
      wrapper.innerHTML = sanitizedByPurify;
      wrapper.querySelectorAll('a').forEach((anchor) => {
        const href = anchor.getAttribute('href');
        if (href && isDangerousUrl(href)) anchor.removeAttribute('href');
        if (href && /^https?:\/\//i.test(href)) {
          anchor.setAttribute('target', '_blank');
        }
        if (
          (anchor.getAttribute('target') || '').toLowerCase() === '_blank' &&
          !hasSafeRelTokens(anchor.getAttribute('rel'))
        ) {
          anchor.setAttribute('rel', 'noopener noreferrer');
        }
      });
      wrapper.querySelectorAll('img, video, audio, source').forEach((media) => {
        const src = media.getAttribute('src');
        if (src && isDangerousUrl(src)) media.removeAttribute('src');
      });
      cleaned = wrapper.innerHTML;
      return {
        html: cleaned,
        changed: purifyRemovedCount > 0 || cleaned !== baseline.innerHTML,
      };
    }
    cleaned = postProcessHtmlLinksByRegex(sanitizedByPurify);
    return {
      html: cleaned,
      changed: purifyRemovedCount > 0 || cleaned !== sanitizedByPurify,
    };
  } else {
    cleaned = postProcessHtmlLinksByRegex(fallbackSanitizeHtmlByRegex(source));
  }

  return { html: cleaned, changed: cleaned !== source };
}

/** 无 DOM 环境下对 sup[data-cite-id] 做与 citations.ts 一致的编号/断链回写 */
function normalizeCitationHtmlSafe(
  html: string,
  numberMap: Map<string, number>,
  validIds: Set<string>,
): string {
  if (!html || !html.includes('data-cite-id')) return html || '';
  if (typeof document !== 'undefined') {
    return normalizeCitationHtml(html, numberMap, validIds);
  }
  return html.replace(
    /<sup\b([^>]*)>([\s\S]*?)<\/sup\s*>/gi,
    (fullMatch: string, attrs: string) => {
      const openTag = `<sup${attrs}>`;
      const citeId = readTagAttr(openTag, 'data-cite-id');
      if (citeId === null) return fullMatch;
      const num = numberMap.get(citeId);
      const valid = Boolean(citeId && validIds.has(citeId) && num !== undefined);
      const label = valid ? `[${num}]` : '[!]';
      let nextTag = setTagAttr(openTag, 'contenteditable', 'false');
      const cls = readTagAttr(nextTag, 'class') || '';
      const classList = cls.split(/\s+/).filter(Boolean);
      const hasCiteClass = classList.includes('rich-text-cite');
      if (!hasCiteClass) classList.push('rich-text-cite');
      const withoutDangling = classList.filter((c) => c !== 'is-dangling');
      if (!valid) withoutDangling.push('is-dangling');
      nextTag = setTagAttr(nextTag, 'class', withoutDangling.join(' '));
      return `${nextTag}${label}</sup>`;
    },
  );
}

function pickFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeBoxSpacing(raw: unknown, fallback: BoxSpacing): BoxSpacing {
  const record = isPlainObject(raw) ? raw : {};
  return {
    top: pickFiniteNumber(record.top, fallback.top),
    right: pickFiniteNumber(record.right, fallback.right),
    bottom: pickFiniteNumber(record.bottom, fallback.bottom),
    left: pickFiniteNumber(record.left, fallback.left),
  };
}

/** 清理非 RichText HTML 字符串字段中的危险协议链接，返回清理条数 */
function cleanDangerousUrlsInValue(value: unknown, keyName?: string): number {
  if (keyName === 'content' || keyName === 'data') return 0;

  if (typeof value === 'string') {
    return 0;
  }
  if (Array.isArray(value)) {
    let count = 0;
    for (const item of value) {
      if (isPlainObject(item)) {
        count += cleanDangerousUrlsInObject(item);
      } else if (Array.isArray(item)) {
        count += cleanDangerousUrlsInValue(item, keyName);
      }
    }
    return count;
  }
  if (isPlainObject(value)) {
    return cleanDangerousUrlsInObject(value);
  }
  return 0;
}

function cleanDangerousUrlsInObject(obj: Record<string, unknown>): number {
  let count = 0;
  for (const [key, val] of Object.entries(obj)) {
    if (key === 'content' || key === 'data') continue;
    if (URL_FIELD_NAMES.has(key) && typeof val === 'string' && isDangerousUrl(val)) {
      obj[key] = '';
      count += 1;
      continue;
    }
    count += cleanDangerousUrlsInValue(val, key);
  }
  return count;
}

interface RawPageWorkItem {
  index: number;
  path: string;
  raw: Record<string, unknown>;
  finalId: string;
  rawComponents: unknown[];
  draftPaperPreset: PagePaperPresetType;
  orientation: PageOrientation;
  isCover?: boolean;
}

function buildEmptyImportSummary(
  warnings: ImportIssue[],
  errors: ImportIssue[],
): ImportValidationResult['summary'] {
  return {
    title: '',
    pageCount: 0,
    componentCount: 0,
    sourceCount: 0,
    typeCounts: {},
    warningCount: warnings.length,
    errorCount: errors.length,
  };
}

/**
 * 解析并严格校验外部导入的文章 JSON，执行 DOMPurify 安全清洗、默认字段补齐、
 * 根容器收编、信源断链检测与全局引用编号规范化。
 * 错误（errors 非空则 ok=false）阻止入库；警告（warnings）不阻止入库。
 */
export function parseAndValidateImport(input: string | unknown): ImportValidationResult {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const addError = (path: string, message: string): void => {
    errors.push({ path, message, severity: 'error' });
  };
  const addWarning = (path: string, message: string): void => {
    warnings.push({ path, message, severity: 'warning' });
  };

  const returnEarlyFailure = (): ImportValidationResult => ({
    ok: false,
    errors,
    warnings,
    normalized: null,
    summary: buildEmptyImportSummary(warnings, errors),
  });

  // 1. 解析字符串输入（兼容剥离 ```json / ``` 代码围栏）或深拷贝对象输入
  let rawUnknown: unknown = input;
  if (typeof input === 'string') {
    let text = input.trim();
    const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fenceMatch) {
      text = fenceMatch[1].trim();
      addWarning('$', '已自动剥离 Markdown 代码围栏');
    }
    if (!text) {
      addError('$', 'JSON 内容为空');
      return returnEarlyFailure();
    }
    try {
      rawUnknown = JSON.parse(text);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      addError('$', `JSON 语法错误：${detail}`);
      return returnEarlyFailure();
    }
  } else {
    try {
      const serialized = JSON.stringify(input);
      rawUnknown = serialized === undefined ? input : JSON.parse(serialized);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      addError('$', `输入数据无法深拷贝为纯 JSON：${detail}`);
      return returnEarlyFailure();
    }
  }

  // 2. 根节点必须是 plain object
  if (!isPlainObject(rawUnknown)) {
    addError('$', '根节点必须是 JSON 对象（不能是数组、null 或原始值）');
    return returnEarlyFailure();
  }
  const root = rawUnknown;

  // 3. schemaVersion 校验（在调用任何 normalize 前拦截高于当前版本的数据）
  const rawSchemaVersion = root.schemaVersion;
  const hasSchemaVersion =
    rawSchemaVersion !== undefined && rawSchemaVersion !== null && rawSchemaVersion !== '';
  if (hasSchemaVersion) {
    if (typeof rawSchemaVersion !== 'number' || !Number.isFinite(rawSchemaVersion)) {
      addError('schemaVersion', 'schemaVersion 必须是有限数字（当前支持版本：2）');
      return returnEarlyFailure();
    }
    if (rawSchemaVersion > SUPPORTED_ARTICLE_SCHEMA_VERSION) {
      addError(
        'schemaVersion',
        `不支持的文章 schemaVersion：${rawSchemaVersion}（当前最高支持 ${SUPPORTED_ARTICLE_SCHEMA_VERSION}）`,
      );
      return returnEarlyFailure();
    }
  }
  const isLegacyVersion =
    !hasSchemaVersion ||
    (typeof rawSchemaVersion === 'number' && rawSchemaVersion < 2);

  // 4. title 必须为非空字符串
  const rawTitle = root.title;
  const articleTitle = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (typeof rawTitle !== 'string' || !articleTitle) {
    addError('title', '文档标题不能为空');
  }

  // 5. pages 校验与旧版单页迁移
  let rawPagesInput: unknown[] = [];
  if (root.pages !== undefined) {
    if (!Array.isArray(root.pages)) {
      addError('pages', 'pages 必须是数组且非空');
    } else if (root.pages.length === 0) {
      addError('pages', 'pages 数组不能为空（至少需要 1 个页面）');
    } else {
      rawPagesInput = root.pages;
    }
  } else if (isLegacyVersion) {
    if (root.components !== undefined && !Array.isArray(root.components)) {
      addError('components', '旧版 components 必须是数组');
    }
    rawPagesInput = [
      {
        title: articleTitle,
        orientation: 'portrait',
        components: Array.isArray(root.components) ? root.components : [],
        containerConfig: root.containerConfig,
      },
    ];
    addWarning('components', '旧版单页数据已自动转换为 1 个页面');
  } else {
    addError('pages', '缺少 pages 数组（v2 文章必须提供非空 pages 数组）');
  }

  const hasCoverInput = root.cover !== undefined && root.cover !== null;
  if (hasCoverInput && !isPlainObject(root.cover)) {
    addError('cover', 'cover 必须是包含 components 数组的封面图对象');
  }

  // 6. 预收集正文页与封面图原始 ID 所属区域（用于精确识别跨页 parentId）
  const globalRawIdPageIndex = new Map<string, number>();
  const pagePathByWorkIndex = new Map<number, string>();
  const seenPageIds = new Set<string>();
  const pageDrafts: RawPageWorkItem[] = [];

  const appendPageDraft = (rawPage: unknown, pagePath: string, isCover = false): void => {
    if (!isPlainObject(rawPage)) {
      addError(pagePath, isCover ? '封面图必须是 JSON 对象' : '页面必须是 JSON 对象');
      return;
    }
    const workIndex = pageDrafts.length;
    if (Array.isArray(rawPage.components)) {
      for (const item of rawPage.components) {
        if (isPlainObject(item) && typeof item.id === 'string' && item.id) {
          if (!globalRawIdPageIndex.has(item.id)) {
            globalRawIdPageIndex.set(item.id, workIndex);
          }
        }
      }
    }
    pageDrafts.push({
      index: workIndex,
      path: pagePath,
      raw: rawPage,
      finalId: '',
      rawComponents: Array.isArray(rawPage.components) ? rawPage.components : [],
      draftPaperPreset: isCover ? PagePaperPreset.Custom : PagePaperPreset.A4,
      orientation: rawPage.orientation === 'landscape' ? 'landscape' : 'portrait',
      isCover,
    });
    pagePathByWorkIndex.set(workIndex, pagePath);
  };

  rawPagesInput.forEach((rawPage, index) => {
    appendPageDraft(rawPage, `pages[${index}]`);
  });
  if (isPlainObject(root.cover)) {
    appendPageDraft(root.cover, 'cover', true);
  }

  // 计算页 finalId、paperPreset 初猜与页级结构错误
  for (const draft of pageDrafts) {
    const { raw, path } = draft;
    let pageId = '';
    if (raw.id === undefined || raw.id === null || raw.id === '') {
      pageId = `page_${uuidv4()}`;
      addWarning(`${path}.id`, '页面缺少 id，已自动补建唯一页面 ID');
    } else if (typeof raw.id !== 'string') {
      pageId = `page_${uuidv4()}`;
      addError(`${path}.id`, '页面 id 必须是非空字符串');
    } else {
      pageId = raw.id;
    }
    if (seenPageIds.has(pageId)) {
      addError(`${path}.id`, `页面 ID 重复：${pageId}（页 ID 全文档必须唯一）`);
    }
    seenPageIds.add(pageId);
    draft.finalId = pageId;

    if (
      raw.components !== undefined &&
      raw.components !== null &&
      !Array.isArray(raw.components)
    ) {
      addError(`${path}.components`, 'components 必须是数组');
    }

    const rawItems = draft.rawComponents.filter(isPlainObject);
    const rawFirstContainer = rawItems.find(
      (item) => item.type === ComponentType.Container,
    ) as unknown as ContainerProps | undefined;
    const rawCc = isPlainObject(raw.containerConfig)
      ? (raw.containerConfig as unknown as ContainerProps)
      : undefined;
    draft.draftPaperPreset = isValidPagePaperPreset(raw.paperPreset)
      ? raw.paperPreset
      : draft.isCover
        ? PagePaperPreset.Custom
        : inferPagePaperPreset(
            rawFirstContainer ?? rawCc,
            rawFirstContainer?.width ?? rawCc?.width,
            rawFirstContainer?.minHeight ?? rawCc?.minHeight,
          );
  }

  // 7. 组件级严格校验（跨页共享组件 ID 集合、锚点集合、信源 ID 集合）
  const seenComponentIds = new Set<string>();
  const finalComponentIds = new Map<object, string>();
  const anchorOverrides = new Map<object, string>();
  const usedAnchors = new Set<string>();
  const seenSourceIds = new Set<string>();
  const validSourceIds = new Set<string>();
  const sourceIdOverrides = new Map<object, string>();
  const seenNoteIds = new Set<string>();
  const noteIdOverrides = new Map<object, string>();

  const ensureComponentFinalId = (
    comp: Record<string, unknown>,
    compPath: string,
  ): string => {
    const rawId = comp.id;
    const typePrefix =
      typeof comp.type === 'string' && VALID_COMPONENT_TYPE_SET.has(comp.type)
        ? comp.type
        : 'component';
    if (typeof rawId !== 'string' || rawId.trim() === '') {
      let generated = `${typePrefix}_${uuidv4()}`;
      while (seenComponentIds.has(generated)) {
        generated = `${typePrefix}_${uuidv4()}`;
      }
      seenComponentIds.add(generated);
      finalComponentIds.set(comp, generated);
      addWarning(`${compPath}.id`, '组件缺少非空字符串 id，已自动补建唯一组件 ID');
      return generated;
    }
    if (seenComponentIds.has(rawId)) {
      addError(
        `${compPath}.id`,
        `组件 ID 全文档重复：${rawId}（包含富文本 embeds 内组件，所有组件 id 必须唯一）`,
      );
    } else {
      seenComponentIds.add(rawId);
    }
    finalComponentIds.set(comp, rawId);
    return rawId;
  };

  const validateNumericFields = (
    comp: Record<string, unknown>,
    compPath: string,
  ): void => {
    for (const field of NUMERIC_BASE_FIELDS) {
      if (field in comp && comp[field] !== undefined) {
        const value = comp[field];
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          addError(`${compPath}.${field}`, `${field} 必须是有限数字`);
        }
      }
    }
    for (const boxKey of BOX_FIELD_NAMES) {
      if (boxKey in comp && comp[boxKey] !== undefined) {
        const box = comp[boxKey];
        if (!isPlainObject(box)) {
          addError(
            `${compPath}.${boxKey}`,
            `${boxKey} 必须是包含 top/right/bottom/left 有限数值的对象`,
          );
          continue;
        }
        for (const side of SPACING_DIRECTIONS) {
          if (side in box && box[side] !== undefined) {
            const v = box[side];
            if (typeof v !== 'number' || !Number.isFinite(v)) {
              addError(`${compPath}.${boxKey}.${side}`, `${boxKey}.${side} 必须是有限数字`);
            }
          }
        }
      }
    }
  };

  const resolveExplicitAnchor = (rawAnchor: string, path: string, duplicateAsWarning = false): string => {
    let candidate = rawAnchor;
    if (!ANCHOR_ID_REGEX.test(candidate)) {
      candidate = candidate.replace(/[^A-Za-z0-9_-]/g, '-');
      if (!candidate) candidate = `anchor_${uuidv4().slice(0, 8)}`;
      addWarning(
        path,
        `锚点 ID「${rawAnchor}」包含非法字符，已自动清洗为「${candidate}」（仅允许 [A-Za-z0-9_-]）`,
      );
    }
    if (usedAnchors.has(candidate)) {
      if (candidate === rawAnchor && !duplicateAsWarning) {
        addError(path, `锚点 ID 全文档重复：${rawAnchor}（anchorId 必须全局唯一）`);
      } else {
        addWarning(path, `锚点 ID「${candidate}」与已有锚点冲突，已自动追加后缀去重`);
      }
      let seq = 2;
      let next = `${candidate}-${seq}`;
      while (usedAnchors.has(next)) {
        seq += 1;
        next = `${candidate}-${seq}`;
      }
      candidate = next;
    }
    usedAnchors.add(candidate);
    return candidate;
  };

  const validateComponentCommon = (
    comp: Record<string, unknown>,
    compPath: string,
  ): boolean => {
    if (typeof comp.type !== 'string' || !VALID_COMPONENT_TYPE_SET.has(comp.type)) {
      addError(
        `${compPath}.type`,
        `未知组件类型：${String(comp.type)}（必须是 ${Object.values(ComponentType).length} 种合法 ComponentType 之一）`,
      );
    }
    ensureComponentFinalId(comp, compPath);
    validateNumericFields(comp, compPath);
    return typeof comp.type === 'string' && VALID_COMPONENT_TYPE_SET.has(comp.type);
  };

  for (const draft of pageDrafts) {
    const pageByRawId = new Map<string, Record<string, unknown>>();
    for (const rawItem of draft.rawComponents) {
      if (isPlainObject(rawItem) && typeof rawItem.id === 'string' && rawItem.id) {
        if (!pageByRawId.has(rawItem.id)) pageByRawId.set(rawItem.id, rawItem);
      }
    }

    const validateEmbeds = (rawEmbeds: unknown, embedsBasePath: string): void => {
      if (rawEmbeds === undefined || rawEmbeds === null) return;
      if (!Array.isArray(rawEmbeds)) {
        addWarning(embedsBasePath, 'RichText.embeds 非数组，规范化时已按空数组处理');
        return;
      }
      rawEmbeds.forEach((rawEmbed, k) => {
        const embedPath = `${embedsBasePath}[${k}]`;
        if (!isPlainObject(rawEmbed)) {
          addError(embedPath, '富文本嵌入组件必须是 JSON 对象');
          return;
        }
        const embedTypeOk = validateComponentCommon(rawEmbed, embedPath);
        if (
          rawEmbed.parentId !== undefined &&
          rawEmbed.parentId !== null &&
          rawEmbed.parentId !== ''
        ) {
          addWarning(
            `${embedPath}.parentId`,
            '富文本嵌入组件归属由 embeds 决定，已清空其 parentId',
          );
        }
        if (typeof rawEmbed.anchorId === 'string' && rawEmbed.anchorId) {
          anchorOverrides.set(rawEmbed, resolveExplicitAnchor(rawEmbed.anchorId, `${embedPath}.anchorId`));
        }
        if (embedTypeOk && rawEmbed.type === ComponentType.RichText) {
          validateEmbeds(rawEmbed.embeds, `${embedPath}.embeds`);
        }
      });
    };

    draft.rawComponents.forEach((rawItem, j) => {
      const compPath = `${draft.path}.components[${j}]`;
      if (!isPlainObject(rawItem)) {
        addError(compPath, '组件必须是 JSON 对象');
        return;
      }

      const typeOk = validateComponentCommon(rawItem, compPath);
      const finalId = finalComponentIds.get(rawItem)!;

      // parentId 合法性（同页、容器类型、非自身）
      if (rawItem.parentId !== undefined && rawItem.parentId !== null && rawItem.parentId !== '') {
        const parentId = rawItem.parentId;
        if (typeof parentId !== 'string') {
          addError(`${compPath}.parentId`, 'parentId 必须是字符串');
        } else if (parentId === rawItem.id || parentId === finalId) {
          addError(`${compPath}.parentId`, 'parentId 不能指向组件自身（自引用）');
        } else {
          const directParent = pageByRawId.get(parentId);
          if (!directParent) {
            const otherPageIndex = globalRawIdPageIndex.get(parentId);
            addError(
              `${compPath}.parentId`,
              otherPageIndex !== undefined && otherPageIndex !== draft.index
                ? `父容器不在本区域（parentId=${parentId} 指向 ${pagePathByWorkIndex.get(otherPageIndex) ?? '其他区域'}，禁止跨页或跨封面 parentId）`
                : `父容器不存在（parentId=${parentId} 在本页 components 中找不到）`,
            );
          } else if (directParent.type !== ComponentType.Container) {
            addError(
              `${compPath}.parentId`,
              `parentId 指向的组件不是容器（type=${String(directParent.type)}，必须为 container）`,
            );
          }

          // 沿 parentId 链检测循环引用
          const chain = new Set<string>([finalId]);
          let cursor: string | undefined = parentId;
          let cycleFound = false;
          while (cursor) {
            if (chain.has(cursor)) {
              cycleFound = true;
              break;
            }
            chain.add(cursor);
            const nextParent = pageByRawId.get(cursor);
            cursor =
              nextParent && typeof nextParent.parentId === 'string' && nextParent.parentId
                ? nextParent.parentId
                : undefined;
          }
          if (cycleFound && parentId !== finalId) {
            addError(
              `${compPath}.parentId`,
              `parentId 存在循环引用（沿父容器链形成闭环，涉及 ${parentId}）`,
            );
          }
        }
      }

      if (!typeOk) return;
      const componentType = rawItem.type as ComponentType;

      // 锚点检查
      if (componentType === ComponentType.SectionHeading) {
        const rawAnchor = rawItem.anchorId;
        if (typeof rawAnchor !== 'string' || !rawAnchor) {
          const defaultAnchor = (
            createDefaultPropsForComponentType(ComponentType.SectionHeading, finalId) as SectionHeadingProps
          ).anchorId;
          let uniqueAnchor = defaultAnchor || `sec-${uuidv4().slice(0, 8)}`;
          while (usedAnchors.has(uniqueAnchor)) {
            uniqueAnchor = `sec-${uuidv4().replace(/-/g, '').slice(0, 8)}`;
          }
          usedAnchors.add(uniqueAnchor);
          anchorOverrides.set(rawItem, uniqueAnchor);
          addWarning(
            `${compPath}.anchorId`,
            `sectionHeading 缺少合法 anchorId，已自动生成唯一锚点 ID「${uniqueAnchor}」`,
          );
        } else {
          anchorOverrides.set(rawItem, resolveExplicitAnchor(rawAnchor, `${compPath}.anchorId`));
        }
      } else if (typeof rawItem.anchorId === 'string' && rawItem.anchorId) {
        anchorOverrides.set(rawItem, resolveExplicitAnchor(rawItem.anchorId, `${compPath}.anchorId`));
      }

      // 富文本 embeds 检查
      if (componentType === ComponentType.RichText) {
        validateEmbeds(rawItem.embeds, `${compPath}.embeds`);
      }

      // 事件流条目显式 anchorId 检查
      if (componentType === ComponentType.EventStream && Array.isArray(rawItem.items)) {
        rawItem.items.forEach((eventItem, k) => {
          if (isPlainObject(eventItem) && typeof eventItem.anchorId === 'string' && eventItem.anchorId) {
            anchorOverrides.set(
              eventItem,
              resolveExplicitAnchor(eventItem.anchorId, `${compPath}.items[${k}].anchorId`),
            );
          }
        });
      }

      // 折叠面板分组与条目显式 anchorId 检查（重复自动去重并给非阻断 warning）
      if (componentType === ComponentType.Accordion) {
        if (Array.isArray(rawItem.groups)) {
          rawItem.groups.forEach((rawGroup, k) => {
            if (isPlainObject(rawGroup) && typeof rawGroup.anchorId === 'string' && rawGroup.anchorId) {
              anchorOverrides.set(
                rawGroup,
                resolveExplicitAnchor(rawGroup.anchorId, `${compPath}.groups[${k}].anchorId`, true),
              );
            }
          });
        }
        if (Array.isArray(rawItem.items)) {
          rawItem.items.forEach((rawEntry, k) => {
            if (isPlainObject(rawEntry) && typeof rawEntry.anchorId === 'string' && rawEntry.anchorId) {
              anchorOverrides.set(
                rawEntry,
                resolveExplicitAnchor(rawEntry.anchorId, `${compPath}.items[${k}].anchorId`, true),
              );
            }
          });
        }
      }

      // SourceList 信源条目 ID 检查
      if (componentType === ComponentType.SourceList) {
        if (rawItem.items !== undefined && !Array.isArray(rawItem.items)) {
          addError(`${compPath}.items`, 'sourceList.items 必须是数组');
        }
        if (Array.isArray(rawItem.items)) {
          rawItem.items.forEach((rawSource, k) => {
            const sourcePath = `${compPath}.items[${k}]`;
            if (!isPlainObject(rawSource)) {
              addWarning(sourcePath, '信源条目不是 JSON 对象，规范化时已忽略该无效项');
              return;
            }
            const rawSourceId = rawSource.id;
            if (typeof rawSourceId !== 'string' || rawSourceId.trim() === '') {
              let generated = `source_${uuidv4()}`;
              while (seenSourceIds.has(generated)) generated = `source_${uuidv4()}`;
              seenSourceIds.add(generated);
              validSourceIds.add(generated);
              sourceIdOverrides.set(rawSource, generated);
              addWarning(`${sourcePath}.id`, 'SourceItem 缺少非空 id，已自动补建唯一信源 ID');
            } else {
              sourceIdOverrides.set(rawSource, rawSourceId);
              validSourceIds.add(rawSourceId);
              if (seenSourceIds.has(rawSourceId)) {
                addError(`${sourcePath}.id`, `SourceItem.id 全文档重复：${rawSourceId}（跨 SourceList 也不允许重复）`);
              } else {
                seenSourceIds.add(rawSourceId);
              }
            }
          });
        }
      }

      // NoteList 说明条目 ID 检查
      if (componentType === ComponentType.NoteList) {
        if (rawItem.items !== undefined && !Array.isArray(rawItem.items)) {
          addError(`${compPath}.items`, 'noteList.items 必须是数组');
        }
        if (Array.isArray(rawItem.items)) {
          rawItem.items.forEach((rawNote, k) => {
            const notePath = `${compPath}.items[${k}]`;
            if (!isPlainObject(rawNote)) {
              addWarning(notePath, '说明条目不是 JSON 对象，规范化时已忽略该无效项');
              return;
            }
            const rawNoteId = rawNote.id;
            if (typeof rawNoteId !== 'string' || rawNoteId.trim() === '') {
              let generated = `note_${uuidv4()}`;
              while (seenNoteIds.has(generated)) generated = `note_${uuidv4()}`;
              seenNoteIds.add(generated);
              noteIdOverrides.set(rawNote, generated);
              addWarning(`${notePath}.id`, 'NoteItem 缺少非空 id，已自动补建唯一说明 ID');
            } else {
              noteIdOverrides.set(rawNote, rawNoteId);
              if (seenNoteIds.has(rawNoteId)) {
                addError(`${notePath}.id`, `NoteItem.id 全文档重复：${rawNoteId}（跨 NoteList 也不允许重复）`);
              } else {
                seenNoteIds.add(rawNoteId);
              }
            }
          });
        }
      }

      // ComparisonBoard 单元格内嵌图表 embeds 白名单与全局组件 ID 查重
      if (componentType === ComponentType.ComparisonBoard && Array.isArray(rawItem.sections)) {
        rawItem.sections.forEach((section, si) => {
          if (!isPlainObject(section) || !Array.isArray(section.rows)) return;
          section.rows.forEach((row, ri) => {
            if (!isPlainObject(row) || !isPlainObject(row.cells)) return;
            for (const colId of Object.keys(row.cells)) {
              const cell = row.cells[colId];
              if (!isPlainObject(cell)) continue;
              const baseCellPath = `${compPath}.sections[${si}].rows[${ri}].cells[${colId}]`;
              if (cell.embeds !== undefined && cell.embeds !== null && !Array.isArray(cell.embeds)) {
                addWarning(`${baseCellPath}.embeds`, '对照板单元格 embeds 非数组，规范化时已忽略');
                continue;
              }
              if (!Array.isArray(cell.embeds)) continue;
              cell.embeds.forEach((rawEmbed, ei) => {
                const embedPath = `${baseCellPath}.embeds[${ei}]`;
                if (!isPlainObject(rawEmbed)) {
                  addError(embedPath, '对照板单元格 embeds 每项必须是 JSON 对象');
                  return;
                }
                validateComponentCommon(rawEmbed, embedPath);
                if (!isComparisonCellEmbeddableType(rawEmbed.type)) {
                  addError(
                    `${embedPath}.type`,
                    `对照板单元格 embeds 仅支持 10 种图表组件（当前 type=${String(rawEmbed.type)}）`,
                  );
                }
                if (
                  rawEmbed.parentId !== undefined &&
                  rawEmbed.parentId !== null &&
                  rawEmbed.parentId !== ''
                ) {
                  addWarning(`${embedPath}.parentId`, '对照板单元格内嵌图表归属由 cell.embeds 决定，已清空其 parentId');
                }
                if (typeof rawEmbed.anchorId === 'string' && rawEmbed.anchorId) {
                  anchorOverrides.set(
                    rawEmbed,
                    resolveExplicitAnchor(rawEmbed.anchorId, `${embedPath}.anchorId`),
                  );
                }
              });
            }
          });
        });
      }
    });
  }

  // 8. 自动规范化（默认值补齐、embeds 递归规范化、根容器收编、DOMPurify 清洗）
  let sanitizedRichTextCount = 0;
  const normalizedPages: ArticlePage[] = [];
  const normalizedPathByPage = new Map<ArticlePage, string>();
  let coverNormalizedIndex = -1;
  const mainRootByPageId = new Map<string, ContainerProps>();

  const normalizeComponentTree = (
    rawComp: Record<string, unknown>,
    isEmbed: boolean,
  ): ComponentProps | null => {
    if (typeof rawComp.type !== 'string' || !VALID_COMPONENT_TYPE_SET.has(rawComp.type)) {
      return null;
    }
    const type = rawComp.type as ComponentType;
    const finalId = finalComponentIds.get(rawComp) ?? `${type}_${uuidv4()}`;
    const defaults = createDefaultPropsForComponentType(type, finalId);
    const defaultsRecord = defaults as unknown as Record<string, unknown>;

    const merged: Record<string, unknown> = {
      ...deepClone(defaultsRecord),
      ...deepClone(rawComp),
      id: finalId,
      type,
    };

    for (const field of NUMERIC_BASE_FIELDS) {
      merged[field] = pickFiniteNumber(
        rawComp[field],
        defaultsRecord[field] as number,
      );
    }
    for (const boxKey of BOX_FIELD_NAMES) {
      merged[boxKey] = normalizeBoxSpacing(
        rawComp[boxKey],
        defaultsRecord[boxKey] as BoxSpacing,
      );
    }

    if (isPlainObject(rawComp.richTextLayout) || isPlainObject(defaultsRecord.richTextLayout)) {
      merged.richTextLayout = {
        wrapMode: 'avoid',
        floatSide: 'left',
        blockAlign: 'left',
        ...(isPlainObject(defaultsRecord.richTextLayout) ? defaultsRecord.richTextLayout : {}),
        ...(isPlainObject(rawComp.richTextLayout) ? rawComp.richTextLayout : {}),
      };
    }

    if (type === ComponentType.Container) {
      if (isPlainObject(rawComp.theme) || isPlainObject(defaultsRecord.theme)) {
        merged.theme = mergeThemeTokens(defaultsRecord.theme, rawComp.theme);
      }
      const layoutMode = merged.layoutMode;
      if (layoutMode !== 'flow' && layoutMode !== 'absolute') {
        merged.layoutMode = 'flow';
      }
      merged.flowDirection = merged.flowDirection === 'horizontal' ? 'horizontal' : 'vertical';
      merged.flowGap = pickFiniteNumber(merged.flowGap, 22);
    }

    if (isEmbed) {
      delete merged.parentId;
    } else if (typeof rawComp.parentId === 'string' && rawComp.parentId) {
      merged.parentId = rawComp.parentId;
    } else {
      delete merged.parentId;
    }

    if (anchorOverrides.has(rawComp)) {
      merged.anchorId = anchorOverrides.get(rawComp)!;
    } else if (type === ComponentType.SectionHeading && typeof merged.anchorId !== 'string') {
      merged.anchorId = `sec-${uuidv4().slice(0, 8)}`;
    }

    if (type === ComponentType.RichText) {
      const rawContent = typeof rawComp.content === 'string' ? rawComp.content : '';
      const cleaned = sanitizeRichTextHtml(rawContent);
      if (cleaned.changed) sanitizedRichTextCount += 1;
      merged.content = ensureRichTextHeadingAnchorIds(cleaned.html, finalId);

      const rawEmbeds = Array.isArray(rawComp.embeds) ? rawComp.embeds : [];
      const nextEmbeds: ComponentProps[] = [];
      for (const rawEmbed of rawEmbeds) {
        if (!isPlainObject(rawEmbed)) continue;
        const normalizedEmbed = normalizeComponentTree(rawEmbed, true);
        if (normalizedEmbed) nextEmbeds.push(normalizedEmbed);
      }
      merged.embeds = nextEmbeds;
    }

    if (type === ComponentType.SourceList) {
      const rawSources = Array.isArray(rawComp.items) ? rawComp.items : [];
      const nextSources: SourceItem[] = [];
      for (const rawSource of rawSources) {
        if (!isPlainObject(rawSource)) continue;
        const sid =
          sourceIdOverrides.get(rawSource) ??
          (typeof rawSource.id === 'string' && rawSource.id
            ? rawSource.id
            : `source_${uuidv4()}`);
        const sType =
          typeof rawSource.type === 'string' && SOURCE_TYPE_VALUES.has(rawSource.type)
            ? (rawSource.type as SourceItem['type'])
            : 'other';
        const sStatus =
          typeof rawSource.verificationStatus === 'string' &&
          VERIFICATION_STATUS_VALUES.has(rawSource.verificationStatus)
            ? (rawSource.verificationStatus as SourceItem['verificationStatus'])
            : 'unverified';
        const nextSource: SourceItem = {
          ...deepClone(rawSource),
          id: sid,
          title: typeof rawSource.title === 'string' ? rawSource.title : '',
          publisher: typeof rawSource.publisher === 'string' ? rawSource.publisher : '',
          type: sType,
          verificationStatus: sStatus,
        };
        if (typeof rawSource.date === 'string' && rawSource.date) {
          nextSource.date = rawSource.date;
        } else {
          delete nextSource.date;
        }
        nextSources.push(nextSource);
      }
      merged.items = nextSources;
    }

    if (type === ComponentType.NoteList) {
      const rawNotes = Array.isArray(rawComp.items) ? rawComp.items : [];
      const nextNotes: NoteItem[] = [];
      for (const rawNote of rawNotes) {
        if (!isPlainObject(rawNote)) continue;
        const nid =
          noteIdOverrides.get(rawNote) ??
          (typeof rawNote.id === 'string' && rawNote.id
            ? rawNote.id
            : `note_${uuidv4()}`);
        const nextNote: NoteItem = {
          id: nid,
          kind: rawNote.kind === 'inference' ? 'inference' : 'unverified',
          content: typeof rawNote.content === 'string' ? rawNote.content : '',
        };
        if (typeof rawNote.label === 'string' && rawNote.label) {
          nextNote.label = rawNote.label;
        }
        if (typeof rawNote.sourceId === 'string' && rawNote.sourceId) {
          nextNote.sourceId = rawNote.sourceId;
        }
        nextNotes.push(nextNote);
      }
      merged.items = nextNotes;
      merged.title = typeof rawComp.title === 'string' ? rawComp.title : '推断与未核实说明';
      merged.showSource = typeof rawComp.showSource === 'boolean' ? rawComp.showSource : true;
      merged.showBodyLocate = typeof rawComp.showBodyLocate === 'boolean' ? rawComp.showBodyLocate : true;
      merged.accentColor = typeof rawComp.accentColor === 'string' ? rawComp.accentColor : '';
      merged.autoHeight =
        typeof rawComp.autoHeight === 'number' && Number.isFinite(rawComp.autoHeight)
          ? rawComp.autoHeight
          : 0;
    }

    if (type === ComponentType.ChatDialog) {
      const rawMessages = Array.isArray(rawComp.messages) ? rawComp.messages : [];
      const usedMessageIds = new Set<string>();
      const roles = new Set(['user', 'assistant', 'system']);
      const kinds = new Set(['text', 'image', 'voice', 'file']);
      const sides = new Set(['left', 'right', 'center']);
      merged.messages = rawMessages
        .filter((entry): entry is Record<string, unknown> => isPlainObject(entry))
        .map((rawMessage) => {
          let id = typeof rawMessage.id === 'string' && rawMessage.id ? rawMessage.id : `msg_${uuidv4()}`;
          while (usedMessageIds.has(id)) id = `msg_${uuidv4()}`;
          usedMessageIds.add(id);
          const role = typeof rawMessage.role === 'string' && roles.has(rawMessage.role)
            ? rawMessage.role
            : 'assistant';
          const kind = typeof rawMessage.type === 'string' && kinds.has(rawMessage.type)
            ? rawMessage.type
            : 'text';
          const normalizedMessage: Record<string, unknown> = {
            ...deepClone(rawMessage),
            id,
            role,
            type: kind,
            senderName: typeof rawMessage.senderName === 'string'
              ? rawMessage.senderName
              : typeof rawMessage.sender === 'string' ? rawMessage.sender : '',
            avatar: typeof rawMessage.avatar === 'string' ? rawMessage.avatar : '',
            content: typeof rawMessage.content === 'string'
              ? rawMessage.content
              : typeof rawMessage.text === 'string' ? rawMessage.text : '',
            time: typeof rawMessage.time === 'string'
              ? rawMessage.time
              : typeof rawMessage.timestamp === 'string' ? rawMessage.timestamp : '',
          };
          for (const key of ['badge', 'avatarColor', 'imageUrl', 'imageCaption', 'fileName', 'fileSize', 'fileUrl', 'replyTo', 'reaction']) {
            if (typeof rawMessage[key] !== 'string') delete normalizedMessage[key];
          }
          if (typeof rawMessage.duration === 'number' && Number.isFinite(rawMessage.duration)) {
            normalizedMessage.duration = Math.max(1, Math.round(rawMessage.duration));
          } else {
            delete normalizedMessage.duration;
          }
          if (typeof rawMessage.side === 'string' && sides.has(rawMessage.side)) {
            normalizedMessage.side = rawMessage.side;
          } else {
            delete normalizedMessage.side;
          }
          return normalizedMessage;
        });
      if (merged.theme !== 'light' && merged.theme !== 'wechat' && merged.theme !== 'dark') {
        merged.theme = 'light';
      }
      for (const [field, fallback] of [
        ['bubbleRadius', 12],
        ['bubbleMaxWidth', 72],
        ['fontSize', 14],
        ['messageGap', 16],
        ['avatarWidth', 38],
        ['avatarHeight', 38],
        ['avatarRadius', 25],
      ] as const) {
        merged[field] = pickFiniteNumber(rawComp[field], defaultsRecord[field] as number ?? fallback);
      }
      merged.autoHeight = pickFiniteNumber(rawComp.autoHeight, 0);
    }

    if (type === ComponentType.ComparisonBoard) {
      const boardRecord = merged as Record<string, unknown>;
      if (typeof rawComp.columnMinWidth === 'number' && Number.isFinite(rawComp.columnMinWidth)) {
        boardRecord.columnMinWidth = Math.min(400, Math.max(0, rawComp.columnMinWidth));
      } else {
        delete boardRecord.columnMinWidth;
      }

      let normalizedCols: ComparisonColumn[] = Array.isArray(boardRecord.columns)
        ? (boardRecord.columns as ComparisonColumn[])
        : [];
      if (Array.isArray(rawComp.columns)) {
        normalizedCols = [];
        rawComp.columns.forEach((rawCol, idx) => {
          if (!isPlainObject(rawCol)) return;
          const col: ComparisonColumn = {
            ...deepClone(rawCol),
            id: typeof rawCol.id === 'string' && rawCol.id ? rawCol.id : `col_${uuidv4()}`,
            title: typeof rawCol.title === 'string' ? rawCol.title : `列 ${idx + 1}`,
          };
          normalizedCols.push(col);
        });
        boardRecord.columns = normalizedCols;
      }

      const rawSections = Array.isArray(rawComp.sections) ? rawComp.sections : [];
      const nextSections: ComparisonSection[] = [];
      for (const rawSection of rawSections) {
        if (!isPlainObject(rawSection)) continue;
        const rawRows = Array.isArray(rawSection.rows) ? rawSection.rows : [];
        const nextRows: ComparisonRow[] = [];
        for (const rawRow of rawRows) {
          if (!isPlainObject(rawRow)) continue;
          const rawCells = isPlainObject(rawRow.cells) ? rawRow.cells : {};
          const nextCells: Record<string, ComparisonCellData> = {};
          const keys = new Set<string>([
            ...Object.keys(rawCells),
            ...normalizedCols.map((col) => col.id),
          ]);
          for (const colId of keys) {
            const rawCell = rawCells[colId];
            if (rawCell !== undefined && !isPlainObject(rawCell)) {
              addWarning(
                `pages.components.comparisonBoard.cells[${colId}]`,
                '对照板单元格值不是 JSON 对象，已重置为空单元格',
              );
            }
            const cellObj = isPlainObject(rawCell) ? rawCell : {};
            const nextCell: ComparisonCellData = {
              title: typeof cellObj.title === 'string' ? cellObj.title : '',
              subtitle: typeof cellObj.subtitle === 'string' ? cellObj.subtitle : '',
              logos: Array.isArray(cellObj.logos) ? normalizeStringArray(cellObj.logos) : [],
            };
            if (typeof cellObj.richText === 'string' && cellObj.richText.trim()) {
              const cleaned = sanitizeRichTextHtml(cellObj.richText);
              if (cleaned.changed) sanitizedRichTextCount += 1;
              if (cleaned.html.trim()) nextCell.richText = cleaned.html;
            }
            const rawEmbeds = Array.isArray(cellObj.embeds) ? cellObj.embeds : [];
            const nextEmbeds: ComponentProps[] = [];
            for (const rawEmbed of rawEmbeds) {
              if (!isPlainObject(rawEmbed) || !isComparisonCellEmbeddableType(rawEmbed.type)) continue;
              const normalizedEmbed = normalizeComponentTree(rawEmbed, true);
              if (normalizedEmbed) nextEmbeds.push(normalizedEmbed);
            }
            if (Array.isArray(cellObj.embeds) || nextEmbeds.length > 0) {
              nextCell.embeds = nextEmbeds;
            }
            nextCells[colId] = nextCell;
          }
          const nextRow: ComparisonRow = {
            ...deepClone(rawRow),
            id: typeof rawRow.id === 'string' && rawRow.id ? rawRow.id : `row_${uuidv4()}`,
            cells: nextCells,
          } as ComparisonRow;
          nextRows.push(nextRow);
        }
        const nextSection: ComparisonSection = {
          ...deepClone(rawSection),
          id: typeof rawSection.id === 'string' && rawSection.id ? rawSection.id : `section_${uuidv4()}`,
          title: typeof rawSection.title === 'string' ? rawSection.title : '',
          rows: nextRows,
        } as ComparisonSection;
        nextSections.push(nextSection);
      }
      boardRecord.sections = nextSections;
    }

    const chartKind = CHART_KIND_BY_TYPE[type];
    if (chartKind) {
      const chartRecord = merged as Record<string, unknown>;
      chartRecord.chartType = chartKind;
      if (typeof rawComp.sourceNote === 'string') {
        chartRecord.sourceNote = rawComp.sourceNote;
      } else {
        delete chartRecord.sourceNote;
      }
      if (typeof rawComp.sourceUrl === 'string') {
        chartRecord.sourceUrl = isDangerousUrl(rawComp.sourceUrl) ? '' : rawComp.sourceUrl;
      } else {
        delete chartRecord.sourceUrl;
      }
      chartRecord.categories = normalizeStringArray(rawComp.categories ?? chartRecord.categories);
      chartRecord.yCategories = normalizeStringArray(rawComp.yCategories ?? chartRecord.yCategories);
      const rawSeries = Array.isArray(rawComp.series)
        ? rawComp.series
        : Array.isArray(chartRecord.series)
          ? chartRecord.series
          : [];
      const series = rawSeries
        .filter(isPlainObject)
        .map((item, index) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `series_${uuidv4()}`,
          name: typeof item.name === 'string' ? item.name : `系列 ${index + 1}`,
          data: Array.isArray(item.data)
            ? item.data
                .map((value) => Number(value))
                .filter((value) => Number.isFinite(value))
            : [],
          yAxisIndex: (item.yAxisIndex === 1 ? 1 : 0) as 0 | 1,
        }));
      chartRecord.yAxisType = rawComp.yAxisType === 'log' ? 'log' : 'value';
      chartRecord.dualYAxis = rawComp.dualYAxis === true;
      chartRecord.secondaryYAxisType = rawComp.secondaryYAxisType === 'log' ? 'log' : 'value';
      chartRecord.secondaryUnit = typeof rawComp.secondaryUnit === 'string' ? rawComp.secondaryUnit : '';
      chartRecord.series =
        series.length > 0
          ? series
          : [{ id: `series_${uuidv4()}`, name: '系列 1', data: [] }];
      const rawOhlc = Array.isArray(rawComp.ohlc) ? rawComp.ohlc : [];
      chartRecord.ohlc = rawOhlc
        .filter(Array.isArray)
        .map((row) =>
          row
            .map((value) => Number(value))
            .filter((value) => Number.isFinite(value))
            .slice(0, 4),
        )
        .filter((row) => row.length === 4);
    }

    if (type === ComponentType.Accordion) {
      const accRecord = merged as Record<string, unknown>;
      const accPath = `components[${finalId}]`;
      const rawGroups = Array.isArray(rawComp.groups) ? rawComp.groups.filter(isPlainObject) : [];
      const seenGroupIds = new Set<string>();
      const nextGroups: Array<{ id: string; title: string; anchorId?: string }> = [];
      rawGroups.forEach((rawGroup, index) => {
        let groupId = typeof rawGroup.id === 'string' ? rawGroup.id.trim() : '';
        if (!groupId || seenGroupIds.has(groupId)) {
          addWarning(`${accPath}.groups[${index}].id`, '折叠面板分组 id 缺失或重复，已自动补建唯一分组 ID');
          do {
            groupId = `accgroup_${uuidv4()}`;
          } while (seenGroupIds.has(groupId));
        }
        seenGroupIds.add(groupId);
        const groupItem: { id: string; title: string; anchorId?: string } = {
          id: groupId,
          title: typeof rawGroup.title === 'string' ? rawGroup.title : `分组 ${index + 1}`,
        };
        const groupAnchor =
          anchorOverrides.get(rawGroup) ??
          (typeof rawGroup.anchorId === 'string' && ANCHOR_ID_REGEX.test(rawGroup.anchorId)
            ? rawGroup.anchorId
            : '');
        if (groupAnchor) groupItem.anchorId = groupAnchor;
        nextGroups.push(groupItem);
      });
      if (nextGroups.length > 0) {
        accRecord.groups = nextGroups;
      } else if (Array.isArray(rawComp.groups)) {
        accRecord.groups = [];
      } else {
        delete accRecord.groups;
      }
      const validGroupIds = new Set(nextGroups.map((group) => group.id));

      const rawItems = Array.isArray(rawComp.items) ? rawComp.items : [];
      const items = rawItems.filter(isPlainObject).map((item, index) => {
        const nextItem: AccordionItem = {
          id: typeof item.id === 'string' && item.id ? item.id : `acc_${uuidv4()}`,
          title: typeof item.title === 'string' ? item.title : `条目 ${index + 1}`,
          content: typeof item.content === 'string' ? item.content : '',
        };
        if (typeof item.groupId === 'string' && item.groupId.trim()) {
          const candidateGroupId = item.groupId.trim();
          if (validGroupIds.has(candidateGroupId)) {
            nextItem.groupId = candidateGroupId;
          } else {
            addWarning(
              `${accPath}.items[${index}].groupId`,
              `条目所属分组 groupId「${candidateGroupId}」不存在，已归入未分组`,
            );
          }
        }
        const itemAnchor =
          anchorOverrides.get(item) ??
          (typeof item.anchorId === 'string' && ANCHOR_ID_REGEX.test(item.anchorId)
            ? item.anchorId
            : '');
        if (itemAnchor) nextItem.anchorId = itemAnchor;
        if (Array.isArray(item.relatedAnchors)) {
          const related = Array.from(
            new Set(
              item.relatedAnchors
                .filter((entry): entry is string => typeof entry === 'string')
                .map((entry) => entry.trim())
                .filter(Boolean),
            ),
          );
          if (related.length > 0) nextItem.relatedAnchors = related;
        }
        return nextItem;
      });
      if (items.length > 0 || Array.isArray(rawComp.items)) {
        accRecord.items = items;
      }
    }

    if (type === ComponentType.Timeline && Array.isArray(rawComp.tracks)) {
      const tlRecord = merged as Record<string, unknown>;
      const seenTrackIds = new Set<string>();
      const nextTracks: Array<{ id: string; name: string; color?: string }> = [];
      rawComp.tracks.forEach((rawTrack, index) => {
        if (!isPlainObject(rawTrack)) {
          addWarning(`components[${finalId}].tracks[${index}]`, '时间线轨道项不是对象，规范化时已忽略');
          return;
        }
        let trackId = typeof rawTrack.id === 'string' && rawTrack.id.trim() ? rawTrack.id : '';
        if (!trackId || seenTrackIds.has(trackId)) {
          addWarning(
            `components[${finalId}].tracks[${index}].id`,
            trackId ? `时间线轨道 id「${trackId}」重复，已自动重生成唯一轨道 ID` : '时间线轨道缺少非空 id，已自动补建唯一轨道 ID',
          );
          do {
            trackId = `track_${uuidv4()}`;
          } while (seenTrackIds.has(trackId));
        }
        seenTrackIds.add(trackId);
        const nextTrack: { id: string; name: string; color?: string } = {
          id: trackId,
          name: typeof rawTrack.name === 'string' ? rawTrack.name : `轨道 ${index + 1}`,
        };
        if (typeof rawTrack.color === 'string') nextTrack.color = rawTrack.color;
        nextTracks.push(nextTrack);
      });
      tlRecord.tracks = nextTracks;
    }

    if (type === ComponentType.Table) {
      const tableRecord = merged as Record<string, unknown>;
      const colCount = Array.isArray(tableRecord.columns) ? tableRecord.columns.length : 0;
      const rawRows = Array.isArray(rawComp.rows)
        ? rawComp.rows
        : Array.isArray(tableRecord.rows)
          ? tableRecord.rows
          : [];
      let adjustedRows = 0;
      const nextRows: Array<{ id: string; cells: TableCell[] }> = [];
      for (const rawRow of rawRows) {
        if (!isPlainObject(rawRow)) continue;
        const rawCells = Array.isArray(rawRow.cells) ? rawRow.cells : [];
        if (rawCells.length !== colCount) adjustedRows += 1;
        const cells: TableCell[] = [];
        for (let c = 0; c < colCount; c += 1) {
          const rawCell: Record<string, unknown> = isPlainObject(rawCells[c]) ? rawCells[c] : {};
          const cell = {
            ...deepClone(rawCell),
            id: typeof rawCell.id === 'string' && rawCell.id ? rawCell.id : `cell_${uuidv4()}`,
            title: typeof rawCell.title === 'string' ? rawCell.title : '',
            subtitle: typeof rawCell.subtitle === 'string' ? rawCell.subtitle : '',
            iconUrl: typeof rawCell.iconUrl === 'string' ? rawCell.iconUrl : '',
            titleColor: typeof rawCell.titleColor === 'string' ? rawCell.titleColor : '',
            subtitleColor: typeof rawCell.subtitleColor === 'string' ? rawCell.subtitleColor : '',
          } as TableCell;
          for (const spanKey of ['rowspan', 'colspan'] as const) {
            const spanVal = rawCell[spanKey];
            if (typeof spanVal === 'number' && Number.isFinite(spanVal) && spanVal >= 1) {
              cell[spanKey] = Math.floor(spanVal);
            } else {
              delete cell[spanKey];
            }
          }
          cells.push(cell);
        }
        nextRows.push({
          id: typeof rawRow.id === 'string' && rawRow.id ? rawRow.id : `row_${uuidv4()}`,
          cells,
        });
      }
      tableRecord.rows = nextRows;
      if (adjustedRows > 0) {
        addWarning(
          `components[${finalId}].rows`,
          `表格有 ${adjustedRows} 行 cells 数量与列数（${colCount}）不一致，已自动补齐/截断对齐`,
        );
      }
    }

    if (type === ComponentType.ImageGallery) {
      const rawItems = Array.isArray(rawComp.items) ? rawComp.items : [];
      const items = rawItems.filter(isPlainObject).map((item, index) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `img_${uuidv4()}`,
        src: typeof item.src === 'string' ? item.src : '',
        caption: typeof item.caption === 'string' ? item.caption : `图片 ${index + 1}`,
        credit: typeof item.credit === 'string' ? item.credit : '',
        sourceUrl: typeof item.sourceUrl === 'string' ? item.sourceUrl : '',
      }));
      if (items.length > 0) {
        (merged as Record<string, unknown>).items = items;
      }
    }

    if (type === ComponentType.QuadrantBubbleChart) {
      const result = normalizeQuadrantBubblePropsForImport(
        rawComp,
        defaults as QuadrantBubbleChartProps,
      );
      for (const key of QUADRANT_BUBBLE_PROP_KEYS) {
        merged[key] = (result.value as unknown as Record<string, unknown>)[key];
      }
      for (const issue of result.issues) {
        const path = `components[${finalId}].${issue.field}`;
        if (issue.severity === 'error') addError(path, issue.message);
        else addWarning(path, issue.message);
      }
    }

    if (type === ComponentType.GanttChart) {
      const result = normalizeGanttPropsForImport(rawComp, defaults as GanttChartProps);
      for (const key of GANTT_PROP_KEYS) {
        merged[key] = (result.value as unknown as Record<string, unknown>)[key];
      }
      for (const issue of result.issues) {
        const path = `components[${finalId}].${issue.field}`;
        if (issue.severity === 'error') addError(path, issue.message);
        else addWarning(path, issue.message);
      }
    }

    if (type === ComponentType.SankeyChart) {
      const result = normalizeSankeyPropsForImport(rawComp, defaults as SankeyChartProps);
      for (const key of SANKEY_PROP_KEYS) {
        merged[key] = (result.value as unknown as Record<string, unknown>)[key];
      }
      for (const issue of result.issues) {
        const path = `components[${finalId}].${issue.field}`;
        if (issue.severity === 'error') addError(path, issue.message);
        else addWarning(path, issue.message);
      }
    }

    return merged as unknown as ComponentProps;
  };

  const adoptItemIntoRoot = (item: ComponentProps, root: ContainerProps): void => {
    item.parentId = root.id;
    if (root.layoutMode === 'flow') {
      item.flowPlacement = 'flow';
      item.margin.top = 0;
      item.margin.bottom = 0;
    } else {
      delete item.flowPlacement;
    }
  };

  for (const draft of pageDrafts) {
    const rawPage = draft.raw;
    const components: ComponentProps[] = [];
    for (const rawComp of draft.rawComponents) {
      if (!isPlainObject(rawComp)) continue;
      const normalizedComp = normalizeComponentTree(rawComp, false);
      if (normalizedComp) components.push(normalizedComp);
    }

    const topLevel = getTopLevelComponents(components);
    const topContainers = topLevel.filter(
      (item): item is ContainerProps => item.type === ComponentType.Container,
    );

    let mainRoot: ContainerProps;

    if (topContainers.length >= 1) {
      mainRoot = topContainers[0];
      delete mainRoot.parentId;

      if (topContainers.length > 1) {
        for (const extraRoot of topContainers.slice(1)) {
          adoptItemIntoRoot(extraRoot, mainRoot);
        }
        addWarning(`${draft.path}.components`, '页面存在多个顶层容器，已收编到主根容器下');
      }

      const scatteredItems = topLevel.filter(
        (item) => item.type !== ComponentType.Container,
      );
      if (scatteredItems.length > 0) {
        for (const item of scatteredItems) {
          adoptItemIntoRoot(item, mainRoot);
        }
        addWarning(
          `${draft.path}.components`,
          '页面存在未归属的散落顶层组件，已收编到主根容器下',
        );
      }
    } else {
      const rawCc = isPlainObject(rawPage.containerConfig)
        ? (rawPage.containerConfig as unknown as ContainerProps)
        : undefined;
      let newRootId = `container_${uuidv4()}`;
      const pageIdSet = new Set(components.map((c) => c.id));
      while (pageIdSet.has(newRootId)) newRootId = `container_${uuidv4()}`;

      const newRoot = createRootContainerForPaper(
        newRootId,
        draft.draftPaperPreset,
        draft.orientation,
        {
          width:
            rawCc && typeof rawCc.width === 'number'
              ? rawCc.width
              : draft.isCover
                ? COVER_DEFAULT_WIDTH
                : undefined,
          minHeight:
            rawCc && typeof rawCc.minHeight === 'number'
              ? rawCc.minHeight
              : draft.isCover
                ? COVER_DEFAULT_HEIGHT
                : undefined,
          sourceContainer: rawCc,
          limits: draft.isCover ? COVER_PAPER_LIMITS : undefined,
        },
      );
      if (draft.isCover) {
        newRoot.padding = { top: 12, right: 12, bottom: 12, left: 12 };
        newRoot.flowGap = 12;
      }

      if (rawCc?.layoutMode === 'absolute') {
        newRoot.layoutMode = 'absolute';
        newRoot.height =
          typeof rawCc.height === 'number' && rawCc.height > 0
            ? rawCc.height
            : newRoot.height;
        newRoot.minHeight =
          typeof rawCc.minHeight === 'number' && rawCc.minHeight > 0
            ? rawCc.minHeight
            : newRoot.minHeight;
        if (typeof rawCc.x === 'number' && Number.isFinite(rawCc.x)) newRoot.x = rawCc.x;
        if (typeof rawCc.y === 'number' && Number.isFinite(rawCc.y)) newRoot.y = rawCc.y;
      }
      if (newRoot.theme) {
        newRoot.theme = mergeThemeTokens(newRoot.theme);
      }

      components.unshift(newRoot);
      for (const item of topLevel) {
        adoptItemIntoRoot(item, newRoot);
      }
      mainRoot = newRoot;
      addWarning(`${draft.path}.components`, '已自动补建根容器并收纳顶层组件');
    }

    const pagePaperPreset: PagePaperPresetType = isValidPagePaperPreset(rawPage.paperPreset)
      ? rawPage.paperPreset
      : draft.draftPaperPreset;

    if (draft.isCover && pagePaperPreset === PagePaperPreset.Custom) {
      const dims = resolvePaperDimensions(
        pagePaperPreset,
        draft.orientation,
        { width: mainRoot.width, minHeight: mainRoot.minHeight },
        COVER_PAPER_LIMITS,
      );
      mainRoot.width = dims.width;
      mainRoot.minWidth = dims.width;
      mainRoot.minHeight = dims.minHeight;
      if (mainRoot.layoutMode === 'flow') mainRoot.height = 0;
    }

    const page: ArticlePage = {
      id: draft.finalId,
      title:
        typeof rawPage.title === 'string'
          ? rawPage.title
          : draft.isCover
            ? '封面图'
            : draft.index === 0 && root.pages === undefined
              ? articleTitle
              : '',
      paperPreset: pagePaperPreset,
      orientation: draft.orientation,
      containerConfig: deepClone(mainRoot),
      components,
    };
    if (draft.isCover) coverNormalizedIndex = normalizedPages.length;
    normalizedPages.push(page);
    normalizedPathByPage.set(page, draft.path);
    mainRootByPageId.set(page.id, mainRoot);
  }

  const normalizedBodyPages = normalizedPages.filter((_, index) => index !== coverNormalizedIndex);
  const normalizedCover =
    coverNormalizedIndex >= 0 ? normalizedPages[coverNormalizedIndex] : undefined;
  const normalizedPathFor = (page: ArticlePage): string =>
    normalizedPathByPage.get(page) ?? 'pages';
  const orderedAllPages = normalizedCover
    ? [normalizedCover, ...normalizedBodyPages]
    : normalizedBodyPages;

  // 9. 非富文本字段危险链接清理
  let dangerousUrlCount = 0;
  for (const page of orderedAllPages) {
    for (const comp of page.components) {
      if (isPlainObject(comp)) {
        dangerousUrlCount += cleanDangerousUrlsInObject(comp as unknown as Record<string, unknown>);
      }
    }
  }

  // 10. 全局信源编号与正文引用规范化（在 DOMPurify 之后执行）
  const allPageComponents = orderedAllPages.flatMap((page) => page.components);
  const numberMap = getSourceNumberMap(allPageComponents);
  const validNumberedIds = new Set<string>(numberMap.keys());
  const allNotes = collectArticleNotes(allPageComponents);

  const applyCitationNormalization = (comp: ComponentProps): void => {
    if (comp.type === ComponentType.RichText) {
      const rt = comp as RichTextProps;
      rt.content = normalizeNoteHtml(
        normalizeCitationHtmlSafe(rt.content, numberMap, validNumberedIds),
        allNotes,
      );
      if (Array.isArray(rt.embeds)) {
        rt.embeds.forEach(applyCitationNormalization);
      }
    }
  };

  for (const page of orderedAllPages) {
    page.components.forEach(applyCitationNormalization);
    // 最后同步 containerConfig 为主根容器深拷贝（吸收 URL 清理结果）
    const root = mainRootByPageId.get(page.id);
    if (root) page.containerConfig = deepClone(root);
  }

  // 10.5 RichText HTML 内 id 与全篇锚点冲突去重（冲突自动追加后缀写回 HTML 并给非阻断 warning）
  const renameRichTextHtmlIdConflicts = (html: string, path: string): string => {
    if (!html || !html.includes('id')) return html;
    const claimId = (rawId: string): { id: string; renamed: boolean } => {
      const trimmed = rawId.trim();
      if (!trimmed) return { id: rawId, renamed: false };
      if (!usedAnchors.has(trimmed)) {
        usedAnchors.add(trimmed);
        return { id: trimmed, renamed: false };
      }
      let seq = 2;
      let candidate = `${trimmed}-${seq}`;
      while (usedAnchors.has(candidate)) {
        seq += 1;
        candidate = `${trimmed}-${seq}`;
      }
      usedAnchors.add(candidate);
      addWarning(
        path,
        `富文本内元素 id「${trimmed}」与已有锚点或其他元素 id 冲突，已自动重命名为「${candidate}」`,
      );
      return { id: candidate, renamed: true };
    };

    if (typeof document !== 'undefined') {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = html;
      let changed = false;
      wrapper.querySelectorAll<HTMLElement>('[id]').forEach((el) => {
        const currentId = el.getAttribute('id') ?? '';
        if (!currentId.trim()) return;
        const result = claimId(currentId);
        if (result.renamed || result.id !== currentId) {
          el.setAttribute('id', result.id);
          changed = true;
        }
      });
      return changed ? wrapper.innerHTML : html;
    }

    return html.replace(
      /<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?\sid\s*=\s*(?:"[^"]*"|'[^']*')[^>]*>/g,
      (tag) => {
        const currentId = readTagAttr(tag, 'id');
        if (!currentId || !currentId.trim()) return tag;
        const result = claimId(currentId);
        return result.renamed || result.id !== currentId ? setTagAttr(tag, 'id', result.id) : tag;
      },
    );
  };

  for (const page of orderedAllPages) {
    for (const comp of page.components) {
      if (comp.type === ComponentType.RichText) {
        const rt = comp as RichTextProps;
        rt.content = renameRichTextHtmlIdConflicts(rt.content || '', `pages.${page.id}.components[${comp.id}]`);
      }
    }
  }
  // 同步根引用避免 containerConfig 不一致
  for (const page of orderedAllPages) {
    const root = mainRootByPageId.get(page.id);
    if (root) page.containerConfig = deepClone(root);
  }

  // 11. 断链引用与清洗报告警告
  let danglingCiteCount = 0;
  const missingCiteIds = new Set<string>();
  const collectCiteIdsFromHtml = (html: string): void => {
    DATA_CITE_ID_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = DATA_CITE_ID_REGEX.exec(html)) !== null) {
      const citeId = match[1] ?? match[2] ?? match[3] ?? '';
      if (citeId && !validSourceIds.has(citeId)) {
        danglingCiteCount += 1;
        missingCiteIds.add(citeId);
      }
    }
  };
  const scanRichTextCites = (comp: ComponentProps): void => {
    if (comp.type === ComponentType.RichText) {
      const rt = comp as RichTextProps;
      collectCiteIdsFromHtml(rt.content || '');
      if (Array.isArray(rt.embeds)) rt.embeds.forEach(scanRichTextCites);
    }
  };
  orderedAllPages.forEach((page) => page.components.forEach(scanRichTextCites));

  if (sanitizedRichTextCount > 0) {
    addWarning(
      'pages',
      `已对 ${sanitizedRichTextCount} 个富文本执行安全清洗，移除危险标签/属性/链接（共清洗 ${sanitizedRichTextCount} 处富文本）`,
    );
  }
  if (dangerousUrlCount > 0) {
    addWarning(
      'pages',
      `已清理 ${dangerousUrlCount} 个危险链接（javascript:/vbscript:/data:text/html 协议的 URL 字段已置空）`,
    );
  }
  if (danglingCiteCount > 0) {
    const sample = Array.from(missingCiteIds).slice(0, 5).join('、');
    addWarning(
      'pages',
      `共有 ${danglingCiteCount} 处正文引用找不到对应信源（缺失 data-cite-id：${sample} 等），保存后将显示为 [!]，请补充信源或修正引用`,
    );
  }

  // 非阻断提示：绑定对数轴的系列含 <=0 数据点时给出精确路径警告
  orderedAllPages.forEach((page) => {
    const pagePath = normalizedPathFor(page);
    page.components.forEach((comp, compIndex) => {
      if (!CHART_KIND_BY_TYPE[comp.type]) return;
      const chart = comp as unknown as ChartProps;
      if (!['line', 'bar', 'area'].includes(chart.chartType)) return;
      const isHorizontal = chart.chartType === 'bar' && chart.horizontal === true;
      const dualActive = chart.dualYAxis === true && !isHorizontal;
      (chart.series ?? []).forEach((seriesItem, seriesIndex) => {
        const axisType = isHorizontal
          ? chart.yAxisType
          : dualActive && seriesItem.yAxisIndex === 1
            ? chart.secondaryYAxisType
            : chart.yAxisType;
        if (axisType !== 'log') return;
        const nonPositiveCount = (seriesItem.data ?? []).filter((value) => value <= 0).length;
        if (nonPositiveCount > 0) {
          const axisLabel = isHorizontal ? '横向数值轴（xAxis）' : dualActive && seriesItem.yAxisIndex === 1 ? '右轴' : '左轴';
          addWarning(
            `${pagePath}.components[${compIndex}].series[${seriesIndex}].data`,
            `系列「${seriesItem.name}」绑定的${axisLabel}为对数轴，包含 ${nonPositiveCount} 个 ≤0 数据点：对数轴包含 ≤0 数据点，对应点在图中不显示`,
          );
        }
      });
    });
  });

  // 折叠面板 relatedAnchors 断链非阻断警告
  const finalAnchorIds = new Set(collectDocumentAnchorMap(orderedAllPages).keys());
  orderedAllPages.forEach((page) => {
    const pagePath = normalizedPathFor(page);
    page.components.forEach((comp, compIndex) => {
      if (comp.type !== ComponentType.Accordion) return;
      (comp as AccordionProps).items?.forEach((item, itemIndex) => {
        const missing = (item.relatedAnchors ?? []).filter((anchor) => !finalAnchorIds.has(anchor));
        if (missing.length > 0) {
          addWarning(
            `${pagePath}.components[${compIndex}].items[${itemIndex}].relatedAnchors`,
            `折叠面板条目「${item.title}」的相关互链目标锚点不存在（断链：${missing.join('、')}），点击时将无法定位`,
          );
        }
      });
    });
  });

  // 推断/未核实说明断链与关联信源失效警告（非阻断）
  const validNoteIds = new Set(allNotes.map((note) => note.id));
  const DATA_NOTE_ID_REGEX = /data-note-id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;
  let danglingNoteCount = 0;
  const missingNoteIds = new Set<string>();
  const collectNoteIdsFromHtml = (html: string): void => {
    if (!html || !html.includes('data-note-id')) return;
    DATA_NOTE_ID_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = DATA_NOTE_ID_REGEX.exec(html)) !== null) {
      const noteId = match[1] ?? match[2] ?? match[3] ?? '';
      if (noteId && !validNoteIds.has(noteId)) {
        danglingNoteCount += 1;
        missingNoteIds.add(noteId);
      }
    }
  };
  const scanRichTextNotes = (comp: ComponentProps): void => {
    if (comp.type === ComponentType.RichText) {
      const rt = comp as RichTextProps;
      collectNoteIdsFromHtml(rt.content || '');
      if (Array.isArray(rt.embeds)) rt.embeds.forEach(scanRichTextNotes);
    }
  };
  orderedAllPages.forEach((page) => page.components.forEach(scanRichTextNotes));
  if (danglingNoteCount > 0) {
    const sample = Array.from(missingNoteIds).slice(0, 5).join('、');
    addWarning(
      'pages',
      `共有 ${danglingNoteCount} 处正文说明角标找不到对应说明条目（缺失 data-note-id：${sample} 等），显示为 [!]，请补充 noteList 条目或修正角标`,
    );
  }
  orderedAllPages.forEach((page) => {
    const pagePath = normalizedPathFor(page);
    page.components.forEach((comp, compIndex) => {
      if (comp.type !== ComponentType.NoteList) return;
      ((comp as NoteListProps).items ?? []).forEach((note, noteIndex) => {
        if (note.sourceId && !numberMap.has(note.sourceId)) {
          addWarning(
            `${pagePath}.components[${compIndex}].items[${noteIndex}].sourceId`,
            `NoteItem「${note.id}」的关联信源 sourceId=${note.sourceId} 不存在，对应信源角标无法跳转`,
          );
        }
      });
    });
  });

  // 12. 组装 canonical v2 Article（去除旧顶层 components / containerConfig）
  const nowIso = new Date().toISOString();
  const createdAt =
    typeof root.createdAt === 'string' && root.createdAt ? root.createdAt : nowIso;
  const updatedAt =
    typeof root.updatedAt === 'string' && root.updatedAt ? root.updatedAt : nowIso;
  const reviewComment = typeof root.reviewComment === 'string' ? root.reviewComment : '';

  const {
    components: _legacyComponents,
    containerConfig: _legacyContainerConfig,
    pages: _rawPages,
    cover: _rawCover,
    schemaVersion: _rawSchemaVersion,
    id: _rawId,
    title: _rawTitle,
    creator: _rawCreator,
    createdAt: _rawCreatedAt,
    updatedAt: _rawUpdatedAt,
    status: _rawStatus,
    reviewComment: _rawReviewComment,
    submittedAt: _rawSubmittedAt,
    reviewedAt: _rawReviewedAt,
    publishedAt: _rawPublishedAt,
    origin: _rawOrigin,
    pageChrome: _rawPageChrome,
    ...rest
  } = root;

  const candidate: Article = {
    ...rest,
    id: typeof root.id === 'string' && root.id ? root.id : uuidv4(),
    title: articleTitle,
    creator: typeof root.creator === 'string' ? root.creator : '',
    createdAt,
    updatedAt,
    schemaVersion: CURRENT_ARTICLE_SCHEMA_VERSION,
    pages: normalizedBodyPages,
    status: isValidArticleStatus(root.status) ? root.status : ArticleStatus.Draft,
    reviewComment,
    pageChrome: normalizePageChrome(root.pageChrome),
  };

  if (typeof root.submittedAt === 'string' && root.submittedAt) candidate.submittedAt = root.submittedAt;
  if (typeof root.reviewedAt === 'string' && root.reviewedAt) candidate.reviewedAt = root.reviewedAt;
  if (typeof root.publishedAt === 'string' && root.publishedAt) candidate.publishedAt = root.publishedAt;
  if (root.origin === 'ai' || root.origin === 'manual') candidate.origin = root.origin;
  if (normalizedCover) candidate.cover = normalizedCover;

  const normalized = JSON.parse(JSON.stringify(candidate)) as Article;

  const typeCounts: Record<string, number> = {};
  let componentCount = 0;
  let sourceCount = 0;
  for (const page of normalized.pages) {
    for (const comp of page.components) {
      componentCount += 1;
      typeCounts[comp.type] = (typeCounts[comp.type] ?? 0) + 1;
      if (comp.type === ComponentType.SourceList) {
        sourceCount += (comp as SourceListProps).items?.length ?? 0;
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    normalized,
    summary: {
      title: normalized.title,
      pageCount: normalized.pages.length,
      componentCount,
      sourceCount,
      typeCounts,
      warningCount: warnings.length,
      errorCount: errors.length,
    },
  };
}
