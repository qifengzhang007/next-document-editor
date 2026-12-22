import { v4 as uuidv4 } from 'uuid';
import type {
  RelationGraphGroup,
  RelationGraphLine,
  RelationGraphNode,
  RelationNodeShape,
} from '../types/article';

/** 生成关系图数据标识（node_UUID / line_UUID / group_UUID） */
export function createRelationId(prefix: 'node' | 'line' | 'group'): string {
  return `${prefix}_${uuidv4()}`;
}

/** 取节点文本首字作为无头像时的占位字符 */
export function getRelationNodeInitial(text: string | undefined | null): string {
  const trimmed = (text ?? '').trim();
  return trimmed ? Array.from(trimmed)[0] : '?';
}

/** 解析节点宽度：节点自定义宽度优先，否则使用组件默认宽度 */
export function resolveRelationNodeWidth(
  node: Pick<RelationGraphNode, 'width'>,
  fallback: number,
): number {
  const fallbackWidth = Number.isFinite(fallback) && fallback > 0 ? fallback : 80;
  if (typeof node.width === 'number' && Number.isFinite(node.width) && node.width > 0) {
    return Math.max(20, Math.round(node.width));
  }
  return Math.max(20, Math.round(fallbackWidth));
}

/** 解析节点高度：节点自定义高度优先；外部标签形态的默认高度自动预留标签空间 */
export function resolveRelationNodeHeight(
  node: Pick<RelationGraphNode, 'height' | 'shape' | 'labelPosition'>,
  fallback: number,
  defaultShape?: RelationNodeShape,
): number {
  const fallbackHeight = Number.isFinite(fallback) && fallback > 0 ? fallback : 40;
  if (typeof node.height === 'number' && Number.isFinite(node.height) && node.height > 0) {
    return Math.max(16, Math.round(node.height));
  }
  const rawShape = node.shape && node.shape !== 'auto' ? node.shape : defaultShape ?? 'auto';
  const labelPos = node.labelPosition ?? (rawShape === 'heroBanner' ? 'inside' : 'bottom');
  let extra = 0;
  if (
    (rawShape === 'circle' || rawShape === 'photoRect') &&
    labelPos !== 'inside' &&
    labelPos !== 'left' &&
    labelPos !== 'right'
  ) {
    extra = 24;
  }
  const minHeight = rawShape === 'portraitCard' ? 200 : rawShape === 'heroBanner' ? 160 : 16;
  return Math.max(16, minHeight, Math.round(fallbackHeight) + extra);
}

/** 补齐并校验单个节点数据（兼容旧数据缺失字段） */
export function normalizeRelationGraphNode(
  node: Partial<RelationGraphNode>,
): RelationGraphNode {
  const {
    fields,
    badges,
    avatars,
    ...rest
  } = node;
  return {
    ...rest,
    id: node.id || createRelationId('node'),
    text: node.text ?? '',
    color: node.color || '#2f6bff',
    borderColor: node.borderColor || '#ffffff',
    icon: node.icon ?? '',
    description: node.description ?? '',
    subtitle: node.subtitle ?? '',
    tags: Array.isArray(node.tags) ? node.tags.map((tag) => String(tag)).filter(Boolean) : [],
    badge: node.badge ?? '',
    badgeColor: node.badgeColor ?? '',
    fontColor: node.fontColor ?? '',
    shape: node.shape ?? 'auto',
    level: typeof node.level === 'number' && Number.isFinite(node.level) ? node.level : 0,
    groupId: node.groupId ?? '',
    ...(Array.isArray(fields)
      ? {
          fields: fields
            .filter((item) => item && typeof item.text === 'string')
            .map((item) => ({
              text: item.text,
              ...(item.icon ? { icon: item.icon } : {}),
              ...(item.color ? { color: item.color } : {}),
            })),
        }
      : {}),
    ...(Array.isArray(badges)
      ? { badges: badges.filter((item) => item && item.text).map((item) => ({ ...item })) }
      : {}),
    ...(Array.isArray(avatars) ? { avatars: avatars.map((item) => String(item)) } : {}),
    ...(typeof node.width === 'number' && Number.isFinite(node.width) && node.width > 0
      ? { width: Math.round(node.width) }
      : {}),
    ...(typeof node.height === 'number' && Number.isFinite(node.height) && node.height > 0
      ? { height: Math.round(node.height) }
      : {}),
    ...(typeof node.x === 'number' && Number.isFinite(node.x) ? { x: Math.round(node.x) } : {}),
    ...(typeof node.y === 'number' && Number.isFinite(node.y) ? { y: Math.round(node.y) } : {}),
    ...(node.fixed ? { fixed: true } : {}),
    data: node.data && typeof node.data === 'object' ? { ...node.data } : {},
  };
}

/** 补齐并校验单条连线数据 */
export function normalizeRelationGraphLine(line: Partial<RelationGraphLine>): RelationGraphLine {
  return {
    id: line.id || createRelationId('line'),
    from: line.from ?? '',
    to: line.to ?? '',
    text: line.text ?? '',
    color: line.color ?? '',
    fontColor: line.fontColor ?? '',
    ...(typeof line.width === 'number' && Number.isFinite(line.width) && line.width > 0
      ? { width: Math.round(line.width) }
      : {}),
    ...(line.dashed ? { dashed: true } : {}),
    ...(line.startArrow ? { startArrow: true } : {}),
    ...(line.endArrow ? { endArrow: true } : {}),
    ...(line.shape ? { shape: line.shape } : {}),
    kind: line.kind ?? 'default',
    ...(typeof line.labelOffsetX === 'number' && Number.isFinite(line.labelOffsetX)
      ? { labelOffsetX: line.labelOffsetX }
      : {}),
    ...(typeof line.labelOffsetY === 'number' && Number.isFinite(line.labelOffsetY)
      ? { labelOffsetY: line.labelOffsetY }
      : {}),
    ...(line.labelBgColor ? { labelBgColor: line.labelBgColor } : {}),
    ...(line.labelRotate ? { labelRotate: true } : {}),
    data: line.data && typeof line.data === 'object' ? { ...line.data } : {},
  };
}

/** 将颜色转换为带透明度的 rgba（支持 #rgb / #rrggbb，其他格式原样返回） */
export function withColorAlpha(color: string, alpha: number): string {
  const value = color.trim();
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(value);
  if (!match) {
    return value;
  }
  const hex = match[1];
  const full = hex.length === 3
    ? hex.split('').map((char) => char + char).join('')
    : hex;
  const red = parseInt(full.slice(0, 2), 16);
  const green = parseInt(full.slice(2, 4), 16);
  const blue = parseInt(full.slice(4, 6), 16);
  const clamped = Math.min(1, Math.max(0, alpha));
  return `rgba(${red}, ${green}, ${blue}, ${clamped})`;
}

/** 解析节点形态：节点自身形态优先，否则使用组件默认形态 */
export function resolveRelationNodeShape(
  node: Pick<RelationGraphNode, 'shape'>,
  fallback: RelationNodeShape = 'circle',
): RelationNodeShape {
  if (node.shape && node.shape !== 'auto') {
    return node.shape;
  }
  return fallback && fallback !== 'auto' ? fallback : 'circle';
}

