import { ComponentType } from '../types/article';
import type { ArticlePage, ComponentProps } from '../types/article';
import { collectOutlineHeadings } from './layout';

/** 跨页/跨组件跳转锚点前派发，通知折叠面板等可展开容器先展开目标条目 */
export const ANCHOR_EXPAND_EVENT = 'nextdoc:expand-anchor';

export interface AnchorOwnerLocation {
  pageId: string;
  pageIndex: number;
}

export function dispatchAnchorExpand(anchorId: string): void {
  const cleanId = (anchorId || '').trim();
  if (!cleanId || typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ anchorId: string }>(ANCHOR_EXPAND_EVENT, {
      detail: { anchorId: cleanId },
    }),
  );
}

function collectRichTextExplicitIds(html: string, anchorMap: Map<string, AnchorOwnerLocation>, pageId: string, pageIndex: number): void {
  if (!html) return;
  const idRegex = /\bid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;
  let match: RegExpExecArray | null;
  while ((match = idRegex.exec(html)) !== null) {
    const id = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (id && !anchorMap.has(id)) {
      anchorMap.set(id, { pageId, pageIndex });
    }
  }
}

/**
 * 收集全篇锚点 -> 所属页索引映射（first-wins，与 DOM querySelector 首个匹配口径一致）。
 * 覆盖 SectionHeading.anchorId、组件顶层 anchorId（含 Accordion 根）、EventStream 条目锚点、
 * Accordion 分组/条目锚点，以及 RichText 内标题块与显式 id。
 */
export function collectDocumentAnchorMap(pages: ArticlePage[]): Map<string, AnchorOwnerLocation> {
  const anchorMap = new Map<string, AnchorOwnerLocation>();
  (pages ?? []).forEach((page, pageIndex) => {
    const register = (raw: unknown): void => {
      if (typeof raw !== 'string') return;
      const key = raw.trim();
      if (key && !anchorMap.has(key)) {
        anchorMap.set(key, { pageId: page.id, pageIndex });
      }
    };

    const registerComponent = (comp: ComponentProps): void => {
      register((comp as { anchorId?: unknown }).anchorId);
      if ('items' in comp && Array.isArray((comp as { items?: unknown }).items)) {
        for (const rawItem of (comp as { items: Array<{ anchorId?: unknown }> }).items) {
          if (rawItem && typeof rawItem === 'object') register(rawItem.anchorId);
        }
      }
      if ('groups' in comp && Array.isArray((comp as { groups?: unknown }).groups)) {
        for (const rawGroup of (comp as { groups: Array<{ anchorId?: unknown }> }).groups) {
          if (rawGroup && typeof rawGroup === 'object') register(rawGroup.anchorId);
        }
      }
      if (comp.type === ComponentType.RichText && typeof (comp as { content?: unknown }).content === 'string') {
        const html = (comp as { content: string }).content;
        for (const heading of collectOutlineHeadings([comp], 3, true)) {
          register(heading.anchorId);
        }
        collectRichTextExplicitIds(html, anchorMap, page.id, pageIndex);
      }
      if ('embeds' in comp && Array.isArray((comp as { embeds?: unknown }).embeds)) {
        for (const embed of (comp as { embeds: ComponentProps[] }).embeds) {
          registerComponent(embed);
        }
      }
    };

    for (const comp of page.components ?? []) {
      registerComponent(comp);
    }
  });
  return anchorMap;
}
