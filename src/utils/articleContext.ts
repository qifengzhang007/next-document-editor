import type { ComputedRef, InjectionKey } from 'vue';
import type { ArticlePage, ComponentProps, SectionHeadingProps } from '../types/article';
import { collectSectionHeadings } from './layout';

/** 文档级跨页导航宿主：负责先切页、再滚动或定位锚点/信源/引用上标 */
export interface ArticleNavigationHost {
  navigateToPage: (pageId: string) => void | Promise<void>;
  navigateToAnchor: (anchorId: string) => void | Promise<void>;
  navigateToSource: (sourceId: string) => void | Promise<void>;
  /** SourceList「正文定位」：跳到引用该信源的首个正文上标 */
  navigateToCitation: (sourceId: string) => void | Promise<void>;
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

export interface DocumentHeadingItem {
  heading: SectionHeadingProps;
  pageId: string;
  pageIndex: number;
}

/** 按页序、页内阅读顺序收集全文章章节标题，避免多页根容器 x/y 相近导致错序 */
export function collectDocumentHeadings(
  pages: ArticlePage[],
  maxLevel: 2 | 3 = 3,
): DocumentHeadingItem[] {
  const result: DocumentHeadingItem[] = [];
  pages.forEach((page, pageIndex) => {
    for (const heading of collectSectionHeadings(page.components, maxLevel)) {
      result.push({ heading, pageId: page.id, pageIndex });
    }
  });
  return result;
}
