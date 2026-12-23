<script setup lang="ts">
import { computed } from 'vue';
import {
  RGJunctionPoint,
  RGLineShape,
  RGNodeShape,
  type RGJsonData,
  type RGNode,
  type RGOptions,
} from '@relation-graph/vue';
import type { PersonMultiRelationProps, RelationGraphNode, RelationNodeShape } from '../../types/article';
import {
  resolveRelationNodeHeight,
  resolveRelationNodeShape,
  resolveRelationNodeWidth,
} from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import RelationNodeView from './RelationNodeView.vue';
import { buildRelationJsonLine, toRGLineShape } from './relationGraphOptions';

const props = defineProps<{
  component: PersonMultiRelationProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  update: [component: PersonMultiRelationProps];
}>();

const NODE_SIZE = 72;

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

function getNodeViewNode(node: RGNode): RelationGraphNode {
  const data = getNodeData(node);
  return {
    ...(data as unknown as RelationGraphNode),
    id: node.id,
    text: typeof data.text === 'string' && data.text ? data.text : String(node.text ?? ''),
    color: typeof data.color === 'string' && data.color ? data.color : String(node.color || '#2f6bff'),
    borderColor: typeof data.borderColor === 'string' ? data.borderColor : '',
    icon: typeof data.icon === 'string' ? data.icon : '',
    description: typeof data.description === 'string' ? data.description : '',
    tags: Array.isArray(data.tags) ? data.tags.map((tag) => String(tag)) : [],
    level: typeof data.level === 'number' ? data.level : 0,
    groupId: typeof data.groupId === 'string' ? data.groupId : '',
  };
}

function getNodeShape(node: RGNode): RelationNodeShape {
  const data = getNodeData(node);
  return resolveRelationNodeShape(
    { shape: (data.shape as RelationNodeShape | undefined) ?? 'auto' },
    props.component.defaultNodeShape ?? 'circle',
  );
}

const graphOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  debug: false,
  disableDragLine: true,
  defaultExpandHolderPosition: 'hide',
  defaultNodeShape: RGNodeShape.circle,
  defaultNodeWidth: NODE_SIZE,
  defaultNodeHeight: NODE_SIZE,
  defaultNodeBorderWidth: 0,
  defaultLineShape: toRGLineShape(props.component.lineShape, RGLineShape.StandardCurve),
  defaultJunctionPoint: RGJunctionPoint.border,
  defaultLineTextOnPath: props.component.labelOnPath,
  lineTextMaxLength: 100,
  multiLineDistance: Math.max(0, props.component.multiLineDistance),
  defaultLineColor: props.component.lineColor,
  defaultLineWidth: Math.max(1, props.component.lineWidth),
  layout:
    props.component.layoutMode === 'fixed'
      ? { layoutName: 'fixed' }
      : {
          layoutName: 'tree',
          from: 'top',
          treeNodeGapH: Math.max(100, props.component.horizontalGap),
          treeNodeGapV: Math.max(10, props.component.verticalGap),
          fixedRootNode: false,
        },
}));

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  const fixed = component.layoutMode === 'fixed';
  const defaultLineShape = toRGLineShape(component.lineShape, RGLineShape.StandardCurve);
  return {
    rootId: component.nodes[0]?.id ?? '',
    nodes: component.nodes.map((node, index) => ({
      id: node.id,
      text: node.text,
      width: resolveRelationNodeWidth(node, NODE_SIZE),
      height: resolveRelationNodeHeight(node, NODE_SIZE, component.defaultNodeShape ?? 'circle'),
      nodeShape: RGNodeShape.circle,
      color: node.color,
      borderColor: node.borderColor || '#ffffff',
      borderWidth: 2,
      ...(fixed
        ? {
            x: node.x ?? (index % 4) * 240,
            y: node.y ?? Math.floor(index / 4) * 200,
            fixed: true,
          }
        : {}),
      data: { ...node },
    })),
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

const lineStylePatch = computed<Partial<import('@relation-graph/vue').JsonLine>>(() => ({
  fontColor: props.component.lineFontColor,
}));

function handleNodeDragEnd(node: RGNode): void {
  if (props.readonly || props.component.layoutMode !== 'fixed') {
    return;
  }
  const next = JSON.parse(JSON.stringify(props.component)) as PersonMultiRelationProps;
  const target = next.nodes.find((item) => item.id === node.id);
  if (!target || typeof node.x !== 'number' || typeof node.y !== 'number') {
    return;
  }
  target.x = Math.round(node.x);
  target.y = Math.round(node.y);
  emit('update', next);
}
</script>

<template>
  <div
    class="person-multi-relation-graph"
    :class="{ 'is-readonly': readonly }"
  >
    <RelationGraphCanvas
      :options="graphOptions"
      :data="graphData"
      :line-style-patch="lineStylePatch"
      :readonly="readonly"
      :show-controls="readonly ? component.showControls === true : component.showControls !== false"
      :max-fit-scale="component.maxFitScale"
      :fit-to-box="component.fitToBox ?? true"
      :aria-label="component.name"
      empty-text="暂无人物节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-drag-end="handleNodeDragEnd"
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
.person-multi-relation-graph {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
