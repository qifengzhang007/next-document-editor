import { v4 as uuidv4 } from 'uuid';
import {
  ComponentType,
  PagePaperPreset,
  createDefaultAccordionProps,
  createDefaultAreaChartProps,
  createDefaultAudioProps,
  createDefaultBarChartProps,
  createDefaultCalloutProps,
  createDefaultCandlestickChartProps,
  createDefaultChatDialogProps,
  createDefaultCodeBlockProps,
  createDefaultComparisonBoardProps,
  createDefaultQuadrantBubbleChartProps,
  createDefaultGanttChartProps,
  createDefaultSankeyChartProps,
  createDefaultConnectionLineProps,
  createDefaultContainerProps,
  createDefaultCoverProps,
  createDefaultEventOpinionGraphProps,
  createDefaultEventStreamProps,
  createDefaultFamilyTreeProps,
  createDefaultGaugeChartProps,
  createDefaultHandDrawnRelationGraphProps,
  createDefaultHorizontalHierarchyProps,
  createDefaultIconAggregationProps,
  createDefaultImageGalleryProps,
  createDefaultImageProps,
  createDefaultLineChartProps,
  createDefaultMapRelationGraphProps,
  createDefaultMatrixChartProps,
  createDefaultMindMapProps,
  createDefaultOrgRelationGraphProps,
  createDefaultPersonMultiRelationProps,
  createDefaultPersonRelationGraphProps,
  createDefaultPictorialBarChartProps,
  createDefaultPieChartProps,
  createDefaultProfileCardProps,
  createDefaultProfileGroupGraphProps,
  createDefaultQRCodeProps,
  createDefaultQuoteCardProps,
  createDefaultRadarChartProps,
  createDefaultRichTextProps,
  createDefaultSectionHeadingProps,
  createDefaultSocialPostCardProps,
  createDefaultNoteListProps,
  createDefaultSourceListProps,
  createDefaultStatGridProps,
  createDefaultTableProps,
  createDefaultTextProps,
  createDefaultTimelineProps,
  createDefaultTocProps,
  createDefaultTreemapChartProps,
  createDefaultTreeRelationProps,
  createDefaultVideoProps,
} from '../types/article';
import type {
  ArticlePage,
  BoxSpacing,
  ComparisonBoardProps,
  ComponentProps,
  ContainerProps,
  PageOrientation,
  RichTextProps,
} from '../types/article';
import { getComponentLayoutHeight, getContainerEffectiveHeight, getTopLevelComponents } from './layout';

/** 纸张预设展示与默认尺寸信息 */
export interface PagePaperPresetInfo {
  label: string;
  width: number;
  height: number;
  terminal?: 'pc' | 'mobile';
}

/** 自定义纸张尺寸约束（正文默认 320–2000 × 300–3000，封面图允许更紧凑尺寸） */
export interface PaperDimensionLimits {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
}

export const DEFAULT_PAPER_LIMITS: PaperDimensionLimits = {
  minWidth: 320,
  maxWidth: 2000,
  minHeight: 300,
  maxHeight: 3000,
};

export const COVER_DEFAULT_WIDTH = 320;
export const COVER_DEFAULT_HEIGHT = 540;
export const COVER_PAPER_LIMITS: PaperDimensionLimits = {
  minWidth: 100,
  maxWidth: 2000,
  minHeight: 100,
  maxHeight: 3000,
};

/**
 * 纸张预设信息表（label/默认宽高/终端类型）。
 * custom 无固定尺寸，其 width/height 仅为默认值（1125×2000），实际尺寸由 resolvePaperDimensions 计算并 clamp。
 */
