import type { InjectionKey, Ref } from 'vue';
import { ComponentType } from '../types/article';
import type { ComponentProps, ContainerProps, SectionHeadingProps } from '../types/article';

/** 编辑器/预览根 DOM 引用注入键（供目录与引用跳转在根容器内查找目标） */
export const ARTICLE_ROOT_KEY: InjectionKey<Ref<HTMLElement | null>> =
  Symbol('article-root-element') as InjectionKey<Ref<HTMLElement | null>>;

/** 支持 autoHeight 自动测量高度的组件类型 */
export const AUTO_HEIGHT_COMPONENT_TYPES: ComponentType[] = [
  ComponentType.RichText,
  ComponentType.Table,
  ComponentType.EventStream,
  ComponentType.ComparisonBoard,
  ComponentType.SocialPostCard,
  ComponentType.ChatDialog,
  ComponentType.Timeline,
  ComponentType.ProfileCard,
  ComponentType.SectionHeading,
  ComponentType.Toc,
  ComponentType.SourceList,
  ComponentType.StatGrid,
  ComponentType.QuoteCard,
  ComponentType.IconAggregation,
  ComponentType.CodeBlock,
  ComponentType.Callout,
  ComponentType.Accordion,
  ComponentType.ImageGallery,
  ComponentType.Audio,
  ComponentType.NoteList,
];

/** 判断组件类型是否属于自动高度类型 */
export function isAutoHeightComponentType(type: ComponentType): boolean {
  return AUTO_HEIGHT_COMPONENT_TYPES.includes(type);
}

/** 容器是否为流式布局 */
export function isFlowContainer(container: ContainerProps | null | undefined): boolean {
  return Boolean(container && container.layoutMode === 'flow');
}

/** 子组件是否以流内方式排列在父容器中（非局部悬浮） */
export function isFlowPlacedChild(component: ComponentProps, allComponents: ComponentProps[]): boolean {
  const parent = findContainerParent(component, allComponents);
  return isFlowContainer(parent) && (component.flowPlacement ?? 'flow') !== 'absolute';
}

/** 容器是否为自动高度模式：高度为 0 表示未设置 */
export function isContainerAutoHeight(container: ContainerProps): boolean {
  return container.height <= 0;
}

/** 计算容器实际渲染高度（高度与最小高度同时设置时取较大值） */
export function getContainerEffectiveHeight(container: ContainerProps): number {
  const minHeight = container.minHeight > 0 ? container.minHeight : 0;
  if (container.height > 0 && container.layoutMode !== 'flow') {
    return Math.max(container.height, minHeight);
  }
  return Math.max(minHeight, container.autoHeight ?? 0);
}

/** 组件在布局计算中的高度（非容器 0 高度沿用 100 的估算口径） */
export function getComponentLayoutHeight(component: ComponentProps): number {
  if (component.type === ComponentType.Container) {
    return getContainerEffectiveHeight(component as ContainerProps);
  }
  if (AUTO_HEIGHT_COMPONENT_TYPES.includes(component.type)) {
    const autoHeight = (component as ComponentProps & { autoHeight?: number }).autoHeight ?? 0;
    return component.height > 0 ? component.height : autoHeight > 0 ? autoHeight : 100;
  }
  return component.height > 0 ? component.height : 100;
}

/** 高度与最小高度同时设置时，强制高度不小于最小高度（仅绝对定位容器） */
export function normalizeContainerHeight(component: ComponentProps): void {
  if (component.type !== ComponentType.Container) {
    return;
  }
  const container = component as ContainerProps;
  if (container.layoutMode === 'flow') {
    container.height = 0;
    return;
  }
  if (container.height > 0 && container.minHeight > 0 && container.height < container.minHeight) {
    container.height = container.minHeight;
  }
}

