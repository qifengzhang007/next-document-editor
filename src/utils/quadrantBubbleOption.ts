import type { EChartsCoreOption } from 'echarts/core';
import type {
  QuadrantBubbleChartProps,
  QuadrantLabels,
  QuadrantPoint,
} from '../types/article';
import {
  COMMON_TOOLTIP_STYLE,
  DEFAULT_CHART_PALETTE,
  buildPalette,
  clamp,
  createChartItemId,
  escapeHtml,
  escapeTooltipText,
  formatNumber,
  hexToRgba,
  isPlainObject,
  sanitizeChartSourceUrl,
  toBool,
  toFiniteNumber,
  toNullableFiniteNumber,
  toText,
  type ChartImportIssue,
  type ChartRenderEnv,
} from './chartCommon';

export const QUADRANT_BUBBLE_PROP_KEYS: (keyof QuadrantBubbleChartProps)[] = [
  'title',
  'subtitle',
  'sourceNote',
  'sourceUrl',
  'accentColor',
  'points',
  'xName',
  'yName',
  'sizeName',
  'xMin',
  'xMax',
  'yMin',
  'yMax',
  'thresholdX',
  'thresholdY',
  'quadrantLabels',
  'showQuadrantLabels',
  'showLabel',
  'showLegend',
  'sizeLegend',
];

const POINT_WHITELIST_KEYS = new Set(['id', 'name', 'x', 'y', 'size', 'group', 'color', 'note']);

export const QUADRANT_DEFAULT_LABELS: Required<QuadrantLabels> = {
  topLeft: '优先落地',
  topRight: '重点攻坚',
  bottomLeft: '审慎观察',
  bottomRight: '暂缓投入',
};

export const BUBBLE_MIN_DIAMETER = 14;
export const BUBBLE_MAX_DIAMETER = 48;
export const BUBBLE_DEFAULT_DIAMETER = 18;

function normalizeQuadrantLabels(raw: unknown): Required<QuadrantLabels> {
  const src = isPlainObject(raw) ? raw : {};
  const pick = (key: keyof QuadrantLabels) =>
    typeof src[key] === 'string' ? (src[key] as string) : QUADRANT_DEFAULT_LABELS[key];
  return {
    topLeft: pick('topLeft'),
    topRight: pick('topRight'),
    bottomLeft: pick('bottomLeft'),
    bottomRight: pick('bottomRight'),
  };
}

function cleanPointString(p: Record<string, unknown>, key: string): string | undefined {
  return typeof p[key] === 'string' && (p[key] as string).trim() ? (p[key] as string).trim() : undefined;
}

/** 本地编辑器无损结构清洗：不删除输入中的草稿点，只保证结构与类型安全 */
export function normalizeQuadrantBubblePropsLossless(
  merged: QuadrantBubbleChartProps,
): QuadrantBubbleChartProps {
  const raw = merged as unknown as Record<string, unknown>;
  const seenIds = new Set<string>();
  const rawPoints = Array.isArray(raw.points) ? raw.points : [];
  const points: QuadrantPoint[] = [];
  for (const item of rawPoints) {
    if (!isPlainObject(item)) continue;
    let id = toText(item.id).trim();
    if (!id || seenIds.has(id)) id = createChartItemId('point_');
    while (seenIds.has(id)) id = `${id}_1`;
    seenIds.add(id);
    const sizeNum = toFiniteNumber(item.size);
    points.push({
      id,
      name: toText(item.name),
      x: toFiniteNumber(item.x) ?? 0,
      y: toFiniteNumber(item.y) ?? 0,
      size: item.size === undefined || item.size === null || item.size === '' ? undefined : (sizeNum ?? 0),
      group: toText(item.group).trim(),
      color: cleanPointString(item, 'color') ?? '',
      note: toText(item.note),
    });
  }

  return {
    ...merged,
    title: toText(raw.title),
    subtitle: toText(raw.subtitle),
    sourceNote: toText(raw.sourceNote),
    sourceUrl: sanitizeChartSourceUrl(raw.sourceUrl),
    accentColor: toText(raw.accentColor).trim(),
    points,
    xName: toText(raw.xName, '实施难度'),
    yName: toText(raw.yName, '业务价值'),
    sizeName: toText(raw.sizeName, '投入规模'),
    xMin: toNullableFiniteNumber(raw.xMin),
    xMax: toNullableFiniteNumber(raw.xMax),
    yMin: toNullableFiniteNumber(raw.yMin),
    yMax: toNullableFiniteNumber(raw.yMax),
    thresholdX: toFiniteNumber(raw.thresholdX) ?? 5,
    thresholdY: toFiniteNumber(raw.thresholdY) ?? 5,
    quadrantLabels: normalizeQuadrantLabels(raw.quadrantLabels),
    showQuadrantLabels: toBool(raw.showQuadrantLabels, true),
    showLabel: toBool(raw.showLabel, true),
    showLegend: toBool(raw.showLegend, true),
    sizeLegend: toBool(raw.sizeLegend, true),
  };
}

