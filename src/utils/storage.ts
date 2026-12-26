import { v4 as uuidv4 } from 'uuid';
import type { Article, ArticleListItem } from '../types/article';
import dreameJdPreset from '../data/presetArticles/dreameJdArticle.json';
import yuHaoProfilePreset from '../data/presetArticles/yuHaoDreameArticle.json';
import ascend950DtComparePreset from '../data/presetArticles/ascend950DtCompareArticle.json';
import visibleWealthPreset from '../data/presetArticles/visibleWealthAiEraArticle.json';
import aiOrigin2026Preset from '../data/presetArticles/aiOrigin2026Article.json';
import { normalizeArticle } from './articleValidation';

/** localStorage 存储键 */
const STORAGE_KEY = 'next_event_show_articles';
/** 已注入过的内置文章 ID 记录（防止删除后再次自动出现） */
const BUILTIN_SEEDED_IDS_KEY = 'next_event_show_builtin_seeded_ids';

const BUILTIN_PRESET_ARTICLES: unknown[] = [
  dreameJdPreset,
  yuHaoProfilePreset,
  ascend950DtComparePreset,
  visibleWealthPreset,
  aiOrigin2026Preset,
];

/** localStorage 配额超限错误（供编辑器/导入/状态流转统一识别并提供导出备份） */
export class StorageQuotaError extends Error {
  readonly cause?: unknown;

  constructor(message = '本地存储空间不足', cause?: unknown) {
    super(message);
    this.name = 'StorageQuotaError';
    this.cause = cause;
  }
}

function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; code?: number };
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

function writeStoredArticles(articles: Article[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
  } catch (error) {
    if (isQuotaExceededError(error)) {
      const detail = error instanceof Error && error.message ? `（${error.message}）` : '';
      throw new StorageQuotaError(`本地存储空间不足，请导出当前 JSON 备份${detail}`, error);
    }
    throw error;
  }
}

function readStoredArticles(): Article[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Article[]) : [];
  } catch {
    return [];
  }
}

function getPresetId(preset: unknown): string {
  return normalizeArticle(preset).id;
}

/** 首次访问时将内置文章放到列表最前；用户编辑过的版本不覆盖、删除过的不重复注入 */
function ensureBuiltinArticles(articles: Article[]): Article[] {
  let seededIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(BUILTIN_SEEDED_IDS_KEY) || '[]');
    if (Array.isArray(parsed)) {
      seededIds = parsed.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    seededIds = [];
  }

  const next = [...articles];
  let articlesChanged = false;
  let seededChanged = false;

  for (const preset of BUILTIN_PRESET_ARTICLES) {
    const presetId = getPresetId(preset);
    if (seededIds.includes(presetId)) continue;
    if (!next.some((article) => article && article.id === presetId)) {
      next.unshift(normalizeArticle(JSON.parse(JSON.stringify(preset))));
      articlesChanged = true;
    }
    seededIds.push(presetId);
    seededChanged = true;
  }

  // 读路径种子写入失败（如配额满）不阻断读取
  if (articlesChanged) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 忽略读取阶段种子落盘异常
    }
  }
  if (seededChanged) {
    try {
      localStorage.setItem(BUILTIN_SEEDED_IDS_KEY, JSON.stringify(seededIds));
    } catch {
      // 忽略种子记录写入异常
    }
  }
  return next;
}

/** 获取所有文章（统一归一化为 canonical v2，深拷贝不污染预置模板） */
export function getAllArticles(): Article[] {
  return ensureBuiltinArticles(readStoredArticles()).map((article) => normalizeArticle(article));
}

/** 获取文章列表摘要（用于列表页展示，默认按 updatedAt 倒序） */
export function getArticleList(): ArticleListItem[] {
  return getAllArticles()
    .map((article, index) => ({ article, index }))
    .sort((a, b) => {
      const timeA = Date.parse(a.article.updatedAt);
      const timeB = Date.parse(b.article.updatedAt);
      if (!Number.isFinite(timeA) || !Number.isFinite(timeB)) {
        return a.index - b.index;
      }
      return timeB - timeA || a.index - b.index;
    })
    .map(({ article }) => ({
      id: article.id,
      title: article.title,
      creator: article.creator,
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
      status: article.status,
      pageCount: article.pages.length,
      source: article.origin,
      reviewComment: article.reviewComment,
    }));
}

/** 根据ID获取单篇文章 */
export function getArticleById(id: string): Article | undefined {
  return getAllArticles().find((article) => article.id === id);
}

/** 保存文章（新增或更新，持久化 canonical v2 对象；配额不足抛 StorageQuotaError） */
export function saveArticle(article: Article): void {
  const canonical = normalizeArticle(article);
  const articles = getAllArticles();
  const index = articles.findIndex((item) => item.id === canonical.id);
  if (index >= 0) {
    articles[index] = canonical;
  } else {
    articles.push(canonical);
  }
  writeStoredArticles(articles);
}

/** 删除文章 */
export function deleteArticle(id: string): void {
  const articles = getAllArticles().filter((article) => article.id !== id);
  writeStoredArticles(articles);
}

/** 生成文章ID（使用 uuid v4） */
export function generateArticleId(): string {
  return uuidv4();
}
