import {
  CHART_COMPONENT_TYPES,
  ComponentType,
  PagePaperPreset,
  RELATION_GRAPH_TYPES,
} from '../types/article';
import type {
  AccordionProps,
  ArticlePage,
  ArticlePageChrome,
  CalloutProps,
  ChatDialogProps,
  CodeBlockProps,
  ComparisonBoardProps,
  ComponentProps,
  ContainerProps,
  EventStreamProps,
  IconAggregationProps,
  ImageGalleryProps,
  ImageProps,
  NoteListProps,
  ProfileCardProps,
  QRCodeProps,
  QuoteCardProps,
  RichTextProps,
  SectionHeadingProps,
  SocialPostCardProps,
  SourceListProps,
  StatGridProps,
  TableProps,
  TextProps,
  TimelineProps,
  TocProps,
} from '../types/article';
import {
  createArticlePage,
  getComponentSubtreeIds,
  getPagePreviewWidth,
  PAGE_PAPER_PRESETS,
  resolvePaperDimensions,
} from './articlePages';
import {
  getDirectFlowChildren,
  getLocalAbsoluteChildren,
  getPageRootContainer,
} from './editorPagination';
import { isAutoHeightComponentType } from './layout';

/** 按纸高自动分页选项 */
export interface PaperPaginationOptions {
  chrome?: ArticlePageChrome;
}

/** 按纸高自动分页结果（splitSourcePages 表示发生拆分的原始源页个数，而非新增页数） */
export interface PaperPaginationResult {
  pages: ArticlePage[];
  originalPageCount: number;
  pageCount: number;
  /** 发生拆分的原始源页个数（页数计数） */
  splitSourcePages: number;
  /** 累计超大独占组件个数 */
  oversizedCount: number;
  /** 拆分页中保留在原第 1 页的局部悬浮直接子项个数累计 */
  keptAbsoluteCount: number;
  warnings: string[];
}

function deepClone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function finiteNonNegative(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback;
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function getPadding(comp: ComponentProps): { top: number; right: number; bottom: number; left: number } {
  return {
    top: finiteNonNegative(comp.padding?.top),
    right: finiteNonNegative(comp.padding?.right),
    bottom: finiteNonNegative(comp.padding?.bottom),
    left: finiteNonNegative(comp.padding?.left),
  };
}

/** 估算文本视觉宽度单位：CJK 与全角标点计 1，ASCII/半角计 0.55 */
function visualUnitsOf(text: string): number {
  if (!text) return 0;
  let units = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const isWide =
      cp > 0x2e80 ||
      (cp >= 0x3000 && cp <= 0x303f) ||
      (cp >= 0xff00 && cp <= 0xffef) ||
      cp === 0x2014 ||
      cp === 0x2026 ||
      (cp >= 0x2018 && cp <= 0x201d);
    units += isWide ? 1 : 0.55;
  }
  return units;
}

/** 按视觉单位估算折行数（每段 \n 至少 1 行） */
function estimateLineCount(text: string, availableWidth: number, fontSize: number): number {
  const fs = positiveNumber(fontSize, 16);
  const avail = Math.max(40, Number.isFinite(availableWidth) ? availableWidth : 40);
  const charsPerLine = Math.max(8, Math.floor(avail / fs));
  const paragraphs = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  let lines = 0;
  for (const paragraph of paragraphs) {
    lines += Math.max(1, Math.ceil(visualUnitsOf(paragraph) / charsPerLine));
  }
  return Math.max(1, lines);
}

/** 估算纯文本块高度（fontSize * lineHeight * 行数，不含组件 padding） */
function estimatePlainTextHeight(
  text: string,
  availableWidth: number,
  fontSize: number,
  lineHeight: number,
): number {
  const fs = positiveNumber(fontSize, 16);
  const lh = positiveNumber(lineHeight, 1.6);
  return estimateLineCount(text, availableWidth, fs) * fs * lh;
}

function stripHtmlTagsAndDecode(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&amp;/gi, '&');
}

/**
 * 纯字符串解析富文本 HTML 估算内容高度（不使用 DOMParser / DOM）：
 * 按 p/div/h2/h3/h4/li/blockquote 分块估行高与块间距，<img> 每张 +220px；不含外层组件 padding。
 */
function estimateHtmlHeight(html: string, width: number): number {
  if (typeof html !== 'string' || !html) return 0;
  const cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const imgCount = (cleaned.match(/<img\b/gi) ?? []).length;
  const blockRe = /<(p|div|h2|h3|h4|li|blockquote)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  let blocksHeight = 0;
  let matchedBlocks = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRe.exec(cleaned)) !== null) {
    matchedBlocks++;
    const tag = (match[1] || '').toLowerCase();
    const attrs = match[2] || '';
    const innerHtml = match[3] || '';

    let fontSize = 16;
    let lineHeight = 1.6;
    let blockGap = 16;
    if (tag === 'h2') {
      fontSize = 22;
      lineHeight = 1.4;
      blockGap = 20;
    } else if (tag === 'h3') {
      fontSize = 19;
      lineHeight = 1.4;
      blockGap = 18;
    } else if (tag === 'h4') {
      fontSize = 17;
      lineHeight = 1.4;
      blockGap = 12;
    }

    const styleMatch = /style\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    const style = styleMatch ? styleMatch[1] ?? styleMatch[2] ?? '' : '';
    const fsMatch = /font-size\s*:\s*(\d+(?:\.\d+)?)\s*px/i.exec(style);
    if (fsMatch) {
      fontSize = positiveNumber(Number(fsMatch[1]), fontSize);
    }
    const lhMatch = /line-height\s*:\s*(\d+(?:\.\d+)?)\s*(px)?/i.exec(style);
    if (lhMatch) {
      const rawLh = Number(lhMatch[1]);
      if (Number.isFinite(rawLh) && rawLh > 0) {
        lineHeight = lhMatch[2] || rawLh > 5 ? rawLh / fontSize : rawLh;
        if (lineHeight <= 0.4 || lineHeight > 8) lineHeight = 1.6;
      }
    }

    const plain = stripHtmlTagsAndDecode(innerHtml);
    blocksHeight += estimatePlainTextHeight(plain, width, fontSize, lineHeight) + blockGap;
  }

  if (matchedBlocks === 0) {
    const plainAll = stripHtmlTagsAndDecode(cleaned).trim();
    if (plainAll) {
      blocksHeight += estimatePlainTextHeight(plainAll, width, 16, 1.6) + 16;
    }
  }

  return blocksHeight + imgCount * 220;
}