/** 校验并规范化节点与连线列表，过滤无效连线 */
export function normalizeRelationGraphData(
  nodes: Array<Partial<RelationGraphNode>>,
  lines: Array<Partial<RelationGraphLine>>,
): { nodes: RelationGraphNode[]; lines: RelationGraphLine[] } {
  const normalizedNodes = nodes.map((node) => normalizeRelationGraphNode(node));
  const nodeIds = new Set(normalizedNodes.map((node) => node.id));
  const normalizedLines = lines
    .map((line) => normalizeRelationGraphLine(line))
    .filter((line) => nodeIds.has(line.from) && nodeIds.has(line.to));
  return { nodes: normalizedNodes, lines: normalizedLines };
}

/** 扁平的树关系索引（父子、层级深度、根节点） */
export interface RelationTreeIndex {
  rootId: string;
  rootIds: string[];
  parentOf: Map<string, string>;
  childrenOf: Map<string, string[]>;
  depthOf: Map<string, number>;
}

/** 根据节点与连线构建树关系索引（自动去重并避免环导致死循环） */
export function buildRelationTreeIndex(
  nodes: RelationGraphNode[],
  lines: RelationGraphLine[],
  preferredRootId?: string,
): RelationTreeIndex {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const childrenOf = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  const seenChild = new Set<string>();

  for (const line of lines) {
    if (!nodeIds.has(line.from) || !nodeIds.has(line.to) || line.from === line.to) {
      continue;
    }
    const childKey = `${line.from}->${line.to}`;
    if (seenChild.has(childKey)) {
      continue;
    }
    seenChild.add(childKey);
    if (!childrenOf.has(line.from)) {
      childrenOf.set(line.from, []);
    }
    childrenOf.get(line.from)!.push(line.to);
    if (!parentOf.has(line.to)) {
      parentOf.set(line.to, line.from);
    }
  }

  let rootIds = nodes.filter((node) => !parentOf.has(node.id)).map((node) => node.id);
  if (preferredRootId && nodeIds.has(preferredRootId)) {
    rootIds = [preferredRootId, ...rootIds.filter((id) => id !== preferredRootId)];
  }
  if (rootIds.length === 0 && nodes.length > 0) {
    rootIds = [nodes[0].id];
  }

  const depthOf = new Map<string, number>();
  const visit = (id: string, depth: number): void => {
    if (depthOf.has(id) || depth > 64) {
      return;
    }
    depthOf.set(id, depth);
    for (const child of childrenOf.get(id) ?? []) {
      visit(child, depth + 1);
    }
  };
  for (const rootId of rootIds) {
    visit(rootId, 0);
  }
  for (const node of nodes) {
    if (!depthOf.has(node.id)) {
      depthOf.set(node.id, 0);
      rootIds.push(node.id);
    }
  }

  return {
    rootId: rootIds[0] ?? '',
    rootIds,
    parentOf,
    childrenOf,
    depthOf,
  };
}

/** 收集被折叠节点下所有需要隐藏的后代节点ID */
export function collectCollapsedDescendantIds(
  childrenOf: Map<string, string[]>,
  collapsedIds: Iterable<string>,
): Set<string> {
  const hidden = new Set<string>();
  const walk = (id: string): void => {
    for (const child of childrenOf.get(id) ?? []) {
      if (hidden.has(child)) {
        continue;
      }
      hidden.add(child);
      walk(child);
    }
  };
  for (const id of collapsedIds) {
    walk(id);
  }
  return hidden;
}

/** 嵌套树节点输入（用于示例数据构建与拍平） */
export type NestedRelationNodeInput = Partial<Omit<RelationGraphNode, 'children'>> & {
  text: string;
  children?: NestedRelationNodeInput[];
};

/** 嵌套树拍平为 { nodes, lines }，自动生成父子连线 */
export function flattenRelationTree(
  roots: NestedRelationNodeInput[],
  options?: { baseLevel?: number; groupId?: string },
): { nodes: RelationGraphNode[]; lines: RelationGraphLine[] } {
  const nodes: RelationGraphNode[] = [];
  const lines: RelationGraphLine[] = [];
  const baseLevel = options?.baseLevel ?? 0;

  const walk = (
    input: NestedRelationNodeInput,
    parentId: string,
    depth: number,
    inheritedGroupId: string,
  ): void => {
    const id = input.id || createRelationId('node');
    const groupId = input.groupId !== undefined ? input.groupId : inheritedGroupId;
    const node = normalizeRelationGraphNode({
      ...input,
      id,
      level: input.level !== undefined ? input.level : baseLevel + depth,
      groupId,
    });
    nodes.push(node);
    if (parentId) {
      lines.push(
        normalizeRelationGraphLine({
          id: createRelationId('line'),
          from: parentId,
          to: id,
        }),
      );
    }
    for (const child of input.children ?? []) {
      walk(child, id, depth + 1, groupId);
    }
  };

  for (const root of roots) {
    walk(root, '', 0, options?.groupId ?? '');
  }
  return { nodes, lines };
}

/** 创建示例节点（补全默认值） */
function createSampleNode(
  text: string,
  overrides: Partial<RelationGraphNode> = {},
): RelationGraphNode {
  return normalizeRelationGraphNode({ text, ...overrides });
}

/** 创建示例连线（补全默认值） */
function createSampleLine(
  from: string,
  to: string,
  text = '',
  overrides: Partial<RelationGraphLine> = {},
): RelationGraphLine {
  return normalizeRelationGraphLine({ from, to, text, ...overrides });
}

/** 示例数据：人物关系图 */
export function createPersonRelationGraphSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const zhang = createSampleNode('张明', { color: '#2f6bff', description: '产品负责人' });
  const li = createSampleNode('李华', { color: '#13c2c2', description: '设计总监' });
  const wang = createSampleNode('王芳', { color: '#f59e0b', description: '前端工程师' });
  const zhao = createSampleNode('赵强', { color: '#8b5cf6', description: '后端工程师' });
  const sun = createSampleNode('孙悦', { color: '#ef4444', description: '测试工程师' });

  const nodes = [zhang, li, wang, zhao, sun];
  const lines = [
    createSampleLine(zhang.id, li.id, '同事'),
    createSampleLine(zhang.id, li.id, '好友'),
    createSampleLine(zhang.id, wang.id, '同事'),
    createSampleLine(li.id, wang.id, '项目协作'),
    createSampleLine(wang.id, zhao.id, '接口联调'),
    createSampleLine(zhao.id, sun.id, '同事'),
    createSampleLine(li.id, zhao.id, '校友'),
    createSampleLine(zhang.id, sun.id, '同事'),
    createSampleLine(sun.id, wang.id, '好友'),
  ];
  return { nodes, lines };
}

