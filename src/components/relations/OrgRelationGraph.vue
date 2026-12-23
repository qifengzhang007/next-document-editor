<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  RGJunctionPoint,
  RGLineShape,
  RGNodeShape,
  type RGJsonData,
  type RGNode,
  type RGOptions,
} from '@relation-graph/vue';
import type { OrgRelationGraphProps, RelationGraphNode, RelationNodeShape } from '../../types/article';
import {
  buildRelationTreeIndex,
  resolveRelationNodeHeight,
  resolveRelationNodeShape,
  resolveRelationNodeWidth,
} from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import RelationNodeView from './RelationNodeView.vue';
import { buildRelationJsonLine, toRGLineShape } from './relationGraphOptions';

const props = defineProps<{
  component: OrgRelationGraphProps;
  readonly?: boolean;
}>();

const canvasRef = ref<InstanceType<typeof RelationGraphCanvas> | null>(null);
const CARD_HEIGHT = 86;

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

/** 组织节点视图数据：使用层级色作为主色、级别名作为副标题兜底 */
function getNodeViewNode(node: RGNode): RelationGraphNode {
  const data = getNodeData(node);
  const levelColor = getNodeLevelColor(node);
  const customColor =
    typeof data.color === 'string' && data.color && data.color !== '#2f6bff' ? data.color : '';
  const subtitle = typeof data.subtitle === 'string' && data.subtitle
    ? data.subtitle
    : getNodeLevelLabel(node);
  return {
    ...(data as unknown as RelationGraphNode),
    id: node.id,
    text: getNodeLabel(node),
    color: customColor || levelColor,
    borderColor: typeof data.borderColor === 'string' && data.borderColor !== '#ffffff' ? data.borderColor : levelColor,
    icon: typeof data.icon === 'string' ? data.icon : '',
    description: typeof data.description === 'string' ? data.description : '',
    subtitle,
    tags: Array.isArray(data.tags) ? data.tags.map((tag) => String(tag)) : [],
    level: typeof data.level === 'number' ? data.level : 0,
    groupId: typeof data.groupId === 'string' ? data.groupId : '',
  };
}

function getNodeShape(node: RGNode): RelationNodeShape {
  const data = getNodeData(node);
  return resolveRelationNodeShape(
    { shape: (data.shape as RelationNodeShape | undefined) ?? 'auto' },
    props.component.defaultNodeShape ?? 'card',
  );
}

function getNodeLevelColor(node: RGNode): string {
  const color = getNodeData(node).levelColor;
  return typeof color === 'string' && color ? color : '#2f6bff';
}

function getNodeLevelLabel(node: RGNode): string {
  const label = getNodeData(node).levelLabel;
  return typeof label === 'string' ? label : '';
}

function getNodeLabel(node: RGNode): string {
  const data = getNodeData(node);
  return typeof data.text === 'string' && data.text ? data.text : String(node.text ?? '');
}

function getLevelColor(level: number): string {
  const colors = props.component.levelColors ?? [];
  if (colors.length === 0) {
    return '#2f6bff';
  }
  const index = Math.min(Math.max(0, Math.floor(level)), colors.length - 1);
  return colors[index] || colors[colors.length - 1] || '#2f6bff';
}

const graphOptions = computed<RGOptions>(() => {
  let lineShape = RGLineShape.StandardCurve;
  if (props.component.lineShape === 'straight') {
    lineShape = RGLineShape.StandardStraight;
  } else if (props.component.lineShape === 'orthogonal') {
    lineShape = RGLineShape.StandardOrthogonal;
  }
  return {
    backgroundColor: 'transparent',
    viewHeight: '100%',
    showToolBar: false,
    debug: false,
    disableDragLine: true,
    showMiniView: props.component.showMiniView,
    defaultExpandHolderPosition: 'bottom',
    reLayoutWhenExpandedOrCollapsed: true,
    defaultNodeShape: RGNodeShape.rect,
    defaultNodeWidth: props.component.cardWidth,
    defaultNodeHeight: CARD_HEIGHT,
    defaultNodeBorderWidth: 0,
    defaultLineShape: lineShape,
    defaultJunctionPoint:
      props.component.lineShape === 'straight'
        ? RGJunctionPoint.border
        : props.component.direction === 'horizontal'
          ? RGJunctionPoint.lr
          : RGJunctionPoint.tb,
    defaultLineColor: props.component.lineColor,
    defaultLineWidth: Math.max(1, props.component.lineWidth),
    layout: {
      layoutName: 'tree',
      from: props.component.direction === 'horizontal' ? 'left' : 'top',
      treeNodeGapH: Math.max(100, props.component.horizontalGap),
      treeNodeGapV: Math.max(10, props.component.verticalGap),
      fixedRootNode: false,
    },
  };
});

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  const treeIndex = buildRelationTreeIndex(component.nodes, component.lines);
  const expandLevel = Math.min(4, Math.max(1, Math.round(component.expandLevel)));

  const defaultLineShape = toRGLineShape(component.lineShape, RGLineShape.StandardCurve);
  return {
    rootId: treeIndex.rootId,
    nodes: component.nodes.map((node) => {
      const depth = treeIndex.depthOf.get(node.id) ?? node.level;
      const hasChildren = (treeIndex.childrenOf.get(node.id)?.length ?? 0) > 0;
      const level = typeof node.level === 'number' ? node.level : depth;
      const levelColor = getLevelColor(level);
      const shape = resolveRelationNodeShape(node, component.defaultNodeShape ?? 'card');
      return {
        id: node.id,
        text: node.text,
        width: resolveRelationNodeWidth(node, Math.max(80, component.cardWidth)),
        height: resolveRelationNodeHeight(
          node,
          shape === 'pill' ? 54 : CARD_HEIGHT,
          component.defaultNodeShape ?? 'card',
        ),
        nodeShape: RGNodeShape.rect,
        color: 'transparent',
        borderWidth: 0,
        expanded: hasChildren ? depth < expandLevel - 1 : true,
        data: {
          ...node,
          level,
          levelColor,
          levelLabel: `第 ${level + 1} 层`,
          hasChildren,
        },
      };
    }),
    lines: component.lines.map((line) =>
      buildRelationJsonLine(line, {
        lineShape: defaultLineShape,
        startArrow: component.lineStartArrow,
        endArrow: component.lineEndArrow,
        dashed: component.lineDashed,
      }),
    ),
  };
});

function handleNodeExpand(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 320);
}

function handleNodeCollapse(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 320);
}
</script>

<template>
  <div
    class="org-relation-graph"
    :class="{ 'is-readonly': readonly }"
  >
    <RelationGraphCanvas
      ref="canvasRef"
      :options="graphOptions"
      :data="graphData"
      :readonly="readonly"
      :show-controls="readonly ? component.showControls === true : component.showControls !== false"
      :max-fit-scale="component.maxFitScale"
      :fit-to-box="component.fitToBox ?? true"
      :aria-label="component.name"
      :mini-view="component.showMiniView"
      empty-text="暂无组织节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-expand="handleNodeExpand"
      @node-collapse="handleNodeCollapse"
    >
      <template #node="{ node }">
        <RelationNodeView
          :node="getNodeViewNode(node)"
          :shape="getNodeShape(node)"
        />
      </template>
    </RelationGraphCanvas>
  </div>
</template>

<style scoped>
.org-relation-graph {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.org-relation-graph :deep(.rg-node-expand-button) {
  border-color: #7b90c2;
  color: #2f6bff;
}
</style>
