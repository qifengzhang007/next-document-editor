import type {
  RelationGraphGroup,
  RelationGraphLine,
  RelationGraphNode,
  RelationNodeShape,
} from '../types/article';
import {
  buildRelationTreeIndex,
  resolveRelationNodeHeight,
  resolveRelationNodeShape,
  resolveRelationNodeWidth,
} from './relationGraph';

/** 布局后的节点盒子 */
export interface RelationLayoutNode {
  id: string;
  node: RelationGraphNode;
  shape: RelationNodeShape;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}

/** 布局后的连线路径 */
export interface RelationLayoutLine {
  id: string;
  d: string;
  label?: string;
  labelX?: number;
  labelY?: number;
  color?: string;
  fontColor?: string;
  width?: number;
  dashed?: boolean;
  endArrow?: boolean;
  startArrow?: boolean;
  labelBgColor?: string;
  labelRotate?: boolean;
  symbol?: 'cross' | 'circle';
  symbolX?: number;
  symbolY?: number;
}

/** 布局后的分组面板（人物分组档案图使用） */
export interface RelationLayoutPanel {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  titleHeight: number;
  headerStyle?: 'bar' | 'ribbon';
}

/** 布局后的分组框/分区框（思维导图虚线分区使用） */
export interface RelationLayoutFrame {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

/** 关系图自定义布局结果 */
export interface RelationLayoutResult {
  nodes: RelationLayoutNode[];
  lines: RelationLayoutLine[];
  panels: RelationLayoutPanel[];
  frames: RelationLayoutFrame[];
  width: number;
  height: number;
}

/** 解析节点宽高（节点自定义宽度优先） */
function resolveSize(
  node: RelationGraphNode,
  defaultWidth: number,
  defaultHeight: number,
  defaultShape?: RelationNodeShape,
): { width: number; height: number } {
  return {
    width: resolveRelationNodeWidth(node, defaultWidth),
    height: resolveRelationNodeHeight(node, defaultHeight, defaultShape),
  };
}

/** 生成带标签偏移与样式的公共字段 */
function buildLabelMeta(
  line: RelationGraphLine,
  baseX: number,
  baseY: number,
): Pick<RelationLayoutLine, 'label' | 'labelX' | 'labelY' | 'labelBgColor' | 'labelRotate' | 'fontColor'> {
  return {
    label: line.text,
    labelX: baseX + (line.labelOffsetX ?? 0),
    labelY: baseY + (line.labelOffsetY ?? 0),
    ...(line.labelBgColor ? { labelBgColor: line.labelBgColor } : {}),
    ...(line.labelRotate ? { labelRotate: true } : {}),
    ...(line.fontColor ? { fontColor: line.fontColor } : {}),
  };
}

/** 解析组件内默认节点形态 */
function resolveDefaultShape(defaultNodeShape: RelationNodeShape | undefined): RelationNodeShape {
  if (!defaultNodeShape || defaultNodeShape === 'auto') {
    return 'auto';
  }
  return defaultNodeShape;
}

/* -------------------------------------------------------------------------- */
/*                                 家族谱系图                                   */
/* -------------------------------------------------------------------------- */

interface FamilyUnit {
  id: string;
  order: number;
  nodeIds: string[];
  width: number;
  height: number;
  depth: number;
  x: number;
}

export interface FamilyTreeLayoutParams {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  defaultNodeWidth: number;
  defaultNodeHeight: number;
  horizontalGap: number;
  verticalGap: number;
  spouseGap: number;
  lineColor: string;
  lineWidth: number;
  showLineLabels: boolean;
  defaultNodeShape?: RelationNodeShape;
  lineDashed?: boolean;
  spouseBusOrigin?: 'marriageLine' | 'bottomCenter';
  spouseJunctionSymbol?: 'none' | 'cross' | 'circle';
}

/** 计算家族谱系图布局：代际分层、配偶并排、子女汇流总线 */
export function computeFamilyTreeLayout(params: FamilyTreeLayoutParams): RelationLayoutResult {
  const { nodes, lines } = params;
  if (nodes.length === 0) {
    return { nodes: [], lines: [], panels: [], frames: [], width: 0, height: 0 };
  }
  const horizontalGap = Math.max(0, params.horizontalGap);
  const verticalGap = Math.max(0, params.verticalGap);
  const spouseGap = Math.max(0, params.spouseGap);

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const defaultFamilyShape = resolveDefaultShape(params.defaultNodeShape);
  const sizeById = new Map(
    nodes.map((node) => [
      node.id,
      resolveSize(node, Math.max(20, params.defaultNodeWidth), Math.max(20, params.defaultNodeHeight), defaultFamilyShape),
    ]),
  );
  const validLines = lines.filter(
    (line) => nodeById.has(line.from) && nodeById.has(line.to) && line.from !== line.to,
  );
  const spouseLines = validLines.filter((line) => line.kind === 'spouse');
  const parentLines = validLines.filter((line) => line.kind !== 'spouse');

  // 并查集：配偶节点归为同一显示单元
  const parentMap = new Map<string, string>();
  const find = (id: string): string => {
    let current = id;
    while (parentMap.has(current) && parentMap.get(current) !== current) {
      current = parentMap.get(current)!;
    }
    return current;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parentMap.set(rb, ra);
    }
  };
  for (const id of nodeById.keys()) {
    parentMap.set(id, id);
  }
  for (const line of spouseLines) {
    union(line.from, line.to);
  }

  const unitById = new Map<string, FamilyUnit>();
  const unitOf = new Map<string, string>();
  const unitList: FamilyUnit[] = [];
  for (const node of nodes) {
    const root = find(node.id);
    let unit = unitById.get(root);
    if (!unit) {
      unit = {
        id: root,
        order: unitList.length,
        nodeIds: [],
        width: 0,
        height: 0,
        depth: 0,
        x: 0,
      };
      unitById.set(root, unit);
      unitList.push(unit);
    }
    unit.nodeIds.push(node.id);
    unitOf.set(node.id, root);
  }
  for (const unit of unitList) {
    let width = 0;
    let height = 0;
    unit.nodeIds.forEach((id, index) => {
      const size = sizeById.get(id)!;
      width += size.width + (index > 0 ? spouseGap : 0);
      height = Math.max(height, size.height);
    });
    unit.width = width;
    unit.height = height;
  }