function estimateContainerInnerHeight(
  comp: ContainerProps,
  contentWidth: number,
  padV: number,
  padL: number,
  padR: number,
  allPageComponents: ComponentProps[],
  visited: Set<string>,
): number {
  if (comp.layoutMode !== 'flow') {
    // 绝对定位容器外壳高度为 height/minHeight（box-sizing: border-box，内含 padding）
    return Math.max(1, comp.height > 0 ? comp.height : positiveNumber(comp.minHeight, 200));
  }

  const innerWidth = Math.max(60, contentWidth - padL - padR);
  // 仅累加流内直接子项（排除 flowPlacement === 'absolute' 的局部悬浮子项与游离节点）
  const flowKids = getDirectFlowChildren(comp, allPageComponents);
  const gap = typeof comp.flowGap === 'number' && Number.isFinite(comp.flowGap) ? comp.flowGap : 22;

  if (comp.flowDirection === 'horizontal') {
    // 横向 flow 子容器：高度取各直接流内子项估算高的最大值（0 个子项保底 0）
    let maxChildH = 0;
    for (const child of flowKids) {
      const childH = estimateInner(child, innerWidth, allPageComponents, visited);
      if (childH > maxChildH) maxChildH = childH;
    }
    return Math.max(1, maxChildH + padV);
  }

  // 纵向 flow 子容器：直接流内子项估算高求和 + flowGap 间距 + 自身 padding
  let sumH = 0;
  for (let i = 0; i < flowKids.length; i++) {
    sumH += estimateInner(flowKids[i], innerWidth, allPageComponents, visited);
  }
  sumH += gap * Math.max(0, flowKids.length - 1);
  return Math.max(1, sumH + padV);
}

function estimateInner(
  comp: ComponentProps,
  contentWidth: number,
  allPageComponents: ComponentProps[],
  visited: Set<string>,
): number {
  if (!comp || typeof comp !== 'object') return 48;

  const safeContentWidth =
    typeof contentWidth === 'number' && Number.isFinite(contentWidth) && contentWidth > 0
      ? contentWidth
      : 400;
  const pad = getPadding(comp);
  const padV = pad.top + pad.bottom;
  const availWidth = Math.max(40, safeContentWidth - pad.left - pad.right);

  // 仅对含递归子结构的类型（嵌套容器 / 富文本 embeds）做环检测，每次递归路径独立进出
  if (comp.type === ComponentType.Container || comp.type === ComponentType.RichText) {
    if (visited.has(comp.id)) return Math.max(1, 120 + padV);
    visited.add(comp.id);
    try {
      return computeComponentInnerHeight(
        comp,
        safeContentWidth,
        availWidth,
        padV,
        pad.left,
        pad.right,
        allPageComponents,
        visited,
      );
    } finally {
      visited.delete(comp.id);
    }
  }

  return computeComponentInnerHeight(
    comp,
    safeContentWidth,
    availWidth,
    padV,
    pad.left,
    pad.right,
    allPageComponents,
    visited,
  );
}