/** 示例数据：人物多重关系 */
export function createPersonMultiRelationSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const chen = createSampleNode('陈明', { color: '#2f6bff', description: '创始人' });
  const lin = createSampleNode('林雪', { color: '#13c2c2', description: '联合创始人' });
  const wang = createSampleNode('王强', { color: '#f59e0b', description: '技术合伙人' });
  const zhao = createSampleNode('赵敏', { color: '#8b5cf6', description: '运营负责人' });

  const nodes = [chen, lin, wang, zhao];
  const lines = [
    createSampleLine(chen.id, lin.id, '同事'),
    createSampleLine(chen.id, lin.id, '合伙人'),
    createSampleLine(chen.id, lin.id, '好友'),
    createSampleLine(chen.id, wang.id, '同学'),
    createSampleLine(chen.id, wang.id, '合伙人'),
    createSampleLine(lin.id, zhao.id, '朋友'),
    createSampleLine(lin.id, zhao.id, '项目搭档'),
    createSampleLine(wang.id, zhao.id, '同事'),
  ];
  return { nodes, lines };
}

/** 示例数据：企业组织关系（4 层） */
export function createOrgRelationGraphSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const data = flattenRelationTree([
    {
      text: '星辰科技集团',
      description: '集团总部',
      children: [
        {
          text: '研发中心',
          description: '技术研发',
          children: [
            {
              text: '前端研发组',
              children: [{ text: '组件平台小组' }, { text: '可视化小组' }],
            },
            {
              text: '后端研发组',
              children: [{ text: '平台服务小组' }, { text: '数据服务小组' }],
            },
          ],
        },
        {
          text: '市场中心',
          description: '市场增长',
          children: [
            { text: '品牌推广组', children: [{ text: '内容运营小组' }] },
            { text: '渠道运营组', children: [{ text: '合作生态小组' }] },
          ],
        },
        {
          text: '财务中心',
          description: '财务管理',
          children: [{ text: '财务管理组', children: [{ text: '预算管理小组' }] }],
        },
      ],
    },
  ]);
  for (const node of data.nodes) {
    node.shape = node.level <= 1 ? 'pill' : 'card';
  }
  return data;
}

/** 示例数据：水平层次关系 */
export function createHorizontalHierarchySample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  return flattenRelationTree([
    {
      text: '企业知识库',
      children: [
        {
          text: '规章制度',
          children: [{ text: '人事制度' }, { text: '财务制度' }, { text: '考勤制度' }],
        },
        {
          text: '项目文档',
          children: [
            { text: '需求文档' },
            { text: '设计文档' },
            { text: '测试文档' },
          ],
        },
        {
          text: '培训资料',
          children: [{ text: '新人指南' }, { text: '技能课程' }],
        },
      ],
    },
  ]);
}

/** 示例数据：手绘风格关系图（居中三层结构，含连线标签） */
export function createHandDrawnRelationGraphSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const goal = createSampleNode('年度增长目标', {
    color: '#2f6bff',
    description: '核心指标',
  });
  const product = createSampleNode('产品研发', {
    color: '#0f9d8f',
    description: '交付与体验',
  });
  const market = createSampleNode('市场增长', {
    color: '#e07b39',
    description: '获客与转化',
  });
  const frontend = createSampleNode('前端体验', {
    color: '#7c5cdb',
    description: '组件与性能',
  });
  const backend = createSampleNode('后端服务', {
    color: '#3b82c4',
    description: '稳定与扩展',
  });
  const brand = createSampleNode('品牌推广', {
    color: '#cf5a4e',
    description: '内容与活动',
  });
  const channel = createSampleNode('渠道拓展', {
    color: '#3f9160',
    description: '合作与转化',
  });

  return {
    nodes: [goal, product, market, frontend, backend, brand, channel],
    lines: [
      createSampleLine(goal.id, product.id, '拆解'),
      createSampleLine(goal.id, market.id, '拆解'),
      createSampleLine(product.id, frontend.id, '迭代'),
      createSampleLine(product.id, backend.id, '支撑'),
      createSampleLine(market.id, brand.id, '曝光'),
      createSampleLine(market.id, channel.id, '转化'),
    ],
  };
}

/** 示例数据：树形关系（共享根节点 + 分组一级子树） */
export function createTreeRelationSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
} {
  const root = createSampleNode('产品技术体系', { color: '#1f2a44', level: 0 });

  const frontendGroup: RelationGraphGroup = {
    id: createRelationId('group'),
    title: '前端技术',
    rootNodeId: '',
    color: '#2f6bff',
  };
  const frontendRoot = createSampleNode('前端体系', {
    color: frontendGroup.color,
    groupId: frontendGroup.id,
  });
  frontendGroup.rootNodeId = frontendRoot.id;
  const frontendTree = flattenRelationTree(
    [
      {
        id: frontendRoot.id,
        text: frontendRoot.text,
        color: frontendRoot.color,
        groupId: frontendGroup.id,
        children: [
          {
            text: '基础框架',
            children: [{ text: 'Vue 生态' }, { text: '工程化体系' }],
          },
          {
            text: '体验优化',
            children: [{ text: '性能监控' }, { text: '组件平台' }],
          },
        ],
      },
    ],
    { groupId: frontendGroup.id },
  );

  const backendGroup: RelationGraphGroup = {
    id: createRelationId('group'),
    title: '后端技术',
    rootNodeId: '',
    color: '#13c2c2',
  };
  const backendRoot = createSampleNode('后端体系', {
    color: backendGroup.color,
    groupId: backendGroup.id,
  });
  backendGroup.rootNodeId = backendRoot.id;
  const backendTree = flattenRelationTree(
    [
      {
        id: backendRoot.id,
        text: backendRoot.text,
        color: backendRoot.color,
        groupId: backendGroup.id,
        children: [
          {
            text: '服务框架',
            children: [{ text: '微服务架构' }, { text: 'API 网关' }],
          },
          {
            text: '数据访问',
            children: [{ text: '缓存策略' }, { text: '数据库优化' }],
          },
        ],
      },
    ],
    { groupId: backendGroup.id },
  );

  const dataGroup: RelationGraphGroup = {
    id: createRelationId('group'),
    title: '数据技术',
    rootNodeId: '',
    color: '#f59e0b',
  };
  const dataRoot = createSampleNode('数据体系', {
    color: dataGroup.color,
    groupId: dataGroup.id,
  });
  dataGroup.rootNodeId = dataRoot.id;
  const dataTree = flattenRelationTree(
    [
      {
        id: dataRoot.id,
        text: dataRoot.text,
        color: dataRoot.color,
        groupId: dataGroup.id,
        children: [
          {
            text: '数据采集',
            children: [{ text: '埋点系统' }, { text: '日志采集' }],
          },
          {
            text: '数据分析',
            children: [{ text: '指标体系' }, { text: '报表平台' }],
          },
        ],
      },
    ],
    { groupId: dataGroup.id },
  );

  const allNodes = [
    root,
    ...frontendTree.nodes,
    ...backendTree.nodes,
    ...dataTree.nodes,
  ];
  const allLines = [
    ...frontendTree.lines,
    ...backendTree.lines,
    ...dataTree.lines,
  ];
  return {
    nodes: allNodes,
    lines: allLines,
    groups: [frontendGroup, backendGroup, dataGroup],
  };
}

/** 树形关系布局节点结果 */
export interface TreeRelationLayoutNode {
  id: string;
  groupId: string;
  parentId: string;
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hasChildren: boolean;
  collapsed: boolean;
  isGroupTitle: boolean;
  groupTitle: string;
  groupColor: string;
}