  // 建立单元级亲子关系
  const parentUnitsOf = new Map<string, Set<string>>();
  const childUnitsOf = new Map<string, Set<string>>();
  for (const line of parentLines) {
    const pu = unitOf.get(line.from);
    const cu = unitOf.get(line.to);
    if (!pu || !cu || pu === cu) {
      continue;
    }
    if (!parentUnitsOf.has(cu)) {
      parentUnitsOf.set(cu, new Set());
    }
    parentUnitsOf.get(cu)!.add(pu);
    if (!childUnitsOf.has(pu)) {
      childUnitsOf.set(pu, new Set());
    }
    childUnitsOf.get(pu)!.add(cu);
  }

  // 每个子单元选择一个主父单元，避免多父导致重复布局
  const primaryParent = new Map<string, string>();
  const treeChildren = new Map<string, string[]>();
  const childUnitsOfOf = (unitId: string): string[] => {
    const set = childUnitsOf.get(unitId);
    if (!set) {
      return [];
    }
    return [...set].sort((a, b) => (unitById.get(a)?.order ?? 0) - (unitById.get(b)?.order ?? 0));
  };
  const isDescendant = (candidate: string, ancestor: string): boolean => {
    const stack = [candidate];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      if (current === ancestor) {
        return true;
      }
      for (const child of childUnitsOfOf(current)) {
        stack.push(child);
      }
    }
    return false;
  };
  for (const unit of unitList) {
    const parents = [...(parentUnitsOf.get(unit.id) ?? [])].sort(
      (a, b) => (unitById.get(a)?.order ?? 0) - (unitById.get(b)?.order ?? 0),
    );
    for (const parentId of parents) {
      // 若当前子单元本身就是 parentId 的祖先节点，则跳过以避免成环
      if (parentId === unit.id || isDescendant(unit.id, parentId)) {
        continue;
      }
      primaryParent.set(unit.id, parentId);
      if (!treeChildren.has(parentId)) {
        treeChildren.set(parentId, []);
      }
      treeChildren.get(parentId)!.push(unit.id);
      break;
    }
  }

  // 计算世代深度（自根向下 BFS）
  const roots = unitList.filter((unit) => !primaryParent.has(unit.id)).sort((a, b) => a.order - b.order);
  const depthAssigned = new Set<string>();
  const queue: string[] = [];
  for (const root of roots) {
    root.depth = 0;
    depthAssigned.add(root.id);
    queue.push(root.id);
  }
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const current = unitById.get(currentId)!;
    for (const childId of treeChildren.get(currentId) ?? []) {
      if (depthAssigned.has(childId)) {
        continue;
      }
      const child = unitById.get(childId)!;
      child.depth = current.depth + 1;
      depthAssigned.add(childId);
      queue.push(childId);
    }
  }
  for (const unit of unitList) {
    if (!depthAssigned.has(unit.id)) {
      unit.depth = 0;
      roots.push(unit);
    }
  }

  // 计算每个单元的子树宽度并递归摆放
  const subtreeWidthCache = new Map<string, number>();
  const widthVisiting = new Set<string>();
  const subtreeWidth = (unitId: string): number => {
    if (subtreeWidthCache.has(unitId)) {
      return subtreeWidthCache.get(unitId)!;
    }
    const unit = unitById.get(unitId)!;
    if (widthVisiting.has(unitId)) {
      return unit.width;
    }
    widthVisiting.add(unitId);
    const children = treeChildren.get(unitId) ?? [];
    let width = unit.width;
    if (children.length > 0) {
      const total =
        children.reduce((sum, childId) => sum + subtreeWidth(childId), 0) +
        horizontalGap * (children.length - 1);
      width = Math.max(width, total);
    }
    widthVisiting.delete(unitId);
    subtreeWidthCache.set(unitId, width);
    return width;
  };

  const placedUnits = new Set<string>();
  const placementVisiting = new Set<string>();
  const placeUnit = (unitId: string, left: number): void => {
    if (placedUnits.has(unitId) || placementVisiting.has(unitId)) {
      return;
    }
    placementVisiting.add(unitId);
    const unit = unitById.get(unitId)!;
    const width = subtreeWidth(unitId);
    const childIds = (treeChildren.get(unitId) ?? []).filter((childId) => !placedUnits.has(childId));
    if (childIds.length === 0) {
      unit.x = left + (width - unit.width) / 2;
    } else {
      const childrenWidth =
        childIds.reduce((sum, childId) => sum + subtreeWidth(childId), 0) +
        horizontalGap * (childIds.length - 1);
      let childCursor = left + (width - childrenWidth) / 2;
      for (const childId of childIds) {
        placeUnit(childId, childCursor);
        childCursor += subtreeWidth(childId) + horizontalGap;
      }
      unit.x = left + width / 2 - unit.width / 2;
    }
    placementVisiting.delete(unitId);
    placedUnits.add(unitId);
  };

  let cursorX = 0;
  for (const root of roots) {
    if (placedUnits.has(root.id)) {
      continue;
    }
    placeUnit(root.id, cursorX);
    cursorX += subtreeWidth(root.id) + horizontalGap;
  }
  for (const unit of unitList) {
    if (placedUnits.has(unit.id)) {
      continue;
    }
    unit.x = cursorX;
    placedUnits.add(unit.id);
    cursorX += unit.width + horizontalGap;
  }

  // 行（世代）高度与 Y 坐标
  const maxDepth = unitList.reduce((max, unit) => Math.max(max, unit.depth), 0);
  const rowHeights = new Array<number>(maxDepth + 1).fill(0);
  for (const unit of unitList) {
    rowHeights[unit.depth] = Math.max(rowHeights[unit.depth] ?? 0, unit.height);
  }
  const rowY = new Array<number>(maxDepth + 1).fill(0);
  let cursorY = 0;
  for (let depth = 0; depth <= maxDepth; depth += 1) {
    rowY[depth] = cursorY;
    cursorY += (rowHeights[depth] ?? 0) + verticalGap;
  }
  const totalHeight = Math.max(0, cursorY - (unitList.length > 0 ? verticalGap : 0));

  // 生成节点盒子
  const layoutNodes: RelationLayoutNode[] = [];
  const boxById = new Map<string, RelationLayoutNode>();
  const unitBoxes = new Map<string, RelationLayoutNode[]>();
  for (const unit of unitList) {
    const unitY = rowY[unit.depth] ?? 0;
    const unitHeight = rowHeights[unit.depth] ?? unit.height;
    let nodeCursorX = unit.x;
    const boxes: RelationLayoutNode[] = [];
    for (const nodeId of unit.nodeIds) {
      const node = nodeById.get(nodeId)!;
      const size = sizeById.get(nodeId)!;
      const shape = resolveRelationNodeShape(node, resolveDefaultShape(params.defaultNodeShape));
      const box: RelationLayoutNode = {
        id: nodeId,
        node,
        shape,
        x: nodeCursorX,
        y: unitY + (unitHeight - size.height) / 2,
        width: size.width,
        height: size.height,
        depth: unit.depth,
      };
      nodeCursorX += size.width + spouseGap;
      layoutNodes.push(box);
      boxById.set(nodeId, box);
      boxes.push(box);
    }
    unitBoxes.set(unit.id, boxes);
  }

  const layoutLines: RelationLayoutLine[] = [];
  const defaultColor = params.lineColor;
  const defaultWidth = Math.max(1, params.lineWidth);
  const defaultDashed = params.lineDashed ?? false;

  // 配偶连线：左右节点相邻时画水平线
  for (const line of spouseLines) {
    const a = boxById.get(line.from);
    const b = boxById.get(line.to);
    if (!a || !b) {
      continue;
    }
    const [leftBox, rightBox] = a.x <= b.x ? [a, b] : [b, a];
    const y = leftBox.y + leftBox.height / 2;
    const startX = leftBox.x + leftBox.width;
    const endX = rightBox.x;
    const path =
      endX >= startX
        ? `M ${startX} ${y} L ${endX} ${y}`
        : `M ${leftBox.x + leftBox.width / 2} ${leftBox.y} C ${leftBox.x + leftBox.width / 2} ${leftBox.y - 24}, ${rightBox.x + rightBox.width / 2} ${rightBox.y - 24}, ${rightBox.x + rightBox.width / 2} ${rightBox.y}`;
    layoutLines.push({
      id: line.id,
      d: path,
      color: line.color || defaultColor,
      width: line.width || defaultWidth,
      dashed: line.dashed ?? defaultDashed,
      startArrow: line.startArrow ?? false,
      endArrow: line.endArrow ?? false,
      ...(line.text
        ? buildLabelMeta(line, (startX + endX) / 2, y - 4)
        : {}),
    });
  }

  // 亲子连线：按父单元汇聚为总线
  const parentLinks = new Map<string, Map<string, string[]>>();
  for (const line of parentLines) {
    const pu = unitOf.get(line.from);
    const cu = unitOf.get(line.to);
    if (!pu || !cu || pu === cu) {
      continue;
    }
    if (!parentLinks.has(pu)) {
      parentLinks.set(pu, new Map());
    }
    const byChild = parentLinks.get(pu)!;
    if (!byChild.has(cu)) {
      byChild.set(cu, []);
    }
    const labels = byChild.get(cu)!;
    if (line.text && !labels.includes(line.text)) {
      labels.push(line.text);
    }
  }

  for (const [parentUnitId, byChild] of parentLinks) {
    const parentBoxes = unitBoxes.get(parentUnitId);
    if (!parentBoxes || parentBoxes.length === 0) {
      continue;
    }
    const unit = unitById.get(parentUnitId)!;
    let sourceX = parentBoxes.reduce((sum, box) => sum + box.x + box.width / 2, 0) / parentBoxes.length;
    let sourceY = Math.max(...parentBoxes.map((box) => box.y + box.height));

    // 婚姻线起点：在两位配偶连线上取中点，亲子总线从婚姻线中点下垂
    if (params.spouseBusOrigin === 'marriageLine' && parentBoxes.length >= 2) {
      const memberSet = new Set(unit.nodeIds);
      const marriage = spouseLines.find(
        (l) => memberSet.has(l.from) && memberSet.has(l.to) && l.from !== l.to,
      );
      const leftBox = boxById.get(unit.nodeIds[0]);
      const rightBox = boxById.get(unit.nodeIds[unit.nodeIds.length - 1]);
      if (marriage && leftBox && rightBox) {
        sourceX = (leftBox.x + leftBox.width / 2 + rightBox.x + rightBox.width / 2) / 2;
        sourceY = leftBox.y + leftBox.height / 2;
      } else if (rightBox && leftBox) {
        sourceX = (leftBox.x + leftBox.width / 2 + rightBox.x + rightBox.width / 2) / 2;
      }
    }
    const targetEntries: Array<{ unitId: string; x: number; y: number; labels: string[] }> = [];
    for (const [childUnitId, labels] of byChild) {
      const childBoxes = unitBoxes.get(childUnitId);
      if (!childBoxes || childBoxes.length === 0) {
        continue;
      }
      const targetX = childBoxes.reduce((sum, box) => sum + box.x + box.width / 2, 0) / childBoxes.length;
      const targetY = Math.min(...childBoxes.map((box) => box.y));
      targetEntries.push({ unitId: childUnitId, x: targetX, y: targetY, labels });
    }
    if (targetEntries.length === 0) {
      continue;
    }
    targetEntries.sort((a, b) => a.x - b.x);
    const busY = sourceY + Math.max(16, verticalGap * 0.42);
    const minX = Math.min(sourceX, ...targetEntries.map((item) => item.x));
    const maxX = Math.max(sourceX, ...targetEntries.map((item) => item.x));
    const segments = [
      `M ${sourceX} ${sourceY} L ${sourceX} ${busY}`,
      `M ${minX} ${busY} L ${maxX} ${busY}`,
      ...targetEntries.map((item) => `M ${item.x} ${busY} L ${item.x} ${item.y}`),
    ];
    layoutLines.push({
      id: `family_bus_${parentUnitId}`,
      d: segments.join(' '),
      color: defaultColor,
      width: defaultWidth,
      dashed: defaultDashed,
    });
    const symbol = params.spouseJunctionSymbol ?? 'none';
    if (symbol === 'cross' || symbol === 'circle') {
      const sx = sourceX;
      const sy =
        params.spouseBusOrigin === 'marriageLine'
          ? sourceY
          : sourceY + (busY - sourceY) * 0.35;
      const size = symbol === 'cross' ? 7 : 4;
      const d =
        symbol === 'cross'
          ? `M ${sx - size} ${sy} L ${sx + size} ${sy} M ${sx} ${sy - size} L ${sx} ${sy + size}`
          : `M ${sx - size} ${sy} a ${size} ${size} 0 1 0 ${size * 2} 0 a ${size} ${size} 0 1 0 -${size * 2} 0`;
      layoutLines.push({
        id: `family_symbol_${parentUnitId}`,
        d,
        color: defaultColor,
        width: Math.max(1.5, defaultWidth),
      });
    }
    if (params.showLineLabels) {
      for (const item of targetEntries) {
        if (item.labels.length === 0) {
          continue;
        }
        layoutLines.push({
          id: `family_label_${parentUnitId}_${item.unitId}`,
          d: '',
          label: item.labels.join('/'),
          labelX: item.x + 8,
          labelY: (busY + item.y) / 2,
          color: defaultColor,
          width: defaultWidth,
        });
      }
    }
  }

  const totalWidth = Math.max(
    0,
    ...layoutNodes.map((box) => box.x + box.width),
  );

  return {
    nodes: layoutNodes,
    lines: layoutLines,
    panels: [],
    frames: [],
    width: totalWidth,
    height: totalHeight,
  };
}

