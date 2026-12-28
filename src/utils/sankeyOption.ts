import type { EChartsCoreOption } from 'echarts/core';
import type { SankeyChartProps, SankeyLink, SankeyNode } from '../types/article';
import {
  COMMON_TOOLTIP_STYLE,
  buildPalette,
  clamp,
  createChartItemId,
  escapeHtml,
  formatNumber,
  isPlainObject,
  sanitizeChartSourceUrl,
  toBool,
  toFiniteNumber,
  toText,
  type ChartImportIssue,
  type ChartRenderEnv,
} from './chartCommon';

export const SANKEY_PROP_KEYS: (keyof SankeyChartProps)[] = [
  'title',
  'subtitle',
  'sourceNote',
  'sourceUrl',
  'accentColor',
  'unit',
  'nodes',
  'links',
  'nodeWidth',
  'nodePadding',
  'showBalanceHint',
];

const NODE_WHITELIST_KEYS = new Set(['id', 'name', 'color']);
const LINK_WHITELIST_KEYS = new Set(['source', 'target', 'value', 'label']);

export interface SankeyModelNode {
  id: string;
  name: string;
  color?: string;
}

export interface SankeyModelLink {
  source: string;
  target: string;
  value: number;
  label?: string;
}

export interface SankeyNodeStats {
  id: string;
  name: string;
  inSum: number;
  outSum: number;
  inCount: number;
  outCount: number;
  depth: number;
}

export interface SankeyModel {
  nodes: SankeyModelNode[];
  links: SankeyModelLink[];
  nodeStats: Map<string, SankeyNodeStats>;
  maxDepth: number;
  duplicateNodeIds: string[];
  skippedNodeCount: number;
  rejectedLinkCount: number;
  cycleLinkCount: number;
  mergedLinkCount: number;
}