/** 树形关系布局分组结果 */
export interface TreeRelationLayoutGroup {
  group: RelationGraphGroup;
  x: number;
  y: number;
  titleWidth: number;
  contentWidth: number;
  contentHeight: number;
}

/** 树形关系整体布局结果 */
export interface TreeRelationLayoutResult {
  rootId: string;
  nodes: TreeRelationLayoutNode[];
  groups: TreeRelationLayoutGroup[];
  rootLineTargets: Array<{ groupId: string; nodeId: string }>;
  totalWidth: number;
  totalHeight: number;
}

/**
 * 计算树形关系整体布局：
 * 共享根节点置顶居中，一级子树按分组横向排列，组内为从左到右的 folder 布局。
 * 折叠分支后重新计算分组范围，使根节点与其余分组重新居中。
 */
export function computeTreeRelationLayout(params: {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
  collapsedIds: Set<string>;
  nodeWidth: number;
  nodeHeight: number;
  horizontalGap: number;
  verticalGap: number;
  groupGap: number;
  groupTitleHeight: number;
  groupHeaderGap: number;
  rootTopGap: number;
}): TreeRelationLayoutResult {
  const { nodes, lines, groups, collapsedIds } = params;
  const defaultNodeWidth = Math.max(20, params.nodeWidth);
  const defaultNodeHeight = Math.max(20, params.nodeHeight);
  const resolveWidth = (node: RelationGraphNode): number =>
    resolveRelationNodeWidth(node, defaultNodeWidth);
  const resolveHeight = (node: RelationGraphNode): number =>
    resolveRelationNodeHeight(node, defaultNodeHeight);
  const horizontalGap = Math.max(0, params.horizontalGap);
  const verticalGap = Math.max(0, params.verticalGap);
  const groupGap = Math.max(0, params.groupGap);
  const groupTitleHeight = Math.max(0, params.groupTitleHeight);
  const groupHeaderGap = Math.max(0, params.groupHeaderGap);
  const rootTopGap = Math.max(0, params.rootTopGap);

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const treeIndex = buildRelationTreeIndex(nodes, lines);

  // 共享根节点：优先取不属于任何分组的节点，其次取无入边节点
  const groupIdSet = new Set(groups.map((group) => group.id));
  const sharedRoot =
    nodes.find((node) => !node.groupId || !groupIdSet.has(node.groupId)) ??
    nodeMap.get(treeIndex.rootId) ??
    nodes[0];

  const layoutNodes: TreeRelationLayoutNode[] = [];
  const layoutGroups: TreeRelationLayoutGroup[] = [];
  const rootLineTargets: Array<{ groupId: string; nodeId: string }> = [];

  const groupBlocks: Array<{
    group: RelationGraphGroup;
    positions: Array<{
      node: RelationGraphNode;
      depth: number;
      x: number;
      y: number;
      width: number;
      height: number;
      hasChildren: boolean;
      collapsed: boolean;
      parentId: string;
    }>;
    contentWidth: number;
    contentHeight: number;
    titleWidth: number;
  }> = [];

  for (const group of groups) {
    const groupRoot = nodeMap.get(group.rootNodeId);
    if (!groupRoot) {
      continue;
    }
    // 收集该分组内的可见节点（仅沿分组内连线展开，避免跨分组连线干扰）
    const childrenWithinGroup = (id: string): string[] => {
      const node = nodeMap.get(id);
      if (!node) {
        return [];
      }
      const children = (treeIndex.childrenOf.get(id) ?? []).filter((childId) => {
        const child = nodeMap.get(childId);
        return child && (!child.groupId || child.groupId === group.id || !groupIdSet.has(child.groupId));
      });
      return children;
    };

    // 收集分组内可见节点，并按各节点实际宽高计算列宽、行高与相对位置
    const groupNodeMap = new Map<
      string,
      {
        node: RelationGraphNode;
        depth: number;
        width: number;
        height: number;
        parentId: string;
        hasChildren: boolean;
        collapsed: boolean;
        childIds: string[];
        leafRow: number;
      }
    >();
    let maxDepth = 0;

    const collectNode = (id: string, depth: number, parentId: string): void => {
      if (groupNodeMap.has(id)) {
        return;
      }
      const node = nodeMap.get(id);
      if (!node) {
        return;
      }
      const allChildren = childrenWithinGroup(id).filter((childId) => !groupNodeMap.has(childId));
      const hasChildren = allChildren.length > 0;
      const collapsed = collapsedIds.has(id);
      const childIds = hasChildren && !collapsed ? allChildren : [];
      groupNodeMap.set(id, {
        node,
        depth,
        width: resolveWidth(node),
        height: resolveHeight(node),
        parentId,
        hasChildren,
        collapsed,
        childIds,
        leafRow: -1,
      });
      maxDepth = Math.max(maxDepth, depth);
      for (const childId of childIds) {
        collectNode(childId, depth + 1, id);
      }
    };
    collectNode(group.rootNodeId, 0, '');
    if (groupNodeMap.size === 0) {
      continue;
    }

    // 为叶子节点分配行号（DFS 顺序），父节点纵向居中于子树范围
    const leafRows: string[] = [];
    const assignLeafRows = (id: string): number[] => {
      const entry = groupNodeMap.get(id);
      if (!entry) {
        return [];
      }
      if (entry.childIds.length === 0) {
        entry.leafRow = leafRows.length;
        leafRows.push(id);
        return [entry.leafRow];
      }
      const rows: number[] = [];
      for (const childId of entry.childIds) {
        rows.push(...assignLeafRows(childId));
      }
      return rows;
    };
    assignLeafRows(group.rootNodeId);

    const rowHeights = new Array<number>(leafRows.length).fill(0);
    for (const entry of groupNodeMap.values()) {
      if (entry.leafRow >= 0) {
        rowHeights[entry.leafRow] = Math.max(rowHeights[entry.leafRow], entry.height);
      }
    }
    const rowOffsets: number[] = [];
    let rowCursorY = 0;
    for (let i = 0; i < rowHeights.length; i += 1) {
      rowOffsets.push(rowCursorY);
      rowCursorY += rowHeights[i] + verticalGap;
    }

    const levelWidths = new Array<number>(maxDepth + 1).fill(0);
    for (const entry of groupNodeMap.values()) {
      levelWidths[entry.depth] = Math.max(levelWidths[entry.depth], entry.width);
    }
    const levelOffsets: number[] = [];
    let columnCursorX = 0;
    for (let depth = 0; depth <= maxDepth; depth += 1) {
      levelOffsets.push(columnCursorX);
      columnCursorX += levelWidths[depth] + horizontalGap;
    }

    const yPositions = new Map<string, number>();
    const computeY = (id: string): { minY: number; maxY: number } => {
      const entry = groupNodeMap.get(id)!;
      if (entry.childIds.length === 0) {
        const y = rowOffsets[entry.leafRow] ?? 0;
        yPositions.set(id, y);
        return { minY: y, maxY: y + entry.height };
      }
      const childRanges = entry.childIds.map((childId) => computeY(childId));
      const minY = Math.min(...childRanges.map((range) => range.minY));
      const maxY = Math.max(...childRanges.map((range) => range.maxY));
      const y = (minY + maxY) / 2 - entry.height / 2;
      yPositions.set(id, y);
      return { minY: Math.min(minY, y), maxY: Math.max(maxY, y + entry.height) };
    };
    computeY(group.rootNodeId);

    // 节点高度不一致时，父节点居中可能出现负坐标，统一平移到分组内容区域内
    let minYOverall = 0;
    for (const id of groupNodeMap.keys()) {
      minYOverall = Math.min(minYOverall, yPositions.get(id) ?? 0);
    }
    const yShift = minYOverall < 0 ? -minYOverall : 0;

    const positions: Array<{
      node: RelationGraphNode;
      depth: number;
      x: number;
      y: number;
      width: number;
      height: number;
      hasChildren: boolean;
      collapsed: boolean;
      parentId: string;
    }> = [];
    for (const [id, entry] of groupNodeMap) {
      positions.push({
        node: entry.node,
        depth: entry.depth,
        x: levelOffsets[entry.depth] ?? 0,
        y: (yPositions.get(id) ?? 0) + yShift,
        width: entry.width,
        height: entry.height,
        hasChildren: entry.hasChildren,
        collapsed: entry.collapsed,
        parentId: entry.parentId,
      });
    }
    if (positions.length === 0) {
      continue;
    }

    const contentWidth = Math.max(
      ...positions.map((item) => item.x + item.width),
    );
    const contentHeight = Math.max(
      ...positions.map((item) => item.y + item.height),
    );
    const titleWidth = Math.max(contentWidth, 140);
    groupBlocks.push({
      group,
      positions,
      contentWidth,
      contentHeight,
      titleWidth,
    });
  }

  const rootWidth = sharedRoot ? resolveWidth(sharedRoot) : 0;
  const rootHeight = sharedRoot ? resolveHeight(sharedRoot) : 0;

  // 若没有分组，则将共享根节点直接作为唯一展示
  if (groupBlocks.length === 0) {
    const titleHeight = 0;
    if (sharedRoot) {
      layoutNodes.push({
        id: sharedRoot.id,
        groupId: '',
        parentId: '',
        depth: 0,
        x: 0,
        y: 0,
        width: rootWidth,
        height: rootHeight,
        hasChildren: false,
        collapsed: false,
        isGroupTitle: false,
        groupTitle: '',
        groupColor: sharedRoot.color,
      });
      return {
        rootId: sharedRoot.id,
        nodes: layoutNodes,
        groups: [],
        rootLineTargets: [],
        totalWidth: rootWidth,
        totalHeight: rootHeight + titleHeight,
      };
    }
    return {
      rootId: '',
      nodes: [],
      groups: [],
      rootLineTargets: [],
      totalWidth: 0,
      totalHeight: 0,
    };
  }

  const totalGroupsWidth =
    groupBlocks.reduce((sum, block) => sum + block.titleWidth, 0) +
    groupGap * (groupBlocks.length - 1);
  const maxContentHeight = Math.max(...groupBlocks.map((block) => block.contentHeight));
  const rootAreaHeight = sharedRoot ? rootHeight + rootTopGap : 0;
  const groupTop = rootAreaHeight;
  const contentTop = groupTop + groupTitleHeight + groupHeaderGap;
  const totalHeight = contentTop + maxContentHeight;

  let cursorX = 0;
  groupBlocks.forEach((block) => {
    const groupX = cursorX;
    const contentTopForGroup = contentTop;
    layoutGroups.push({
      group: block.group,
      x: groupX,
      y: groupTop,
      titleWidth: block.titleWidth,
      contentWidth: block.contentWidth,
      contentHeight: block.contentHeight,
    });
    for (const item of block.positions) {
      layoutNodes.push({
        id: item.node.id,
        groupId: block.group.id,
        parentId: item.parentId,
        depth: item.depth,
        x: groupX + item.x,
        y: contentTopForGroup + item.y,
        width: item.width,
        height: item.height,
        hasChildren: item.hasChildren,
        collapsed: item.collapsed,
        isGroupTitle: false,
        groupTitle: '',
        groupColor: item.node.color,
      });
    }
    rootLineTargets.push({
      groupId: block.group.id,
      nodeId: block.group.rootNodeId,
    });
    cursorX += block.titleWidth + groupGap;
  });

  const totalWidth = totalGroupsWidth;
  if (sharedRoot) {
    layoutNodes.unshift({
      id: sharedRoot.id,
      groupId: '',
      parentId: '',
      depth: 0,
      x: (totalWidth - rootWidth) / 2,
      y: 0,
      width: rootWidth,
      height: rootHeight,
      hasChildren: false,
      collapsed: false,
      isGroupTitle: false,
      groupTitle: '',
      groupColor: sharedRoot.color,
    });
  }

  // 分组标题作为独立展示节点放置在分组顶部
  for (const block of groupBlocks) {
    const layoutGroup = layoutGroups.find((item) => item.group.id === block.group.id);
    if (!layoutGroup) {
      continue;
    }
    layoutNodes.push({
      id: `node_${block.group.id.replace(/^group_/, '')}`,
      groupId: block.group.id,
      parentId: '',
      depth: 0,
      x: layoutGroup.x,
      y: layoutGroup.y,
      width: block.titleWidth,
      height: groupTitleHeight,
      hasChildren: false,
      collapsed: false,
      isGroupTitle: true,
      groupTitle: block.group.title,
      groupColor: block.group.color,
    });
  }

  return {
    rootId: sharedRoot?.id ?? '',
    nodes: layoutNodes,
    groups: layoutGroups,
    rootLineTargets,
    totalWidth,
    totalHeight,
  };
}