/** 解析有效的父容器 ID（显式 parentId + 存在性 + 无循环引用） */
function resolveValidParentId(
  component: ComponentProps,
  byId: Map<string, ComponentProps>,
): string | null {
  const parentId = component.parentId;
  if (!parentId || parentId === component.id) {
    return null;
  }
  const direct = byId.get(parentId);
  if (!direct || direct.type !== ComponentType.Container) {
    return null;
  }
  const visited = new Set<string>([component.id]);
  let current: ComponentProps | undefined = direct;
  while (current) {
    if (visited.has(current.id)) {
      return null;
    }
    visited.add(current.id);
    const nextId = current.parentId;
    if (!nextId) {
      break;
    }
    const next = byId.get(nextId);
    if (!next || next.type !== ComponentType.Container) {
      break;
    }
    current = next;
  }
  return direct.id;
}

/** 构建 ID 索引 */
function buildComponentMap(allComponents: ComponentProps[]): Map<string, ComponentProps> {
  const map = new Map<string, ComponentProps>();
  for (const item of allComponents) {
    map.set(item.id, item);
  }
  return map;
}

/** 查找组件的页面容器父级（唯一口径：显式 parentId，不再按空间包围盒猜测） */
export function findContainerParent(
  component: ComponentProps,
  allComponents: ComponentProps[],
): ContainerProps | null {
  if (!component.parentId || allComponents.length === 0) {
    return null;
  }
  const byId = buildComponentMap(allComponents);
  const validId = resolveValidParentId(component, byId);
  if (!validId) {
    return null;
  }
  return (byId.get(validId) as ContainerProps) ?? null;
}

/** 获取画布顶层渲染组件（无有效 parentId 的组件） */
export function getTopLevelComponents(allComponents: ComponentProps[]): ComponentProps[] {
  const byId = buildComponentMap(allComponents);
  return allComponents.filter((component) => !resolveValidParentId(component, byId));
}

/** 获取容器的直接子组件（按 parentId 归属，保持数组原始顺序作为流式顺序） */
export function getDirectContainerChildren(
  container: ContainerProps,
  allComponents: ComponentProps[],
): ComponentProps[] {
  const byId = buildComponentMap(allComponents);
  return allComponents.filter(
    (component) =>
      component.id !== container.id &&
      component.parentId === container.id &&
      resolveValidParentId(component, byId) === container.id,
  );
}

/** 获取组件包含的所有后代组件（容器按 parentId 链递归收集） */
export function getContainedComponents(
  component: ComponentProps,
  allComponents: ComponentProps[],
): ComponentProps[] {
  if (allComponents.length <= 1) {
    return [];
  }
  const childrenByParent = new Map<string, ComponentProps[]>();
  const byId = buildComponentMap(allComponents);
  for (const item of allComponents) {
    if (item.id === item.parentId) continue;
    const validParent = resolveValidParentId(item, byId);
    if (validParent) {
      const list = childrenByParent.get(validParent) ?? [];
      list.push(item);
      childrenByParent.set(validParent, list);
    }
  }
  const result: ComponentProps[] = [];
  const visited = new Set<string>([component.id]);
  const queue: ComponentProps[] = [component];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const child of childrenByParent.get(current.id) ?? []) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      result.push(child);
      queue.push(child);
    }
  }
  return result;
}

export interface FindContainerAtPointOptions {
  /** 排除的容器 ID（如正在拖拽的组件及其后代容器） */
  excludeIds?: Set<string>;
  /** 画布根 DOM（提供时优先按 DOM 实测 rect 命中，适配 flow 容器真实高度） */
  rootElement?: HTMLElement | null;
}

/** 交互落点命中：返回鼠标点所在的最内层（面积最小）页面容器 */
export function findContainerAtPoint(
  point: { x: number; y: number },
  allComponents: ComponentProps[],
  options?: FindContainerAtPointOptions,
): ContainerProps | null {
  const candidates = allComponents.filter(
    (item): item is ContainerProps =>
      item.type === ComponentType.Container && !options?.excludeIds?.has(item.id),
  );

  let best: { container: ContainerProps; area: number } | null = null;
  const root = options?.rootElement;

  for (const container of candidates) {
    let left = container.x;
    let top = container.y;
    let width = container.width;
    let height = getContainerEffectiveHeight(container);
    if (root) {
      const el = root.querySelector<HTMLElement>(
        `[data-component-id="${escapeSelectorValue(container.id)}"]`,
      );
      if (el) {
        const rect = el.getBoundingClientRect();
        left = rect.left;
        top = rect.top;
        width = rect.width;
        height = rect.height;
      }
    } else {
      left = container.x;
      top = container.y;
    }
    if (
      point.x >= left &&
      point.x <= left + width &&
      point.y >= top &&
      point.y <= top + height
    ) {
      const area = Math.max(1, width * height);
      if (!best || area < best.area) {
        best = { container, area };
      }
    }
  }
  return best ? best.container : null;
}