function computeComponentInnerHeight(
  comp: ComponentProps,
  contentWidth: number,
  availWidth: number,
  padV: number,
  padL: number,
  padR: number,
  allPageComponents: ComponentProps[],
  visited: Set<string>,
): number {
  // 嵌套子容器：自身规则递归子项高度
  if (comp.type === ComponentType.Container) {
    return estimateContainerInnerHeight(
      comp as ContainerProps,
      contentWidth,
      padV,
      padL,
      padR,
      allPageComponents,
      visited,
    );
  }

  // iconAggregation：列表级在 AUTO_HEIGHT 列表内，但实际仅 showLabel=true 且 height=0 自适应；height>0 优先用 height
  if (comp.type === ComponentType.IconAggregation) {
    if (Number.isFinite(comp.height) && comp.height > 0) return Math.max(1, comp.height);
    const iconComp = comp as IconAggregationProps;
    return Math.max(1, positiveNumber(iconComp.iconSize, 48) + 30 + padV);
  }

  // audio：height>0 用 height，否则兜底 120 + padding
  if (comp.type === ComponentType.Audio) {
    if (Number.isFinite(comp.height) && comp.height > 0) return Math.max(1, comp.height);
    return Math.max(1, 120 + padV);
  }

  // 非自动高度组件：固定 height>0 时外壳占位就是 height（box-sizing: border-box，不再外加 padding），
  // 迁移分页时也不会把这些组件 height 归零，二次估算保持不变（严格幂等前提之一）。
  if (!isAutoHeightComponentType(comp.type)) {
    if (Number.isFinite(comp.height) && comp.height > 0) {
      return Math.max(1, comp.height);
    }
    if (comp.type === ComponentType.Text) {
      const textComp = comp as TextProps;
      return Math.max(
        1,
        estimatePlainTextHeight(textComp.content, availWidth, textComp.fontSize || 16, textComp.lineHeight || 1.6) + padV,
      );
    }
    if (CHART_COMPONENT_TYPES.includes(comp.type)) {
      return Math.max(1, 360 + padV);
    }
    if (comp.type === ComponentType.Image) {
      const imgComp = comp as ImageProps;
      const captionExtra = imgComp.caption || imgComp.credit || imgComp.sourceUrl ? 48 : 0;
      return Math.max(1, 320 + captionExtra + padV);
    }
    if (comp.type === ComponentType.Video) {
      return Math.max(1, 360 + padV);
    }
    if (comp.type === ComponentType.Cover) {
      return Math.max(1, 340 + padV);
    }
    if (RELATION_GRAPH_TYPES.includes(comp.type)) {
      return Math.max(1, 520 + padV);
    }
    if (comp.type === ComponentType.QRCode) {
      const qrComp = comp as QRCodeProps;
      const sizeH = qrComp.size > 0 ? qrComp.size : 180;
      return Math.max(1, sizeH + (qrComp.caption ? 40 : 0) + padV);
    }
    if (comp.type === ComponentType.ConnectionLine) {
      return Math.max(1, 40 + padV);
    }
    return Math.max(1, Math.max(120, estimatePlainTextHeight(comp.content || '', availWidth, 16, 1.6)) + padV);
  }

  // 以下为自动高度组件：统一按内容公式估算 + padding.top/bottom（与 height 无关，
  // 因此拆分时把外层自动高度类 height 置 0 不会改变二次估算值）。
  switch (comp.type) {
    case ComponentType.RichText: {
      const richComp = comp as RichTextProps;
      const htmlH = estimateHtmlHeight(richComp.content || '', availWidth);
      let embedsH = 0;
      const embeds = Array.isArray(richComp.embeds) ? richComp.embeds : [];
      for (const embed of embeds) {
        if (!embed || typeof embed !== 'object') continue;
        embedsH += estimateInner(embed, contentWidth, allPageComponents, visited) + 16;
      }
      // 内容总高保底 48px，最后统一加自身 padding
      return Math.max(48, htmlH + embedsH) + padV;
    }

    case ComponentType.Table: {
      const tableComp = comp as TableProps;
      const columns = Array.isArray(tableComp.columns) ? tableComp.columns : [];
      const rows = Array.isArray(tableComp.rows) ? tableComp.rows : [];
      let colCount = Math.max(1, columns.length);
      for (const row of rows) {
        const len = row && Array.isArray(row.cells) ? row.cells.length : 0;
        if (len > colCount) colCount = len;
      }

      const weights: number[] = [];
      for (let c = 0; c < colCount; c++) {
        const w = columns[c]?.width;
        weights.push(typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 1);
      }
      const sumWeight = weights.reduce((acc, w) => acc + w, 0) || colCount;
      const colWidths = weights.map((w) => (availWidth * w) / sumWeight);
      const headerH = positiveNumber(tableComp.headerHeight, 48);
      const bodyRowBase = positiveNumber(tableComp.bodyRowHeight, 56);
      const densityFactor =
        tableComp.density === 'compact' ? 0.9 : tableComp.density === 'loose' ? 1.15 : 1;

      // 不 cap maxBodyHeight：导出/打印展开表体可能高于滚动视口，取保守全量高度防超页
      let bodyH = 0;
      let remainingSpans = new Array<number>(colCount).fill(0);
      for (const row of rows) {
        const coveredByAbove = remainingSpans.map((n) => n > 0);
        const nextSpans = remainingSpans.map((n) => Math.max(0, n - 1));
        const cells = row && Array.isArray(row.cells) ? row.cells : [];
        const limit = Math.max(colCount, cells.length);
        let rowContentMax = 0;

        for (let c = 0; c < limit; ) {
          if (coveredByAbove[c]) {
            c++;
            continue;
          }
          const cell = cells[c];
          if (!cell) {
            c++;
            continue;
          }
          const csRaw =
            typeof cell.colspan === 'number' && Number.isFinite(cell.colspan)
              ? Math.floor(cell.colspan)
              : 1;
          const rsRaw =
            typeof cell.rowspan === 'number' && Number.isFinite(cell.rowspan)
              ? Math.floor(cell.rowspan)
              : 1;
          const cs = Math.max(1, Math.min(csRaw, Math.max(1, limit - c)));
          const rs = Math.max(1, rsRaw);

          let mergedW = 0;
          for (let k = 0; k < cs; k++) {
            mergedW += colWidths[c + k] ?? availWidth / colCount;
          }
          const cellTextW = Math.max(40, mergedW - 16);
          const titleH = cell.title
            ? estimatePlainTextHeight(cell.title, cellTextW, 14, 1.5)
            : 0;
          const subtitleH = cell.subtitle
            ? estimatePlainTextHeight(cell.subtitle, cellTextW, 14, 1.5)
            : 0;
          // rowspan 内容按跨行分摊，避免纵向合并格把单行高度过度放大
          const rowShare = (titleH + subtitleH + 16) / rs;
          if (rowShare > rowContentMax) rowContentMax = rowShare;

          if (rs > 1) {
            for (let k = 0; k < cs; k++) {
              const idx = c + k;
              if (idx < colCount) nextSpans[idx] = Math.max(nextSpans[idx], rs - 1);
            }
          }
          c += cs;
        }

        bodyH += Math.max(bodyRowBase, rowContentMax) * densityFactor;
        remainingSpans = nextSpans;
      }

      return Math.max(1, headerH + bodyH + padV);
    }

    case ComponentType.ComparisonBoard: {
      const boardComp = comp as ComparisonBoardProps;
      const columns = Array.isArray(boardComp.columns) ? boardComp.columns : [];
      const sections = Array.isArray(boardComp.sections) ? boardComp.sections : [];
      let headerH = 0;
      if (boardComp.title) headerH += estimatePlainTextHeight(boardComp.title, availWidth, 20, 1.4);
      if (boardComp.subtitle) {
        headerH += estimatePlainTextHeight(boardComp.subtitle, availWidth, 14, 1.5);
      }
      if (boardComp.title || boardComp.subtitle) headerH += 24;

      let totalH = headerH;
      const placement = boardComp.columnHeaderPlacement ?? 'top';
      if (columns.length > 0 && placement === 'top') totalH += 52;

      const weights = columns.map((col) =>
        typeof col.width === 'number' && Number.isFinite(col.width) && col.width > 0 ? col.width : 1,
      );
      const sumWeight = weights.reduce((acc, w) => acc + w, 0) || Math.max(1, columns.length);
      const colWidths = columns.map((_, idx) => (availWidth * (weights[idx] ?? 1)) / sumWeight);

      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const section = sections[sIdx];
        // 分区丝带 40
        totalH += 40;
        if (columns.length > 0 && placement === 'eachSection') totalH += 52;

        const rows = section && Array.isArray(section.rows) ? section.rows : [];
        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
          const row = rows[rIdx];
          let maxCellH = 0;

          if (columns.length === 0) {
            maxCellH = Math.max(maxCellH, 48 + 24);
          } else {
            for (let cIdx = 0; cIdx < columns.length; cIdx++) {
              const col = columns[cIdx];
              const rawCell = row && row.cells ? row.cells[col.id] : undefined;
              const cw = colWidths[cIdx] ?? availWidth / columns.length;
              const textW = Math.max(40, cw - 24);
              let cellBodyH = 0;
              if (rawCell) {
                const cellExtra = rawCell as unknown as {
                  richText?: unknown;
                  embeds?: Array<{ height?: number } | null> | unknown;
                };
                if (typeof cellExtra.richText === 'string' && cellExtra.richText.trim()) {
                  cellBodyH = estimateHtmlHeight(cellExtra.richText, textW);
                } else {
                  if (rawCell.title) {
                    cellBodyH += estimatePlainTextHeight(rawCell.title, textW, 14, 1.5);
                  }
                  if (rawCell.subtitle) {
                    cellBodyH += estimatePlainTextHeight(rawCell.subtitle, textW, 13, 1.5);
                  }
                }
                if (Array.isArray(rawCell.logos) && rawCell.logos.length > 0) {
                  cellBodyH += 28;
                }
                if (Array.isArray(cellExtra.embeds)) {
                  for (const emb of cellExtra.embeds) {
                    // 内嵌图表多为固定 height 外壳（height 已含 padding），无 height 兜底 240
                    cellBodyH +=
                      emb && typeof emb.height === 'number' && Number.isFinite(emb.height) && emb.height > 0
                        ? emb.height
                        : 240;
                  }
                }
              }
              // 单元格内边距 24；空单元格也给最小一行高度
              const cellH = Math.max(1, cellBodyH) + 24;
              if (cellH > maxCellH) maxCellH = cellH;
            }
          }

          if (row && row.source) maxCellH += 22;
          totalH += maxCellH;
          if (rIdx < rows.length - 1) totalH += 8; // 行间距 8
        }

        if (columns.length > 0 && placement === 'afterFirstSection' && sIdx === 0) totalH += 52;
      }

      if (boardComp.footerName || boardComp.footerNote) totalH += 48;
      return Math.max(1, totalH + padV);
    }

    case ComponentType.Timeline: {
      const tlComp = comp as TimelineProps;
      const nodes = Array.isArray(tlComp.nodes) ? tlComp.nodes : [];
      const tlExtra = comp as unknown as { tracks?: Array<{ id?: unknown } | null> | unknown };
      const rawTracks = Array.isArray(tlExtra.tracks) ? tlExtra.tracks : [];
      const trackIds: string[] = [];
      for (const track of rawTracks) {
        const id = track && typeof track.id === 'string' ? track.id.trim() : '';
        if (id && !trackIds.includes(id)) trackIds.push(id);
      }
      // ≥2 条非空去重轨道 id 才视为有效多轨
      const isMultiTrack = trackIds.length >= 2;
      const gap = positiveNumber(tlComp.nodeGap, 24);
      const titleFs = positiveNumber(tlComp.titleFontSize, 16);
      const descFs = positiveNumber(tlComp.descFontSize, 14);
      const cardPad = tlComp.cardMode === 'plain' ? 16 : 28;
      const nodeTextW = Math.max(40, availWidth * (isMultiTrack ? 0.85 / trackIds.length : 0.62));
      const headerBlockH = tlComp.headerTitle || tlComp.headerSubtitle ? 52 : 0;

      const estimateNodeCardH = (node: (typeof nodes)[number]): number => {
        if (!node) return 1;
        const titleH = node.title ? estimatePlainTextHeight(node.title, nodeTextW, titleFs, 1.4) : 0;
        const descH = node.description
          ? estimatePlainTextHeight(node.description, nodeTextW, descFs, 1.5)
          : 0;
        const timeH = node.time ? 20 : 0;
        // 导出/打印会展开折叠详情，保守把 detail 全文高度计入卡片高
        const detailH = node.detail
          ? estimatePlainTextHeight(node.detail, nodeTextW, descFs, 1.5)
          : 0;
        const mediaH = node.mediaUrl ? 120 : 0;
        const textPart = titleH + descH + timeH;
        return Math.max(1, (textPart > 0 ? textPart : titleFs * 1.4) + detailH + mediaH + cardPad);
      };

      if (!isMultiTrack) {
        let sum = 0;
        for (const node of nodes) sum += estimateNodeCardH(node);
        sum += gap * Math.max(0, nodes.length - 1) + headerBlockH + 24; // 轴余量 24
        return Math.max(1, sum + padV);
      }

      // 多轨：按 trackId 归组（无效/空 trackId 归首轨），每轨求和 + 轨道头 44，取各轨最大值
      const trackSums = new Array<number>(trackIds.length).fill(0);
      const trackCounts = new Array<number>(trackIds.length).fill(0);
      for (const node of nodes) {
        const rawTrackId = (node as unknown as { trackId?: unknown } | null)?.trackId;
        let idx = typeof rawTrackId === 'string' ? trackIds.indexOf(rawTrackId) : -1;
        if (idx < 0) idx = 0;
        trackSums[idx] += estimateNodeCardH(node);
        trackCounts[idx] += 1;
      }
      let maxLaneH = 0;
      for (let t = 0; t < trackIds.length; t++) {
        const laneH = trackSums[t] + gap * Math.max(0, trackCounts[t] - 1) + 44;
        if (laneH > maxLaneH) maxLaneH = laneH;
      }
      return Math.max(1, maxLaneH + headerBlockH + 24 + padV);
    }

    case ComponentType.Accordion: {
      // 按默认展开首项估算；导出/打印会展开全部折叠详情，实际高度可能超出估算属已知边界。
      const accComp = comp as AccordionProps;
      const items = Array.isArray(accComp.items) ? accComp.items : [];
      const accExtra = comp as unknown as {
        groups?: Array<{ id?: string; title?: string } | null> | unknown;
      };
      let contentH = items.length * 48;
      if (accComp.defaultOpenFirst !== false && items.length > 0) {
        contentH += estimatePlainTextHeight(items[0].content || '', availWidth, 15, 1.6) + 40;
      }
      const groups = Array.isArray(accExtra.groups) ? accExtra.groups : [];
      const nonEmptyGroupCount = groups.filter(
        (g) => g && ((g.title ?? '').trim() !== '' || Boolean(g.id)),
      ).length;
      contentH += nonEmptyGroupCount * 40;
      for (const item of items) {
        const related = (item as unknown as { relatedAnchors?: unknown }).relatedAnchors;
        if (Array.isArray(related) && related.length > 0) contentH += 32;
      }
      return Math.max(1, contentH + padV);
    }

    case ComponentType.StatGrid: {
      const statComp = comp as StatGridProps;
      const items = Array.isArray(statComp.items) ? statComp.items : [];
      const itemCount = items.length;
      let configCols: number;
      let widthCols: number;
      if (typeof statComp.columns === 'number' && Number.isFinite(statComp.columns)) {
        configCols = Math.max(1, Math.round(statComp.columns));
        widthCols =
          contentWidth < 320 ? 1 : contentWidth < 600 ? 2 : contentWidth < 768 ? 3 : configCols;
      } else {
        configCols =
          contentWidth >= 860 ? 4 : contentWidth >= 600 ? 3 : contentWidth >= 380 ? 2 : 1;
        widthCols = configCols;
      }
      const cols = Math.max(1, Math.min(configCols, widthCols, itemCount || 1));
      const rowCount = itemCount > 0 ? Math.ceil(itemCount / cols) : 0;
      const contentH =
        rowCount > 0
          ? rowCount * 136 + Math.max(0, rowCount - 1) * 16 + (statComp.title ? 36 : 0)
          : statComp.title
            ? 36 + 40
            : 60;
      return Math.max(1, contentH + padV);
    }

    case ComponentType.SectionHeading: {
      const headingComp = comp as SectionHeadingProps;
      const fontSize = headingComp.level === 3 ? 18 : 22;
      let contentH = estimatePlainTextHeight(headingComp.title || '', availWidth, fontSize, 1.4);
      if (headingComp.index || headingComp.englishLabel) contentH += 20;
      if (headingComp.intro) {
        contentH += estimatePlainTextHeight(headingComp.intro, availWidth, 14, 1.5);
      }
      contentH += 24; // divider 与上下间距余量
      return Math.max(1, contentH + padV);
    }

    case ComponentType.SourceList: {
      const sourceComp = comp as SourceListProps;
      const items = Array.isArray(sourceComp.items) ? sourceComp.items : [];
      let contentH = sourceComp.title ? 32 : 0;
      for (const item of items) {
        if (!item) continue;
        const line = [item.title, item.publisher, item.date || ''].filter(Boolean).join(' ');
        const lines = estimateLineCount(line, availWidth, 13);
        contentH += Math.max(28, lines * 22) + 6;
      }
      return Math.max(1, contentH + padV);
    }

    case ComponentType.NoteList: {
      const noteComp = comp as NoteListProps;
      const items = Array.isArray(noteComp.items) ? noteComp.items : [];
      let contentH = (noteComp.title ?? '推断与未核实说明') ? 44 : 12;
      for (const item of items) {
        if (!item) continue;
        const badgeText = item.label?.trim() || (item.kind === 'inference' ? '推断' : '未核实');
        const badgeW = Math.min(160, Math.max(56, badgeText.length * 14 + 44));
        const locateW = noteComp.showBodyLocate !== false ? 62 : 8;
        const textW = Math.max(80, availWidth - badgeW - locateW);
        const linesH = estimatePlainTextHeight(item.content || '', textW, 13, 1.55);
        const sourceExtra =
          noteComp.showSource !== false && item.sourceId ? 20 : 0;
        contentH += Math.max(30, linesH) + 10 + sourceExtra;
      }
      if (items.length === 0) contentH += 32;
      return Math.max(1, contentH + 24 + padV);
    }

    case ComponentType.ProfileCard: {
      const profileComp = comp as ProfileCardProps;
      let contentH = 0;
      if (profileComp.name) contentH += estimatePlainTextHeight(profileComp.name, availWidth, 20, 1.4);
      if (profileComp.title) {
        contentH += estimatePlainTextHeight(profileComp.title, availWidth, 14, 1.5);
      }
      if (profileComp.subtitle) {
        contentH += estimatePlainTextHeight(profileComp.subtitle, availWidth, 13, 1.5);
      }

      const fields = Array.isArray(profileComp.fields) ? profileComp.fields : [];
      let fieldCols: number;
      if (typeof profileComp.fieldColumns === 'number' && Number.isFinite(profileComp.fieldColumns)) {
        fieldCols = Math.max(1, Math.round(profileComp.fieldColumns));
      } else {
        fieldCols = contentWidth >= 860 ? 3 : contentWidth >= 560 ? 2 : 1;
      }
      contentH += Math.ceil(fields.length / fieldCols) * 64;
      if (Array.isArray(profileComp.tags) && profileComp.tags.length > 0) contentH += 32;
      if (profileComp.sourceNote) {
        contentH += estimatePlainTextHeight(profileComp.sourceNote, availWidth, 12, 1.5);
      }
      contentH += 32; // 卡片内边距与头像行余量
      return Math.max(1, contentH + padV);
    }

    case ComponentType.QuoteCard: {
      const quoteComp = comp as QuoteCardProps;
      const fontSize = quoteComp.size === 'lg' ? 24 : quoteComp.size === 'sm' ? 16 : 20;
      const quoteH = estimatePlainTextHeight(
        quoteComp.quote || '',
        Math.max(40, availWidth * 0.85),
        fontSize,
        1.6,
      );
      const metaCount = [quoteComp.author, quoteComp.role, quoteComp.source].filter(
        (s) => typeof s === 'string' && s.trim() !== '',
      ).length;
      return Math.max(1, quoteH + metaCount * 26 + 48 + padV);
    }

    case ComponentType.Callout: {
      const calloutComp = comp as CalloutProps;
      const titleH = calloutComp.title ? 28 : 0;
      const bodyH = estimatePlainTextHeight(calloutComp.content || '', availWidth, 15, 1.6);
      return Math.max(1, titleH + bodyH + 32 + padV);
    }

    case ComponentType.CodeBlock: {
      const codeComp = comp as CodeBlockProps;
      const fontSize = positiveNumber(codeComp.fontSize, 13);
      const linePx = fontSize * 1.6;
      const codeText = typeof codeComp.code === 'string' ? codeComp.code : codeComp.content || '';
      const rawLines = codeText.replace(/\r\n?/g, '\n').split('\n');
      let lineCount = 0;
      if (codeComp.wrapLines) {
        const charsPerLine = Math.max(8, Math.floor(availWidth / (fontSize * 0.6)));
        for (const line of rawLines) {
          lineCount += Math.max(1, Math.ceil(line.length / charsPerLine));
        }
      } else {
        lineCount = Math.max(1, rawLines.length);
      }
      // title 栏默认显示（或 title 非空）+40，代码区 +24 内边距
      return Math.max(1, lineCount * linePx + 40 + 24 + padV);
    }

    case ComponentType.EventStream: {
      const esComp = comp as EventStreamProps;
      const items = Array.isArray(esComp.items) ? esComp.items : [];
      const categories = Array.isArray(esComp.categories) ? esComp.categories : [];
      let contentH =
        esComp.showCategories !== false && categories.length > 0 ? 44 : 0;
      for (const item of items) {
        if (!item) continue;
        const titleH = estimatePlainTextHeight(item.title || '', availWidth, 15, 1.5);
        const descH = item.description
          ? estimatePlainTextHeight(item.description, availWidth, 13, 1.5)
          : 0;
        contentH += titleH + descH + 24 + 24 + (item.detail ? 24 : 0);
      }
      contentH += Math.max(0, items.length - 1) * 12;
      return Math.max(1, contentH + padV);
    }

    case ComponentType.ImageGallery: {
      const galleryComp = comp as ImageGalleryProps;
      const items = Array.isArray(galleryComp.items) ? galleryComp.items : [];
      const count = items.length;
      let configCols: number;
      if (galleryComp.columns === 2 || galleryComp.columns === 3 || galleryComp.columns === 4) {
        configCols = galleryComp.columns;
      } else {
        configCols = contentWidth >= 900 ? 4 : contentWidth >= 600 ? 3 : 2;
      }
      const cols = Math.max(1, Math.min(configCols, count || 1));
      const gap = finiteNonNegative(galleryComp.gap, 12);
      const colW = Math.max(20, (availWidth - Math.max(0, cols - 1) * gap) / cols);
      let imgH: number;
      switch (galleryComp.aspectRatio) {
        case '1:1':
          imgH = colW;
          break;
        case '4:3':
          imgH = colW * 0.75;
          break;
        case '16:9':
          imgH = colW * 0.5625;
          break;
        case '3:4':
          imgH = colW * 1.33;
          break;
        default:
          imgH = 180;
          break;
      }

      let contentH = 0;
      if (count === 0) {
        contentH = 60;
      } else {
        const rowCount = Math.ceil(count / cols);
        for (let r = 0; r < rowCount; r++) {
          const rowItems = items.slice(r * cols, (r + 1) * cols);
          const hasCaption =
            galleryComp.showCaption !== false &&
            rowItems.some((it) => it && typeof it.caption === 'string' && it.caption.trim() !== '');
          contentH += imgH + (hasCaption ? 24 : 0);
        }
        contentH += Math.max(0, rowCount - 1) * gap;
      }
      return Math.max(1, contentH + padV);
    }

    case ComponentType.SocialPostCard: {
      const socialComp = comp as SocialPostCardProps;
      const bodyText = socialComp.content || '';
      let contentH =
        48 + estimatePlainTextHeight(bodyText, availWidth, 16, 1.5) + 40 + (socialComp.footerNote ? 32 : 0);
      if ((Array.isArray(socialComp.images) && socialComp.images.length > 0) || socialComp.videoCover) {
        contentH += 240;
      }
      return Math.max(48, contentH + padV);
    }

    case ComponentType.ChatDialog: {
      const chatComp = comp as ChatDialogProps;
      const items = Array.isArray(chatComp.messages) ? chatComp.messages : [];
      const gap = finiteNonNegative(chatComp.messageGap, 16);
      const fontSize = Math.min(24, Math.max(11, finiteNonNegative(chatComp.fontSize, 14) || 14));
      const maxBubbleRatio = Math.min(0.92, Math.max(0.3, (chatComp.bubbleMaxWidth || 72) / 100));
      const bubbleTextWidth = Math.max(100, (availWidth - 52) * maxBubbleRatio - 28);
      const avatarH = chatComp.showAvatar !== false
        ? Math.min(200, Math.max(12, finiteNonNegative(chatComp.avatarHeight, 38) || 38))
        : 0;
      let contentH = chatComp.showHeader !== false ? 67 : 0;
      for (const item of items) {
        if (!item) continue;
        if (item.role === 'system') {
          contentH += 30 + gap;
          continue;
        }
        let bubbleH = estimatePlainTextHeight(item.content || item.text || '', bubbleTextWidth, fontSize, 1.65) + 24;
        if (item.type === 'image' || item.imageUrl) {
          bubbleH = Math.max(bubbleH, 205 + (item.imageCaption ? 28 : 10));
        } else if (item.type === 'file') {
          bubbleH = Math.max(bubbleH, 68 + (item.content ? 24 : 0));
        } else if (item.type === 'voice') {
          bubbleH = Math.max(44, bubbleH + 34);
        }
        const senderH = chatComp.showSenderName !== false ? 20 : 0;
        const metaH = (chatComp.showTimestamp !== false && item.time) || item.reaction ? 18 : 0;
        contentH += Math.max(48, avatarH, bubbleH + senderH + metaH) + gap;
      }
      if (items.length === 0) contentH += 170;
      contentH += 32; // 消息区上下留白余量
      if (chatComp.footerNote) contentH += 36;
      if (chatComp.showInputBar) contentH += 56;
      return Math.max(80, contentH + padV);
    }

    case ComponentType.Toc: {
      const tocComp = comp as TocProps;
      const contentH = (tocComp.title ? 32 : 0) + 10 * 28 + 16;
      return Math.max(1, contentH + padV);
    }

    default: {
      const extra = comp as unknown as { items?: unknown; content?: unknown };
      const itemsH = Array.isArray(extra.items) ? extra.items.length * 48 + 40 : 0;
      const textH = estimatePlainTextHeight(
        typeof extra.content === 'string' ? extra.content : '',
        availWidth,
        16,
        1.6,
      );
      return Math.max(48, Math.max(itemsH, textH) + padV);
    }
  }
}

