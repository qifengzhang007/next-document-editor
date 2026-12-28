import { ComponentType } from '../types/article';
import type {
  Article,
  ArticlePage,
  AudioProps,
  ContainerProps,
  CoverProps,
  ImageGalleryProps,
  ImageProps,
  SocialPostCardProps,
  VideoProps,
} from '../types/article';
import { getContainerEffectiveHeight, getTopLevelComponents } from './layout';
import {
  COVER_PAPER_LIMITS,
  getPageContentMinHeight,
  getPagePreviewWidth,
} from './articlePages';

/** 列表分页每页硬上限 */
export const MAX_PAGE_SIZE = 50;

/** 列表封面图片填充方式（与编辑界面保持一致） */
export type CoverFillMode = 'cover' | 'contain' | 'fill' | 'none' | 'scale-down' | 'tile' | 'original';

/** 列表封面候选：图片地址 + 来源框比例 + 编辑器填充方式 */
export interface CoverCandidate {
  url: string;
  /** 来源框宽高比（CSS aspect-ratio 写法，如 '968 / 420'）；无法推导时为空字符串 */
  aspectRatio: string;
  /** 与编辑界面一致的填充方式 */
  fillMode: CoverFillMode;
  /** 封面头图自定义背景宽高（px，>0 生效） */
  customWidth?: number;
  customHeight?: number;
}

type RawCoverCandidate = CoverCandidate;

/** 封面画幅权重池（总权重 100：90% 竖屏、10% 方图、0% 横向） */
export const COVER_ASPECT_WEIGHTS: readonly { ratio: string; weight: number }[] = [
  { ratio: '2 / 3', weight: 18 },
  { ratio: '3 / 4', weight: 22 },
  { ratio: '4 / 5', weight: 22 },
  { ratio: '5 / 7', weight: 16 },
  { ratio: '9 / 16', weight: 12 },
  { ratio: '1 / 1', weight: 10 },
];

const DATA_IMAGE_URL_RE = /^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif)[;,]/i;
const CONTROL_CHAR_RE = /[\u0000-\u001f]/;
const URL_SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;
const MAX_BODY_PAGE_SCAN = 5;

/** 清洗封面候选图片 URL：非法或危险协议返回空字符串 */
export function sanitizeCoverImageUrl(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return '';
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:')) {
    return DATA_IMAGE_URL_RE.test(trimmed) ? trimmed : '';
  }
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }

  const schemeMatch = URL_SCHEME_RE.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return '';
    }
  }
  return trimmed;
}

/** 由宽高推导 CSS aspect-ratio 字符串，无效尺寸返回空字符串 */
function resolveBoxAspectRatio(width: unknown, height: unknown): string {
  const w = typeof width === 'number' && Number.isFinite(width) ? width : 0;
  const h = typeof height === 'number' && Number.isFinite(height) ? height : 0;
  if (w <= 0 || h <= 0) {
    return '';
  }
  return `${w} / ${h}`;
}

/** 页面自身画幅比例（独立封面页即封面设计画幅） */
function resolvePageAspectRatio(page: ArticlePage, isCoverPage = false): string {
  const limits = isCoverPage ? COVER_PAPER_LIMITS : undefined;
  const width = getPagePreviewWidth(page, limits);
  const height = getPageContentMinHeight(page, limits);
  return resolveBoxAspectRatio(width, height);
}

/** Cover 头图背景图填充方式：自定义宽高优先，其次按 backgroundImageMode 映射 */
function resolveCoverFill(cover: CoverProps): Pick<RawCoverCandidate, 'fillMode' | 'customWidth' | 'customHeight'> {
  const customWidth =
    typeof cover.backgroundImageWidth === 'number' &&
    Number.isFinite(cover.backgroundImageWidth) &&
    cover.backgroundImageWidth > 0
      ? cover.backgroundImageWidth
      : 0;
  const customHeight =
    typeof cover.backgroundImageHeight === 'number' &&
    Number.isFinite(cover.backgroundImageHeight) &&
    cover.backgroundImageHeight > 0
      ? cover.backgroundImageHeight
      : 0;
  if (customWidth > 0 || customHeight > 0) {
    return { fillMode: 'original', customWidth, customHeight };
  }
  if (cover.backgroundImageMode === 'tile') {
    return { fillMode: 'tile' };
  }
  if (cover.backgroundImageMode === 'original') {
    return { fillMode: 'original' };
  }
  return { fillMode: 'cover' };
}

/** Image 组件 objectFit → 列表填充方式 */
function resolveImageFill(image: ImageProps): CoverFillMode {
  switch (image.objectFit) {
    case 'cover':
      return 'cover';
    case 'fill':
      return 'fill';
    case 'none':
      return 'none';
    case 'scale-down':
      return 'scale-down';
    case 'contain':
    default:
      return 'contain';
  }
}