export const PAGE_PAPER_PRESETS: Record<PagePaperPreset, PagePaperPresetInfo> = {
  a4: { label: 'A4', width: 794, height: 1123, terminal: 'pc' },
  letter: { label: 'Letter', width: 816, height: 1056, terminal: 'pc' },
  slide16x9: { label: 'PPT 16:9', width: 1280, height: 720, terminal: 'pc' },
  slide4x3: { label: 'PPT 4:3', width: 1024, height: 768, terminal: 'pc' },
  mobile: { label: '移动端', width: 370, height: 844, terminal: 'mobile' },
  custom: { label: '自定义', width: 1125, height: 2000, terminal: 'pc' },
};

/** 纸张预设下拉选项（有序） */
export const PAGE_PAPER_PRESET_OPTIONS: { value: PagePaperPreset; label: string }[] = [
  { value: PagePaperPreset.A4, label: PAGE_PAPER_PRESETS.a4.label },
  { value: PagePaperPreset.Letter, label: PAGE_PAPER_PRESETS.letter.label },
  { value: PagePaperPreset.Slide16x9, label: PAGE_PAPER_PRESETS.slide16x9.label },
  { value: PagePaperPreset.Slide4x3, label: PAGE_PAPER_PRESETS.slide4x3.label },
  { value: PagePaperPreset.Mobile, label: PAGE_PAPER_PRESETS.mobile.label },
  { value: PagePaperPreset.Custom, label: PAGE_PAPER_PRESETS.custom.label },
];

function deepClone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

/** 解析纸张尺寸：custom 读取传入宽高并 clamp；A4/Letter 横向交换宽高；其余固定返回预设值 */
export function resolvePaperDimensions(
  preset: PagePaperPreset,
  orientation?: PageOrientation,
  custom?: { width?: number; minHeight?: number },
  limits: PaperDimensionLimits = DEFAULT_PAPER_LIMITS,
): { width: number; minHeight: number } {
  if (preset === PagePaperPreset.Custom || !PAGE_PAPER_PRESETS[preset]) {
    return {
      width: clampNumber(custom?.width, limits.minWidth, limits.maxWidth, PAGE_PAPER_PRESETS.custom.width),
      minHeight: clampNumber(
        custom?.minHeight,
        limits.minHeight,
        limits.maxHeight,
        PAGE_PAPER_PRESETS.custom.height,
      ),
    };
  }

  const fixed = PAGE_PAPER_PRESETS[preset];
  if (
    (preset === PagePaperPreset.A4 || preset === PagePaperPreset.Letter) &&
    orientation === 'landscape'
  ) {
    return { width: fixed.height, minHeight: fixed.width };
  }
  return { width: fixed.width, minHeight: fixed.height };
}

function defaultPaddingForPreset(preset: PagePaperPreset): BoxSpacing {
  if (preset === PagePaperPreset.Mobile) {
    return { top: 36, right: 36, bottom: 36, left: 36 };
  }
  if (preset === PagePaperPreset.Slide16x9 || preset === PagePaperPreset.Slide4x3) {
    return { top: 48, right: 48, bottom: 48, left: 48 };
  }
  return { top: 56, right: 56, bottom: 56, left: 56 };
}

/**
 * 按纸张预设创建独立根容器。
 * 默认 flow、height=0、flowGap=22；传入 sourceContainer 时继承主题、背景、padding 等视觉配置，
 * 同时覆盖为新纸张的 width / minWidth / minHeight 与 flow 布局参数。
 */
