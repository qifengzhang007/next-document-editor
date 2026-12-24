import type { ComputedRef, InjectionKey } from 'vue';
import type { ArticlePage, ComponentProps } from '../types/article';
import { collectOutlineHeadings } from './layout';
import type { OutlineHeadingItem } from './layout';

/** 文档级跨页导航宿主：负责先切页、再滚动或定位锚点/信源/引用上标 */
export interface ArticleNavigationHost {
  navigateToPage: (pageId: string) => void | Promise<void>;
  navigateToAnchor: (anchorId: string) => void | Promise<void>;
  navigateToSource: (sourceId: string) => void | Promise<void>;
  /** SourceList「正文定位」：跳到引用该信源的首个正文上标 */
  navigateToCitation: (sourceId: string) => void | Promise<void>;
  /** 点击正文推断/未核实角标跳转到对应 noteList 条目 */
  navigateToNote?: (noteId: string) => void | Promise<void>;
  /** noteList「正文定位」：反向跳到正文首个引用该说明的角标 */
  navigateToNoteReference?: (noteId: string) => void | Promise<void>;
}

/** 全文章扁平组件集合（按 pages 顺序拼接各页 components），供信源编号/目录等跨页共享场景使用 */
export const ARTICLE_DOCUMENT_COMPONENTS_KEY: InjectionKey<ComputedRef<ComponentProps[]>> = Symbol(
  'article-document-components',
);

/** 全文章页面列表，供正文 Toc 按页序精确收集 H2/H3 */
export const ARTICLE_DOCUMENT_PAGES_KEY: InjectionKey<ComputedRef<ArticlePage[]>> = Symbol(
  'article-document-pages',
);

/** 跨页导航器（未注入时组件回退为本地滚动） */
export const ARTICLE_NAVIGATOR_KEY: InjectionKey<ArticleNavigationHost> = Symbol(
  'article-navigator',
);

/** 按页序、页内阅读顺序收集全文章大纲标题（含 SectionHeading 与可选富文本小标题） */
export function collectDocumentHeadings(
  pages: ArticlePage[],
  maxLevel: 2 | 3 = 3,
  includeRichTextHeadings = true,
): OutlineHeadingItem[] {
  const result: OutlineHeadingItem[] = [];
  for (const page of pages) {
    for (const item of collectOutlineHeadings(page.components ?? [], maxLevel, includeRichTextHeadings)) {
      result.push(item);
    }
  }
  return result;
}