function canReach(adjacency: Map<string, string[]>, start: string, target: string): boolean {
  if (start === target) return true;
  const visited = new Set<string>([start]);
  const queue: string[] = [start];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const nexts = adjacency.get(cur);
    if (!nexts) continue;
    for (const next of nexts) {
      if (next === target) return true;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

/** 构建严格 DAG 的桑基模型：过滤自环/非法值/未知端点，合并同向重复边，增量剔除成环边 */
export function buildSankeyModel(rawNodes: unknown, rawLinks: unknown): SankeyModel {
  const nodes: SankeyModelNode[] = [];
  const nodeIds = new Set<string>();
  const duplicateNodeIds: string[] = [];
  let skippedNodeCount = 0;

  if (Array.isArray(rawNodes)) {
    for (const item of rawNodes) {
      if (!isPlainObject(item)) {
        skippedNodeCount += 1;
        continue;
      }
      const id = toText(item.id).trim();
      if (!id) {
        skippedNodeCount += 1;
        continue;
      }
      if (nodeIds.has(id)) {
        if (!duplicateNodeIds.includes(id)) duplicateNodeIds.push(id);
        continue;
      }
      nodeIds.add(id);
      const name = toText(item.name).trim() || `节点 ${nodes.length + 1}`;
      const color = typeof item.color === 'string' ? item.color.trim() : '';
      nodes.push({ id, name, ...(color ? { color } : {}) });
    }
  }

  interface MergedCandidate {
    source: string;
    target: string;
    value: number;
    label: string;
  }
  const candidateMap = new Map<string, MergedCandidate>();
  let rejectedLinkCount = 0;
  let mergedLinkCount = 0;

  if (Array.isArray(rawLinks)) {
    for (const item of rawLinks) {
      if (!isPlainObject(item)) {
        rejectedLinkCount += 1;
        continue;
      }
      const source = toText(item.source).trim();
      const target = toText(item.target).trim();
      const value = toFiniteNumber(item.value);
      if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target) || source === target || value === null || value <= 0) {
        rejectedLinkCount += 1;
        continue;
      }
      const key = `${source}\u0001${target}`;
      const existing = candidateMap.get(key);
      if (existing) {
        existing.value += value;
        if (!existing.label) existing.label = toText(item.label).trim();
        mergedLinkCount += 1;
      } else {
        candidateMap.set(key, { source, target, value, label: toText(item.label).trim() });
      }
    }
  }

  const adjacency = new Map<string, string[]>();
  for (const n of nodes) {
    adjacency.set(n.id, []);
  }

  const accepted: SankeyModelLink[] = [];
  let cycleLinkCount = 0;
  for (const candidate of candidateMap.values()) {
    if (canReach(adjacency, candidate.target, candidate.source)) {
      cycleLinkCount += 1;
      continue;
    }
    accepted.push({
      source: candidate.source,
      target: candidate.target,
      value: candidate.value,
      ...(candidate.label ? { label: candidate.label } : {}),
    });
    adjacency.get(candidate.source)?.push(candidate.target);
  }

  const inSum = new Map<string, number>();
  const outSum = new Map<string, number>();
  const inCount = new Map<string, number>();
  const outCount = new Map<string, number>();
  const indegree = new Map<string, number>();
  const depth = new Map<string, number>();
  for (const n of nodes) {
    inSum.set(n.id, 0);
    outSum.set(n.id, 0);
    inCount.set(n.id, 0);
    outCount.set(n.id, 0);
    indegree.set(n.id, 0);
    depth.set(n.id, 0);
  }

  for (const link of accepted) {
    outSum.set(link.source, (outSum.get(link.source) ?? 0) + link.value);
    inSum.set(link.target, (inSum.get(link.target) ?? 0) + link.value);
    outCount.set(link.source, (outCount.get(link.source) ?? 0) + 1);
    inCount.set(link.target, (inCount.get(link.target) ?? 0) + 1);
    indegree.set(link.target, (indegree.get(link.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const n of nodes) {
    if ((indegree.get(n.id) ?? 0) === 0) queue.push(n.id);
  }
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    for (const v of adjacency.get(u) ?? []) {
      depth.set(v, Math.max(depth.get(v) ?? 0, (depth.get(u) ?? 0) + 1));
      const nextDeg = (indegree.get(v) ?? 1) - 1;
      indegree.set(v, nextDeg);
      if (nextDeg === 0) queue.push(v);
    }
  }

  const nodeStats = new Map<string, SankeyNodeStats>();
  let maxDepth = 0;
  for (const n of nodes) {
    const d = depth.get(n.id) ?? 0;
    maxDepth = Math.max(maxDepth, d);
    nodeStats.set(n.id, {
      id: n.id,
      name: n.name,
      inSum: inSum.get(n.id) ?? 0,
      outSum: outSum.get(n.id) ?? 0,
      inCount: inCount.get(n.id) ?? 0,
      outCount: outCount.get(n.id) ?? 0,
      depth: d,
    });
  }
  return {
    nodes,
    links: accepted,
    nodeStats,
    maxDepth,
    duplicateNodeIds,
    skippedNodeCount,
    rejectedLinkCount,
    cycleLinkCount,
    mergedLinkCount,
  };
}

export interface SankeyBalanceItem {
  id: string;
  name: string;
  inSum: number;
  outSum: number;
  diff: number;
  kind: 'loss' | 'supplement';
  absDiff: number;
}

export function computeSankeyBalance(model: SankeyModel): SankeyBalanceItem[] {
  const items: SankeyBalanceItem[] = [];
  for (const stats of model.nodeStats.values()) {
    if (stats.inCount <= 0 || stats.outCount <= 0) continue;
    const diff = stats.inSum - stats.outSum;
    const eps = 1e-6 * Math.max(1, stats.inSum, stats.outSum);
    if (Math.abs(diff) <= eps) continue;
    items.push({
      id: stats.id,
      name: stats.name,
      inSum: stats.inSum,
      outSum: stats.outSum,
      diff,
      kind: diff > 0 ? 'loss' : 'supplement',
      absDiff: Math.abs(diff),
    });
  }
  items.sort((a, b) => b.absDiff - a.absDiff);
  return items;
}

export function formatSankeyBalanceSummary(
  items: SankeyBalanceItem[],
  unit = '',
): { text: string; title: string; hasImbalance: boolean } {
  if (items.length === 0) {
    const text = '各中转节点流入与流出基本闭合（纯源头与终点不计损耗差额）。';
    return { text, title: text, hasImbalance: false };
  }
  const describe = (item: SankeyBalanceItem) =>
    item.kind === 'loss'
      ? `${item.name}：损耗/未分配 ${formatNumber(item.absDiff)}${unit}`
      : `${item.name}：外部补充 ${formatNumber(item.absDiff)}${unit}`;
  const top3 = items.slice(0, 3).map(describe).join('；');
  const text = `${items.length} 个中转节点存在流量差额：${top3}${items.length > 3 ? ' 等' : ''}`;
  const title = items.map((item) => `${describe(item)}（流入 ${formatNumber(item.inSum)} / 流出 ${formatNumber(item.outSum)}）`).join('\n');
  return { text, title, hasImbalance: true };
}

export function normalizeSankeyPropsLossless(merged: SankeyChartProps): SankeyChartProps {
  const raw = merged as unknown as Record<string, unknown>;
  const nodes: SankeyNode[] = [];
  const seenNodeIds = new Set<string>();
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  for (const item of rawNodes) {
    if (!isPlainObject(item)) continue;
    let id = toText(item.id).trim();
    if (!id || seenNodeIds.has(id)) {
      id = createChartItemId('node_');
      while (seenNodeIds.has(id)) id = createChartItemId('node_');
    }
    seenNodeIds.add(id);
    nodes.push({
      id,
      name: toText(item.name),
      color: typeof item.color === 'string' ? item.color.trim() : '',
    });
  }

  const links: SankeyLink[] = [];
  const rawLinks = Array.isArray(raw.links) ? raw.links : [];
  for (const item of rawLinks) {
    if (!isPlainObject(item)) continue;
    links.push({
      source: toText(item.source).trim(),
      target: toText(item.target).trim(),
      value: toFiniteNumber(item.value) ?? 0,
      label: toText(item.label),
    });
  }

  return {
    ...merged,
    title: toText(raw.title),
    subtitle: toText(raw.subtitle),
    sourceNote: toText(raw.sourceNote),
    sourceUrl: sanitizeChartSourceUrl(raw.sourceUrl),
    accentColor: toText(raw.accentColor).trim(),
    unit: toText(raw.unit),
    nodes,
    links,
    nodeWidth: clamp(toFiniteNumber(raw.nodeWidth) ?? 18, 8, 40),
    nodePadding: clamp(toFiniteNumber(raw.nodePadding) ?? 12, 4, 40),
    showBalanceHint: toBool(raw.showBalanceHint, true),
  };
}

export function normalizeSankeyPropsForImport(
  rawComp: Record<string, unknown>,
  defaults: SankeyChartProps,
): { value: SankeyChartProps; issues: ChartImportIssue[] } {
  const issues: ChartImportIssue[] = [];
  const nodes: SankeyNode[] = [];
  const nodeIds = new Set<string>();
  const dupNodeIds = new Set<string>();
  let missingNodeIdCount = 0;
  let nodeShapeWarned = false;
  let nodeExtraWarned = false;

  const rawNodes = rawComp.nodes !== undefined ? rawComp.nodes : defaults.nodes;
  if (rawNodes !== undefined && !Array.isArray(rawNodes)) {
    issues.push({ severity: 'warning', field: 'nodes', message: 'nodes 非数组，已重置为默认示例节点' });
  } else if (Array.isArray(rawNodes)) {
    for (const item of rawNodes) {
      if (!isPlainObject(item)) {
        nodeShapeWarned = true;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!NODE_WHITELIST_KEYS.has(key)) nodeExtraWarned = true;
      }
      let id = toText(item.id).trim();
      if (!id) {
        id = createChartItemId('node_');
        missingNodeIdCount += 1;
      } else if (nodeIds.has(id)) {
        dupNodeIds.add(id);
        continue;
      }
      nodeIds.add(id);
      nodes.push({
        id,
        name: toText(item.name).trim() || `节点 ${nodes.length + 1}`,
        color: typeof item.color === 'string' ? item.color.trim() : '',
      });
    }
  }

  for (const id of dupNodeIds) {
    issues.push({ severity: 'error', field: 'nodes', message: `nodes.id 重复："${id}"，同一组件内节点 ID 必须唯一` });
  }
  if (nodeShapeWarned) {
    issues.push({ severity: 'warning', field: 'nodes', message: '已剔除 nodes 中非对象元素' });
  }
  if (nodeExtraWarned) {
    issues.push({ severity: 'warning', field: 'nodes', message: '已按白名单清理节点中的多余字段' });
  }
  if (missingNodeIdCount > 0) {
    issues.push({ severity: 'warning', field: 'nodes', message: `已为 ${missingNodeIdCount} 个缺少 ID 的节点自动补齐 node_ 前缀 ID` });
  }

  const candidateLinks: { source: string; target: string; value: unknown; label?: string }[] = [];
  const rawLinks = rawComp.links !== undefined ? rawComp.links : defaults.links;
  let linkShapeWarned = false;
  let linkExtraWarned = false;
  if (rawLinks !== undefined && !Array.isArray(rawLinks)) {
    issues.push({ severity: 'warning', field: 'links', message: 'links 非数组，已忽略' });
  } else if (Array.isArray(rawLinks)) {
    for (const item of rawLinks) {
      if (!isPlainObject(item)) {
        linkShapeWarned = true;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!LINK_WHITELIST_KEYS.has(key)) linkExtraWarned = true;
      }
      candidateLinks.push({
        source: toText(item.source).trim(),
        target: toText(item.target).trim(),
        value: item.value,
        label: toText(item.label),
      });
    }
  }

  const model = buildSankeyModel(nodes, candidateLinks);
  const links: SankeyLink[] = model.links.map((link) => ({
    source: link.source,
    target: link.target,
    value: link.value,
    label: link.label ?? '',
  }));

  if (linkShapeWarned || linkExtraWarned) {
    issues.push({ severity: 'warning', field: 'links', message: '已按白名单清理连线中的非对象项或多余字段' });
  }
  if (model.rejectedLinkCount > 0) {
    issues.push({
      severity: 'warning',
      field: 'links',
      message: `已剔除 ${model.rejectedLinkCount} 条非法连线（端点不存在、自环或 value ≤ 0 / 非数值）`,
    });
  }
  if (model.cycleLinkCount > 0) {
    issues.push({ severity: 'warning', field: 'links', message: `已剔除 ${model.cycleLinkCount} 条会形成循环流向的连线（桑基图要求 DAG 拓扑）` });
  }
  if (model.mergedLinkCount > 0) {
    issues.push({ severity: 'warning', field: 'links', message: `已合并 ${model.mergedLinkCount} 条重复 (source,target) 连线并累加 value` });
  }

  const rawUrl = rawComp.sourceUrl !== undefined ? rawComp.sourceUrl : defaults.sourceUrl;
  const cleanUrl = sanitizeChartSourceUrl(rawUrl);
  if (toText(rawUrl).trim() && !cleanUrl) {
    issues.push({ severity: 'warning', field: 'sourceUrl', message: '已移除危险的 sourceUrl 链接' });
  }

  return {
    value: {
      ...defaults,
      title: rawComp.title !== undefined ? toText(rawComp.title) : defaults.title,
      subtitle: rawComp.subtitle !== undefined ? toText(rawComp.subtitle) : defaults.subtitle,
      sourceNote: rawComp.sourceNote !== undefined ? toText(rawComp.sourceNote) : defaults.sourceNote,
      sourceUrl: cleanUrl,
      accentColor: rawComp.accentColor !== undefined ? toText(rawComp.accentColor).trim() : defaults.accentColor,
      unit: rawComp.unit !== undefined ? toText(rawComp.unit) : defaults.unit,
      nodes,
      links,
      nodeWidth: clamp(toFiniteNumber(rawComp.nodeWidth) ?? (defaults.nodeWidth as number), 8, 40),
      nodePadding: clamp(toFiniteNumber(rawComp.nodePadding) ?? (defaults.nodePadding as number), 4, 40),
      showBalanceHint: toBool(rawComp.showBalanceHint, true),
    },
    issues,
  };
}

