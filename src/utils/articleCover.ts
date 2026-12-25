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
import { getTopLevelComponents } from './layout';

/** 列表分页每页硬上限 */
export const MAX_PAGE_SIZE = 50;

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

/** 提取单页各优先级桶的原始候选图片字段（不修改入参） */
function collectPageCandidates(page: ArticlePage): string[] {
  const components = page && Array.isArray(page.components) ? page.components : [];
  const result: string[] = [];

  // ① Cover 头图背景
  for (const comp of components) {
    if (comp.type !== ComponentType.Cover) continue;
    const backgroundImage = (comp as CoverProps).backgroundImage;
    if (typeof backgroundImage === 'string' && backgroundImage) {
      result.push(backgroundImage);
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
        src: image.src,
        area: Number.isFinite(rawArea) ? rawArea : 0,
        index,
      };
    });
  images.sort((a, b) => b.area - a.area || a.index - b.index);
  for (const item of images) {
    if (typeof item.src === 'string' && item.src) {
      result.push(item.src);
    }
  }

  // ③ ImageGallery 图片项
  for (const comp of components) {
    if (comp.type !== ComponentType.ImageGallery) continue;
    const gallery = comp as ImageGalleryProps;
    if (!Array.isArray(gallery.items)) continue;
    for (const item of gallery.items) {
      if (item && typeof item.src === 'string' && item.src) {
        result.push(item.src);
      }
    }
  }

  // ④ Video 封面
  for (const comp of components) {
    if (comp.type !== ComponentType.Video) continue;
    const coverImage = (comp as VideoProps).coverImage;
    if (typeof coverImage === 'string' && coverImage) {
      result.push(coverImage);
    }
  }

  // ⑤ SocialPostCard（quote 变体隐藏媒体区，跳过）
  for (const comp of components) {
    if (comp.type !== ComponentType.SocialPostCard) continue;
    const card = comp as SocialPostCardProps;
    if (card.variant === 'quote') continue;
    if (typeof card.videoCover === 'string' && card.videoCover) {
      result.push(card.videoCover);
    }
    if (Array.isArray(card.images)) {
      for (const src of card.images) {
        if (typeof src === 'string' && src) {
          result.push(src);
        }
      }
    }
  }

  // ⑥ Audio 封面
  for (const comp of components) {
    if (comp.type !== ComponentType.Audio) continue;
    const cover = (comp as AudioProps).cover;
    if (typeof cover === 'string' && cover) {
      result.push(cover);
    }
  }

  // ⑦ 顶层 Container 背景图
  for (const comp of getTopLevelComponents(components)) {
    if (comp.type !== ComponentType.Container) continue;
    const backgroundImage = (comp as ContainerProps).backgroundImage;
    if (typeof backgroundImage === 'string' && backgroundImage) {
      result.push(backgroundImage);
    }
  }

  return result;
}

/** 解析文章封面候选 URL：独立封面优先，其次前 5 个正文页，清洗、去重并截断 */
export function resolveCoverImageCandidates(article: Article, maxCandidates = 8): string[] {
  if (!article || !Number.isFinite(maxCandidates) || maxCandidates <= 0) {
    return [];
  }
  const limit = Math.max(0, Math.floor(maxCandidates));
  if (limit === 0) {
    return [];
  }

  const rawCandidates: string[] = [];
  if (article.cover) {
    rawCandidates.push(...collectPageCandidates(article.cover));
  }
  const pages = Array.isArray(article.pages) ? article.pages.slice(0, MAX_BODY_PAGE_SCAN) : [];
  for (const page of pages) {
    rawCandidates.push(...collectPageCandidates(page));
  }

  const seen = new Set<string>();
  for (const raw of rawCandidates) {
    const url = sanitizeCoverImageUrl(raw);
    if (url) {
      seen.add(url);
    }
  }

  return Array.from(seen).slice(0, limit);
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