/** Container 背景图缩放模式 → 列表填充方式 */
function resolveContainerFill(container: ContainerProps): CoverFillMode {
  switch (container.backgroundImageMode ?? 'normal') {
    case 'tile':
      return 'tile';
    case 'stretch':
      return 'fill';
    case 'cover':
      return 'cover';
    case 'contain':
      return 'contain';
    default:
      return 'original';
  }
}

/**
 * 提取单页各优先级桶的原始候选（不修改入参）。
 * overrideAspectRatio 非空时（独立封面页）统一采用封面页画幅，否则采用来源组件自身盒子比例。
 */
function collectPageCandidates(page: ArticlePage, overrideAspectRatio = ''): RawCoverCandidate[] {
  const components = page && Array.isArray(page.components) ? page.components : [];
  const pageAspectRatio = overrideAspectRatio || resolvePageAspectRatio(page);
  const result: RawCoverCandidate[] = [];

  // ① Cover 头图背景
  for (const comp of components) {
    if (comp.type !== ComponentType.Cover) continue;
    const cover = comp as CoverProps;
    const backgroundImage = cover.backgroundImage;
    if (typeof backgroundImage === 'string' && backgroundImage) {
      result.push({
        url: backgroundImage,
        aspectRatio:
          overrideAspectRatio || resolveBoxAspectRatio(cover.width, cover.height) || pageAspectRatio,
        ...resolveCoverFill(cover),
      });
    }
  }

  // ② Image 按展示面积降序（带原始 index 副本排序，保证同面积稳定且不修改原数组）
  const images = components
    .map((comp, index) => ({ comp, index }))
    .filter((entry) => entry.comp.type === ComponentType.Image)
    .map(({ comp, index }) => {
      const image = comp as ImageProps;
      const rawArea = Math.max(0, image.width) * Math.max(0, image.height);
      return {
        image,
        area: Number.isFinite(rawArea) ? rawArea : 0,
        index,
      };
    });
  images.sort((a, b) => b.area - a.area || a.index - b.index);
  for (const item of images) {
    const image = item.image;
    if (typeof image.src === 'string' && image.src) {
      result.push({
        url: image.src,
        aspectRatio:
          overrideAspectRatio || resolveBoxAspectRatio(image.width, image.height) || pageAspectRatio,
        fillMode: resolveImageFill(image),
      });
    }
  }

  // ③ ImageGallery 图片项
  for (const comp of components) {
    if (comp.type !== ComponentType.ImageGallery) continue;
    const gallery = comp as ImageGalleryProps;
    if (!Array.isArray(gallery.items)) continue;
    for (const item of gallery.items) {
      if (item && typeof item.src === 'string' && item.src) {
        result.push({
          url: item.src,
          aspectRatio: overrideAspectRatio || pageAspectRatio,
          fillMode: 'cover',
        });
      }
    }
  }

  // ④ Video 封面
  for (const comp of components) {
    if (comp.type !== ComponentType.Video) continue;
    const coverImage = (comp as VideoProps).coverImage;
    if (typeof coverImage === 'string' && coverImage) {
      result.push({
        url: coverImage,
        aspectRatio:
          overrideAspectRatio ||
          resolveBoxAspectRatio(comp.width, comp.height) ||
          pageAspectRatio,
        fillMode: 'cover',
      });
    }
  }

  // ⑤ SocialPostCard（quote 变体隐藏媒体区，跳过）
  for (const comp of components) {
    if (comp.type !== ComponentType.SocialPostCard) continue;
    const card = comp as SocialPostCardProps;
    if (card.variant === 'quote') continue;
    if (typeof card.videoCover === 'string' && card.videoCover) {
      result.push({
        url: card.videoCover,
        aspectRatio:
          overrideAspectRatio ||
          resolveBoxAspectRatio(comp.width, comp.height) ||
          pageAspectRatio,
        fillMode: 'cover',
      });
    }
    if (Array.isArray(card.images)) {
      for (const src of card.images) {
        if (typeof src === 'string' && src) {
          result.push({
            url: src,
            aspectRatio: overrideAspectRatio || pageAspectRatio,
            fillMode: 'cover',
          });
        }
      }
    }
  }

  // ⑥ Audio 封面
  for (const comp of components) {
    if (comp.type !== ComponentType.Audio) continue;
    const cover = (comp as AudioProps).cover;
    if (typeof cover === 'string' && cover) {
      result.push({
        url: cover,
        aspectRatio: overrideAspectRatio || pageAspectRatio,
        fillMode: 'cover',
      });
    }
  }

  // ⑦ 顶层 Container 背景图
  for (const comp of getTopLevelComponents(components)) {
    if (comp.type !== ComponentType.Container) continue;
    const container = comp as ContainerProps;
    const backgroundImage = container.backgroundImage;
    if (typeof backgroundImage === 'string' && backgroundImage) {
      const effectiveHeight =
        getContainerEffectiveHeight(container) || container.minHeight || 0;
      result.push({
        url: backgroundImage,
        aspectRatio:
          overrideAspectRatio ||
          resolveBoxAspectRatio(container.width, effectiveHeight) ||
          pageAspectRatio,
        fillMode: resolveContainerFill(container),
      });
    }
  }

  return result;
}

