import { v4 as uuidv4 } from 'uuid';
import {
  ComponentType,
  DEFAULT_ARTICLE_PAGE_CHROME,
  PagePaperPreset,
  type PageOrientation,
} from '../types/article';
import type {
  ArticlePage,
  ArticlePageChrome,
  ComponentProps,
  ContainerProps,
  RichTextProps,
} from '../types/article';
import {
  collectComponentSubtree,
  createArticlePage,
  createRootContainerForPaper,
  flattenPageComponents,
  getComponentSubtreeIds,
  remapClonedComponents,
  resolvePaperDimensions,
} from './articlePages';
import { getSourceNumberMap, normalizeCitationHtml } from './citations';
import { collectArticleNotes, normalizeNoteHtml } from './noteBadges';
import {
  computeAutoHeightUpdates,
  getComponentLayoutHeight,
  getDirectContainerChildren,
  getTopLevelComponents,
  isAutoHeightComponentType,
  isFlowPlacedChild,
  normalizeContainerHeight,
  ensureRichTextHeadingAnchorIds,
} from './layout';
import { collectDocumentAnchorMap } from './anchors';

/** 页面设置对话框确认后抛出的应用参数 */
export interface PageSettingsApplyPayload {
  title: string;
  paperPreset: PagePaperPreset;
  orientation: PageOrientation;
  width: number;
  minHeight: number;
  applyToAllPaper: boolean;
  applyThemeToAll: boolean;
  chrome: {
    showHeader: boolean;
    headerText: string;
    showFooter: boolean;
    showPageNumber: boolean;
  };
}

export interface DirectFlowTargetResolution {
  target: ComponentProps | null;
  reason: string;
  hasNextFlowSibling: boolean;
  flowIndex: number;
}

export type EditorActionResult<T> =
  | ({ ok: true } & T)
  | { ok: false; reason: string; code?: string };

function deepClone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

/** 查找页面 components 中真实存在的顶层根容器 */
export function getPageRootContainer(
  page: Pick<ArticlePage, 'components'> | null | undefined,
): ContainerProps | undefined {
  if (!page || !Array.isArray(page.components)) return undefined;
  return getTopLevelComponents(page.components).find(
    (item): item is ContainerProps => item.type === ComponentType.Container,
  );
}

/** 流式根容器的直接流内子项（排除局部悬浮 flowPlacement='absolute'） */
export function getDirectFlowChildren(
  root: ContainerProps,
  components: ComponentProps[],
): ComponentProps[] {
  return getDirectContainerChildren(root, components).filter((item) =>
    isFlowPlacedChild(item, components),
  );
}

/** 流式根容器下的局部悬浮直接子项（不参与分页迁移） */
export function getLocalAbsoluteChildren(
  root: ContainerProps,
  components: ComponentProps[],
): ComponentProps[] {
  return getDirectContainerChildren(root, components).filter(
    (item) => !isFlowPlacedChild(item, components),
  );
}

/**
 * 将任意选中组件向上归位到流式根容器的直接流内子项。
 * 若选中组件本身是根直接子项则直接使用；嵌套在 flow 子容器内时向上追溯到根的直接子项。
 */
export function resolveDirectFlowTarget(
  selectedComponentId: string,
  root: ContainerProps | undefined,
  components: ComponentProps[],
): DirectFlowTargetResolution {
  if (!root || root.layoutMode !== 'flow') {
    return {
      target: null,
      reason: '仅流式（flow）根容器支持分页操作',
      hasNextFlowSibling: false,
      flowIndex: -1,
    };
  }
  if (!selectedComponentId) {
    return {
      target: null,
      reason: '请先选中一个流式子组件',
      hasNextFlowSibling: false,
      flowIndex: -1,
    };
  }

  const byId = new Map<string, ComponentProps>(components.map((item) => [item.id, item]));
  let current = byId.get(selectedComponentId);
  if (!current || current.id === root.id) {
    return {
      target: null,
      reason: '请选择流式根容器内的子组件（根容器本身不可作为分页锚点）',
      hasNextFlowSibling: false,
      flowIndex: -1,
    };
  }

  const visited = new Set<string>([current.id]);
  while (current.parentId && current.parentId !== root.id) {
    const parent = byId.get(current.parentId);
    if (!parent || parent.type !== ComponentType.Container || visited.has(parent.id)) {
      break;
    }
    visited.add(parent.id);
    current = parent;
  }

  const directChildren = getDirectContainerChildren(root, components);
  const isDirectChild = directChildren.some((item) => item.id === current?.id);
  if (!isDirectChild) {
    return {
      target: null,
      reason: '请选择流式根容器的直接子组件或其在流内容器内的后代',
      hasNextFlowSibling: false,
      flowIndex: -1,
    };
  }
  if (!isFlowPlacedChild(current, components)) {
    return {
      target: null,
      reason: '当前组件为局部悬浮（absolute）排列，请选中流内排列的组件',
      hasNextFlowSibling: false,
      flowIndex: -1,
    };
  }

  const flowChildren = getDirectFlowChildren(root, components);
  const flowIndex = flowChildren.findIndex((item) => item.id === current?.id);
  return {
    target: flowChildren[flowIndex] ?? current,
    reason: '',
    hasNextFlowSibling: flowIndex >= 0 && flowIndex < flowChildren.length - 1,
    flowIndex,
  };
}

