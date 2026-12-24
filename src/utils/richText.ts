import { ComponentType } from '../types/article';
import type { ComponentProps, RichTextEmbedLayout } from '../types/article';

/** 富文本可嵌入的非文本组件类型白名单 */
export const EMBEDDABLE_RICH_TEXT_TYPES: ComponentType[] = [
  ComponentType.Image,
  ComponentType.Video,
  ComponentType.Timeline,
  ComponentType.ConnectionLine,
  ComponentType.QRCode,
  ComponentType.IconAggregation,
  ComponentType.QuoteCard,
  ComponentType.Callout,
  ComponentType.Accordion,
  ComponentType.Audio,
];

/** 判断组件类型是否可嵌入富文本 */
export function isEmbeddableComponentType(type: ComponentType): boolean {
  return EMBEDDABLE_RICH_TEXT_TYPES.includes(type);
}

/** 富文本嵌入组件的默认混排布局 */
export const DEFAULT_RICH_TEXT_EMBED_LAYOUT: RichTextEmbedLayout = {
  wrapMode: 'avoid',
  floatSide: 'left',
  blockAlign: 'left',
};

/** 读取嵌入组件的混排布局配置（兼容缺失字段的旧数据） */
export function getRichTextEmbedLayout(component: ComponentProps): RichTextEmbedLayout {
  return {
    ...DEFAULT_RICH_TEXT_EMBED_LAYOUT,
    ...(component.richTextLayout ?? {}),
  };
}

/** 富文本正文中嵌入组件占位锚点的类名 */
export const RICH_TEXT_ANCHOR_CLASS = 'rich-text-embed-anchor';

/** 创建嵌入组件占位锚点（不可编辑、不参与文本输入） */
export function createRichTextAnchor(embedId: string): HTMLSpanElement {
  const anchor = document.createElement('span');
  anchor.className = RICH_TEXT_ANCHOR_CLASS;
  anchor.dataset.embedId = embedId;
  anchor.setAttribute('contenteditable', 'false');
  return anchor;
}

/** 查找节点所在的嵌入锚点 */
export function findClosestAnchor(node: Node): HTMLElement | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.parentElement?.closest<HTMLElement>(`.${RICH_TEXT_ANCHOR_CLASS}`) ?? null;
  }
  if (node instanceof Element) {
    return node.closest<HTMLElement>(`.${RICH_TEXT_ANCHOR_CLASS}`);
  }
  return null;
}

/**
 * 应用锚点流内占位样式：
 * - around：浮动在左/右侧，文字在另一侧自动环绕；
 * - avoid：块级整行占位，文字跳过该高度区间后在下方继续排列。
 */
export function applyRichTextAnchorStyle(
  anchor: HTMLElement,
  component: ComponentProps,
  measuredHeight?: number,
): void {
  const layout = getRichTextEmbedLayout(component);
  const width = component.width > 0 ? component.width : 100;
  const height =
    component.height > 0
      ? component.height
      : measuredHeight && measuredHeight > 0
        ? measuredHeight
        : 100;

  anchor.style.visibility = 'hidden';
  anchor.style.pointerEvents = 'none';
  anchor.style.boxSizing = 'border-box';
  anchor.style.margin = `${component.margin.top}px ${component.margin.right}px ${component.margin.bottom}px ${component.margin.left}px`;
  anchor.style.display = 'block';

  if (layout.wrapMode === 'around') {
    anchor.style.float = layout.floatSide;
    anchor.style.clear = 'none';
    anchor.style.width = `${width}px`;
    anchor.style.maxWidth = '100%';
    anchor.style.height = `${height}px`;
  } else {
    anchor.style.float = 'none';
    anchor.style.clear = 'both';
    anchor.style.width = '100%';
    anchor.style.maxWidth = '100%';
    anchor.style.height = `${height}px`;
  }
}

/** 保存编辑器内的当前选区 */
export function saveSelection(editor: HTMLElement): Range | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) {
    return null;
  }
  return range.cloneRange();
}

/** 恢复选区 */
export function restoreSelection(range: Range): void {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }
  try {
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // 原选区节点已失效时忽略
  }
}

/** 判断选区是否仍位于编辑器内 */
export function isRangeWithinEditor(editor: HTMLElement, range: Range | null): range is Range {
  return Boolean(range && editor.contains(range.commonAncestorContainer));
}

export type InlineTextStyleProp =
  | 'font-family'
  | 'font-size'
  | 'color'
  | 'background-color'
  | 'line-height';

interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

/** 收集选区覆盖的文本节点片段（跳过嵌入锚点内部） */
function collectTextSegments(editor: HTMLElement, range: Range): TextSegment[] {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const segments: TextSegment[] = [];
  let current = walker.nextNode();
  while (current) {
    const node = current as Text;
    if (!findClosestAnchor(node) && node.length > 0 && range.intersectsNode(node)) {
      let start = 0;
      let end = node.length;
      if (range.startContainer === node) {
        start = range.startOffset;
      }
      if (range.endContainer === node) {
        end = range.endOffset;
      }
      if (start < end) {
        segments.push({ node, start, end });
      }
    }
    current = walker.nextNode();
  }
  return segments;
}

