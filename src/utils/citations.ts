import type { InjectionKey } from 'vue';
import { ComponentType } from '../types/article';
import type { ComponentProps, SourceItem, SourceListProps } from '../types/article';

/** 引用宿主（由编辑器 provide，负责信源查询与新增信源落库） */
export interface CitationHost {
  getSources(): SourceItem[];
  ensureSource(draft: Omit<SourceItem, 'id'> & { id?: string }): string;
}

export const CITATION_HOST_KEY: InjectionKey<CitationHost> = Symbol('citation-host');

export interface CollectedSource {
  source: SourceItem;
  componentId: string;
}

/** 按 components 数组顺序收集所有 sourceList.items 并按 id 去重 */
export function collectArticleSources(components: ComponentProps[]): CollectedSource[] {
  const result: CollectedSource[] = [];
  const seen = new Set<string>();
  for (const component of components) {
    if (component.type !== ComponentType.SourceList) continue;
    const items = (component as SourceListProps).items ?? [];
    for (const source of items) {
      if (!source.id || seen.has(source.id)) continue;
      seen.add(source.id);
      result.push({ source, componentId: component.id });
    }
  }
  return result;
}

/** 信源全局编号 Map（1..N） */
export function getSourceNumberMap(components: ComponentProps[]): Map<string, number> {
  const map = new Map<string, number>();
  collectArticleSources(components).forEach(({ source }, index) => {
    map.set(source.id, index + 1);
  });
  return map;
}

/** 更新单个 sup 元素的编号/断链状态 */
function applyCitationState(el: Element, numberMap: Map<string, number>, validIds: Set<string>): void {
  const id = (el as HTMLElement).dataset?.citeId ?? '';
  const number = numberMap.get(id);
  if (id && validIds.has(id) && number !== undefined) {
    const text = `[${number}]`;
    if (el.textContent !== text) {
      el.textContent = text;
    }
    el.classList.remove('is-dangling');
    el.removeAttribute('title');
  } else {
    if (el.textContent !== '[!]') {
      el.textContent = '[!]';
    }
    el.classList.add('is-dangling');
    el.setAttribute('title', '对应信源已删除');
  }
  if (!el.classList.contains('rich-text-cite')) {
    el.classList.add('rich-text-cite');
  }
  el.setAttribute('contenteditable', 'false');
}

/** 离屏解析并刷新 HTML 中所有引用上标的编号与断链状态 */
export function normalizeCitationHtml(
  html: string,
  numberMap: Map<string, number>,
  validIds: Set<string>,
): string {
  if (!html || !html.includes('data-cite-id')) {
    return html || '';
  }
  const container = document.createElement('div');
  container.innerHTML = html;
  container.querySelectorAll('sup[data-cite-id]').forEach((sup) => {
    applyCitationState(sup, numberMap, validIds);
  });
  return container.innerHTML;
}

/** 在已渲染根 DOM 上同步引用编号与断链样式（不触发 input 事件） */
export function syncCitationDom(
  root: HTMLElement | null,
  numberMap: Map<string, number>,
  validIds: Set<string>,
): void {
  if (!root) return;
  root.querySelectorAll('sup[data-cite-id]').forEach((sup) => {
    applyCitationState(sup, numberMap, validIds);
  });
}

const flashTimers = new WeakMap<HTMLElement, number>();

/** 平滑滚动到目标元素并做 1.5 秒高亮闪烁提示 */
export function scrollAndFlash(
  target: HTMLElement,
  options?: { block?: ScrollLogicalPosition; behavior?: ScrollBehavior },
): void {
  target.scrollIntoView({ behavior: options?.behavior ?? 'smooth', block: options?.block ?? 'center' });
  const existing = flashTimers.get(target);
  if (existing !== undefined) {
    window.clearTimeout(existing);
  }
  target.classList.remove('cite-flash-highlight');
  // 强制重排以重新触发高亮动画
  void target.offsetWidth;
  target.classList.add('cite-flash-highlight');
  const timer = window.setTimeout(() => {
    target.classList.remove('cite-flash-highlight');
    flashTimers.delete(target);
  }, 1500);
  flashTimers.set(target, timer);
}