export function createRootContainerForPaper(
  id: string,
  preset: PagePaperPreset,
  orientation: PageOrientation = 'portrait',
  options?: {
    width?: number;
    minHeight?: number;
    sourceContainer?: ContainerProps;
    limits?: PaperDimensionLimits;
  },
): ContainerProps {
  const source = options?.sourceContainer;
  const dims = resolvePaperDimensions(
    preset,
    orientation,
    {
      width:
        options?.width ??
        (preset === PagePaperPreset.Custom
          ? (source?.width ??
            (options?.limits === COVER_PAPER_LIMITS ? COVER_DEFAULT_WIDTH : undefined))
          : undefined),
      minHeight:
        options?.minHeight ??
        (preset === PagePaperPreset.Custom
          ? (source?.minHeight ??
            (options?.limits === COVER_PAPER_LIMITS ? COVER_DEFAULT_HEIGHT : undefined))
          : undefined),
    },
    options?.limits,
  );

  const root = createDefaultContainerProps(id);
  const defaultPadding = defaultPaddingForPreset(preset);

  root.name = '页面容器';
  root.x = 0;
  root.y = 0;
  root.width = dims.width;
  root.minWidth = dims.width;
  root.minHeight = dims.minHeight;
  root.height = 0;
  root.autoHeight = 0;
  root.terminal = preset === PagePaperPreset.Mobile ? 'mobile' : 'pc';
  root.pcRatio = 'custom';
  root.layoutMode = 'flow';
  root.flowDirection = 'vertical';
  root.flowGap = 22;
  root.flowStackOnNarrow = true;
  root.padding = { ...defaultPadding };

  if (source) {
    if (source.padding) {
      root.padding = {
        top: source.padding.top ?? defaultPadding.top,
        right: source.padding.right ?? defaultPadding.right,
        bottom: source.padding.bottom ?? defaultPadding.bottom,
        left: source.padding.left ?? defaultPadding.left,
      };
    }
    if (source.theme) root.theme = deepClone(source.theme);
    if (typeof source.backgroundColor === 'string') root.backgroundColor = source.backgroundColor;
    if (typeof source.backgroundImage === 'string') root.backgroundImage = source.backgroundImage;
    if (source.backgroundImageMode) root.backgroundImageMode = source.backgroundImageMode;
    if (typeof source.borderColor === 'string') root.borderColor = source.borderColor;
    if (typeof source.borderWidth === 'number') root.borderWidth = source.borderWidth;
    if (typeof source.borderStyle === 'string') root.borderStyle = source.borderStyle;
    if (typeof source.boxBorderRadius === 'number') root.boxBorderRadius = source.boxBorderRadius;
    if (typeof source.boxShadow === 'string') root.boxShadow = source.boxShadow;
    if (typeof source.flowGap === 'number' && Number.isFinite(source.flowGap) && source.flowGap >= 0) {
      root.flowGap = source.flowGap;
    }
  }

  // 再次锁定纸张几何与流式根容器关键字段，防止视觉继承覆盖
  root.width = dims.width;
  root.minWidth = dims.width;
  root.minHeight = dims.minHeight;
  root.height = 0;
  root.layoutMode = 'flow';
  root.terminal = preset === PagePaperPreset.Mobile ? 'mobile' : 'pc';
  delete root.parentId;
  delete root.flowPlacement;

  return root;
}

function findPageRootContainer(
  components: ComponentProps[] | undefined,
  containerConfig?: ContainerProps,
): ContainerProps | undefined {
  if (Array.isArray(components)) {
    const root = getTopLevelComponents(components).find(
      (item) => item.type === ComponentType.Container,
    );
    if (root) return root as ContainerProps;
  }
  return containerConfig;
}

/** 创建完整页面（独立 page id 与根容器 id） */
export function createArticlePage(options?: {
  title?: string;
  paperPreset?: PagePaperPreset;
  orientation?: PageOrientation;
  sourcePage?: ArticlePage;
  width?: number;
  minHeight?: number;
  limits?: PaperDimensionLimits;
}): ArticlePage {
  const sourcePage = options?.sourcePage;
  const paperPreset = options?.paperPreset ?? sourcePage?.paperPreset ?? PagePaperPreset.A4;
  const orientation = options?.orientation ?? sourcePage?.orientation ?? 'portrait';
  const rootId = `container_${uuidv4()}`;
  const sourceContainer = sourcePage
    ? (sourcePage.containerConfig ?? findPageRootContainer(sourcePage.components))
    : undefined;

  const root = createRootContainerForPaper(rootId, paperPreset, orientation, {
    width: options?.width,
    minHeight: options?.minHeight,
    sourceContainer,
    limits: options?.limits,
  });

  return {
    id: `page_${uuidv4()}`,
    title: options?.title ?? '',
    paperPreset,
    orientation,
    containerConfig: deepClone(root),
    components: [root],
  };
}