export function normalizeQuadrantBubblePropsForImport(
  rawComp: Record<string, unknown>,
  defaults: QuadrantBubbleChartProps,
): { value: QuadrantBubbleChartProps; issues: ChartImportIssue[] } {
  const issues: ChartImportIssue[] = [];
  let warnedItemShape = false;
  let warnedItemFields = false;
  let strippedExtraKeys = false;
  let droppedInvalidXY = 0;
  const points: QuadrantPoint[] = [];
  const seenIds = new Set<string>();
  const duplicateIds = new Set<string>();
  let missingIdCount = 0;

  const rawPoints = rawComp.points;
  if (rawPoints !== undefined && !Array.isArray(rawPoints)) {
    issues.push({ severity: 'warning', field: 'points', message: 'points 非数组，已重置为默认示例点' });
  }

  if (Array.isArray(rawPoints)) {
    for (const item of rawPoints) {
      if (!isPlainObject(item)) {
        warnedItemShape = true;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!POINT_WHITELIST_KEYS.has(key)) strippedExtraKeys = true;
      }
      const x = toFiniteNumber(item.x);
      const y = toFiniteNumber(item.y);
      if (x === null || y === null) {
        droppedInvalidXY += 1;
        continue;
      }
      let id = toTrimmed(item.id);
      if (!id) {
        id = createChartItemId('point_');
        missingIdCount += 1;
      } else if (seenIds.has(id)) {
        duplicateIds.add(id);
        continue;
      }
      seenIds.add(id);
      const sizeNum = toFiniteNumber(item.size);
      if (item.size !== undefined && item.size !== null && item.size !== '' && sizeNum === null) {
        warnedItemFields = true;
      }
      const color = typeof item.color === 'string' ? item.color.trim() : '';
      if (item.color !== undefined && typeof item.color !== 'string') warnedItemFields = true;
      points.push({
        id,
        name: toText(item.name, `未命名点 ${points.length + 1}`),
        x,
        y,
        size: sizeNum === null ? undefined : sizeNum,
        group: toTrimmed(item.group),
        color,
        note: toText(item.note),
      });
    }
  }

  const base = defaults;
  const rawUrl = rawComp.sourceUrl !== undefined ? rawComp.sourceUrl : base.sourceUrl;
  const cleanUrl = sanitizeChartSourceUrl(rawUrl);
  if (toText(rawUrl).trim() && !cleanUrl) {
    issues.push({ severity: 'warning', field: 'sourceUrl', message: '已移除危险的 sourceUrl 链接' });
  }

  const quadrantLabels = normalizeQuadrantLabels(
    rawComp.quadrantLabels !== undefined ? rawComp.quadrantLabels : defaults.quadrantLabels,
  );

  for (const id of duplicateIds) {
    issues.push({ severity: 'error', field: 'points', message: `points.id 重复："${id}"，同一组件内点 ID 必须唯一` });
  }
  if (warnedItemShape) {
    issues.push({ severity: 'warning', field: 'points', message: '已剔除 points 中非对象元素' });
  }
  if (droppedInvalidXY > 0) {
    issues.push({ severity: 'warning', field: 'points', message: `已剔除 ${droppedInvalidXY} 个 x/y 非数值的数据点` });
  }
  if (missingIdCount > 0) {
    issues.push({ severity: 'warning', field: 'points', message: `已为 ${missingIdCount} 个缺少 ID 的点自动补齐 point_ 前缀 ID` });
  }
  if (strippedExtraKeys || warnedItemFields) {
    issues.push({ severity: 'warning', field: 'points', message: '已按白名单清理点的多余字段或非法字段类型' });
  }

  const value: QuadrantBubbleChartProps = {
    ...base,
    title: rawComp.title !== undefined ? toText(rawComp.title) : base.title,
    subtitle: rawComp.subtitle !== undefined ? toText(rawComp.subtitle) : base.subtitle,
    sourceNote: rawComp.sourceNote !== undefined ? toText(rawComp.sourceNote) : base.sourceNote,
    sourceUrl: cleanUrl,
    accentColor: rawComp.accentColor !== undefined ? toText(rawComp.accentColor).trim() : base.accentColor,
    points,
    xName: rawComp.xName !== undefined ? toText(rawComp.xName, '实施难度') : base.xName,
    yName: rawComp.yName !== undefined ? toText(rawComp.yName, '业务价值') : base.yName,
    sizeName: rawComp.sizeName !== undefined ? toText(rawComp.sizeName, '投入规模') : base.sizeName,
    xMin: rawComp.xMin !== undefined ? toNullableFiniteNumber(rawComp.xMin) : base.xMin,
    xMax: rawComp.xMax !== undefined ? toNullableFiniteNumber(rawComp.xMax) : base.xMax,
    yMin: rawComp.yMin !== undefined ? toNullableFiniteNumber(rawComp.yMin) : base.yMin,
    yMax: rawComp.yMax !== undefined ? toNullableFiniteNumber(rawComp.yMax) : base.yMax,
    thresholdX: toFiniteNumber(rawComp.thresholdX) ?? base.thresholdX ?? 5,
    thresholdY: toFiniteNumber(rawComp.thresholdY) ?? base.thresholdY ?? 5,
    quadrantLabels,
    showQuadrantLabels: toBool(rawComp.showQuadrantLabels, true),
    showLabel: toBool(rawComp.showLabel, true),
    showLegend: toBool(rawComp.showLegend, true),
    sizeLegend: toBool(rawComp.sizeLegend, true),
  };
  return { value, issues };
}