/** CSS.escape 可用性兜底 */
export function escapeSelectorValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

/** 收集文章中的章节标题（按文档流阅读顺序递归遍历） */
export function collectSectionHeadings(
  allComponents: ComponentProps[],
  maxLevel: 2 | 3 = 3,
): SectionHeadingProps[] {
  const byId = buildComponentMap(allComponents);
  const validTop = getTopLevelComponents(allComponents);
  const sortByPosition = (list: ComponentProps[]): ComponentProps[] =>
    [...list].sort((a, b) => a.y - b.y || a.x - b.x);

  const result: SectionHeadingProps[] = [];
  const visited = new Set<string>();

  const walkList = (list: ComponentProps[], flowOrdered: boolean): void => {
    const ordered = flowOrdered ? list : sortByPosition(list);
    for (const item of ordered) {
      if (visited.has(item.id)) continue;
      visited.add(item.id);
      if (item.type === ComponentType.SectionHeading) {
        const heading = item as SectionHeadingProps;
        if ((heading.level ?? 2) <= maxLevel) {
          result.push(heading);
        }
      }
      if (item.type === ComponentType.Container) {
        const container = item as ContainerProps;
        const children = allComponents.filter(
          (child) =>
            child.id !== container.id &&
            child.parentId === container.id &&
            resolveValidParentId(child, byId) === container.id,
        );
        walkList(children, container.layoutMode === 'flow');
      }
    }
  };

  walkList(validTop, false);
  return result;
}

export interface OutlineHeadingItem {
  id: string;
  title: string;
  level: 2 | 3;
  anchorId: string;
  source: 'sectionHeading' | 'richText';
}

