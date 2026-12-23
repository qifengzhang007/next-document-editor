import { v4 as uuidv4 } from 'uuid';
import type { Article, ArticleListItem } from '../types/article';
import dreameJdPreset from '../data/presetArticles/dreameJdArticle.json';
import yuHaoProfilePreset from '../data/presetArticles/yuHaoDreameArticle.json';

/** localStorage 存储键 */
const STORAGE_KEY = 'next_event_show_articles';
/** 已注入过的内置文章 ID 记录（防止删除后再次自动出现） */
const BUILTIN_SEEDED_IDS_KEY = 'next_event_show_builtin_seeded_ids';

const BUILTIN_PRESET_ARTICLES: Article[] = [
  dreameJdPreset as unknown as Article,
  yuHaoProfilePreset as unknown as Article,
];

function readStoredArticles(): Article[] {
  const raw = localStorage.getItem(STORAGE_KEY);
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
    if (seededIds.includes(preset.id)) continue;
    if (!next.some((article) => article.id === preset.id)) {
      next.unshift(JSON.parse(JSON.stringify(preset)) as Article);
      articlesChanged = true;
    }
    seededIds.push(preset.id);
    seededChanged = true;
  }

  if (articlesChanged) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  if (seededChanged) {
    localStorage.setItem(BUILTIN_SEEDED_IDS_KEY, JSON.stringify(seededIds));
  }
  return next;
}

/** 获取所有文章 */
export function getAllArticles(): Article[] {
  return ensureBuiltinArticles(readStoredArticles());
}

/** 获取文章列表摘要（用于列表页展示） */
export function getArticleList(): ArticleListItem[] {
  return getAllArticles().map((article) => ({
    id: article.id,
    title: article.title,
    creator: article.creator,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  }));
}

/** 根据ID获取单篇文章 */
export function getArticleById(id: string): Article | undefined {
  return getAllArticles().find((article) => article.id === id);
}

/** 保存文章（新增或更新） */
export function saveArticle(article: Article): void {
  const articles = getAllArticles();
  const index = articles.findIndex((item) => item.id === article.id);
  if (index >= 0) {
    articles[index] = article;
  } else {
    articles.push(article);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
}

/** 删除文章 */
export function deleteArticle(id: string): void {
  const articles = getAllArticles().filter((article) => article.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
}

/** 生成文章ID（使用 uuid v4） */
export function generateArticleId(): string {
  return uuidv4();
}
