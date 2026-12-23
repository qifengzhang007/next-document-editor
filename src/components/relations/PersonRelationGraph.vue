<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  RGJunctionPoint,
  RGLineShape,
  RGNodeShape,
  type JsonLine,
  type RGJsonData,
  type RGNode,
  type RGOptions,
} from '@relation-graph/vue';
import type { PersonRelationGraphProps, RelationGraphNode, RelationNodeShape } from '../../types/article';
import {
  resolveRelationNodeHeight,
  resolveRelationNodeShape,
  resolveRelationNodeWidth,
} from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import RelationNodeView from './RelationNodeView.vue';
import { buildRelationJsonLine, toRGLineShape } from './relationGraphOptions';

const props = defineProps<{
  component: PersonRelationGraphProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  update: [component: PersonRelationGraphProps];
}>();

const canvasRef = ref<InstanceType<typeof RelationGraphCanvas> | null>(null);
const NODE_SIZE = 76;

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

/** 将运行时节点转换为公共节点渲染组件所需的数据（完整透传扩展样式字段） */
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

const junctionPoint = computed<RGJunctionPoint>(() => {
  // 实线模式强制使用边界连接点
  if (props.component.lineShape === 'straight') {
    return RGJunctionPoint.border;
  }
  switch (props.component.junctionPoint) {
    case 'ltrb':
      return RGJunctionPoint.ltrb;
    case 'lr':
      return RGJunctionPoint.lr;
    case 'tb':
      return RGJunctionPoint.tb;
    default:
      return RGJunctionPoint.border;
  }
});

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
  defaultJunctionPoint: junctionPoint.value,
  defaultLineTextOnPath: props.component.labelOnPath,
  lineTextMaxLength: 100,
  multiLineDistance: Math.max(0, props.component.multiLineDistance),
  defaultLineColor: props.component.lineColor,
  defaultLineWidth: Math.max(1, props.component.lineWidth),
  layout:
    props.component.layoutMode === 'fixed'
      ? { layoutName: 'fixed' }
      : {
          layoutName: 'force',
          maxLayoutTimes: 300,
          force_node_repulsion: 1.1,
          force_line_elastic: 1,
        },
}));

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  const fixed = component.layoutMode === 'fixed';
  const defaultShape = component.defaultNodeShape ?? 'circle';
  const defaultLineShape = toRGLineShape(component.lineShape, RGLineShape.StandardCurve);
  return {
    rootId: component.nodes[0]?.id ?? '',
    nodes: component.nodes.map((node, index) => ({
      id: node.id,
      text: node.text,
      width: resolveRelationNodeWidth(node, NODE_SIZE),
      height: resolveRelationNodeHeight(node, NODE_SIZE, defaultShape),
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

const lineStylePatch = computed<Partial<JsonLine>>(() => ({
  fontColor: props.component.lineFontColor,
}));

function handleNodeExpand(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 260);
}

function handleNodeCollapse(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 260);
}

function handleNodeDragEnd(node: RGNode): void {
  // 仅固定坐标布局下回写坐标，避免自动布局过程中因数据更新而重置节点位置
  if (props.readonly || props.component.layoutMode !== 'fixed') {
    return;
  }
  const next = JSON.parse(JSON.stringify(props.component)) as PersonRelationGraphProps;
  const target = next.nodes.find((item) => item.id === node.id);
  if (!target || typeof node.x !== 'number' || typeof node.y !== 'number') {
    return;
  }
  target.x = Math.round(node.x);
  target.y = Math.round(node.y);
  emit('update', next);
}

/** 将当前力导向排布结果固化为固定坐标（后续微调属性不再重排位置） */
function freezeCurrentPositions(): void {
  const positions = new Map(
    (canvasRef.value?.getNodePositions() ?? []).map((item) => [item.id, item]),
  );
  if (positions.size === 0) return;
  const next = JSON.parse(JSON.stringify(props.component)) as PersonRelationGraphProps;
  for (const node of next.nodes) {
    const pos = positions.get(node.id);
    if (pos) {
      node.x = pos.x;
      node.y = pos.y;
      node.fixed = true;
    }
  }
  next.layoutMode = 'fixed';
  emit('update', next);
}
</script>

<template>
  <div
    class="person-relation-graph"
    :class="{ 'is-readonly': readonly }"
  >
    <RelationGraphCanvas
      ref="canvasRef"
      :options="graphOptions"
      :data="graphData"
      :line-style-patch="lineStylePatch"
      :readonly="readonly"
      :show-controls="readonly ? component.showControls === true : component.showControls !== false"
      :max-fit-scale="component.maxFitScale"
      :fit-to-box="component.fitToBox ?? true"
      :aria-label="component.name"
      empty-text="暂无人物节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-expand="handleNodeExpand"
      @node-collapse="handleNodeCollapse"
      @node-drag-end="handleNodeDragEnd"
    >
      <template #node="{ node }">
        <RelationNodeView
          :node="getNodeViewNode(node)"
          :shape="getNodeShape(node)"
        />
      </template>
    </RelationGraphCanvas>
    <button
      v-if="!readonly && component.layoutMode !== 'fixed' && component.nodes.length > 0"
      type="button"
      class="freeze-pos-btn relation-no-drag"
      title="将当前力导向排布结果保存为固定坐标，避免后续属性修改触发重排"
      @mousedown.stop
      @click.stop="freezeCurrentPositions"
    >
      固化当前坐标
    </button>
  </div>
</template>

<style scoped>
.person-relation-graph {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.freeze-pos-btn {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 999;
  padding: 4px 10px;
  font-size: 12px;
  color: #2f6bff;
  cursor: pointer;
  background-color: rgba(255, 255, 255, 0.96);
  border: 1px solid #c3d4ff;
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(31, 42, 68, 0.12);
}
</style>