export function collectSankeyRenderWarnings(props: SankeyChartProps): string[] {
  const model = buildSankeyModel(props.nodes, props.links);
  const warnings: string[] = [];
  if (model.rejectedLinkCount > 0) {
    warnings.push(`${model.rejectedLinkCount} 条连线因端点未选、自环或数值 ≤ 0 暂未绘制（连线值须为大于 0 的数值）。`);
  }
  if (model.cycleLinkCount > 0) {
    warnings.push(`${model.cycleLinkCount} 条连线会形成循环流向，当前已临时隐藏（桑基图需保持无环拓扑）。`);
  }
  return warnings;
}

export function buildSankeyOption(
  props: SankeyChartProps,
  env: ChartRenderEnv,
): EChartsCoreOption {
  const model = buildSankeyModel(props.nodes, props.links);
  const width = env.width > 0 ? env.width : 640;
  const narrow = width < 420;
  const labelWidth = clamp(Math.round(width * 0.2), 56, narrow ? 80 : 112);
  const fontSize = narrow ? 10 : 12;
  const unit = props.unit ?? '';
  const palette = buildPalette(props.accentColor || env.accent);
  const nodeById = new Map(model.nodes.map((n) => [n.id, n]));
  const linkByPair = new Map(model.links.map((l) => [`${l.source}\u0001${l.target}`, l]));

  const nodeData = model.nodes.map((node, index) => {
    const stats = model.nodeStats.get(node.id);
    const color = (node.color && node.color.trim()) || palette[index % palette.length];
    const position = stats && (stats.depth === model.maxDepth || stats.outCount === 0) ? 'left' : 'right';
    return {
      id: node.id,
      name: node.name,
      itemStyle: { color },
      label: { position },
    };
  });

  const linkData = model.links.map((link) => ({
    source: link.source,
    target: link.target,
    value: link.value,
  }));

  return {
    animation: false,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
    tooltip: {
      trigger: 'item',
      confine: true,
      ...COMMON_TOOLTIP_STYLE,
      formatter: (params: {
        dataType?: string;
        value?: unknown;
        data?: { id?: string; source?: string; target?: string; value?: unknown };
      }) => {
        const data = params.data;
        if (!data) return '';
        if (params.dataType === 'edge') {
          const sourceId = toText(data.source);
          const targetId = toText(data.target);
          const sourceName = nodeById.get(sourceId)?.name || sourceId;
          const targetName = nodeById.get(targetId)?.name || targetId;
          const linkMeta = linkByPair.get(`${sourceId}\u0001${targetId}`);
          const value = toFiniteNumber(data.value ?? params.value) ?? 0;
          const lines = [
            `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(sourceName)} → ${escapeHtml(targetName)}</div>`,
            `<div>流量：${formatNumber(value)}${unit ? ` ${escapeHtml(unit)}` : ''}</div>`,
          ];
          if (linkMeta?.label) {
            lines.push(`<div style="margin-top:4px;color:#e2e8f0;">${escapeHtml(linkMeta.label)}</div>`);
          }
          return lines.join('');
        }
        const id = toText(data.id);
        const stats = model.nodeStats.get(id);
        if (!stats) return escapeHtml(nodeById.get(id)?.name || id);
        const lines = [
          `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(stats.name)}</div>`,
          `<div>流入合计：${formatNumber(stats.inSum)}${unit ? ` ${escapeHtml(unit)}` : ''}</div>`,
          `<div>流出合计：${formatNumber(stats.outSum)}${unit ? ` ${escapeHtml(unit)}` : ''}</div>`,
        ];
        if (stats.inCount > 0 && stats.outCount > 0) {
          const diff = stats.inSum - stats.outSum;
          const eps = 1e-6 * Math.max(1, stats.inSum, stats.outSum);
          if (Math.abs(diff) > eps) {
            const label = diff > 0 ? '损耗/未分配' : '外部补充';
            lines.push(`<div style="margin-top:4px;color:#fcd34d;">${label}：${formatNumber(Math.abs(diff))}${unit ? ` ${escapeHtml(unit)}` : ''}</div>`);
          }
        }
        return lines.join('');
      },
    },
    series: [
      {
        type: 'sankey',
        data: nodeData,
        links: linkData,
        nodeWidth: clamp(props.nodeWidth ?? 18, 8, 40),
        nodeGap: clamp(props.nodePadding ?? 12, 4, 40),
        nodeAlign: 'justify',
        layoutIterations: 32,
        draggable: false,
        animation: false,
        left: narrow ? 8 : 14,
        right: narrow ? 8 : 14,
        top: 14,
        bottom: 14,
        label: {
          show: true,
          position: 'right',
          color: env.ink,
          fontSize,
          width: labelWidth,
          overflow: 'truncate',
          formatter: (params: { name?: string; data?: { id?: string; name?: string } }) => {
            const id = toText(params.data?.id);
            return nodeById.get(id)?.name || params.data?.name || params.name || id;
          },
        },
        labelLine: { show: false },
        lineStyle: {
          color: 'source',
          opacity: 0.26,
          curveness: 0.5,
        },
        itemStyle: {
          borderWidth: 0,
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: { opacity: 0.45 },
        },
      },
    ],
  } as EChartsCoreOption;
}