/* -------------------------------------------------------------------------- */
/*                              人物分组档案图                                  */
/* -------------------------------------------------------------------------- */

export interface ProfileGroupLayoutParams {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
  defaultNodeWidth: number;
  defaultNodeHeight: number;
  groupGap: number;
  verticalGap: number;
  lineColor: string;
  lineWidth: number;
  defaultNodeShape?: RelationNodeShape;
  columnsPerRow?: number;
  memberColumns?: number;
  headerStyle?: 'bar' | 'ribbon';
}

export function computeProfileGroupLayout(
  params: ProfileGroupLayoutParams,
): RelationLayoutResult {
  const { nodes, groups } = params;
  if (nodes.length === 0) {
    return { nodes: [], lines: [], panels: [], frames: [], width: 0, height: 0 };
  }
  const groupGap = Math.max(0, params.groupGap);
  const verticalGap = Math.max(0, params.verticalGap);
  const defaultWidth = Math.max(60, params.defaultNodeWidth);
  const defaultHeight = Math.max(40, params.defaultNodeHeight);
  const defaultShape = resolveDefaultShape(params.defaultNodeShape);
  const memberColumns = Math.max(1, Math.round(params.memberColumns ?? 1));
  const headerStyle = params.headerStyle ?? 'bar';
  const groupIds = new Set(groups.map((group) => group.id));
  const sizeById = new Map(
    nodes.map((node) => [
      node.id,
      resolveSize(node, defaultWidth, defaultHeight, defaultShape),
    ]),
  );

  const rootNodes = nodes.filter((node) => !node.groupId || !groupIds.has(node.groupId));
  const layoutNodes: RelationLayoutNode[] = [];
  const boxById = new Map<string, RelationLayoutNode>();
  const panels: RelationLayoutPanel[] = [];
  const lines: RelationLayoutLine[] = [];
  const defaultColor = params.lineColor;
  const defaultWidthLine = Math.max(1, params.lineWidth);

  const rootSizes = rootNodes.map((node) => sizeById.get(node.id)!);
  const rootRowWidth =
    rootSizes.reduce((sum, size) => sum + size.width, 0) +
    groupGap * Math.max(0, rootNodes.length - 1);
  const rootRowHeight = Math.max(0, ...rootSizes.map((size) => size.height));

  // 计算每个分组面板尺寸（支持组内多列卡片）
  const panelEntries = groups.map((group) => {
    const members = nodes.filter((node) => node.groupId === group.id);
    const memberSizes = members.map((node) => sizeById.get(node.id)!);
    const titleTextWidth = Math.max(72, group.title.length * 16 + 36);
    const colWidths = new Array<number>(memberColumns).fill(0);
    memberSizes.forEach((size, idx) => {
      const col = idx % memberColumns;
      colWidths[col] = Math.max(colWidths[col], size.width);
    });
    const memberGapX = Math.max(12, verticalGap);
    const contentWidth =
      colWidths.reduce((sum, w) => sum + w, 0) +
      (members.length > 0 ? memberGapX * Math.max(0, memberColumns - 1) : 0);
    const width = Math.max(titleTextWidth, contentWidth) + 32;

    const rowCount = Math.ceil(members.length / memberColumns);
    const rowHeights = new Array<number>(rowCount).fill(0);
    memberSizes.forEach((size, idx) => {
      const row = Math.floor(idx / memberColumns);
      rowHeights[row] = Math.max(rowHeights[row], size.height);
    });
    const membersHeight =
      rowHeights.reduce((sum, h) => sum + h, 0) + verticalGap * Math.max(0, rowCount - 1);
    const titleHeight = headerStyle === 'ribbon' ? 42 : 38;
    const height = titleHeight + 16 + Math.max(60, membersHeight) + 18;
    return { group, members, colWidths, rowHeights, width, height, titleHeight };
  });

  // 分组面板按每行数量换行
  const perRow =
    params.columnsPerRow && params.columnsPerRow > 0
      ? Math.round(params.columnsPerRow)
      : Math.max(1, panelEntries.length);
  const groupRows: Array<typeof panelEntries> = [];
  for (let i = 0; i < panelEntries.length; i += perRow) {
    groupRows.push(panelEntries.slice(i, i + perRow));
  }
  const rowWidths = groupRows.map(
    (row) => row.reduce((sum, e) => sum + e.width, 0) + groupGap * Math.max(0, row.length - 1),
  );
  const rowHeights = groupRows.map((row) => Math.max(0, ...row.map((e) => e.height)));
  const groupsWidth = Math.max(0, ...rowWidths);
  const totalWidth = Math.max(rootRowWidth, groupsWidth);
  const rootOffsetX = (totalWidth - rootRowWidth) / 2;

  let rootX = rootOffsetX;
  for (const node of rootNodes) {
    const size = sizeById.get(node.id)!;
    const shape = resolveRelationNodeShape(node, defaultShape);
    const box: RelationLayoutNode = {
      id: node.id,
      node,
      shape,
      x: rootX,
      y: 0,
      width: size.width,
      height: size.height,
      depth: 0,
    };
    rootX += size.width + groupGap;
    layoutNodes.push(box);
    boxById.set(node.id, box);
  }

  const groupAreaTop = rootNodes.length > 0 ? rootRowHeight + 64 : 0;
  const groupRowGap = Math.max(48, groupGap);
  let groupRowTop = groupAreaTop;
  const firstRowPanelIds: string[] = [];

  groupRows.forEach((row, rowIndex) => {
    let groupCursorX = (totalWidth - rowWidths[rowIndex]) / 2;
    for (const entry of row) {
      const { group, members, colWidths, rowHeights: rHeights, width, height, titleHeight } = entry;
      const panelX = groupCursorX;
      const panelY = groupRowTop;
      panels.push({
        id: group.id,
        title: group.title,
        color: group.color || '#2f6bff',
        x: panelX,
        y: panelY,
        width,
        height,
        titleHeight,
        headerStyle,
      });
      if (rowIndex === 0) firstRowPanelIds.push(group.id);

      let cursorY = panelY + titleHeight + 16;
      for (let r = 0; r < rHeights.length; r += 1) {
        let cursorX = panelX + 16 + (width - 32 - (colWidths.reduce((s, w) => s + w, 0) + Math.max(12, verticalGap) * (memberColumns - 1))) / 2;
        for (let c = 0; c < memberColumns; c += 1) {
          const idx = r * memberColumns + c;
          const member = members[idx];
          if (!member) break;
          const size = sizeById.get(member.id)!;
          const shape = resolveRelationNodeShape(member, defaultShape);
          const box: RelationLayoutNode = {
            id: member.id,
            node: member,
            shape,
            x: cursorX,
            y: cursorY,
            width: size.width,
            height: size.height,
            depth: 1,
          };
          cursorX += colWidths[c] + Math.max(12, verticalGap);
          layoutNodes.push(box);
          boxById.set(member.id, box);
        }
        cursorY += rHeights[r] + verticalGap;
      }
      groupCursorX += width + groupGap;
    }
    groupRowTop += rowHeights[rowIndex] + groupRowGap;
  });

  // 主人物到第一行各分组标题的自动总线（避免换行后连线穿过面板）
  if (rootNodes.length > 0 && panels.length > 0) {
    const sourceX = totalWidth / 2;
    const sourceY = rootRowHeight;
    const busY = sourceY + 32;
    const firstPanels = panels.filter((p) => firstRowPanelIds.includes(p.id));
    const centers = firstPanels.map((panel) => ({
      x: panel.x + panel.width / 2,
      y: panel.y,
    }));
    const minX = Math.min(sourceX, ...centers.map((item) => item.x));
    const maxX = Math.max(sourceX, ...centers.map((item) => item.x));
    lines.push({
      id: 'profile_group_bus',
      d: [
        `M ${sourceX} ${sourceY} L ${sourceX} ${busY}`,
        `M ${minX} ${busY} L ${maxX} ${busY}`,
        ...centers.map((item) => `M ${item.x} ${busY} L ${item.x} ${item.y}`),
      ].join(' '),
      color: defaultColor,
      width: defaultWidthLine,
    });
  }

  // 用户自定义节点连线（如组内人物关系）
  for (const line of params.lines) {
    const fromBox = boxById.get(line.from);
    const toBox = boxById.get(line.to);
    if (!fromBox || !toBox) {
      continue;
    }
    const fromX = fromBox.x + fromBox.width / 2;
    const fromY = fromBox.y + fromBox.height / 2;
    const toX = toBox.x + toBox.width / 2;
    const toY = toBox.y + toBox.height / 2;
    const midX = (fromX + toX) / 2;
    const path = `M ${fromX} ${fromY} C ${midX} ${fromY}, ${midX} ${toY}, ${toX} ${toY}`;
    lines.push({
      id: line.id,
      d: path,
      color: line.color || defaultColor,
      width: line.width || defaultWidthLine,
      dashed: line.dashed ?? false,
      startArrow: line.startArrow ?? false,
      endArrow: line.endArrow ?? false,
      ...(line.text ? buildLabelMeta(line, midX, (fromY + toY) / 2 - 6) : {}),
    });
  }

  return {
    nodes: layoutNodes,
    lines,
    panels,
    frames: [],
    width: totalWidth,
    height: Math.max(0, groupRowTop - (groupRows.length > 0 ? groupRowGap : 0)),
  };
}