/**
 * 对选区文本应用行内样式：拆分边界文本节点并包裹 span。
 * 返回覆盖新样式内容的新选区；未应用时返回 null。
 */
export function applyInlineTextStyle(
  editor: HTMLElement,
  range: Range,
  cssProp: InlineTextStyleProp,
  value: string,
): Range | null {
  const segments = collectTextSegments(editor, range);
  if (segments.length === 0) {
    return null;
  }
  let firstSpan: HTMLSpanElement | null = null;
  let lastSpan: HTMLSpanElement | null = null;
  for (const segment of segments) {
    let textNode: Text = segment.node;
    if (segment.end < textNode.length) {
      textNode.splitText(segment.end);
    }
    if (segment.start > 0) {
      textNode = textNode.splitText(segment.start);
    }
    const span = document.createElement('span');
    if (value) {
      span.style.setProperty(cssProp, value);
    }
    textNode.parentNode?.insertBefore(span, textNode);
    span.appendChild(textNode);
    if (!firstSpan) {
      firstSpan = span;
    }
    lastSpan = span;
  }
  if (!firstSpan || !lastSpan) {
    return null;
  }
  const nextRange = document.createRange();
  nextRange.setStart(firstSpan, 0);
  nextRange.setEnd(lastSpan, lastSpan.childNodes.length);
  return nextRange;
}

const BLOCK_SELECTOR =
  'p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, pre, section, article, header, footer, aside, main, nav, figure, figcaption, dl, dt, dd, table, tbody, thead, tr, td, th';

const BLOCK_TAG_SET = new Set([
  'P',
  'DIV',
  'LI',
  'UL',
  'OL',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'PRE',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
  'ASIDE',
  'MAIN',
  'NAV',
  'FIGURE',
  'FIGCAPTION',
  'DL',
  'DT',
  'DD',
  'TABLE',
  'TBODY',
  'THEAD',
  'TR',
  'TD',
  'TH',
]);

function isBlockElement(element: Element): boolean {
  if (element.classList.contains(RICH_TEXT_ANCHOR_CLASS)) {
    return false;
  }
  return BLOCK_TAG_SET.has(element.tagName);
}

function findClosestBlockElement(node: Node, editor: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null =
    node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  while (current && current !== editor) {
    if (isBlockElement(current)) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

/** 收集选区涉及的所有块级元素（跳过嵌入锚点内部） */
export function getIntersectingBlocks(editor: HTMLElement, range: Range): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  const candidates = editor.querySelectorAll<HTMLElement>(BLOCK_SELECTOR);
  for (const block of candidates) {
    if (findClosestAnchor(block)) {
      continue;
    }
    if (range.intersectsNode(block)) {
      blocks.push(block);
    }
  }
  return blocks;
}

export type TextAlignment = 'left' | 'center' | 'right' | 'justify';

/**
 * 对选区涉及的段落块设置对齐方式。
 * 直接写入内联样式并清除块内后代的旧 text-align，避免粘贴文本自带对齐样式导致无法左对齐。
 */
export function applyBlockAlignment(
  editor: HTMLElement,
  range: Range,
  align: TextAlignment,
): boolean {
  let targetBlocks: HTMLElement[];
  if (range.collapsed) {
    const closest = findClosestBlockElement(range.startContainer, editor);
    targetBlocks = closest ? [closest] : [];
  } else {
    const blocks = getIntersectingBlocks(editor, range);
    // 仅操作最深层块级元素，由它覆盖外层容器继承的对齐样式
    targetBlocks = blocks.filter(
      (block) => !blocks.some((other) => other !== block && block.contains(other)),
    );
  }
  if (targetBlocks.length === 0) {
    return false;
  }
  for (const block of targetBlocks) {
    const descendants = block.querySelectorAll<HTMLElement>('[style], [align]');
    descendants.forEach((el) => {
      if (findClosestAnchor(el)) {
        return;
      }
      if (el.style.textAlign) {
        el.style.removeProperty('text-align');
      }
      el.removeAttribute('align');
    });
    block.style.setProperty('text-align', align, 'important');
    block.removeAttribute('align');
  }
  return true;
}

/** 从选区克隆片段中提取纯文本，并保留段落/换行 */
function extractPlainTextFromFragment(fragment: DocumentFragment): string {
  let result = '';
  const appendBreak = (): void => {
    if (result && !result.endsWith('\n')) {
      result += '\n';
    }
  };
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      result += (node.textContent ?? '').replace(/\u00a0/g, ' ');
      return;
    }
    if (!(node instanceof Element)) {
      return;
    }
    if (findClosestAnchor(node)) {
      return;
    }
    if (node.tagName === 'BR') {
      result += '\n';
      return;
    }
    const block = isBlockElement(node);
    if (block) {
      appendBreak();
    }
    node.childNodes.forEach(walk);
    if (block) {
      appendBreak();
    }
  };
  fragment.childNodes.forEach(walk);
  return result
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