/**
 * 估算单个组件在流式布局中的占位高度（纯函数，不依赖 DOM）。
 * - 固定外壳 height>0 的非自动高度组件直接返回外壳高；自动高度组件按内容公式估算并加 padding.top+bottom；
 * - 所有返回值均为 > 0 的有限数。
 */
export function estimateComponentFlowHeight(
  comp: ComponentProps,
  contentWidth: number,
  allPageComponents: ComponentProps[],
): number {
  const components = Array.isArray(allPageComponents) ? allPageComponents : [];
  const result = estimateInner(comp, contentWidth, components, new Set<string>());
  if (typeof result === 'number' && Number.isFinite(result) && result > 0) {
    return result;
  }
  const pad = comp && comp.padding ? finiteNonNegative(comp.padding.top) + finiteNonNegative(comp.padding.bottom) : 0;
  return Math.max(1, 48 + pad);
}

/** 深拷贝源根容器的视觉/纸张/流配置到新根容器，保留新根 id 并重置流式测量高度 */
function inheritSourceRootConfig(target: ContainerProps, source: ContainerProps): void {
  const targetId = target.id;
  if (source.padding) target.padding = deepClone(source.padding);
  if (source.theme) target.theme = deepClone(source.theme);
  if (typeof source.backgroundColor === 'string') target.backgroundColor = source.backgroundColor;
  if (typeof source.backgroundImage === 'string') target.backgroundImage = source.backgroundImage;
  if (source.backgroundImageMode) target.backgroundImageMode = source.backgroundImageMode;
  if (typeof source.borderColor === 'string') target.borderColor = source.borderColor;
  if (typeof source.borderWidth === 'number') target.borderWidth = source.borderWidth;
  if (typeof source.borderStyle === 'string') target.borderStyle = source.borderStyle;
  if (typeof source.boxBorderRadius === 'number') target.boxBorderRadius = source.boxBorderRadius;
  if (typeof source.boxShadow === 'string') target.boxShadow = source.boxShadow;
  if (source.terminal) target.terminal = source.terminal;
  if (source.pcRatio) target.pcRatio = source.pcRatio;
  if (typeof source.flowDirection === 'string') target.flowDirection = source.flowDirection;
  if (typeof source.flowGap === 'number' && Number.isFinite(source.flowGap)) target.flowGap = source.flowGap;
  if (typeof source.flowStackOnNarrow === 'boolean') target.flowStackOnNarrow = source.flowStackOnNarrow;

  target.id = targetId;
  target.layoutMode = 'flow';
  if (source.width > 0) target.width = source.width;
  target.minWidth = source.minWidth > 0 ? source.minWidth : target.width;
  if (source.minHeight > 0) target.minHeight = source.minHeight;
  target.height = 0;
  target.autoHeight = 0;
  delete target.parentId;
  delete target.flowPlacement;
}