/* -------------------------------------------------------------------------- */
/*                                  思维导图                                   */
/* -------------------------------------------------------------------------- */

export interface MindMapLayoutParams {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId?: string;
  direction: 'both' | 'right' | 'left';
  defaultNodeWidth: number;
  defaultNodeHeight: number;
  levelGap: number;
  branchGap: number;
  lineColor: string;
  lineWidth: number;
  showSectionFrame: boolean;
  defaultNodeShape?: RelationNodeShape;
  lineEndArrow?: boolean;
  lineStartArrow?: boolean;
  lineDashed?: boolean;
  branchLineStyle?: 'curve' | 'bracket' | 'straight';
}

export function computeMindMapLayout(params: MindMapLayoutParams): RelationLayoutResult {
  const { nodes, lines } = params;
  if (nodes.length === 0) {
    return { nodes: [], lines: [], panels: [], frames: [], width: 0, height: 0 };
  }
  const levelGap = Math.max(12, params.levelGap);
  const branchGap = Math.max(0, params.branchGap);
  const defaultWidth = Math.max(40, params.defaultNodeWidth);
  const defaultHeight = Math.max(24, params.defaultNodeHeight);
  const defaultShape = resolveDefaultShape(params.defaultNodeShape);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const treeIndex = buildRelationTreeIndex(nodes, lines, params.rootId);
  const rootId = treeIndex.rootId || nodes[0].id;
  const childrenOf = treeIndex.childrenOf;
  const sizeById = new Map(
    nodes.map((node) => [node.id, resolveSize(node, defaultWidth, defaultHeight, defaultShape)]),
  );
  const depthById = treeIndex.depthOf;
  const shapeById = new Map<string, RelationNodeShape>();
  for (const node of nodes) {
    const depth = depthById.get(node.id) ?? 0;
    const hasChildren = (childrenOf.get(node.id)?.length ?? 0) > 0;
    const fallback: RelationNodeShape =
      defaultShape !== 'auto'
        ? defaultShape
        : depth === 0
          ? 'card'
          : hasChildren
            ? 'pill'
            : 'plain';
    shapeById.set(node.id, resolveRelationNodeShape(node, fallback));
  }

  // 计算每个节点的可见后代（防止异常数据成环）
  const collectSubtreeIds = (id: string): string[] => {
    const result: string[] = [];
    const stack = [id];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      result.push(current);
      for (const child of childrenOf.get(current) ?? []) {
        stack.push(child);
      }
    }
    return result;
  };

  // 确定左右方向（根节点的直接子节点交替分配到左右）
  const sideById = new Map<string, 'left' | 'right'>();
  const rootChildren = (childrenOf.get(rootId) ?? []).filter((id) => nodeById.has(id));
  const rightChildren: string[] = [];
  const leftChildren: string[] = [];
  const autoChildren: string[] = [];
  for (const childId of rootChildren) {
    const node = nodeById.get(childId);
    const side = node?.side;
    if (side === 'left') {
      leftChildren.push(childId);
    } else if (side === 'right') {
      rightChildren.push(childId);
    } else {
      autoChildren.push(childId);
    }
  }
  // 未显式指定左右的节点按当前两侧数量均衡分配（保持原有左右各半的视觉习惯）
  const autoLeftTarget = Math.ceil(autoChildren.length / 2);
  autoChildren.forEach((childId, index) => {
    if (params.direction === 'right') {
      rightChildren.push(childId);
    } else if (params.direction === 'left') {
      leftChildren.push(childId);
    } else if (index < autoLeftTarget) {
      leftChildren.push(childId);
    } else {
      rightChildren.push(childId);
    }
  });
  const assignSide = (ids: string[], side: 'left' | 'right'): void => {
    for (const id of ids) {
      for (const subId of collectSubtreeIds(id)) {
        if (!sideById.has(subId)) {
          sideById.set(subId, side);
        }
      }
    }
  };
  assignSide(leftChildren, 'left');
  assignSide(rightChildren, 'right');

  const heightCache = new Map<string, number>();
  const heightVisiting = new Set<string>();
  const subtreeHeight = (id: string): number => {
    if (heightCache.has(id)) {
      return heightCache.get(id)!;
    }
    if (heightVisiting.has(id)) {
      return sizeById.get(id)?.height ?? defaultHeight;
    }
    heightVisiting.add(id);
    const nodeHeight = sizeById.get(id)?.height ?? defaultHeight;
    const children = (childrenOf.get(id) ?? []).filter((childId) => nodeById.has(childId));
    let height = nodeHeight;
    if (children.length > 0) {
      const childrenHeight =
        children.reduce((sum, childId) => sum + subtreeHeight(childId), 0) +
        branchGap * (children.length - 1);
      height = Math.max(height, childrenHeight);
    }
    heightVisiting.delete(id);
    heightCache.set(id, height);
    return height;
  };

  const sideTotalHeight = (children: string[]): number =>
    children.reduce((sum, childId) => sum + subtreeHeight(childId), 0) +
    branchGap * Math.max(0, children.length - 1);

  const leftTotal = sideTotalHeight(leftChildren);
  const rightTotal = sideTotalHeight(rightChildren);
  const rootSize = sizeById.get(rootId)!;
  const totalHeight = Math.max(rootSize.height, leftTotal, rightTotal);

  // 列宽与 X 坐标
  const computeColumns = (children: string[], side: 'left' | 'right'): Map<number, { left: number; width: number }> => {
    const columnWidths = new Map<number, number>();
    for (const childId of children) {
      const depth = Math.max(1, depthById.get(childId) ?? 1);
      for (const subId of collectSubtreeIds(childId)) {
        const relativeDepth = Math.max(1, (depthById.get(subId) ?? depth) - (depthById.get(rootId) ?? 0));
        const size = sizeById.get(subId);
        if (!size) {
          continue;
        }
        columnWidths.set(
          relativeDepth,
          Math.max(columnWidths.get(relativeDepth) ?? 0, size.width),
        );
      }
    }
    const columns = new Map<number, { left: number; width: number }>();
    const maxDepth = Math.max(0, ...[...columnWidths.keys()]);
    let edge = side === 'right' ? rootSize.width / 2 + levelGap : -(rootSize.width / 2 + levelGap);
    for (let depth = 1; depth <= maxDepth; depth += 1) {
      const width = columnWidths.get(depth) ?? defaultWidth;
      if (side === 'right') {
        columns.set(depth, { left: edge, width });
        edge += width + levelGap;
      } else {
        const left = edge - width;
        columns.set(depth, { left, width });
        edge = left - levelGap;
      }
    }
    return columns;
  };
  const leftColumns = computeColumns(leftChildren, 'left');
  const rightColumns = computeColumns(rightChildren, 'right');

  const layoutNodes: RelationLayoutNode[] = [];
  const boxById = new Map<string, RelationLayoutNode>();
  const placeSubtree = (id: string, top: number): void => {
    const node = nodeById.get(id);
    if (!node) {
      return;
    }
    const size = sizeById.get(id)!;
    const height = subtreeHeight(id);
    const y = top + (height - size.height) / 2;
    const side = sideById.get(id);
    const relativeDepth = Math.max(1, (depthById.get(id) ?? 0) - (depthById.get(rootId) ?? 0));
    let x = 0;
    if (side) {
      const columns = side === 'left' ? leftColumns : rightColumns;
      const column = columns.get(relativeDepth);
      if (column) {
        x = column.left + (column.width - size.width) / 2;
      }
    }
    const shape = shapeById.get(id) ?? 'rect';
    const resolvedNode: RelationGraphNode =
      shape === 'plain' && !node.textAlign && side === 'left'
        ? { ...node, textAlign: 'right' }
        : node;
    const box: RelationLayoutNode = {
      id,
      node: resolvedNode,
      shape,
      x,
      y,
      width: size.width,
      height: size.height,
      depth: depthById.get(id) ?? 0,
    };
    layoutNodes.push(box);
    boxById.set(id, box);
    const children = (childrenOf.get(id) ?? []).filter((childId) => nodeById.has(childId));
    if (children.length === 0) {
      return;
    }
    const childrenTotal =
      children.reduce((sum, childId) => sum + subtreeHeight(childId), 0) +
      branchGap * (children.length - 1);
    let childCursorY = top + (height - childrenTotal) / 2;
    for (const childId of children) {
      placeSubtree(childId, childCursorY);
      childCursorY += subtreeHeight(childId) + branchGap;
    }
  };

  // 根节点先以 (0,0) 为左上角，再统一平移
  const rootBox: RelationLayoutNode = {
    id: rootId,
    node: nodeById.get(rootId)!,
    shape: shapeById.get(rootId) ?? 'card',
    x: -rootSize.width / 2,
    y: (totalHeight - rootSize.height) / 2,
    width: rootSize.width,
    height: rootSize.height,
    depth: 0,
  };
  layoutNodes.push(rootBox);
  boxById.set(rootId, rootBox);

  let leftCursorY = (totalHeight - leftTotal) / 2;
  for (const childId of leftChildren) {
    placeSubtree(childId, leftCursorY);
    leftCursorY += subtreeHeight(childId) + branchGap;
  }
  let rightCursorY = (totalHeight - rightTotal) / 2;
  for (const childId of rightChildren) {
    placeSubtree(childId, rightCursorY);
    rightCursorY += subtreeHeight(childId) + branchGap;
  }

  // 未连接到根节点的节点：排列在右侧独立列中，避免节点丢失
  const unplacedNodes = nodes.filter((node) => !boxById.has(node.id));
  if (unplacedNodes.length > 0) {
    const rightEdge = Math.max(
      rootSize.width / 2,
      ...layoutNodes.map((box) => box.x + box.width),
    );
    const columnX = rightEdge + levelGap;
    let extraY = 0;
    for (const node of unplacedNodes) {
      const size = sizeById.get(node.id)!;
      const box: RelationLayoutNode = {
        id: node.id,
        node,
        shape: shapeById.get(node.id) ?? 'rect',
        x: columnX,
        y: extraY,
        width: size.width,
        height: size.height,
        depth: 1,
      };
      extraY += size.height + branchGap;
      layoutNodes.push(box);
      boxById.set(node.id, box);
    }
  }

  // 统一加上内边距偏移，保证坐标非负
  const padding = 12;
  const minX = Math.min(0, ...layoutNodes.map((box) => box.x));
  const offsetX = -minX + padding;
  const offsetY = padding;
  for (const box of layoutNodes) {
    box.x += offsetX;
    box.y += offsetY;
  }
  layoutNodes.sort((a, b) => a.depth - b.depth);
  for (const box of layoutNodes) {
    boxById.set(box.id, box);
  }

  // 连线：支持贝塞尔曲线、直角括号折线与直线
  const defaultColor = params.lineColor;
  const defaultWidthLine = Math.max(1, params.lineWidth);
  const branchLineStyle = params.branchLineStyle ?? 'curve';
  const layoutLines: RelationLayoutLine[] = [];
  for (const line of lines) {
    if (line.kind === 'spouse') {
      continue;
    }
    const parentBox = boxById.get(line.from);
    const childBox = boxById.get(line.to);
    if (!parentBox || !childBox) {
      continue;
    }
    const side = sideById.get(line.to) ?? 'right';
    const startX = side === 'right' ? parentBox.x + parentBox.width : parentBox.x;
    const startY = parentBox.y + parentBox.height / 2;
    const endX = side === 'right' ? childBox.x : childBox.x + childBox.width;
    const endY = childBox.y + childBox.height / 2;
    const controlOffset = (endX - startX) / 2;
    let path = '';
    if (branchLineStyle === 'straight') {
      path = `M ${startX} ${startY} L ${endX} ${endY}`;
    } else if (branchLineStyle === 'bracket') {
      const elbowX = startX + (endX - startX) * 0.5;
      path = `M ${startX} ${startY} L ${elbowX} ${startY} L ${elbowX} ${endY} L ${endX} ${endY}`;
    } else {
      path = `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`;
    }
    layoutLines.push({
      id: line.id,
      d: path,
      color: line.color || defaultColor,
      width: line.width || defaultWidthLine,
      dashed: line.dashed ?? params.lineDashed ?? false,
      startArrow: line.startArrow ?? params.lineStartArrow ?? false,
      endArrow: line.endArrow ?? params.lineEndArrow ?? false,
      ...(line.text
        ? buildLabelMeta(line, (startX + endX) / 2, (startY + endY) / 2 - 6)
        : {}),
    });
  }

  // 分区虚线框：包裹根节点一级分支的整个子树
  const frames: RelationLayoutFrame[] = [];
  if (params.showSectionFrame) {
    const branchIds = [...leftChildren, ...rightChildren];
    for (const branchId of branchIds) {
      const subIds = collectSubtreeIds(branchId);
      const boxes = subIds
        .map((id) => boxById.get(id))
        .filter((box): box is RelationLayoutNode => Boolean(box));
      if (boxes.length === 0) {
        continue;
      }
      const minBoxX = Math.min(...boxes.map((box) => box.x));
      const minBoxY = Math.min(...boxes.map((box) => box.y));
      const maxBoxX = Math.max(...boxes.map((box) => box.x + box.width));
      const maxBoxY = Math.max(...boxes.map((box) => box.y + box.height));
      const framePadding = 12;
      frames.push({
        id: `frame_${branchId}`,
        x: minBoxX - framePadding,
        y: minBoxY - framePadding,
        width: maxBoxX - minBoxX + framePadding * 2,
        height: maxBoxY - minBoxY + framePadding * 2,
        color: boxById.get(branchId)?.node.color || defaultColor,
      });
    }
  }

  const width = Math.max(
    0,
    ...layoutNodes.map((box) => box.x + box.width),
    ...frames.map((frame) => frame.x + frame.width),
  ) + padding;
  const height = Math.max(
    0,
    ...layoutNodes.map((box) => box.y + box.height),
    ...frames.map((frame) => frame.y + frame.height),
  ) + padding;

  return {
    nodes: layoutNodes,
    lines: layoutLines,
    panels: [],
    frames,
    width,
    height,
  };
}