function buildPlainTextFragment(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    if (index > 0) {
      fragment.appendChild(document.createElement('br'));
    }
    if (line) {
      fragment.appendChild(document.createTextNode(line));
    }
  });
  return fragment;
}

function isEmptyCleanupElement(el: Element): boolean {
  if (el.tagName === 'BR' || el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'CANVAS') {
    return false;
  }
  if (el.classList.contains(RICH_TEXT_ANCHOR_CLASS)) {
    return false;
  }
  if ((el.textContent ?? '').trim().length > 0) {
    return false;
  }
  if (el.querySelector('br, img, video, canvas, svg, iframe, .rich-text-embed-anchor')) {
    return false;
  }
  return true;
}

function removeEmptyDescendants(container: Element): void {
  const children = Array.from(container.children);
  for (const child of children) {
    removeEmptyDescendants(child);
    if (isEmptyCleanupElement(child)) {
      child.remove();
    }
  }
}

/**
 * 清除选区内的所有标签与样式，仅保留纯文本（保留换行）。
 * 同时清理选区边界处遗留的样式容器与空标签，避免粘贴样式继续影响后续排版。
 */
export function clearFormattingInRange(editor: HTMLElement, range: Range): void {
  if (range.collapsed) {
    return;
  }
  const fragment = range.cloneContents();
  const plainText = extractPlainTextFromFragment(fragment);
  const commonContainer = range.commonAncestorContainer;
  const scopeElement =
    commonContainer.nodeType === Node.ELEMENT_NODE
      ? (commonContainer as Element)
      : commonContainer.parentElement ?? editor;
  const intersectingBlocks = getIntersectingBlocks(editor, range);

  range.deleteContents();
  const marker = document.createElement('span');
  marker.setAttribute('data-rt-format-marker', 'true');
  range.insertNode(marker);

  // 解包插入点周围的非段落标签（span/strong/h1/section 等），只保留 p/div 作为容器
  let parent = marker.parentElement;
  while (parent && parent !== editor) {
    if (parent.tagName === 'P' || parent.tagName === 'DIV') {
      break;
    }
    const grandParent = parent.parentElement;
    if (!grandParent) {
      break;
    }
    while (parent.firstChild) {
      grandParent.insertBefore(parent.firstChild, parent);
    }
    parent.remove();
    parent = marker.parentElement;
  }

  const insertionBlock = parent && parent !== editor ? parent : null;

  // 清除插入块及所有外层层级的内联样式/属性，阻止粘贴容器继续传递样式
  let cleanElement: HTMLElement | null = insertionBlock ?? editor;
  while (cleanElement && cleanElement !== editor) {
    cleanElement.removeAttribute('style');
    cleanElement.removeAttribute('class');
    cleanElement.removeAttribute('align');
    cleanElement.removeAttribute('dir');
    cleanElement.removeAttribute('face');
    cleanElement.removeAttribute('color');
    cleanElement.removeAttribute('size');
    cleanElement = cleanElement.parentElement;
  }

  const plainFragment = buildPlainTextFragment(plainText);
  const markerParent = marker.parentNode;
  if (markerParent) {
    markerParent.replaceChild(plainFragment, marker);
  }

  // 清理因删除选区内容留下的空标签与空段落
  const cleanupRoots = new Set<Element>();
  if (scopeElement !== editor && editor.contains(scopeElement)) {
    cleanupRoots.add(scopeElement);
  }
  for (const block of intersectingBlocks) {
    if (block.isConnected && editor.contains(block)) {
      cleanupRoots.add(block);
    }
  }
  if (cleanupRoots.size === 0) {
    cleanupRoots.add(editor);
  }
  for (const root of cleanupRoots) {
    removeEmptyDescendants(root);
  }
  for (const block of intersectingBlocks) {
    if (!block.isConnected || !editor.contains(block)) {
      continue;
    }
    if (insertionBlock && (block === insertionBlock || block.contains(insertionBlock))) {
      continue;
    }
    if (isEmptyCleanupElement(block)) {
      block.remove();
    }
  }
}

/**
 * 对选区涉及的段落块设置行间距；若选区位于裸文本节点中，
 * 则回退为对选区文本包裹 span 设置 line-height。
 */
export function applyBlockLineHeight(
  editor: HTMLElement,
  range: Range,
  value: string,
): boolean {
  const blocks: HTMLElement[] = [];
  const candidates = editor.querySelectorAll<HTMLElement>(BLOCK_SELECTOR);
  for (const block of candidates) {
    if (findClosestAnchor(block)) {
      continue;
    }
    if (range.intersectsNode(block)) {
      blocks.push(block);
    }
  }
  if (blocks.length > 0) {
    for (const block of blocks) {
      block.style.lineHeight = value;
    }
    return true;
  }
  return applyInlineTextStyle(editor, range, 'line-height', value) !== null;
}