/** 创建独立封面图编辑区：默认 320×540 竖屏、紧凑留白，组件结构与普通页面一致 */
export function createCoverPage(sourceContainer?: ContainerProps): ArticlePage {
  const page = createArticlePage({
    title: '封面图',
    paperPreset: PagePaperPreset.Custom,
    orientation: 'portrait',
    width: COVER_DEFAULT_WIDTH,
    minHeight: COVER_DEFAULT_HEIGHT,
    limits: COVER_PAPER_LIMITS,
  });
  const root = page.components[0] as ContainerProps;
  root.name = '封面图容器';
  root.terminal = 'pc';
  root.pcRatio = 'custom';
  root.padding = { top: 12, right: 12, bottom: 12, left: 12 };
  root.flowGap = 12;
  root.flowStackOnNarrow = true;
  if (sourceContainer?.theme) {
    root.theme = deepClone(sourceContainer.theme);
  }
  page.containerConfig = deepClone(root);
  return page;
}

/** 从既有根容器推断纸张预设（不强制把旧 absolute 海报改成 16:9） */
export function inferPagePaperPreset(
  root: ContainerProps | undefined,
  fallbackWidth?: number,
  fallbackMinHeight?: number,
): PagePaperPreset {
  if (root?.terminal === 'mobile') {
    return PagePaperPreset.Mobile;
  }

  const width = root && root.width > 0 ? root.width : (fallbackWidth ?? 0);
  const minHeight =
    root && root.minHeight > 0
      ? root.minHeight
      : root && root.height > 0
        ? root.height
        : (fallbackMinHeight ?? 0);

  const tolerance = 20;
  const sizeCandidates: { preset: PagePaperPreset; width: number; height: number }[] = [
    { preset: PagePaperPreset.A4, width: PAGE_PAPER_PRESETS.a4.width, height: PAGE_PAPER_PRESETS.a4.height },
    { preset: PagePaperPreset.Letter, width: PAGE_PAPER_PRESETS.letter.width, height: PAGE_PAPER_PRESETS.letter.height },
    { preset: PagePaperPreset.Slide16x9, width: PAGE_PAPER_PRESETS.slide16x9.width, height: PAGE_PAPER_PRESETS.slide16x9.height },
    { preset: PagePaperPreset.Slide4x3, width: PAGE_PAPER_PRESETS.slide4x3.width, height: PAGE_PAPER_PRESETS.slide4x3.height },
  ];

  for (const candidate of sizeCandidates) {
    if (
      width > 0 &&
      minHeight > 0 &&
      Math.abs(width - candidate.width) <= tolerance &&
      Math.abs(minHeight - candidate.height) <= tolerance
    ) {
      return candidate.preset;
    }
  }

  if (root && root.layoutMode === 'absolute') {
    return PagePaperPreset.Custom;
  }

  if (width >= 700 && width <= 820) {
    return PagePaperPreset.A4;
  }

  return PagePaperPreset.Custom;
}

/** 按页序拼接各页组件数组（每页数组本身已包含嵌套后代，直接 concat 不重复递归） */
export function flattenPageComponents(pages: ArticlePage[]): ComponentProps[] {
  return (pages ?? []).flatMap((page) => (Array.isArray(page.components) ? page.components : []));
}