/** 示例数据：家族谱系图（三代世系 + 配偶并排） */
export function createFamilyTreeSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const liYuan = createSampleNode('李渊', {
    subtitle: '唐高祖',
    description: '566年-635年 · 唐朝开国皇帝',
    tags: ['皇帝'],
    color: '#3f6fb5',
    shape: 'card',
    level: 0,
  });
  const dou = createSampleNode('窦皇后', {
    subtitle: '太穆皇后',
    description: '约569年-613年 · 扶风平陵人',
    color: '#8e5a9e',
    shape: 'card',
    level: 0,
  });
  const shiMin = createSampleNode('李世民', {
    subtitle: '唐太宗',
    description: '598年-649年 · 贞观之治',
    tags: ['皇帝'],
    color: '#2f7d6b',
    shape: 'card',
    level: 1,
  });
  const changSun = createSampleNode('长孙皇后', {
    subtitle: '文德皇后',
    description: '601年-636年 · 河南洛阳人',
    color: '#8e5a9e',
    shape: 'card',
    level: 1,
  });
  const jianCheng = createSampleNode('李建成', {
    subtitle: '隐太子',
    description: '589年-626年',
    color: '#5b6b8c',
    shape: 'card',
    level: 1,
  });
  const yuanJi = createSampleNode('李元吉', {
    subtitle: '齐王',
    description: '603年-626年',
    color: '#5b6b8c',
    shape: 'card',
    level: 1,
  });
  const liZhi = createSampleNode('李治', {
    subtitle: '唐高宗',
    description: '628年-683年',
    tags: ['皇帝'],
    color: '#2f7d6b',
    shape: 'card',
    level: 2,
  });
  const wu = createSampleNode('武则天', {
    subtitle: '圣神皇帝',
    description: '624年-705年 · 武周建立者',
    tags: ['皇帝'],
    color: '#b05a7a',
    shape: 'card',
    level: 2,
  });
  const liXian = createSampleNode('李显', {
    subtitle: '唐中宗',
    description: '656年-710年',
    color: '#4b7f8f',
    shape: 'card',
    level: 3,
  });
  const liDan = createSampleNode('李旦', {
    subtitle: '唐睿宗',
    description: '662年-716年',
    color: '#4b7f8f',
    shape: 'card',
    level: 3,
  });
  const taiPing = createSampleNode('太平公主', {
    subtitle: '镇国公主',
    description: '约665年-713年',
    color: '#8a6fa8',
    shape: 'card',
    level: 3,
  });

  return {
    nodes: [liYuan, dou, shiMin, changSun, jianCheng, yuanJi, liZhi, wu, liXian, liDan, taiPing],
    lines: [
      createSampleLine(liYuan.id, dou.id, '', { kind: 'spouse' }),
      createSampleLine(shiMin.id, changSun.id, '', { kind: 'spouse' }),
      createSampleLine(liZhi.id, wu.id, '', { kind: 'spouse' }),
      createSampleLine(liYuan.id, shiMin.id, '儿子', { kind: 'parent' }),
      createSampleLine(dou.id, shiMin.id, '', { kind: 'parent' }),
      createSampleLine(liYuan.id, jianCheng.id, '儿子', { kind: 'parent' }),
      createSampleLine(liYuan.id, yuanJi.id, '儿子', { kind: 'parent' }),
      createSampleLine(shiMin.id, liZhi.id, '儿子', { kind: 'parent' }),
      createSampleLine(changSun.id, liZhi.id, '', { kind: 'parent' }),
      createSampleLine(liZhi.id, liXian.id, '儿子', { kind: 'parent' }),
      createSampleLine(liZhi.id, liDan.id, '儿子', { kind: 'parent' }),
      createSampleLine(wu.id, taiPing.id, '女儿', { kind: 'parent' }),
    ],
  };
}