/** 规整迁移到某页新根容器的直接流内根项（子树内部 parentId 等一律不改） */
function normalizeOuterFlowItem(item: ComponentProps, targetRootId: string): void {
  item.parentId = targetRootId;
  item.flowPlacement = 'flow';
  if (item.margin) {
    item.margin.top = 0;
    item.margin.bottom = 0;
  } else {
    item.margin = { top: 0, right: 0, bottom: 0, left: 0 };
  }
  if (isAutoHeightComponentType(item.type) || item.type === ComponentType.Container) {
    item.height = 0;
  }
}

function resolvePaperHeightForPage(page: ArticlePage, root: ContainerProps): number {
  const preset = page.paperPreset;
  if (preset === PagePaperPreset.Custom || (preset as string) === 'custom') {
    if (typeof root.minHeight === 'number' && Number.isFinite(root.minHeight) && root.minHeight > 0) {
      return root.minHeight;
    }
    const resolved = resolvePaperDimensions(page.paperPreset, page.orientation, {
      width: root.width,
      minHeight: root.minHeight,
    }).minHeight;
    return Number.isFinite(resolved) && resolved > 0 ? resolved : PAGE_PAPER_PRESETS.custom.height;
  }

  const resolved = resolvePaperDimensions(page.paperPreset, page.orientation).minHeight;
  return Number.isFinite(resolved) && resolved > 0 ? resolved : PAGE_PAPER_PRESETS.custom.height;
}