/* -------------------------------------------------------------------------- */
/*                              事件观点关系图                                 */
/* -------------------------------------------------------------------------- */

export interface EventOpinionLayoutParams {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;
  defaultNodeWidth: number;
  defaultNodeHeight: number;
  centerWidth: number;
  centerHeight: number;
  radiusGap: number;
  lineColor: string;
  lineFontColor: string;
  lineWidth: number;
  defaultNodeShape?: RelationNodeShape;
  lineStartArrow?: boolean;
  lineEndArrow?: boolean;
  lineDashed?: boolean;
}

/** 求矩形边界上朝向目标点的交点（用于从中心卡片边缘连线到观点卡片边缘） */
function getRectEdgePoint(
  box: { x: number; y: number; width: number; height: number },
  targetX: number,
  targetY: number,
): { x: number; y: number } {
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const dx = targetX - centerX;
  const dy = targetY - centerY;
  if (dx === 0 && dy === 0) {
    return { x: centerX, y: centerY };
  }
  const scaleX = dx !== 0 ? box.width / 2 / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const scaleY = dy !== 0 ? box.height / 2 / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const scale = Math.min(scaleX, scaleY);
  return {
    x: centerX + dx * scale,
    y: centerY + dy * scale,
  };
}

/**
 * 计算事件观点关系图布局：
 * 中心事件卡片居中，其余观点卡片左右分列、垂直居中对齐，连线从中心卡片边缘指向观点卡片边缘。
 */