function toTrimmed(value: unknown): string {
  return toText(value).trim();
}

export function getQuadrantSizeBounds(points: QuadrantPoint[]): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (typeof p.size === 'number' && Number.isFinite(p.size) && p.size > 0) {
      min = Math.min(min, p.size);
      max = Math.max(max, p.size);
    }
  }
  return min === Infinity ? null : { min, max };
}

export function mapQuadrantDiameter(size: number | undefined, minSize: number, maxSize: number): number {
  if (size === undefined || !Number.isFinite(size) || size <= 0) return BUBBLE_DEFAULT_DIAMETER;
  if (maxSize <= minSize) return (BUBBLE_MIN_DIAMETER + BUBBLE_MAX_DIAMETER) / 2;
  const ratio = clamp((size - minSize) / (maxSize - minSize), 0, 1);
  return BUBBLE_MIN_DIAMETER + ratio * (BUBBLE_MAX_DIAMETER - BUBBLE_MIN_DIAMETER);
}

export function computeQuadrantSizeLegend(
  points: QuadrantPoint[],
): { hasPositiveSize: boolean; items: { size: number; diameter: number }[] } {
  const bounds = getQuadrantSizeBounds(points);
  if (!bounds) return { hasPositiveSize: false, items: [] };
  if (bounds.min === bounds.max) {
    return {
      hasPositiveSize: true,
      items: [{ size: bounds.min, diameter: mapQuadrantDiameter(bounds.min, bounds.min, bounds.max) }],
    };
  }
  const mid = (bounds.min + bounds.max) / 2;
  return {
    hasPositiveSize: true,
    items: [bounds.min, mid, bounds.max].map((size) => ({
      size,
      diameter: mapQuadrantDiameter(size, bounds.min, bounds.max),
    })),
  };
}

export function resolveQuadrantDomain(
  values: number[],
  minBound?: number | null,
  maxBound?: number | null,
  fallbackDomain: [number, number] = [0, 10],
): [number, number] {
  let autoMin: number;
  let autoMax: number;
  if (values.length === 0) {
    [autoMin, autoMax] = fallbackDomain;
  } else {
    const dataMin = Math.min(...values);
    const dataMax = Math.max(...values);
    const span = dataMax - dataMin;
    const pad = span > 0 ? span * 0.12 : Math.max(Math.abs(dataMin) * 0.2, 10);
    autoMin = dataMin - pad;
    autoMax = dataMax + pad;
  }
  const min = minBound !== null && minBound !== undefined && Number.isFinite(minBound) ? minBound : autoMin;
  const max = maxBound !== null && maxBound !== undefined && Number.isFinite(maxBound) ? maxBound : autoMax;
  return max > min ? [min, max] : [autoMin, autoMax];
}

interface MarkAreaPair {
  name: string;
  position: 'insideTopLeft' | 'insideTopRight' | 'insideBottomLeft' | 'insideBottomRight';
  color: string;
  c1: [number, number];
  c2: [number, number];
}