/** 预览页宽度口径（沿用原 ArticlePreview 规则：mobile 320–370 收敛，优先真实根容器） */
export function getPagePreviewWidth(
  page: ArticlePage,
  limits?: PaperDimensionLimits,
): number {
  const components = Array.isArray(page?.components) ? page.components : [];
  const containerConfig = page?.containerConfig;
  const topLevel = getTopLevelComponents(components);
  const root = topLevel.find((item) => item.type === ComponentType.Container) as
    | ContainerProps
    | undefined;

  if (root) {
    if (root.terminal === 'mobile') {
      const baseWidth = root.width >= 320 && root.width <= 370 ? root.width : 370;
      const minW = root.minWidth >= 320 && root.minWidth <= 370 ? root.minWidth : 320;
      return Math.min(Math.max(baseWidth, minW), 370);
    }
    return Math.max(root.width, root.minWidth);
  }

  if (containerConfig?.terminal === 'mobile' || page?.paperPreset === PagePaperPreset.Mobile) {
    return 370;
  }

  let maxRight = 0;
  for (const item of topLevel) {
    const marginLeft = item.margin?.left ?? 0;
    const marginRight = item.margin?.right ?? 0;
    const right = item.x + marginLeft + item.width + marginRight;
    if (right > maxRight) maxRight = right;
  }

  const paper = resolvePaperDimensions(
    page.paperPreset,
    page.orientation,
    {
      width: containerConfig?.width,
      minHeight: containerConfig?.minHeight,
    },
    limits,
  );
  const fallbackMinWidth =
    containerConfig && containerConfig.minWidth > 0
      ? containerConfig.minWidth
      : paper.width;
  return Math.max(maxRight, fallbackMinWidth);
}

/** 预览页最小高度口径：flow 取纸张 minHeight（内容更高自然加高）；absolute 取纸面/根容器/内容最低点最大值 */
export function getPageContentMinHeight(
  page: ArticlePage,
  limits?: PaperDimensionLimits,
): number {
  const components = Array.isArray(page?.components) ? page.components : [];
  const containerConfig = page?.containerConfig;
  const topLevel = getTopLevelComponents(components);
  const root = topLevel.find((item) => item.type === ComponentType.Container) as
    | ContainerProps
    | undefined;

  const paper = resolvePaperDimensions(
    page.paperPreset,
    page.orientation,
    {
      width: root?.width ?? containerConfig?.width,
      minHeight: root?.minHeight ?? containerConfig?.minHeight,
    },
    limits,
  );
  const paperMinHeight = paper.minHeight > 0 ? paper.minHeight : 600;

  const layoutMode = root?.layoutMode ?? containerConfig?.layoutMode ?? 'flow';
  if (layoutMode === 'flow') {
    return paperMinHeight;
  }

  const rootEffectiveHeight = root ? getContainerEffectiveHeight(root) : 0;
  let maxBottom = 0;
  for (const item of topLevel) {
    const bottom = item.y + getComponentLayoutHeight(item);
    if (bottom > maxBottom) maxBottom = bottom;
  }

  return Math.max(paperMinHeight, rootEffectiveHeight, maxBottom > 0 ? maxBottom + 40 : 0);
}