interface RichTextHeadingBlockMatch {
  anchorId: string;
  title: string;
  level: 2 | 3;
  ordinal: number;
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function stripHtmlToPlainText(html: string): string {
  return decodeBasicHtmlEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function resolveRichTextHeadingLevel(tagName: string, dataTocLevel: string | null | undefined): 2 | 3 | null {
  if (dataTocLevel === '2') return 2;
  if (dataTocLevel === '3') return 3;
  if (dataTocLevel) return null;
  if (tagName === 'h2') return 2;
  if (tagName === 'h3') return 3;
  return null;
}

function buildFallbackRichTextAnchorId(componentId: string, ordinal: number): string {
  const cleanId = (componentId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(-10);
  return `rt-${cleanId || 'richtext'}-h${ordinal}`;
}

function extractRichTextHeadingBlocks(html: string, componentId: string): RichTextHeadingBlockMatch[] {
  const source = typeof html === 'string' ? html : '';
  if (!source || typeof DOMParser === 'undefined') {
    if (!source) return [];
    const VOID_TAGS = new Set([
      'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
    ]);
    const attrOf = (token: string, name: string): string => {
      const m = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i').exec(token);
      return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
    };
    type Frame = { tag: string; level: 2 | 3 | null; isCandidate: boolean; token: string; parts: string[] };
    const stack: Frame[] = [];
    const results: RichTextHeadingBlockMatch[] = [];
    const closeTopFramesUntil = (stopTag: string | null): void => {
      while (stack.length > 0) {
        const frame = stack.pop()!;
        const inner = frame.parts.join('');
        if (stack.length > 0) stack[stack.length - 1].parts.push(inner);
        if (frame.isCandidate && frame.level) {
          const title = stripHtmlToPlainText(inner);
          if (title) {
            const ordinal = results.length + 1;
            const explicitId = attrOf(frame.token, 'id').trim();
            results.push({
              anchorId: explicitId || buildFallbackRichTextAnchorId(componentId, ordinal),
              title,
              level: frame.level,
              ordinal,
            });
          }
        }
        if (stopTag === null || frame.tag === stopTag) break;
      }
    };

    const tokenRegex = /<[^>]+>|[^<]+/g;
    let tokenMatch: RegExpExecArray | null;
    while ((tokenMatch = tokenRegex.exec(source)) !== null) {
      const chunk = tokenMatch[0];
      if (!chunk.startsWith('<')) {
        if (stack.length > 0) stack[stack.length - 1].parts.push(chunk);
        continue;
      }
      const closeMatch = /^<\/\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(chunk);
      if (closeMatch) {
        closeTopFramesUntil(closeMatch[1].toLowerCase());
        continue;
      }
      const openMatch = /^<\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(chunk);
      if (!openMatch) continue;
      const tagName = openMatch[1].toLowerCase();
      if (VOID_TAGS.has(tagName) || /\/>$/.test(chunk)) {
        if (stack.length > 0) stack[stack.length - 1].parts.push(chunk);
        continue;
      }
      const level = resolveRichTextHeadingLevel(tagName, attrOf(chunk, 'data-toc-level'));
      const hasCandidateAncestor = stack.some((frame) => frame.isCandidate);
      stack.push({
        tag: tagName,
        level: level && !hasCandidateAncestor ? level : null,
        isCandidate: Boolean(level && !hasCandidateAncestor),
        token: chunk,
        parts: [],
      });
    }
    if (stack.length > 0) closeTopFramesUntil(null);
    return results;
  }

  const doc = new DOMParser().parseFromString(`<div id="__rt_root">${source}</div>`, 'text/html');
  const root = doc.getElementById('__rt_root');
  if (!root) return [];
  const candidates = Array.from(root.querySelectorAll('h2, h3, [data-toc-level]'));
  const matchedSet = new Set<Element>();
  for (const el of candidates) {
    const tagName = el.tagName.toLowerCase();
    const dataTocLevel = el.getAttribute('data-toc-level');
    const level = resolveRichTextHeadingLevel(tagName, dataTocLevel);
    if (!level) continue;
    if (candidates.some((other) => other !== el && matchedSet.has(other) && other.contains(el))) {
      continue;
    }
    const title = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!title) continue;
    matchedSet.add(el);
  }

  const results: RichTextHeadingBlockMatch[] = [];
  for (const el of candidates) {
    if (!matchedSet.has(el)) continue;
    const tagName = el.tagName.toLowerCase();
    const level = resolveRichTextHeadingLevel(tagName, el.getAttribute('data-toc-level')) ?? 3;
    const title = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ordinal = results.length + 1;
    const explicitId = (el.getAttribute('id') ?? '').trim();
    results.push({
      anchorId: explicitId || buildFallbackRichTextAnchorId(componentId, ordinal),
      title,
      level,
      ordinal,
    });
  }
  return results;
}

/**
 * 为 RichText 内会被目录收录但缺少非空 id 的标题/标记小标题写入确定性 id。
 * 无 DOMParser 环境原样返回（不破坏纯 Node 调用）。
 */
function collectAcceptedHeadingElements(root: ParentNode): Element[] {
  const candidates = Array.from(root.querySelectorAll('h2, h3, [data-toc-level]'));
  const accepted: Element[] = [];
  for (const el of candidates) {
    const level = resolveRichTextHeadingLevel(el.tagName.toLowerCase(), el.getAttribute('data-toc-level'));
    if (!level) continue;
    if (accepted.some((parent) => parent.contains(el))) continue;
    const title = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!title) continue;
    accepted.push(el);
  }
  return accepted;
}

/** 在已挂载 DOM 上原地补齐缺失的标题 id（不重建 innerHTML，不破坏光标选区） */
export function ensureRichTextHeadingDomIds(root: ParentNode | null, componentId: string): void {
  if (!root) return;
  const accepted = collectAcceptedHeadingElements(root);
  accepted.forEach((el, index) => {
    if ((el.getAttribute('id') ?? '').trim()) return;
    el.setAttribute('id', buildFallbackRichTextAnchorId(componentId, index + 1));
  });
}

export function ensureRichTextHeadingAnchorIds(html: string, componentId: string): string {
  if (!html || typeof DOMParser === 'undefined') {
    return html;
  }
  const doc = new DOMParser().parseFromString(`<div id="__rt_root">${html}</div>`, 'text/html');
  const root = doc.getElementById('__rt_root');
  if (!root) return html;
  ensureRichTextHeadingDomIds(root, componentId);
  return root.innerHTML;
}

/** 按文档流阅读顺序交错收集 SectionHeading 与 RichText 内标题/标记小标题 */
export function collectOutlineHeadings(
  allComponents: ComponentProps[],
  maxLevel: 2 | 3 = 3,
  includeRichTextHeadings = true,
): OutlineHeadingItem[] {
  const byId = buildComponentMap(allComponents);
  const validTop = getTopLevelComponents(allComponents);
  const sortByPosition = (list: ComponentProps[]): ComponentProps[] =>
    [...list].sort((a, b) => a.y - b.y || a.x - b.x);

  const result: OutlineHeadingItem[] = [];
  const visited = new Set<string>();

  const walkList = (list: ComponentProps[], flowOrdered: boolean): void => {
    const ordered = flowOrdered ? list : sortByPosition(list);
    for (const item of ordered) {
      if (visited.has(item.id)) continue;
      visited.add(item.id);
      if (item.type === ComponentType.SectionHeading) {
        const heading = item as SectionHeadingProps;
        const level = (heading.level ?? 2) === 3 ? 3 : 2;
        if (level <= maxLevel && heading.anchorId) {
          result.push({
            id: heading.id,
            title: heading.title,
            level,
            anchorId: heading.anchorId,
            source: 'sectionHeading',
          });
        }
      } else if (item.type === ComponentType.RichText && includeRichTextHeadings) {
        const blocks = extractRichTextHeadingBlocks((item as { content?: string }).content ?? '', item.id);
        for (const block of blocks) {
          if (block.level <= maxLevel) {
            result.push({
              id: `${item.id}:${block.anchorId}`,
              title: block.title,
              level: block.level,
              anchorId: block.anchorId,
              source: 'richText',
            });
          }
        }
      }
      if (item.type === ComponentType.Container) {
        const container = item as ContainerProps;
        const children = allComponents.filter(
          (child) =>
            child.id !== container.id &&
            child.parentId === container.id &&
            resolveValidParentId(child, byId) === container.id,
        );
        walkList(children, container.layoutMode === 'flow');
      }
    }
  };

  walkList(validTop, false);
  return result;
}

export interface AutoHeightUpdate {
  containerId: string;
  height: number;
}

/** 容器溢出扩展时，底部额外保留的空白区域高度（px） */
const AUTO_HEIGHT_BOTTOM_RESERVE = 50;

/**
 * 计算绝对定位容器因直接子组件溢出底部而需要扩展的高度（跳过 flow 流式容器）。
 * baselineHeights 为拖拽/缩放开始时的有效高度快照，用于避免过程中重复叠加。
 */
export function computeAutoHeightUpdates(
  components: ComponentProps[],
  baselineHeights?: Map<string, number>,
): AutoHeightUpdate[] {
  const updates: AutoHeightUpdate[] = [];
  for (const item of components) {
    if (item.type !== ComponentType.Container) {
      continue;
    }
    const container = item as ContainerProps;
    if (container.layoutMode === 'flow') {
      continue;
    }
    const baseline = baselineHeights?.get(container.id) ?? getContainerEffectiveHeight(container);
    const currentHeight = getContainerEffectiveHeight(container);
    const children = getDirectContainerChildren(container, components);
    let maxBottom = container.y;
    for (const child of children) {
      const bottom = child.y + getComponentLayoutHeight(child);
      if (bottom > maxBottom) {
        maxBottom = bottom;
      }
    }
    const overflow = maxBottom - (container.y + baseline);
    if (overflow > 0) {
      const nextHeight = Math.ceil(baseline + overflow + AUTO_HEIGHT_BOTTOM_RESERVE);
      if (nextHeight > currentHeight) {
        updates.push({
          containerId: container.id,
          height: nextHeight,
        });
      }
    }
  }
  return updates;
}