/** 示例数据：人物分组档案图（主人物 + 分类人物名片） */
export function createProfileGroupGraphSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
} {
  const groups: RelationGraphGroup[] = [
    { id: createRelationId('group'), title: '家人', rootNodeId: '', color: '#a61b1b' },
    { id: createRelationId('group'), title: '搭档', rootNodeId: '', color: '#b03a2e' },
    { id: createRelationId('group'), title: '元老', rootNodeId: '', color: '#8e2a2a' },
  ];

  const root = createSampleNode('马云', {
    subtitle: '企业家 / 阿里巴巴创始人',
    description: '1964.09.10 · 浙江杭州出生\n1999年在杭州创立阿里巴巴',
    color: '#a61b1b',
    shape: 'card',
  });
  const zhangYing = createSampleNode('张瑛', {
    subtitle: '妻子 / 创业搭档',
    description: '杭州师范大学同窗，阿里十八罗汉之一，早期曾任中国事业部总经理',
    color: '#a61b1b',
    shape: 'card',
    groupId: groups[0].id,
  });
  const cai = createSampleNode('蔡崇信', {
    subtitle: '联合创始人 / 最强搭档',
    description: '1999年加入阿里，曾任集团CFO，现任阿里巴巴集团主席',
    color: '#b03a2e',
    shape: 'card',
    groupId: groups[1].id,
  });
  const peng = createSampleNode('彭蕾', {
    subtitle: '创业元老 / 蚂蚁系核心',
    description: '阿里18罗汉成员，曾任蚂蚁集团董事长，马云长期信任搭档',
    color: '#8e2a2a',
    shape: 'card',
    groupId: groups[2].id,
  });
  const zhangYong = createSampleNode('张勇', {
    subtitle: '前CEO / 关键接班人',
    description: '“双11”操盘手，2015年出任阿里CEO，2019年接任董事局主席',
    color: '#8e2a2a',
    shape: 'card',
    groupId: groups[2].id,
  });
  const wangJian = createSampleNode('王坚', {
    subtitle: '技术搭档 / 阿里云推手',
    description: '中国工程院院士，推动阿里云从0到1，曾任技术委员会主席',
    color: '#8e2a2a',
    shape: 'card',
    groupId: groups[2].id,
  });

  return {
    nodes: [root, zhangYing, cai, peng, zhangYong, wangJian],
    lines: [],
    groups,
  };
}

/** 示例数据：思维导图（中心人物 + 属性分支与知识卡片） */
export function createMindMapSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;
} {
  const root = createSampleNode('祥子', {
    subtitle: '人力车夫',
    description: '《骆驼祥子》主人公',
    color: '#b7791f',
    shape: 'card',
  });
  const appearance = createSampleNode('外貌特征', { color: '#c79a4b', shape: 'pill' });
  const appearanceItems = ['头不很大', '圆眼', '肉鼻子', '两条眉粗短'].map((text) =>
    createSampleNode(text, { color: '#8a6d3b', shape: 'plain' }),
  );
  const character = createSampleNode('性格特点', { color: '#c79a4b', shape: 'pill' });
  const early = createSampleNode('起初', { color: '#d8b26e', shape: 'pill' });
  const earlyItems = ['坚强', '积极', '要强'].map((text) =>
    createSampleNode(text, { color: '#8a6d3b', shape: 'plain' }),
  );
  const later = createSampleNode('后来', { color: '#d8b26e', shape: 'pill' });
  const laterItems = ['懒惰', '麻木', '潦倒'].map((text) =>
    createSampleNode(text, { color: '#8a6d3b', shape: 'plain' }),
  );
  const plot = createSampleNode('相关情节', { color: '#c79a4b', shape: 'pill' });
  const plotItems = [
    '在北平苦干三年买车',
    '被宪兵抓走车被没收',
    '虎妞结婚买车',
    '虎妞难产卖车',
  ].map((text) => createSampleNode(text, { color: '#8a6d3b', shape: 'plain' }));

  const nodes = [
    root,
    appearance,
    ...appearanceItems,
    character,
    early,
    ...earlyItems,
    later,
    ...laterItems,
    plot,
    ...plotItems,
  ];
  const lines = [
    ...[appearance, character, plot].map((node) =>
      createSampleLine(root.id, node.id, '', { kind: 'parent' }),
    ),
    ...appearanceItems.map((node) => createSampleLine(appearance.id, node.id, '', { kind: 'parent' })),
    createSampleLine(character.id, early.id, '', { kind: 'parent' }),
    createSampleLine(character.id, later.id, '', { kind: 'parent' }),
    ...earlyItems.map((node) => createSampleLine(early.id, node.id, '', { kind: 'parent' })),
    ...laterItems.map((node) => createSampleLine(later.id, node.id, '', { kind: 'parent' })),
    ...plotItems.map((node) => createSampleLine(plot.id, node.id, '', { kind: 'parent' })),
  ];
  return { nodes, lines, rootId: root.id };
}