/** 重写富文本 HTML 中的 data-embed-id 锚点引用（不影响 data-cite-id 与其它属性） */
export function remapRichTextEmbedIds(
  html: string,
  idMap: Record<string, string>,
): string {
  if (!html || typeof html !== 'string') return html ?? '';
  return html.replace(
    /(data-embed-id\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi,
    (
      match: string,
      prefix: string,
      doubleQuoted: string | undefined,
      singleQuoted: string | undefined,
      unquoted: string | undefined,
    ) => {
      const oldId = doubleQuoted ?? singleQuoted ?? unquoted ?? '';
      const nextId = idMap[oldId];
      if (!nextId) return match;
      if (doubleQuoted !== undefined) return `${prefix}"${nextId}"`;
      if (singleQuoted !== undefined) return `${prefix}'${nextId}'`;
      return `${prefix}${nextId}`;
    },
  );
}

function getNestedEmbedArrays(component: ComponentProps): ComponentProps[][] {
  const result: ComponentProps[][] = [];
  if (!component) return result;
  if (component.type === ComponentType.RichText) {
    const embeds = (component as RichTextProps).embeds;
    if (Array.isArray(embeds)) result.push(embeds);
  } else if (component.type === ComponentType.ComparisonBoard) {
    const board = component as ComparisonBoardProps;
    for (const section of board.sections ?? []) {
      for (const row of section?.rows ?? []) {
        if (!row || !row.cells) continue;
        for (const cell of Object.values(row.cells)) {
          if (cell && Array.isArray(cell.embeds)) result.push(cell.embeds);
        }
      }
    }
  }
  return result;
}

function collectComponentAndEmbedIds(
  component: ComponentProps,
  idMap: Record<string, string>,
): void {
  if (typeof component.id === 'string' && component.id) {
    if (!idMap[component.id]) {
      idMap[component.id] = `${component.type}_${uuidv4()}`;
    }
  }
  for (const embeds of getNestedEmbedArrays(component)) {
    for (const embed of embeds) {
      if (!embed || typeof embed.id !== 'string' || !embed.id) continue;
      if (!idMap[embed.id]) {
        idMap[embed.id] = `${embed.type}_${uuidv4()}`;
      }
      collectComponentAndEmbedIds(embed, idMap);
    }
  }
}

function remapSingleComponentTree(
  component: ComponentProps,
  isListItem: boolean,
  listIds: Set<string>,
  idMap: Record<string, string>,
  newParentForRoots?: string,
): void {
  const oldId = component.id;
  if (idMap[oldId]) {
    component.id = idMap[oldId];
  }

  if (component.parentId && listIds.has(component.parentId) && idMap[component.parentId]) {
    component.parentId = idMap[component.parentId];
  } else if (isListItem && newParentForRoots) {
    component.parentId = newParentForRoots;
  } else {
    delete component.parentId;
  }

  if (component.type === ComponentType.RichText) {
    const richText = component as RichTextProps;
    if (typeof richText.content === 'string') {
      richText.content = remapRichTextEmbedIds(richText.content, idMap);
    }
  }

  for (const embeds of getNestedEmbedArrays(component)) {
    for (const embed of embeds) {
      if (!embed) continue;
      remapSingleComponentTree(embed, false, listIds, idMap);
    }
  }
}

/**
 * 为一组深拷贝子树重新生成组件与富文本嵌入组件 ID，重映射内部 parentId 与 data-embed-id。
 * - 保留 SourceItem.id / data-cite-id 不变；
 * - 传入 newParentForRoots 时，原顶层根项（parentId 为空或不在子树内）的 parentId 改为它；
 * - 未传 newParentForRoots 时，子树外部 parentId 清空为顶层归属。
 */
export function remapClonedComponents(
  clonedComponents: ComponentProps[],
  newParentForRoots?: string,
): { components: ComponentProps[]; idMap: Record<string, string> } {
  const working = deepClone(Array.isArray(clonedComponents) ? clonedComponents : []);
  const listIds = new Set<string>();
  const idMap: Record<string, string> = {};

  for (const component of working) {
    if (component && typeof component.id === 'string') {
      listIds.add(component.id);
    }
  }
  for (const component of working) {
    if (component) {
      collectComponentAndEmbedIds(component, idMap);
    }
  }

  const mapped: ComponentProps[] = [];
  for (const component of working) {
    if (!component) continue;
    remapSingleComponentTree(component, true, listIds, idMap, newParentForRoots);
    mapped.push(component);
  }

  return { components: mapped, idMap };
}

/** 深拷贝页面并重新生成页 ID、根容器 ID、全部组件/嵌入组件 ID 与 data-embed-id */
export function clonePageWithNewIds(page: ArticlePage, titleSuffix?: string): ArticlePage {
  const cloned = deepClone(page);
  const originalComponents = Array.isArray(cloned.components) ? cloned.components : [];
  const oldRoot = findPageRootContainer(originalComponents, cloned.containerConfig);
  const oldRootId =
    oldRoot && originalComponents.some((item) => item.id === oldRoot.id) ? oldRoot.id : undefined;

  const { components: nextComponents, idMap } = remapClonedComponents(originalComponents);

  let nextContainerConfig: ContainerProps;
  if (oldRootId && idMap[oldRootId]) {
    const nextRoot = nextComponents.find((item) => item.id === idMap[oldRootId]);
    nextContainerConfig = nextRoot
      ? (deepClone(nextRoot) as ContainerProps)
      : deepClone(cloned.containerConfig);
  } else {
    const fallbackRoot = findPageRootContainer(nextComponents);
    nextContainerConfig = fallbackRoot
      ? (deepClone(fallbackRoot) as ContainerProps)
      : deepClone(cloned.containerConfig);
  }

  return {
    ...cloned,
    id: `page_${uuidv4()}`,
    title: `${page.title ?? ''}${titleSuffix ?? ''}`,
    paperPreset: page.paperPreset ?? PagePaperPreset.Custom,
    orientation: page.orientation ?? 'portrait',
    containerConfig: nextContainerConfig,
    components: nextComponents,
  };
}

function buildChildrenIndex(pageComponents: ComponentProps[]): {
  byId: Map<string, ComponentProps>;
  childrenByParent: Map<string, string[]>;
} {
  const byId = new Map<string, ComponentProps>();
  for (const item of pageComponents ?? []) {
    if (item && typeof item.id === 'string' && item.id) {
      byId.set(item.id, item);
    }
  }

  const childrenByParent = new Map<string, string[]>();
  for (const item of pageComponents ?? []) {
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    const parentId = item.parentId;
    if (!parentId || parentId === item.id) continue;
    const parent = byId.get(parentId);
    if (!parent || parent.type !== ComponentType.Container) continue;
    const list = childrenByParent.get(parentId);
    if (list) {
      list.push(item.id);
    } else {
      childrenByParent.set(parentId, [item.id]);
    }
  }

  return { byId, childrenByParent };
}

/** 收集一组根组件及其全部 parentId 后代 ID（过滤无效父链并防环） */
export function getComponentSubtreeIds(
  rootIds: string[],
  pageComponents: ComponentProps[],
): Set<string> {
  const { byId, childrenByParent } = buildChildrenIndex(pageComponents);
  const result = new Set<string>();
  const queue: string[] = [];

  for (const id of rootIds ?? []) {
    if (id && byId.has(id) && !result.has(id)) {
      result.add(id);
      queue.push(id);
    }
  }

  let cursor = 0;
  while (cursor < queue.length) {
    const currentId = queue[cursor++];
    const children = childrenByParent.get(currentId);
    if (!children) continue;
    for (const childId of children) {
      if (!result.has(childId)) {
        result.add(childId);
        queue.push(childId);
      }
    }
  }

  return result;
}

/** 按原数组顺序返回某组件及其全部 parentId 后代（不含 RichText.embeds 内嵌项） */
export function collectComponentSubtree(
  rootId: string,
  components: ComponentProps[],
): ComponentProps[] {
  const ids = getComponentSubtreeIds([rootId], components);
  return (components ?? []).filter((item) => ids.has(item.id));
}

/** 全部组件类型的默认属性工厂映射 */
const componentDefaultFactories: Record<ComponentType, (id: string) => ComponentProps> = {
  [ComponentType.Container]: createDefaultContainerProps,
  [ComponentType.Text]: createDefaultTextProps,
  [ComponentType.Image]: createDefaultImageProps,
  [ComponentType.Video]: createDefaultVideoProps,
  [ComponentType.Timeline]: createDefaultTimelineProps,
  [ComponentType.ConnectionLine]: createDefaultConnectionLineProps,
  [ComponentType.QRCode]: createDefaultQRCodeProps,
  [ComponentType.IconAggregation]: createDefaultIconAggregationProps,
  [ComponentType.RichText]: createDefaultRichTextProps,
  [ComponentType.Table]: createDefaultTableProps,
  [ComponentType.PersonRelationGraph]: createDefaultPersonRelationGraphProps,
  [ComponentType.PersonMultiRelation]: createDefaultPersonMultiRelationProps,
  [ComponentType.OrgRelationGraph]: createDefaultOrgRelationGraphProps,
  [ComponentType.HorizontalHierarchy]: createDefaultHorizontalHierarchyProps,
  [ComponentType.TreeRelation]: createDefaultTreeRelationProps,
  [ComponentType.HandDrawnRelationGraph]: createDefaultHandDrawnRelationGraphProps,
  [ComponentType.FamilyTree]: createDefaultFamilyTreeProps,
  [ComponentType.ProfileGroupGraph]: createDefaultProfileGroupGraphProps,
  [ComponentType.MindMap]: createDefaultMindMapProps,
  [ComponentType.EventStream]: createDefaultEventStreamProps,
  [ComponentType.ComparisonBoard]: createDefaultComparisonBoardProps,
  [ComponentType.SocialPostCard]: createDefaultSocialPostCardProps,
  [ComponentType.ChatDialog]: createDefaultChatDialogProps,
  [ComponentType.EventOpinionGraph]: createDefaultEventOpinionGraphProps,
  [ComponentType.MapRelationGraph]: createDefaultMapRelationGraphProps,
  [ComponentType.ProfileCard]: createDefaultProfileCardProps,
  [ComponentType.SectionHeading]: createDefaultSectionHeadingProps,
  [ComponentType.Toc]: createDefaultTocProps,
  [ComponentType.SourceList]: createDefaultSourceListProps,
  [ComponentType.NoteList]: createDefaultNoteListProps,
  [ComponentType.StatGrid]: createDefaultStatGridProps,
  [ComponentType.QuoteCard]: createDefaultQuoteCardProps,
  [ComponentType.LineChart]: createDefaultLineChartProps,
  [ComponentType.BarChart]: createDefaultBarChartProps,
  [ComponentType.AreaChart]: createDefaultAreaChartProps,
  [ComponentType.CandlestickChart]: createDefaultCandlestickChartProps,
  [ComponentType.TreemapChart]: createDefaultTreemapChartProps,
  [ComponentType.PieChart]: createDefaultPieChartProps,
  [ComponentType.RadarChart]: createDefaultRadarChartProps,
  [ComponentType.GaugeChart]: createDefaultGaugeChartProps,
  [ComponentType.MatrixChart]: createDefaultMatrixChartProps,
  [ComponentType.PictorialBarChart]: createDefaultPictorialBarChartProps,
  [ComponentType.QuadrantBubbleChart]: createDefaultQuadrantBubbleChartProps,
  [ComponentType.GanttChart]: createDefaultGanttChartProps,
  [ComponentType.SankeyChart]: createDefaultSankeyChartProps,
  [ComponentType.CodeBlock]: createDefaultCodeBlockProps,
  [ComponentType.Callout]: createDefaultCalloutProps,
  [ComponentType.Accordion]: createDefaultAccordionProps,
  [ComponentType.ImageGallery]: createDefaultImageGalleryProps,
  [ComponentType.Audio]: createDefaultAudioProps,
  [ComponentType.Cover]: createDefaultCoverProps,
};

/** 按组件类型创建完整默认属性 */
export function createDefaultPropsForComponentType(
  type: ComponentType,
  id: string,
): ComponentProps {
  const factory = componentDefaultFactories[type] ?? createDefaultContainerProps;
  return factory(id);
}

export { DEFAULT_ARTICLE_PAGE_CHROME } from '../types/article';