/** 解析文章封面候选：独立封面优先，其次前 5 个正文页，清洗、去重并截断（保留比例与填充方式） */
export function resolveCoverCandidates(article: Article, maxCandidates = 8): CoverCandidate[] {
  if (!article || !Number.isFinite(maxCandidates) || maxCandidates <= 0) {
    return [];
  }
  const limit = Math.max(0, Math.floor(maxCandidates));
  if (limit === 0) {
    return [];
  }

  const rawCandidates: RawCoverCandidate[] = [];
  if (article.cover) {
    rawCandidates.push(
      ...collectPageCandidates(article.cover, resolvePageAspectRatio(article.cover, true)),
    );
  }
  const pages = Array.isArray(article.pages) ? article.pages.slice(0, MAX_BODY_PAGE_SCAN) : [];
  for (const page of pages) {
    rawCandidates.push(...collectPageCandidates(page));
  }

  const seen = new Set<string>();
  const result: CoverCandidate[] = [];
  for (const raw of rawCandidates) {
    const url = sanitizeCoverImageUrl(raw.url);
    if (!url || seen.has(url)) {
      continue;
    }
    seen.add(url);
    result.push({ ...raw, url });
    if (result.length >= limit) {
      break;
    }
  }

  return result;
}

/** 解析文章封面候选 URL（保留原接口：仅返回 URL 列表） */
export function resolveCoverImageCandidates(article: Article, maxCandidates = 8): string[] {
  return resolveCoverCandidates(article, maxCandidates).map((item) => item.url);
}

/** FNV-1a 32 位稳定哈希 */
function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 按文档种子确定性解析封面宽高比（竖屏为主，同一 seed 恒定） */
export function resolveCoverAspectRatio(seed: string): string {
  const normalizedSeed = typeof seed === 'string' && seed.length > 0 ? seed : 'nextdoc';
  const totalWeight = COVER_ASPECT_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
  let offset = fnv1a32(normalizedSeed) % totalWeight;
  for (const item of COVER_ASPECT_WEIGHTS) {
    if (offset < item.weight) {
      return item.ratio;
    }
    offset -= item.weight;
  }
  return COVER_ASPECT_WEIGHTS[COVER_ASPECT_WEIGHTS.length - 1].ratio;
}

function normalizeColumnCount(colCount: number): number {
  return Number.isFinite(colCount) && colCount > 0 ? Math.max(1, Math.floor(colCount)) : 4;
}

/** 根据容器宽度推导瀑布流列数（[2, 6]，非法宽度回退 4） */
export function resolveListColumnCount(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return 4;
  }
  return Math.min(6, Math.max(2, Math.floor(containerWidth / 240)));
}

/** 封面卡片按原列宽 0.8（缩小 20%）缩放后的目标卡宽与可容纳列数 */
export function resolveCompactMasonryLayout(
  containerWidth: number,
  gap = 16,
): { columnCount: number; cardWidth: number } {
  const width = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : 960;
  const safeGap = Number.isFinite(gap) && gap >= 0 ? gap : 16;
  const baseColumnCount = resolveListColumnCount(width);
  const baseCardWidth = Math.max(1, (width - (baseColumnCount - 1) * safeGap) / baseColumnCount);
  const cardWidth = baseCardWidth * 0.8;
  const columnCount = Math.max(1, Math.floor((width + safeGap) / (cardWidth + safeGap)));
  return { columnCount, cardWidth };
}

/** 计算按列数对齐且不超过 MAX_PAGE_SIZE 的每页容量 */
export function resolveEffectivePageSize(colCount: number): number {
  const c = normalizeColumnCount(colCount);
  return Math.max(c, Math.floor(MAX_PAGE_SIZE / c) * c);
}

/** 将列表按索引取模分配到 c 列（不修改入参） */
export function distributeArticlesToColumns<T>(items: readonly T[], colCount: number): T[][] {
  const c = normalizeColumnCount(colCount);
  const columns: T[][] = Array.from({ length: c }, () => []);
  for (let i = 0; i < items.length; i += 1) {
    columns[i % c].push(items[i]);
  }
  return columns;
}