/** 示例数据：事件观点关系图（中心事件 + 周边评论者观点卡片） */
export function createEventOpinionGraphSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;
} {
  const center = createSampleNode('2910点成为底部十大理由', {
    subtitle: '李大霄 · 18-8-11 来自 iPhone 6s',
    description: '我发了一条头条文章：《2910点成为底部十大理由》，认为当前市场已进入阶段性底部区域。',
    color: '#c0392b',
    shape: 'card',
    tags: ['事件主线'],
  });

  const opinionInputs: Array<{
    text: string;
    subtitle: string;
    description: string;
    color: string;
    label: string;
  }> = [
    {
      text: '天津股侠',
      subtitle: '17-1-17 来自 微博',
      description: '垃圾股还是蓝筹股，现在我也不清楚了！中国石油算是垃圾股还是蓝筹股？',
      color: '#2f6bff',
      label: '负面、消极',
    },
    {
      text: '天津股侠',
      subtitle: '17-1-16 来自 微博',
      description: '育哥的幼儿期3100点也走完了，市场情绪仍然偏谨慎。',
      color: '#13a8a8',
      label: '嘲笑',
    },
    {
      text: '天津股侠',
      subtitle: '17-1-16 来自 微博',
      description: '育哥的幼儿期3100点也走完了，对后市分歧明显加大。',
      color: '#f59e0b',
      label: '负面',
    },
    {
      text: '天津股侠',
      subtitle: '17-1-16 来自 微博',
      description: '底部判断需要更多成交量配合，单凭点位下结论为时尚早。',
      color: '#8b5cf6',
      label: '不看好',
    },
    {
      text: '天津股侠',
      subtitle: '17-1-16 来自 微博',
      description: '市场仍有不确定性，短期反弹不代表趋势反转。',
      color: '#ef4444',
      label: '负面',
    },
    {
      text: '天津股侠',
      subtitle: '17-1-16 来自 微博',
      description: '每次喊底都会被现实打脸，投资者应保持独立判断。',
      color: '#64748b',
      label: '嘲笑',
    },
  ];

  const opinionNodes = opinionInputs.map((input) =>
    createSampleNode(input.text, {
      subtitle: input.subtitle,
      description: input.description,
      color: input.color,
      shape: 'card',
    }),
  );

  const nodes = [center, ...opinionNodes];
  const lines = opinionInputs.map((input, index) =>
    createSampleLine(center.id, opinionNodes[index].id, input.label),
  );
  return { nodes, lines, rootId: center.id };
}

/** 场景示例：帝王世系/家族族谱（圆形头像 + 下方名签 + 婚姻线中点下垂十字汇流） */
export function createRoyalLineageSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const cleanMake = (
    text: string,
    reign: string,
    ring: string,
    avatarBg: string,
  ): RelationGraphNode => ({
    ...createSampleNode(text, {
      shape: 'circle',
      color: avatarBg,
      backgroundColor: avatarBg,
      borderColor: ring,
      avatarSize: 56,
      avatarBorderWidth: 2,
      avatarBorderRadius: 30,
      labelBgColor: 'transparent',
      labelFontColor: '#2c3e50',
      labelFontSize: 13,
      width: 76,
    }),
    ...(reign ? { badge: reign, badgeColor: ring } : {}),
    ringColor: ring,
    ringGap: 2,
  });

  const taiZu = cleanMake('朱元璋', '太祖', '#b8860b', '#8b5a2b');
  const ma = cleanMake('马皇后', '', '#a61b1b', '#c0504d');
  const zhuBiao = cleanMake('朱标', '太子', '#6b7280', '#9ca3af');
  const chengZu = cleanMake('朱棣', '成祖', '#1f6f8b', '#2b6cb0');
  const xu = cleanMake('徐皇后', '', '#a61b1b', '#9b59b6');
  const jianWen = cleanMake('朱允炆', '建文', '#6b7280', '#718096');
  const renZong = cleanMake('朱高炽', '仁宗', '#1f6f8b', '#3182ce');
  const hanWang = cleanMake('朱高煦', '汉王', '#9c4221', '#c05621');
  const xuanZong = cleanMake('朱瞻基', '宣宗', '#1f6f8b', '#2c5282');
  const yingZong = cleanMake('朱祁镇', '英宗', '#2f855a', '#38a169');
  const daiZong = cleanMake('朱祁钰', '代宗', '#4a5568', '#718096');

  return {
    nodes: [taiZu, ma, zhuBiao, chengZu, xu, jianWen, renZong, hanWang, xuanZong, yingZong, daiZong],
    lines: [
      createSampleLine(taiZu.id, ma.id, '帝后', { kind: 'spouse' }),
      createSampleLine(chengZu.id, xu.id, '', { kind: 'spouse' }),
      createSampleLine(taiZu.id, zhuBiao.id, '长子', { kind: 'parent' }),
      createSampleLine(ma.id, zhuBiao.id, '', { kind: 'parent' }),
      createSampleLine(taiZu.id, chengZu.id, '四子', { kind: 'parent' }),
      createSampleLine(ma.id, chengZu.id, '', { kind: 'parent' }),
      createSampleLine(zhuBiao.id, jianWen.id, '', { kind: 'parent' }),
      createSampleLine(chengZu.id, renZong.id, '', { kind: 'parent' }),
      createSampleLine(xu.id, renZong.id, '', { kind: 'parent' }),
      createSampleLine(chengZu.id, hanWang.id, '', { kind: 'parent' }),
      createSampleLine(renZong.id, xuanZong.id, '嫡长子', { kind: 'parent' }),
      createSampleLine(xuanZong.id, yingZong.id, '', { kind: 'parent' }),
      createSampleLine(xuanZong.id, daiZong.id, '', { kind: 'parent' }),
    ],
  };
}