export function buildQuadrantBubbleOption(
  props: QuadrantBubbleChartProps,
  env: ChartRenderEnv,
): EChartsCoreOption {
  const narrow = env.width > 0 && env.width < 480;
  const allPoints = Array.isArray(props.points) ? props.points : [];
  const validPoints = allPoints.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const fallbackX = Number.isFinite(props.thresholdX) ? (props.thresholdX as number) : 5;
  const fallbackY = Number.isFinite(props.thresholdY) ? (props.thresholdY as number) : 5;

  const [xMin, xMax] = resolveQuadrantDomain(
    validPoints.map((p) => p.x),
    props.xMin,
    props.xMax,
    [fallbackX - 5, fallbackX + 5],
  );
  const [yMin, yMax] = resolveQuadrantDomain(
    validPoints.map((p) => p.y),
    props.yMin,
    props.yMax,
    [fallbackY - 5, fallbackY + 5],
  );

  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;
  const rawThresholdX = Number.isFinite(props.thresholdX) ? (props.thresholdX as number) : (xMin + xMax) / 2;
  const rawThresholdY = Number.isFinite(props.thresholdY) ? (props.thresholdY as number) : (yMin + yMax) / 2;
  const thresholdX = clamp(rawThresholdX, xMin + xSpan * 0.03, xMax - xSpan * 0.03);
  const thresholdY = clamp(rawThresholdY, yMin + ySpan * 0.03, yMax - ySpan * 0.03);

  const sizeBounds = getQuadrantSizeBounds(validPoints);
  const minSize = sizeBounds?.min ?? 1;
  const maxSize = sizeBounds?.max ?? 1;

  const groupMap = new Map<string, QuadrantPoint[]>();
  for (const p of validPoints) {
    const g = (p.group ?? '').trim() || '默认组';
    const list = groupMap.get(g);
    if (list) list.push(p);
    else groupMap.set(g, [p]);
  }

  const groupEntries = Array.from(groupMap.entries());
  const hasMultipleGroups = groupEntries.length > 1;
  if (groupEntries.length === 0) groupEntries.push(['默认组', []]);

  const palette = buildPalette(props.accentColor || env.accent);
  const labels = normalizeQuadrantLabels(props.quadrantLabels);
  const showQuadrantLabels = props.showQuadrantLabels !== false;

  const markPairs: MarkAreaPair[] = [
    { name: labels.topLeft, position: 'insideTopLeft', color: hexToRgba('#52c41a', 0.08), c1: [xMin, thresholdY], c2: [thresholdX, yMax] },
    { name: labels.topRight, position: 'insideTopRight', color: hexToRgba('#2f6bff', 0.08), c1: [thresholdX, thresholdY], c2: [xMax, yMax] },
    { name: labels.bottomLeft, position: 'insideBottomLeft', color: hexToRgba('#94a3b8', 0.08), c1: [xMin, yMin], c2: [thresholdX, thresholdY] },
    { name: labels.bottomRight, position: 'insideBottomRight', color: hexToRgba('#f5222d', 0.05), c1: [thresholdX, yMin], c2: [xMax, thresholdY] },
  ];

  const labelWidth = narrow ? 80 : 112;
  const fontSize = narrow ? 10 : 11;

  const series = groupEntries.map(([groupName, groupPoints], gIndex) => {
    const groupColor = palette[gIndex % palette.length] ?? DEFAULT_CHART_PALETTE[0];
    const data = groupPoints.map((p) => ({
      value: [p.x, p.y, mapQuadrantDiameter(p.size, minSize, maxSize)],
      name: p.name || '未命名',
      ...(p.color ? { itemStyle: { color: p.color } } : {}),
    }));

    const baseSeries: Record<string, unknown> = {
      type: 'scatter',
      name: groupName,
      data,
      dimensions: ['x', 'y', 'diameter'],
      encode: { x: 0, y: 1 },
      symbolSize: (val: unknown) =>
        Array.isArray(val) && typeof val[2] === 'number' ? val[2] : BUBBLE_DEFAULT_DIAMETER,
      itemStyle: {
        color: groupColor,
        opacity: 0.85,
        borderColor: '#ffffff',
        borderWidth: 1.5,
        shadowBlur: 4,
        shadowColor: 'rgba(15, 23, 42, 0.14)',
      },
      label: {
        show: props.showLabel !== false,
        position: 'top',
        distance: 8,
        formatter: (p: { name?: string }) => p.name ?? '',
        fontSize,
        color: env.ink,
        backgroundColor: env.labelBg,
        borderRadius: 4,
        padding: [3, 5] as [number, number],
        width: labelWidth,
        overflow: 'truncate',
      },
      labelLayout: {
        moveOverlap: 'shiftY',
        hideOverlap: true,
      },
      labelLine: {
        show: props.showLabel !== false,
        length: 8,
        length2: 6,
        lineStyle: { color: env.muted, width: 1, opacity: 0.65 },
      },
      emphasis: {
        scale: false,
        itemStyle: { opacity: 1, shadowBlur: 10, shadowColor: 'rgba(15, 23, 42, 0.25)' },
        label: { show: true },
      },
    };

    if (gIndex === 0) {
      baseSeries.markArea = {
        silent: true,
        animation: false,
        data: markPairs.map((pair) => [
          {
            name: pair.name,
            coord: pair.c1,
            itemStyle: { color: pair.color },
            label: {
              show: showQuadrantLabels,
              position: pair.position,
              distance: 8,
              fontSize: narrow ? 10 : 12,
              fontWeight: 600,
              color: env.muted,
            },
          },
          { coord: pair.c2 },
        ]),
      };
      baseSeries.markLine = {
        silent: true,
        animation: false,
        symbol: 'none',
        label: { show: false },
        lineStyle: { type: 'dashed', width: 1.2, color: hexToRgba(props.accentColor || env.accent, 0.55) },
        data: [{ xAxis: thresholdX }, { yAxis: thresholdY }],
      };
    }

    return baseSeries;
  });

  const axisNameFontSize = narrow ? 10 : 11;

  return {
    animation: false,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
    grid: {
      left: narrow ? 4 : 10,
      right: narrow ? 10 : 20,
      top: hasMultipleGroups && props.showLegend !== false ? 38 : 16,
      bottom: narrow ? 38 : 44,
      containLabel: true,
    },
    legend: {
      show: hasMultipleGroups && props.showLegend !== false,
      top: 0,
      left: 4,
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 12,
      textStyle: { fontSize: 11, color: env.muted },
      type: 'plain',
      width: '92%',
    },
    tooltip: {
      trigger: 'item',
      confine: true,
      ...COMMON_TOOLTIP_STYLE,
      formatter: (params: { seriesIndex?: number; dataIndex?: number; marker?: string }) => {
        const sIdx = params.seriesIndex ?? 0;
        const list = groupEntries[sIdx]?.[1] ?? [];
        const point = list[params.dataIndex ?? -1];
        if (!point) return '';
        const groupText = (point.group ?? '').trim();
        const lines: string[] = [
          `<div style="font-weight:600;margin-bottom:4px;">${params.marker ?? ''}${escapeHtml(point.name || '未命名')}</div>`,
        ];
        if (groupText) {
          lines.push(`<div style="opacity:0.82;font-size:11px;margin-bottom:4px;">分组：${escapeHtml(groupText)}</div>`);
        }
        const xName = props.xName || 'X';
        const yName = props.yName || 'Y';
        lines.push(`<div>${escapeHtml(xName)}：${formatNumber(point.x)}　${escapeHtml(yName)}：${formatNumber(point.y)}</div>`);
        if (typeof point.size === 'number' && Number.isFinite(point.size)) {
          lines.push(`<div>${escapeHtml(props.sizeName || '规模')}：${formatNumber(point.size)}</div>`);
        }
        if (point.note && point.note.trim()) {
          lines.push(`<div style="margin-top:5px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.16);color:#e2e8f0;">${escapeTooltipText(point.note)}</div>`);
        }
        return lines.join('');
      },
    },
    xAxis: {
      type: 'value',
      min: xMin,
      max: xMax,
      scale: true,
      name: props.xName || '实施难度',
      nameLocation: 'middle',
      nameGap: narrow ? 24 : 28,
      nameTextStyle: { color: env.muted, fontSize: axisNameFontSize },
      axisLabel: { color: env.muted, fontSize: narrow ? 10 : 11, hideOverlap: true, formatter: (value: number) => String(Number(value.toFixed(2))) },
      axisLine: { show: true, lineStyle: { color: env.line } },
      splitLine: { show: true, lineStyle: { color: env.line, type: 'dotted' } },
    },
    yAxis: {
      type: 'value',
      min: yMin,
      max: yMax,
      scale: true,
      name: props.yName || '业务价值',
      nameLocation: 'end',
      nameGap: 8,
      nameTextStyle: { color: env.muted, fontSize: axisNameFontSize },
      axisLabel: { color: env.muted, fontSize: narrow ? 10 : 11, hideOverlap: true, formatter: (value: number) => String(Number(value.toFixed(2))) },
      axisLine: { show: true, lineStyle: { color: env.line } },
      splitLine: { show: true, lineStyle: { color: env.line, type: 'dotted' } },
    },
    series,
  } as EChartsCoreOption;
}