/** 收集全篇已使用的锚点 ID（与统一锚点索引口径一致：章节/事件流/折叠面板三级/组件根/富文本标题） */
export function collectAllAnchorIds(pages: ArticlePage[]): Set<string> {
  return new Set(collectDocumentAnchorMap(pages ?? []).keys());
}

function applyAutoHeightConvergence(components: ComponentProps[]): void {
  for (const item of components) normalizeContainerHeight(item);
  for (let pass = 0; pass <= components.length; pass++) {
    const updates = computeAutoHeightUpdates(components);
    if (updates.length === 0) break;
    for (const update of updates) {
      const target = components.find((item) => item.id === update.containerId);
      if (target && target.type === ComponentType.Container) {
        const container = target as ContainerProps;
        if (container.height > 0) {
          container.height = update.height;
        } else {
          container.autoHeight = update.height;
        }
      }
    }
  }
  for (const item of components) normalizeContainerHeight(item);
}

function finalizePage(basePage: ArticlePage, components: ComponentProps[]): ArticlePage {
  applyAutoHeightConvergence(components);
  const root = getTopLevelComponents(components).find(
    (item): item is ContainerProps => item.type === ComponentType.Container,
  );
  return {
    id: basePage.id,
    title: basePage.title ?? '',
    paperPreset: basePage.paperPreset,
    orientation: basePage.orientation ?? 'portrait',
    components,
    containerConfig: root ? deepClone(root) : deepClone(basePage.containerConfig),
  };
}

/**
 * 构造保存用的规范化页面集合（纯函数，不修改编辑器实时状态）：
 * 深拷贝全部页、规整容器高度与 absolute 溢出扩展、同步 containerConfig、按全篇信源顺序规范化引用编号。
 */
export function buildNormalizedPagesForSave(sourcePages: ArticlePage[]): ArticlePage[] {
  const draftPages = deepClone(sourcePages ?? []).map((page) => finalizePage(page, page.components));
  const numberMap = getSourceNumberMap(flattenPageComponents(draftPages));
  const validIds = new Set(numberMap.keys());
  const notes = collectArticleNotes(flattenPageComponents(draftPages));
  for (const page of draftPages) {
    for (const item of page.components) {
      if (item.type === ComponentType.RichText) {
        const richText = item as RichTextProps;
        richText.content = ensureRichTextHeadingAnchorIds(
          normalizeNoteHtml(normalizeCitationHtml(richText.content, numberMap, validIds), notes),
          richText.id,
        );
      }
    }
    const root = getPageRootContainer(page);
    if (root) page.containerConfig = deepClone(root);
  }
  return draftPages;
}

/** 规整被移动/迁移到流式新父级的外层项 */
function normalizeFlowOuterItem(item: ComponentProps, targetRootId: string): void {
  item.parentId = targetRootId;
  item.flowPlacement = 'flow';
  item.margin = {
    top: 0,
    right: item.margin?.right ?? 0,
    bottom: 0,
    left: item.margin?.left ?? 0,
  };
  if (isAutoHeightComponentType(item.type) || item.type === ComponentType.Container) {
    item.height = 0;
  }
  delete item.flowFullBleed;
}