function ensureUniqueId(baseId: string, used: Set<string>, fallbackPrefix: string): string {
  const base = typeof baseId === 'string' && baseId ? baseId : `${fallbackPrefix}_item`;
  let candidate = base;
  let seq = 1;
  while (used.has(candidate)) {
    candidate = `${base}_${seq++}`;
  }
  used.add(candidate);
  return candidate;
}

/**
 * 纯数据驱动的按纸高自动分页（不依赖 DOM、不修改入参）：
 * - 仅处理 flow 根容器页；直接流内子项 <2 或总估算高 <= 可用高时原样保留；
 * - 贪心整组装箱，绝不切断任何 parentId 子树；支持孤行标题保护与超大单组件独占；
 * - 局部悬浮（flowPlacement='absolute'）与游离顶层项保留在原第 1 页；原业务组件 ID 全部不变。
 */
export function paginatePagesByPaperHeight(
  pages: ArticlePage[],
  options?: PaperPaginationOptions,
): PaperPaginationResult {
  const sourcePages: ArticlePage[] = JSON.parse(JSON.stringify(pages ?? [])) as ArticlePage[];
  const originalPageCount = sourcePages.length;
  const resultPages: ArticlePage[] = [];
  const warnings: string[] = [];
  let splitSourcePages = 0;
  let oversizedCount = 0;
  let keptAbsoluteCount = 0;

  // 全局唯一性集合：新 page.id 不得与任何原始/已生成 page.id 冲突；
  // 新根容器 id 不得与任何原始组件 id 或其他新根 id 冲突（原业务组件 id 一律不改，因此全篇组件 id 保持唯一）。
  const usedPageIds = new Set<string>();
  const usedComponentIds = new Set<string>();
  for (const p of sourcePages) {
    if (p && typeof p.id === 'string') usedPageIds.add(p.id);
    for (const item of p?.components ?? []) {
      if (item && typeof item.id === 'string') usedComponentIds.add(item.id);
    }
  }

  const chrome = options?.chrome;

  for (let pageIndex = 0; pageIndex < sourcePages.length; pageIndex++) {
    const page = sourcePages[pageIndex];
    const root = getPageRootContainer(page);
    // 仅拆分纵向 flow 根容器页（absolute 海报与横向 flow 排列页原样保留）
    if (!root || root.layoutMode !== 'flow' || root.flowDirection === 'horizontal') {
      resultPages.push(page);
      continue;
    }

    const sourceComponents: ComponentProps[] = Array.isArray(page.components) ? page.components : [];
    const rootSnapshot = deepClone(root);
    const pageSnapshot: ArticlePage = deepClone(page);

    const paperHeight = resolvePaperHeightForPage(page, root);
    const padTop = finiteNonNegative(root.padding?.top);
    const padBottom = finiteNonNegative(root.padding?.bottom);
    const padLeft = finiteNonNegative(root.padding?.left);
    const padRight = finiteNonNegative(root.padding?.right);
    const topReserve = Math.max(padTop, chrome?.showHeader ? 48 : 0);
    const bottomReserve = Math.max(padBottom, chrome?.showFooter ? 48 : 0);
    const usableHeight = Math.max(100, paperHeight - topReserve - bottomReserve);

    const previewWidth = getPagePreviewWidth(page);
    const fallbackDims = resolvePaperDimensions(page.paperPreset, page.orientation, {
      width: root.width,
      minHeight: root.minHeight,
    });
    const pageWidth =
      Number.isFinite(previewWidth) && previewWidth > 0
        ? previewWidth
        : fallbackDims.width > 0
          ? fallbackDims.width
          : 794;
    const contentWidth = Math.max(120, pageWidth - padLeft - padRight);

    const flowChildren = getDirectFlowChildren(root, sourceComponents);
    if (flowChildren.length < 2) {
      resultPages.push(page);
      continue;
    }

    const flowGap =
      typeof root.flowGap === 'number' && Number.isFinite(root.flowGap) ? root.flowGap : 22;
    let totalEstimated = Math.max(0, flowChildren.length - 1) * flowGap;
    for (const child of flowChildren) {
      totalEstimated += estimateComponentFlowHeight(child, contentWidth, sourceComponents);
    }

    if (totalEstimated <= usableHeight) {
      resultPages.push(page);
      continue;
    }

    // 装箱高度采用「迁移后有效高度」：多数自动高度组件按内容公式估算与 height 无关，
    // 但 iconAggregation / audio 等 height>0 优先取 height、迁移后 height 会被置 0，
    // 预先按 height=0 估算可保证产出页在二次执行时总估算高仍 <= usableHeight（严格幂等）。
    const estById = new Map<string, number>();
    for (const child of flowChildren) {
      const willResetHeight =
        isAutoHeightComponentType(child.type) || child.type === ComponentType.Container;
      const sample: ComponentProps = willResetHeight
        ? ({ ...child, height: 0 } as ComponentProps)
        : child;
      estById.set(child.id, estimateComponentFlowHeight(sample, contentWidth, sourceComponents));
    }

    const sumGroupHeight = (items: ComponentProps[]): number => {
      if (items.length === 0) return 0;
      let h = (items.length - 1) * flowGap;
      for (const item of items) h += estById.get(item.id) ?? 0;
      return h;
    };

    // 贪心整组装箱。不变量：每个封入 groups 的箱均非空；
    // 任何多组件箱 totalEstimated 恒 <= usableHeight，单组件箱重跑时因 flowChildren.length < 2 被跳过，
    // 加上自动高度组件按内容公式估算（height 归零不改变估算），保证二次运行严格幂等。
    const groups: ComponentProps[][] = [];
    let current: ComponentProps[] = [];
    let currentHeight = 0;
    let localOversizedCount = 0;
    const localWarnings: string[] = [];

    for (const child of flowChildren) {
      const estH = estById.get(child.id) ?? estimateComponentFlowHeight(child, contentWidth, sourceComponents);

      if (estH > usableHeight) {
        // 超大组件：先封当前未满箱，再独占一箱
        if (current.length > 0) {
          groups.push(current);
          current = [];
          currentHeight = 0;
        }
        groups.push([child]);
        localOversizedCount++;
        localWarnings.push(
          `页「${page.title || page.id}」（${page.id}）组件「${child.name || child.id}」（${child.id}，类型 ${child.type}）` +
            `估算高 ${Math.round(estH)}px 超过可用纸高 ${Math.round(usableHeight)}px，已独占一页`,
        );
        continue;
      }

      if (current.length > 0 && currentHeight + flowGap + estH > usableHeight) {
        let headingCount = 0;
        while (
          headingCount < current.length &&
          current[current.length - 1 - headingCount].type === ComponentType.SectionHeading
        ) {
          headingCount++;
        }

        // 孤行标题保护：仅当移动后当前箱仍非空（current.length - headingCount >= 1）
        // 且 trailing 标题 + 当前 child 在新箱内仍 <= usableHeight 时才移动标题；
        // 否则放弃本次标题移动，确保任何多组件箱估算高绝不超 usableHeight（严格幂等关键）。
        if (headingCount > 0 && current.length - headingCount >= 1) {
          const trailing = current.slice(current.length - headingCount);
          const trailingHeight = sumGroupHeight(trailing);
          if (trailingHeight + flowGap + estH <= usableHeight) {
            const sealed = current.slice(0, current.length - headingCount);
            if (sealed.length > 0) groups.push(sealed);
            current = trailing;
            currentHeight = trailingHeight;
          }
        }

        // 仍未封箱则直接封箱（保证非空），child 随后开启新箱
        if (current.length > 0 && currentHeight + flowGap + estH > usableHeight) {
          groups.push(current);
          current = [];
          currentHeight = 0;
        }
      }

      if (current.length === 0) {
        current = [child];
        currentHeight = estH;
      } else {
        current.push(child);
        currentHeight = currentHeight + flowGap + estH;
      }
    }
    if (current.length > 0) {
      groups.push(current);
    }

    // 防御性检查：分箱不足 2 时原样保留该页，不累计任何分页统计与提示
    if (groups.length < 2) {
      resultPages.push(page);
      continue;
    }

    // 各箱根子树 ID 集合（互不相交），并集为全部迁移组件 ID；根容器自身绝不迁移
    const groupIdsList: Set<string>[] = [];
    const allMovedIds = new Set<string>();
    for (const group of groups) {
      const ids = getComponentSubtreeIds(group.map((item) => item.id), sourceComponents);
      ids.delete(root.id);
      groupIdsList.push(ids);
      for (const id of ids) allMovedIds.add(id);
    }
    allMovedIds.delete(root.id);

    const keptLocalAbsCount = getLocalAbsoluteChildren(root, sourceComponents).length;
    splitSourcePages++;
    oversizedCount += localOversizedCount;
    keptAbsoluteCount += keptLocalAbsCount;
    for (const w of localWarnings) warnings.push(w);
    if (keptLocalAbsCount > 0) {
      warnings.push(
        `第 ${pageIndex + 1} 页（${page.title || page.id}）拆分后保留 ${keptLocalAbsCount} 个局部悬浮组件在原第 1 页` +
          `（内容可能与分页后组件重叠，请人工检查）`,
      );
    }

    for (let b = 0; b < groups.length; b++) {
      const groupRootIdSet = new Set(groups[b].map((item) => item.id));
      const idsForGroup = groupIdsList[b];

      if (b === 0) {
        // 第 1 箱保留在原 page.id 与原标题：保留所有未迁移项（原根、局部悬浮、游离项）+ 第 1 箱迁移子树，
        // 直接用原数组过滤，完整保留原数组相对顺序，root 因不在 allMovedIds 中自然保留在首位。
        const firstComponents = sourceComponents.filter(
          (item) => idsForGroup.has(item.id) || !allMovedIds.has(item.id),
        );
        root.height = 0;
        root.autoHeight = 0;
        for (const item of sourceComponents) {
          if (groupRootIdSet.has(item.id)) {
            normalizeOuterFlowItem(item, root.id);
          }
        }
        page.components = firstComponents;
        page.containerConfig = deepClone(root);
        resultPages.push(page);
        continue;
      }

      // 后续箱新建唯一 page.id 的续页（继承纸张/方向与源根容器配置）
      const createdPage = createArticlePage({
        sourcePage: { ...pageSnapshot, containerConfig: rootSnapshot },
        title: pageSnapshot.title ? `${pageSnapshot.title}（续）` : '',
      });
      createdPage.id = ensureUniqueId(createdPage.id, usedPageIds, 'page');
      createdPage.paperPreset = pageSnapshot.paperPreset;
      createdPage.orientation = pageSnapshot.orientation;
      createdPage.title = pageSnapshot.title ? `${pageSnapshot.title}（续）` : '';

      let newRoot = getPageRootContainer(createdPage);
      if (!newRoot) {
        newRoot = deepClone(rootSnapshot);
        createdPage.components = [newRoot];
      }
      newRoot.id = ensureUniqueId(newRoot.id, usedComponentIds, 'container');
      inheritSourceRootConfig(newRoot, rootSnapshot);

      const movedOrKept = sourceComponents.filter(
        (item) => idsForGroup.has(item.id) && item.id !== newRoot.id,
      );
      for (const item of movedOrKept) {
        if (groupRootIdSet.has(item.id)) {
          normalizeOuterFlowItem(item, newRoot.id);
        }
      }

      createdPage.components = [newRoot, ...movedOrKept];
      createdPage.containerConfig = deepClone(newRoot);
      resultPages.push(createdPage);
    }
  }

  return {
    pages: resultPages,
    originalPageCount,
    pageCount: resultPages.length,
    splitSourcePages,
    oversizedCount,
    keptAbsoluteCount,
    warnings,
  };
}
