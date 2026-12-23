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
import type { HorizontalHierarchyProps, RelationGraphNode } from '../../types/article';
import {
  buildRelationTreeIndex,
  resolveRelationNodeHeight,
  resolveRelationNodeShape,
  resolveRelationNodeWidth,
} from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import RelationNodeView from './RelationNodeView.vue';
import { buildRelationJsonLine } from './relationGraphOptions';

const props = defineProps<{
  component: HorizontalHierarchyProps;
  readonly?: boolean;
}>();

const canvasRef = ref<InstanceType<typeof RelationGraphCanvas> | null>(null);

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

function getNodeLabel(node: RGNode): string {
  const data = getNodeData(node);
  return typeof data.text === 'string' && data.text ? data.text : String(node.text ?? '');
}

function isFolderNode(node: RGNode): boolean {
  return Boolean(getNodeData(node).isFolder);
}

function showNodeIcon(node: RGNode): boolean {
  return isFolderNode(node) ? props.component.showFolderIcon : true;
}

/** 节点配置了富内容或明确形态时，使用通用富节点渲染 */
function useRichNode(node: RGNode): boolean {
  const data = getNodeData(node);
  return Boolean(
    (data.shape && data.shape !== 'auto') ||
      data.icon ||
      data.subtitle ||
      data.description ||
      (Array.isArray(data.tags) && data.tags.length > 0) ||
      (Array.isArray(data.fields) && data.fields.length > 0) ||
      data.backgroundColor ||
      data.badge,
  );
}

function getRichNodeData(node: RGNode): RelationGraphNode {
  return getNodeData(node) as unknown as RelationGraphNode;
}

function getRichNodeShape(node: RGNode) {
  return resolveRelationNodeShape(
    { shape: (getNodeData(node).shape as RelationGraphNode['shape']) ?? 'auto' },
    props.component.defaultNodeShape && props.component.defaultNodeShape !== 'auto'
      ? props.component.defaultNodeShape
      : 'rect',
  );
}

const graphOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  debug: false,
  disableDragLine: true,
  defaultExpandHolderPosition: 'right',
  reLayoutWhenExpandedOrCollapsed: true,
  defaultNodeShape: RGNodeShape.rect,
  defaultNodeWidth: Math.max(60, props.component.nodeWidth),
  defaultNodeHeight: Math.max(20, props.component.nodeHeight),
  defaultNodeBorderWidth: 0,
  defaultLineShape: RGLineShape.StandardOrthogonal,
  defaultJunctionPoint: RGJunctionPoint.left,
  defaultLineColor: props.component.lineColor,
  defaultLineWidth: Math.max(1, props.component.lineWidth),
  defaultPolyLineRadius: Math.max(0, props.component.lineRadius),
  layout: {
    layoutName: 'folder',
    from: 'left',
    treeNodeGapH: Math.max(10, props.component.horizontalGap),
    treeNodeGapV: Math.max(4, props.component.verticalGap),
    fixedRootNode: false,
  },
}));

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  const treeIndex = buildRelationTreeIndex(component.nodes, component.lines);
  const folderIds = new Set<string>();
  treeIndex.childrenOf.forEach((children, id) => {
    if (children.length > 0) {
      folderIds.add(id);
    }
  });

  return {
    rootId: treeIndex.rootId,
    nodes: component.nodes.map((node) => ({
      id: node.id,
      text: node.text,
      width: resolveRelationNodeWidth(node, Math.max(60, component.nodeWidth)),
      height: resolveRelationNodeHeight(node, Math.max(20, component.nodeHeight), component.defaultNodeShape),
      nodeShape: RGNodeShape.rect,
      color: 'transparent',
      borderWidth: 0,
      data: { ...node, isFolder: folderIds.has(node.id) },
    })),
    lines: component.lines.map((line) =>
      buildRelationJsonLine(line, {
        lineShape: RGLineShape.StandardOrthogonal,
        startArrow: component.lineStartArrow,
        endArrow: component.lineEndArrow,
        dashed: component.lineDashed,
      }),
    ),
  };
});

/** 连线起始偏移与连接点通过 updateLine 热更新，不重建数据与节点位置 */
const lineStylePatch = computed<Partial<JsonLine>>(() => ({
  fromJunctionPoint: RGJunctionPoint.bottom,
  toJunctionPoint: RGJunctionPoint.left,
  fromJunctionPointOffsetX: props.component.lineOffset,
  lineShape: RGLineShape.StandardOrthogonal,
}));

function handleNodeExpand(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 320);
}

function handleNodeCollapse(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 320);
}
</script>

<template>
  <div
    class="horizontal-hierarchy-graph"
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
      empty-text="暂无层次节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-expand="handleNodeExpand"
      @node-collapse="handleNodeCollapse"
    >
      <template #node="{ node }">
        <RelationNodeView
          v-if="useRichNode(node)"
          :node="getRichNodeData(node)"
          :shape="getRichNodeShape(node)"
        />
        <div
          v-else
          class="folder-node"
          :class="{ 'is-folder': isFolderNode(node) }"
        >
          <svg
            v-if="showNodeIcon(node) && isFolderNode(node)"
            class="folder-node-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          <svg
            v-else-if="showNodeIcon(node)"
            class="folder-node-icon is-leaf-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          <span class="folder-node-text">{{ getNodeLabel(node) }}</span>
        </div>
      </template>
    </RelationGraphCanvas>
  </div>
</template>

<style scoped>
.horizontal-hierarchy-graph {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.folder-node {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  padding: 0 10px;
  overflow: hidden;
  color: #606266;
  font-size: 13px;
  box-sizing: border-box;
  border-radius: 8px;
}

.folder-node.is-folder {
  color: #303133;
  font-weight: 600;
  background-color: #eef1f6;
}

.folder-node-icon {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  color: #f0a020;
}

.folder-node-icon.is-leaf-icon {
  color: #9aa7c7;
}

.folder-node-text {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.horizontal-hierarchy-graph :deep(.rg-node-expand-button) {
  border-color: #9aa7c7;
  color: #2f6bff;
}
</style>