/** 为新建页根容器重置流式测量高度并返回根组件 */
function prepareNewPageRoot(nextPage: ArticlePage, sourceRoot: ContainerProps): ContainerProps {
  const root =
    (nextPage.components.find(
      (item): item is ContainerProps => item.type === ComponentType.Container,
    ) as ContainerProps | undefined) ??
    (createRootContainerForPaper(
      `container_${uuidv4()}`,
      nextPage.paperPreset,
      nextPage.orientation,
      { sourceContainer: sourceRoot },
    ) as ContainerProps);
  root.layoutMode = 'flow';
  root.height = 0;
  root.autoHeight = 0;
  root.width = sourceRoot.width > 0 ? sourceRoot.width : root.width;
  root.minWidth = root.width;
  if (sourceRoot.minHeight > 0) root.minHeight = sourceRoot.minHeight;
  nextPage.components = [root];
  nextPage.containerConfig = deepClone(root);
  return root;
}

/**
 * 「在当前组件后分页」：把目标直接流内子项之后的所有直接流内子项及后代迁移到新页。
 * 局部 absolute 悬浮子项及游离顶层项保留在原页；纯函数不修改入参。
 */
export function paginateAfterComponent(input: {
  page: ArticlePage;
  selectedComponentId: string;
}): EditorActionResult<{
  updatedPage: ArticlePage;
  newPage: ArticlePage;
  movedRootCount: number;
  keptAbsoluteCount: number;
}> {
  const working = deepClone(input.page.components ?? []);
  const root = getPageRootContainer({ components: working });
  const resolution = resolveDirectFlowTarget(input.selectedComponentId, root, working);
  if (!root || !resolution.target) {
    return { ok: false, reason: resolution.reason || '未找到可用于分页的目标子组件' };
  }
  if (!resolution.hasNextFlowSibling) {
    return { ok: false, reason: '当前组件之后没有其他流式子组件，无法在此后分页' };
  }

  const flowChildren = getDirectFlowChildren(root, working);
  const targetIndex = flowChildren.findIndex((item) => item.id === resolution.target?.id);
  const rootsAfter = flowChildren.slice(targetIndex + 1);
  if (rootsAfter.length === 0) {
    return { ok: false, reason: '目标组件之后没有可迁移的流式子项' };
  }

  const keptAbsoluteCount = getLocalAbsoluteChildren(root, working).length;
  const rootsAfterIds = new Set(rootsAfter.map((item) => item.id));
  const idsToMove = getComponentSubtreeIds([...rootsAfterIds], working);

  const nextPageSeed = createArticlePage({
    sourcePage: { ...input.page, containerConfig: root },
    title: input.page.title ? `${input.page.title}（续）` : '',
  });
  const newRoot = prepareNewPageRoot(nextPageSeed, root);

  const movedItems = working.filter((item) => idsToMove.has(item.id));
  for (const item of movedItems) {
    if (rootsAfterIds.has(item.id)) {
      normalizeFlowOuterItem(item, newRoot.id);
    }
  }

  const remaining = working.filter((item) => !idsToMove.has(item.id));
  root.autoHeight = 0;

  const updatedPage = finalizePage(input.page, remaining);
  const newPage = finalizePage(nextPageSeed, [
    newRoot,
    ...movedItems.filter((item) => item.id !== newRoot.id),
  ]);

  return {
    ok: true,
    updatedPage,
    newPage,
    movedRootCount: rootsAfter.length,
    keptAbsoluteCount,
  };
}

export interface FlowChildRectMeasurement {
  id: string;
  top: number;
  bottom: number;
}

/**
 * 「按纸高自动拆分本页」：按 Editor 实测的 DOM 位置将直接流内子项整组分配到多页。
 * 单个高于可用纸高的组件独占一组；未参与流分组的局部悬浮/游离项保留在第 1 页。
 */