export function computeEventOpinionLayout(params: EventOpinionLayoutParams): RelationLayoutResult {
  const { nodes, lines } = params;
  if (nodes.length === 0) {
    return { nodes: [], lines: [], panels: [], frames: [], width: 0, height: 0 };
  }

  const radiusGap = Math.max(12, params.radiusGap);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const rootId = params.rootId && nodeById.has(params.rootId) ? params.rootId : nodes[0].id;
  const rootNode = nodeById.get(rootId)!;
  const others = nodes.filter((node) => node.id !== rootId);

  const resolveNodeSize = (node: RelationGraphNode): { width: number; height: number } => {
    if (node.id === rootId) {
      return {
        width: resolveRelationNodeWidth(node, Math.max(20, params.centerWidth)),
        height: resolveRelationNodeHeight(node, Math.max(20, params.centerHeight)),
      };
    }
    return {
      width: resolveRelationNodeWidth(node, Math.max(20, params.defaultNodeWidth)),
      height: resolveRelationNodeHeight(node, Math.max(20, params.defaultNodeHeight)),
    };
  };

  const defaultShape: RelationNodeShape =
    params.defaultNodeShape && params.defaultNodeShape !== 'auto'
      ? params.defaultNodeShape
      : 'card';
  const shapeOf = (node: RelationGraphNode): RelationNodeShape =>
    resolveRelationNodeShape(node, defaultShape);

  // 观点卡片左右分列：优先按节点 side 字段指定，未指定的按前后一半分配
  const forcedLeft = others.filter((node) => node.side === 'left');
  const forcedRight = others.filter((node) => node.side === 'right');
  const autoOthers = others.filter((node) => node.side !== 'left' && node.side !== 'right');
  const autoLeftCount = Math.max(0, Math.ceil(others.length / 2) - forcedLeft.length);
  const leftNodes = [...forcedLeft, ...autoOthers.slice(0, autoLeftCount)];
  const rightNodes = [...forcedRight, ...autoOthers.slice(autoLeftCount)];
  const rowGap = 20;

  const sizeOf = new Map(nodes.map((node) => [node.id, resolveNodeSize(node)]));
  const rootSize = sizeOf.get(rootId)!;

  const columnHeight = (columnNodes: RelationGraphNode[]): number =>
    columnNodes.reduce((sum, node) => sum + sizeOf.get(node.id)!.height, 0) +
    rowGap * Math.max(0, columnNodes.length - 1);

  const leftHeight = columnHeight(leftNodes);
  const rightHeight = columnHeight(rightNodes);
  const contentHeight = Math.max(rootSize.height, leftHeight, rightHeight);
  const centerY = contentHeight / 2;
  const centerX = 0;

  const layoutNodes: RelationLayoutNode[] = [];
  const boxById = new Map<string, RelationLayoutNode>();

  const rootBox: RelationLayoutNode = {
    id: rootId,
    node: rootNode,
    shape: shapeOf(rootNode),
    x: centerX - rootSize.width / 2,
    y: centerY - rootSize.height / 2,
    width: rootSize.width,
    height: rootSize.height,
    depth: 0,
  };
  layoutNodes.push(rootBox);
  boxById.set(rootId, rootBox);

  const placeColumn = (columnNodes: RelationGraphNode[], side: 'left' | 'right'): void => {
    const totalHeight = columnHeight(columnNodes);
    let cursorY = centerY - totalHeight / 2;
    for (const node of columnNodes) {
      const size = sizeOf.get(node.id)!;
      const x =
        side === 'left'
          ? centerX - rootSize.width / 2 - radiusGap - size.width
          : centerX + rootSize.width / 2 + radiusGap;
      const box: RelationLayoutNode = {
        id: node.id,
        node,
        shape: shapeOf(node),
        x,
        y: cursorY,
        width: size.width,
        height: size.height,
        depth: 1,
      };
      cursorY += size.height + rowGap;
      layoutNodes.push(box);
      boxById.set(node.id, box);
    }
  };
  placeColumn(leftNodes, 'left');
  placeColumn(rightNodes, 'right');

  // 统一平移，保证坐标非负
  const padding = 24;
  const minX = Math.min(...layoutNodes.map((box) => box.x));
  const minY = Math.min(...layoutNodes.map((box) => box.y));
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;
  for (const box of layoutNodes) {
    box.x += offsetX;
    box.y += offsetY;
    boxById.set(box.id, box);
  }

  // 连线：从起点盒子边缘到终点盒子边缘的直线，带箭头与标签
  const layoutLines: RelationLayoutLine[] = [];
  for (const line of lines) {
    const fromBox = boxById.get(line.from);
    const toBox = boxById.get(line.to);
    if (!fromBox || !toBox) {
      continue;
    }
    const fromCenter = {
      x: fromBox.x + fromBox.width / 2,
      y: fromBox.y + fromBox.height / 2,
    };
    const toCenter = {
      x: toBox.x + toBox.width / 2,
      y: toBox.y + toBox.height / 2,
    };
    const start = getRectEdgePoint(fromBox, toCenter.x, toCenter.y);
    const end = getRectEdgePoint(toBox, fromCenter.x, fromCenter.y);
    const isFromRoot = line.from === rootId;
    const dashed = line.dashed ?? params.lineDashed ?? false;
    const startArrow = line.startArrow ?? params.lineStartArrow ?? false;
    const endArrow = line.endArrow ?? params.lineEndArrow ?? (isFromRoot ? true : false);
    layoutLines.push({
      id: line.id,
      d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      color: line.color || params.lineColor,
      width: line.width || Math.max(1, params.lineWidth),
      dashed,
      startArrow,
      endArrow,
      ...(line.text
        ? {
            ...buildLabelMeta(line, (start.x + end.x) / 2, (start.y + end.y) / 2 - 10),
            fontColor: line.fontColor || params.lineFontColor,
          }
        : {}),
    });
  }

  const width = Math.max(0, ...layoutNodes.map((box) => box.x + box.width)) + padding;
  const height = Math.max(0, ...layoutNodes.map((box) => box.y + box.height)) + padding;

  return {
    nodes: layoutNodes,
    lines: layoutLines,
    panels: [],
    frames: [],
    width,
    height,
  };
}