/** 场景示例：朝堂/势力关系群像（混合 portraitCard / sticker / iconRect / avatarStack + 字段行 + 标签偏移） */
export function createFactionPersonSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
} {
  const ruler = createSampleNode('核心决策者', {
    shape: 'card',
    icon: '',
    backgroundColor: '#fff8eb',
    borderColor: '#d4a017',
    borderWidth: 2,
    ringColor: '#d4a017',
    color: '#b7791f',
    titleFontSize: 14,
    subtitle: '最终裁决 / 权力中枢',
    fields: [
      { icon: '◆', text: '决策圈核心', color: '#9c6b16' },
      { icon: '◷', text: '临朝听政', color: '#7a5b26' },
    ],
    width: 196,
    height: 132,
    x: 360,
    y: 20,
  });
  const general = createSampleNode('领兵统帅', {
    shape: 'portraitCard',
    subtitle: '掌禁军 / 拥兵自重',
    backgroundColor: '#ffffff',
    borderColor: '#2f6bff',
    color: '#2f6bff',
    tags: ['军权', '外朝'],
    fields: [
      { icon: '职', text: '天下兵马大元帅' },
      { icon: '属', text: '直属亲信将领 8 人' },
    ],
    width: 176,
    height: 210,
    x: 60,
    y: 120,
  });
  const primeMinister = createSampleNode('内阁首辅', {
    shape: 'portraitCard',
    subtitle: '总揽政务 / 党羽众多',
    backgroundColor: '#ffffff',
    borderColor: '#c53030',
    color: '#c53030',
    tags: ['文官', '内阁'],
    fields: [
      { icon: '职', text: '正一品内阁大学士' },
      { icon: '属', text: '门生故吏遍布六部' },
    ],
    width: 176,
    height: 210,
    x: 640,
    y: 120,
  });
  const intel = createSampleNode('情报监察司', {
    shape: 'iconRect',
    iconBgColor: '#ede9fe',
    color: '#6d28d9',
    subtitle: '直属密探 / 监察百官',
    backgroundColor: '#f5f3ff',
    borderColor: '#c4b5fd',
    borderWidth: 1,
    width: 220,
    height: 76,
    x: 345,
    y: 240,
  });
  const factionTag = createSampleNode('门阀势力圈', {
    shape: 'sticker',
    backgroundColor: '#fff5f5',
    borderColor: '#e53e3e',
    color: '#e53e3e',
    tags: ['利益同盟', '土地兼并'],
    description: '与内阁首辅互为奥援',
    width: 190,
    height: 100,
    x: 660,
    y: 410,
  });
  const retainers = createSampleNode('幕僚与门客', {
    shape: 'avatarStack',
    color: '#2f855a',
    subtitle: '出谋划策 / 游说各方',
    width: 200,
    height: 108,
    x: 50,
    y: 420,
  });

  return {
    nodes: [ruler, general, primeMinister, intel, factionTag, retainers],
    lines: [
      createSampleLine(ruler.id, general.id, '任命/猜忌', {
        color: '#2f6bff',
        width: 2,
        labelOffsetY: -12,
        labelBgColor: '#ebf4ff',
      }),
      createSampleLine(ruler.id, primeMinister.id, '倚重', {
        color: '#c53030',
        labelBgColor: '#fff5f5',
      }),
      createSampleLine(intel.id, ruler.id, '密奏', {
        color: '#6d28d9',
        dashed: true,
        endArrow: true,
      }),
      createSampleLine(primeMinister.id, factionTag.id, '利益绑定', { color: '#e53e3e' }),
      createSampleLine(factionTag.id, general.id, '军饷掣肘', { color: '#dd6b20', dashed: true }),
      createSampleLine(retainers.id, primeMinister.id, '献策', { color: '#2f855a' }),
      createSampleLine(general.id, primeMinister.id, '朝堂对峙', { color: '#718096', dashed: true }),
    ],
  };
}

/** 场景示例：思维导图括号大纲（左右显式分支 + 括号折线 + 纯文本对齐） */
export function createBracketMindMapSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;
} {
  const root = createSampleNode('赤壁之战', {
    shape: 'sticker',
    color: '#b91c1c',
    borderColor: '#b91c1c',
    backgroundColor: '#fff5f5',
    subtitle: '',
    width: 150,
    height: 52,
  });
  const bg = createSampleNode('历史背景', { shape: 'pill', color: '#c2410c', side: 'left', width: 130, height: 38 });
  const bgItems = ['曹操统一北方', '荆州不战而降', '孙刘联盟结成'].map((t) =>
    createSampleNode(t, { shape: 'plain', side: 'left', color: '#7c2d12', fontSize: 13, width: 140, height: 30 }),
  );
  const process = createSampleNode('战役经过', { shape: 'pill', color: '#1d4ed8', side: 'right', width: 130, height: 38 });
  const fire = createSampleNode('火攻战术', { shape: 'rect', color: '#2563eb', backgroundColor: '#eff6ff', borderColor: '#93c5fd', side: 'right', width: 150, height: 40 });
  const fireItems = ['黄盖诈降', '东南风起', '连环船焚毁'].map((t) =>
    createSampleNode(t, { shape: 'plain', side: 'right', color: '#1e40af', fontSize: 13, width: 130, height: 30 }),
  );
  const impact = createSampleNode('战后影响', { shape: 'pill', color: '#047857', side: 'right', width: 130, height: 38 });
  const impactItems = ['三分天下雏形', '曹操北还', '刘备据荆州'].map((t) =>
    createSampleNode(t, { shape: 'plain', side: 'right', color: '#065f46', fontSize: 13, width: 140, height: 30 }),
  );

  const nodes = [root, bg, ...bgItems, process, fire, ...fireItems, impact, ...impactItems];
  const lines = [
    createSampleLine(root.id, bg.id, '', { color: '#c2410c' }),
    ...bgItems.map((n) => createSampleLine(bg.id, n.id, '', { color: '#fdba74' })),
    createSampleLine(root.id, process.id, '', { color: '#1d4ed8' }),
    createSampleLine(process.id, fire.id, '', { color: '#60a5fa' }),
    ...fireItems.map((n) => createSampleLine(fire.id, n.id, '', { color: '#93c5fd' })),
    createSampleLine(root.id, impact.id, '', { color: '#047857' }),
    ...impactItems.map((n) => createSampleLine(impact.id, n.id, '', { color: '#6ee7b7' })),
  ];
  return { nodes, lines, rootId: root.id };
}

/** 场景示例：群像分组立绘档案（ribbon 分组头 + 分组换行 + 组内多列立绘卡） */
export function createPortraitGroupSample(): {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
} {
  const groups: RelationGraphGroup[] = [
    { id: createRelationId('group'), title: '宗室外戚', rootNodeId: '', color: '#b91c1c' },
    { id: createRelationId('group'), title: '肱股文臣', rootNodeId: '', color: '#1d4ed8' },
    { id: createRelationId('group'), title: '边关武将', rootNodeId: '', color: '#b45309' },
  ];
  const root = createSampleNode('核心人物群像', {
    shape: 'heroBanner',
    backgroundColor: '#1f2937',
    color: '#b91c1c',
    borderRadius: 14,
    titleFontSize: 18,
    subtitle: '围绕权力中枢形成的三大利益圈层 · 点击拖拽画布可平移查看',
    width: 640,
    height: 128,
  });
  const groupNames = [
    ['皇叔', '长公主', '驸马', '世子'],
    ['丞相', '御史大夫', '礼部尚书', '户部侍郎'],
    ['骠骑将军', '镇西将军', '冠军侯', '平北将军'],
  ];
  const colors = ['#b91c1c', '#1d4ed8', '#b45309'];
  const members: RelationGraphNode[] = [];
  groups.forEach((g, gi) => {
    groupNames[gi].forEach((name, mi) => {
      members.push(
        createSampleNode(name, {
          shape: 'portraitCard',
          color: colors[gi],
          subtitle: ['身份显赫', '封疆大吏', '功名在身', '新锐崛起'][mi],
          groupId: g.id,
          tags: [gi === 0 ? '宗室' : gi === 1 ? '文官' : '武将'],
          fields: [
            { icon: '◆', text: '立场：' + (mi % 2 === 0 ? '坚定支持' : '保持观望') },
            { icon: '◷', text: '活跃期：建元年间' },
          ],
          width: 172,
          height: 210,
        }),
      );
    });
  });
  return {
    nodes: [root, ...members],
    lines: [],
    groups,
  };
}