export function splitPageByMeasuredGroups(input: {
  page: ArticlePage;
  measurements: FlowChildRectMeasurement[];
  usableHeight: number;
}): EditorActionResult<{
  pages: ArticlePage[];
  oversizedCount: number;
  keptAbsoluteCount: number;
}> {
  const working = deepClone(input.page.components ?? []);
  const root = getPageRootContainer({ components: working });
  if (!root || root.layoutMode !== 'flow') {
    return { ok: false, reason: '仅流式（flow）根容器支持按纸高自动拆分' };
  }

  const flowChildren = getDirectFlowChildren(root, working);
  if (flowChildren.length < 2) {
    return {
      ok: false,
      code: 'too-few',
      reason: '流式直接子组件不足 2 个，无法自动拆分本页',
    };
  }

  const flowIds = new Set(flowChildren.map((item) => item.id));
  const rectById = new Map<string, FlowChildRectMeasurement>();
  for (const m of input.measurements ?? []) {
    if (flowIds.has(m.id) && !rectById.has(m.id) && Number.isFinite(m.top) && Number.isFinite(m.bottom)) {
      rectById.set(m.id, m);
    }
  }

  const orderedMeasurements: FlowChildRectMeasurement[] = [];
  const seenIds = new Set<string>();
  for (const m of input.measurements ?? []) {
    if (flowIds.has(m.id) && !seenIds.has(m.id) && rectById.has(m.id)) {
      orderedMeasurements.push(rectById.get(m.id)!);
      seenIds.add(m.id);
    }
  }
  // 兜底补齐未提供有效 DOM 测量的流内子项，避免组件丢失
  let fallbackCursorY = orderedMeasurements.reduce((max, m) => Math.max(max, m.bottom), 0);
  for (const child of flowChildren) {
    if (seenIds.has(child.id)) continue;
    const h = Math.max(1, getComponentLayoutHeight(child));
    orderedMeasurements.push({ id: child.id, top: fallbackCursorY, bottom: fallbackCursorY + h });
    fallbackCursorY += h;
    seenIds.add(child.id);
  }

  const usableHeight = Math.max(100, input.usableHeight);
  const groups: string[][] = [];
  let currentGroup: string[] = [];
  let groupTop = 0;
  let oversizedCount = 0;

  for (const rect of orderedMeasurements) {
    const itemHeight = Math.max(0, rect.bottom - rect.top);
    if (itemHeight > usableHeight) {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
        currentGroup = [];
      }
      groups.push([rect.id]);
      oversizedCount++;
      continue;
    }
    if (currentGroup.length === 0) {
      currentGroup = [rect.id];
      groupTop = rect.top;
    } else if (rect.bottom - groupTop > usableHeight) {
      groups.push(currentGroup);
      currentGroup = [rect.id];
      groupTop = rect.top;
    } else {
      currentGroup.push(rect.id);
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  if (groups.length <= 1) {
    return {
      ok: false,
      code: 'no-split',
      reason: '当前流式内容未超出纸面可用高度，无需拆分',
    };
  }

  const laterGroupRootIds = groups.slice(1).flat();
  const movingIds = getComponentSubtreeIds(laterGroupRootIds, working);
  const firstRemaining = working.filter((item) => !movingIds.has(item.id));
  const firstRoot = getPageRootContainer({ components: firstRemaining });
  if (firstRoot) firstRoot.autoHeight = 0;
  const firstPage = finalizePage(input.page, firstRemaining);
  const keptAbsoluteCount = getLocalAbsoluteChildren(root, working).length;

  const extraPages: ArticlePage[] = [];
  for (let i = 1; i < groups.length; i++) {
    const groupRootIds = groups[i];
    const groupRootSet = new Set(groupRootIds);
    const idsForGroup = getComponentSubtreeIds(groupRootIds, working);
    const movedItems = working.filter((item) => idsForGroup.has(item.id));
    const title = input.page.title
      ? i === 1
        ? `${input.page.title}（续）`
        : `${input.page.title}（续 ${i}）`
      : '';
    const nextPageSeed = createArticlePage({
      sourcePage: { ...input.page, containerConfig: root },
      title,
    });
    const newRoot = prepareNewPageRoot(nextPageSeed, root);
    for (const item of movedItems) {
      if (groupRootSet.has(item.id)) {
        normalizeFlowOuterItem(item, newRoot.id);
      }
    }
    extraPages.push(
      finalizePage(nextPageSeed, [
        newRoot,
        ...movedItems.filter((item) => item.id !== newRoot.id),
      ]),
    );
  }

  return {
    ok: true,
    pages: [firstPage, ...extraPages],
    oversizedCount,
    keptAbsoluteCount,
  };
}

function ensureTargetRoot(working: ComponentProps[], targetPage: ArticlePage): ContainerProps {
  const existing = getPageRootContainer({ components: working });
  if (existing) return existing;
  const fallback =
    targetPage.containerConfig ??
    (createRootContainerForPaper(
      `container_${uuidv4()}`,
      targetPage.paperPreset ?? PagePaperPreset.A4,
      targetPage.orientation ?? 'portrait',
    ) as ContainerProps);
  const created = deepClone(fallback) as ContainerProps;
  created.id = created.id || `container_${uuidv4()}`;
  delete created.parentId;
  delete created.flowPlacement;
  working.unshift(created);
  return created;
}

/** 将子树放置到目标根容器下，返回调整后的子树数组 */
function placeSubtreeOnTargetRoot(
  subtree: ComponentProps[],
  outerIds: Set<string>,
  targetRoot: ContainerProps,
  targetPage: ArticlePage,
): void {
  if (targetRoot.layoutMode === 'flow') {
    for (const item of subtree) {
      if (outerIds.has(item.id)) {
        normalizeFlowOuterItem(item, targetRoot.id);
      }
    }
    return;
  }

  const outerAnchor = subtree.find((item) => outerIds.has(item.id)) ?? subtree[0];
  const padLeft = targetRoot.padding?.left ?? 0;
  const padTop = targetRoot.padding?.top ?? 0;
  const paper = resolvePaperDimensionsForTarget(targetPage, targetRoot);
  let dx = 0;
  let dy = 0;
  if (outerAnchor) {
    const desiredX = targetRoot.x + padLeft + 24;
    const desiredY = targetRoot.y + padTop + 24;
    const maxX = Math.max(0, paper.width - Math.max(1, outerAnchor.width) - 16);
    const anchorHeight = getComponentLayoutHeight(outerAnchor);
    const maxY = Math.max(0, paper.minHeight - anchorHeight - 16);
    const safeX = Math.max(0, Math.min(desiredX, maxX));
    const safeY = Math.max(0, Math.min(desiredY, maxY));
    dx = safeX - outerAnchor.x;
    dy = safeY - outerAnchor.y;
  }

  for (const item of subtree) {
    item.x = Math.round(item.x + dx);
    item.y = Math.round(item.y + dy);
    if (outerIds.has(item.id)) {
      item.parentId = targetRoot.id;
      item.flowPlacement = 'absolute';
      item.zIndex = targetRoot.zIndex + 1;
      delete item.flowFullBleed;
      delete item.flowSticky;
    }
  }
}

function resolvePaperDimensionsForTarget(
  targetPage: ArticlePage,
  targetRoot: ContainerProps,
): { width: number; minHeight: number } {
  if (targetPage.paperPreset === PagePaperPreset.Custom) {
    return {
      width: targetRoot.width > 0 ? targetRoot.width : 320,
      minHeight: targetRoot.minHeight > 0 ? targetRoot.minHeight : 300,
    };
  }
  return resolvePaperDimensions(
    targetPage.paperPreset ?? PagePaperPreset.A4,
    targetPage.orientation ?? 'portrait',
    { width: targetRoot.width, minHeight: targetRoot.minHeight },
  );
}

function isPageRootItem(component: ComponentProps, page: ArticlePage, root?: ContainerProps): boolean {
  if (root && component.id === root.id) return true;
  if (page.containerConfig && component.id === page.containerConfig.id) return true;
  return false;
}

/** 跨页移动选中子树到目标页（纯函数，不修改入参） */
export function moveComponentSubtreeToPage(input: {
  sourcePage: ArticlePage;
  targetPage: ArticlePage;
  componentId: string;
}): EditorActionResult<{
  sourcePage: ArticlePage;
  targetPage: ArticlePage;
}> {
  if (input.sourcePage.id === input.targetPage.id) {
    return { ok: false, reason: '目标页不能与当前页相同' };
  }
  const sourceWorking = deepClone(input.sourcePage.components ?? []);
  const sourceRoot = getPageRootContainer({ components: sourceWorking });
  const targetWorking = deepClone(input.targetPage.components ?? []);
  const targetRoot = ensureTargetRoot(targetWorking, input.targetPage);

  const movingRoot = sourceWorking.find((item) => item.id === input.componentId);
  if (!movingRoot) {
    return { ok: false, reason: '未在当前页找到该组件（富文本内嵌组件不可跨页移动）' };
  }
  if (isPageRootItem(movingRoot, input.sourcePage, sourceRoot)) {
    return { ok: false, reason: '页面根容器不可跨页移动，请使用页签管理页面' };
  }

  const subtree = collectComponentSubtree(input.componentId, sourceWorking);
  const subtreeIds = new Set(subtree.map((item) => item.id));
  if (subtree.length === 0) {
    return { ok: false, reason: '未收集到可移动的组件子树' };
  }

  const outerIds = new Set<string>();
  for (const item of subtree) {
    if (!item.parentId || !subtreeIds.has(item.parentId)) {
      outerIds.add(item.id);
    }
  }
  if (outerIds.size === 0) outerIds.add(movingRoot.id);

  const nextSourceComponents = sourceWorking.filter((item) => !subtreeIds.has(item.id));
  placeSubtreeOnTargetRoot(subtree, outerIds, targetRoot, input.targetPage);
  const nextTargetComponents = [...targetWorking, ...subtree];

  return {
    ok: true,
    sourcePage: finalizePage(input.sourcePage, nextSourceComponents),
    targetPage: finalizePage(input.targetPage, nextTargetComponents),
  };
}

/** 跨页复制选中子树到目标页（纯函数；重新生成组件/嵌入 ID 与 data-embed-id，保留 data-cite-id） */
export function copyComponentSubtreeToPage(input: {
  sourcePage: ArticlePage;
  targetPage: ArticlePage;
  componentId: string;
}): EditorActionResult<{
  targetPage: ArticlePage;
}> {
  if (input.sourcePage.id === input.targetPage.id) {
    return { ok: false, reason: '复制到其他页时目标页不能与当前页相同' };
  }
  const sourceWorking = deepClone(input.sourcePage.components ?? []);
  const sourceRoot = getPageRootContainer({ components: sourceWorking });
  const targetWorking = deepClone(input.targetPage.components ?? []);
  const targetRoot = ensureTargetRoot(targetWorking, input.targetPage);

  const sourceItem = sourceWorking.find((item) => item.id === input.componentId);
  if (!sourceItem) {
    return { ok: false, reason: '未在当前页找到该组件（富文本内嵌组件不可跨页复制）' };
  }
  if (isPageRootItem(sourceItem, input.sourcePage, sourceRoot)) {
    return { ok: false, reason: '页面根容器请使用页签「复制当前页」功能' };
  }

  const subtree = collectComponentSubtree(input.componentId, sourceWorking);
  const { components: remapped } = remapClonedComponents(subtree, targetRoot.id);
  const outerIds = new Set<string>();
  for (const item of remapped) {
    if (item.parentId === targetRoot.id) outerIds.add(item.id);
  }
  if (outerIds.size === 0 && remapped[0]) outerIds.add(remapped[0].id);

  placeSubtreeOnTargetRoot(remapped, outerIds, targetRoot, input.targetPage);
  const nextTargetComponents = [...targetWorking, ...remapped];

  return {
    ok: true,
    targetPage: finalizePage(input.targetPage, nextTargetComponents),
  };
}

/** 估算页面设置应用后的越界组件数（针对非流内排列组件粗略预估，不修改坐标） */
export function estimatePageOverflowCount(page: ArticlePage | null, paperWidth: number, paperMinHeight: number): number {
  if (!page || !Array.isArray(page.components)) return 0;
  const root = getPageRootContainer(page);
  const rootLeftPad = root?.padding?.left ?? 0;
  const rightBoundary = paperWidth - Math.floor(rootLeftPad / 2);
  let count = 0;
  for (const item of page.components) {
    if (item.id === root?.id) continue;
    if (isFlowPlacedChild(item, page.components)) continue;
    const width = Math.max(0, item.width || 0);
    const height = getComponentLayoutHeight(item);
    if (width <= 0 && height <= 0) continue;
    if (item.x + width > rightBoundary || item.y + height > paperMinHeight) {
      count++;
    }
  }
  return count;
}

/** 供页面设置面板判断是否启用方向切换 */
export function supportsLandscapeOrientation(preset: PagePaperPreset): boolean {
  return preset === PagePaperPreset.A4 || preset === PagePaperPreset.Letter;
}

/** 供跨页卡片展示文档级页眉页脚缺省对象 */
export function clonePageChrome(chrome?: Partial<ArticlePageChrome>): ArticlePageChrome {
  return {
    showHeader: chrome?.showHeader ?? DEFAULT_ARTICLE_PAGE_CHROME.showHeader,
    headerText: chrome?.headerText ?? DEFAULT_ARTICLE_PAGE_CHROME.headerText,
    showFooter: chrome?.showFooter ?? DEFAULT_ARTICLE_PAGE_CHROME.showFooter,
    showPageNumber: chrome?.showPageNumber ?? DEFAULT_ARTICLE_PAGE_CHROME.showPageNumber,
  };
}
