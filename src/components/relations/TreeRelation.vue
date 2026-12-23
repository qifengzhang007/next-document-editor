<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  RGJunctionPoint,
  RGLineShape,
  RGNodeShape,
  type JsonLine,
  type JsonNode,
  type RGJsonData,
  type RGNode,
  type RGOptions,
} from '@relation-graph/vue';
import type { RelationGraphNode, RelationNodeShape, TreeRelationProps } from '../../types/article';
import { computeTreeRelationLayout, resolveRelationNodeShape } from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import RelationNodeView from './RelationNodeView.vue';
import { buildRelationJsonLine } from './relationGraphOptions';

const props = defineProps<{
  component: TreeRelationProps;
  readonly?: boolean;
}>();

const canvasRef = ref<InstanceType<typeof RelationGraphCanvas> | null>(null);
const GROUP_TITLE_HEIGHT = 26;
const GROUP_HEADER_GAP = 10;
const ROOT_TOP_GAP = 64;

/** 折叠的节点ID（仅运行时交互态，不随文章保存） */
const collapsedIds = ref<Set<string>>(new Set());

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

function getNodeLabel(node: RGNode): string {
  const data = getNodeData(node);
  return typeof data.text === 'string' && data.text ? data.text : String(node.text ?? '');
}

function getNodeColor(node: RGNode): string {
  const data = getNodeData(node);
  if (typeof data.color === 'string' && data.color) {
    return data.color;
  }
  return '#2f6bff';
}

function isGroupTitleNode(node: RGNode): boolean {
  return Boolean(getNodeData(node).isGroupTitle);
}

function getGroupTitle(node: RGNode): string {
  const title = getNodeData(node).groupTitle;
  return typeof title === 'string' ? title : '';
}

function getGroupTitleColor(node: RGNode): string {
  const color = getNodeData(node).groupColor;
  return typeof color === 'string' && color ? color : '#2f6bff';
}

function isRootNode(node: RGNode): boolean {
  return Boolean(getNodeData(node).isRoot);
}

function hasCollapsibleChildren(node: RGNode): boolean {
  return Boolean(getNodeData(node).hasChildren);
}

function isNodeCollapsed(node: RGNode): boolean {
  return Boolean(getNodeData(node).collapsed);
}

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
      data.badge ||
      data.badges,
  );
}

function getRichNodeData(node: RGNode): RelationGraphNode {
  const data = getNodeData(node);
  return data as unknown as RelationGraphNode;
}

function getRichNodeShape(node: RGNode): RelationNodeShape {
  const fallback: RelationNodeShape = isRootNode(node)
    ? 'pill'
    : props.component.defaultNodeShape && props.component.defaultNodeShape !== 'auto'
      ? props.component.defaultNodeShape
      : 'rect';
  return resolveRelationNodeShape(
    { shape: (getNodeData(node).shape as RelationNodeShape) ?? 'auto' },
    fallback,
  );
}

function toggleCollapse(node: RGNode): void {
  const next = new Set(collapsedIds.value);
  if (next.has(node.id)) {
    next.delete(node.id);
  } else {
    next.add(node.id);
  }
  collapsedIds.value = next;
}

const layoutResult = computed(() =>
  computeTreeRelationLayout({
    nodes: props.component.nodes,
    lines: props.component.lines,
    groups: props.component.groups ?? [],
    collapsedIds: collapsedIds.value,
    nodeWidth: props.component.nodeWidth,
    nodeHeight: props.component.nodeHeight,
    horizontalGap: props.component.horizontalGap,
    verticalGap: props.component.verticalGap,
    groupGap: props.component.groupGap,
    groupTitleHeight: GROUP_TITLE_HEIGHT,
    groupHeaderGap: GROUP_HEADER_GAP,
    rootTopGap: ROOT_TOP_GAP,
  }),
);

const graphOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  debug: false,
  disableDragLine: true,
  defaultExpandHolderPosition: 'hide',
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
    layoutName: 'fixed',
  },
}));

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  const layout = layoutResult.value;
  const nodeMap = new Map<string, RelationGraphNode>(
    component.nodes.map((node) => [node.id, node]),
  );
  const visibleIds = new Set<string>();

  const jsonNodes: JsonNode[] = layout.nodes.map((item) => {
    if (item.isGroupTitle) {
      return {
        id: item.id,
        text: item.groupTitle,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        fixed: true,
        nodeShape: RGNodeShape.rect,
        color: 'transparent',
        borderWidth: 0,
        data: {
          isGroupTitle: true,
          groupTitle: item.groupTitle,
          groupColor: item.groupColor,
          groupId: item.groupId,
        },
      };
    }
    visibleIds.add(item.id);
    const original = nodeMap.get(item.id);
    return {
      id: item.id,
      text: original?.text ?? '',
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      fixed: true,
      nodeShape: RGNodeShape.rect,
      color: 'transparent',
      borderWidth: 0,
      data: {
        ...(original ?? {}),
        isGroupTitle: false,
        isRoot: item.id === layout.rootId && !item.groupId,
        hasChildren: item.hasChildren,
        collapsed: item.collapsed,
        groupColor: item.groupColor,
      },
    };
  });

  const jsonLines: JsonLine[] = [];
  // 分组内连线
  for (const line of component.lines) {
    if (!visibleIds.has(line.from) || !visibleIds.has(line.to)) {
      continue;
    }
    jsonLines.push(
      buildRelationJsonLine(
        line,
        {
          lineShape: RGLineShape.StandardOrthogonal,
          startArrow: component.lineStartArrow,
          endArrow: component.lineEndArrow,
          dashed: component.lineDashed,
        },
        {
          fromJunctionPoint: RGJunctionPoint.bottom,
          toJunctionPoint: RGJunctionPoint.left,
          data: { ...line, kind: 'group' },
        },
      ),
    );
  }
  // 共享根节点到各分组根节点的展示用正交连线
  if (layout.rootId) {
    for (const target of layout.rootLineTargets) {
      if (!visibleIds.has(target.nodeId)) {
        continue;
      }
      const suffix = target.groupId.replace(/^group_/, '');
      jsonLines.push({
        id: `line_${suffix}`,
        from: layout.rootId,
        to: target.nodeId,
        fromJunctionPoint: RGJunctionPoint.bottom,
        toJunctionPoint: RGJunctionPoint.top,
        data: { kind: 'root', groupId: target.groupId },
      });
    }
  }

  return {
    rootId: layout.rootId,
    nodes: jsonNodes,
    lines: jsonLines,
  };
});

function handleNodeExpand(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 120);
}

function handleNodeCollapse(): void {
  window.setTimeout(() => canvasRef.value?.fitView(), 120);
}
</script>

<template>
  <div
    class="tree-relation-graph"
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
      empty-text="暂无树形节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-expand="handleNodeExpand"
      @node-collapse="handleNodeCollapse"
    >
      <template #node="{ node }">
        <div
          v-if="isGroupTitleNode(node)"
          class="tree-group-title"
          :style="{ '--group-color': getGroupTitleColor(node) }"
        >
          <span class="tree-group-title-bar" />
          <span class="tree-group-title-text">{{ getGroupTitle(node) }}</span>
        </div>
        <div v-else-if="useRichNode(node)" class="tree-rich-wrap">
          <RelationNodeView
            :node="getRichNodeData(node)"
            :shape="getRichNodeShape(node)"
          />
          <button
            v-if="hasCollapsibleChildren(node)"
            type="button"
            class="tree-node-toggle is-overlay"
            :style="{ borderColor: getNodeColor(node), color: getNodeColor(node) }"
            :title="isNodeCollapsed(node) ? '展开分支' : '收起分支'"
            @mousedown.stop
            @click.stop="toggleCollapse(node)"
          >
            {{ isNodeCollapsed(node) ? '+' : '−' }}
          </button>
        </div>
        <div
          v-else-if="isRootNode(node)"
          class="tree-root-node"
        >
          {{ getNodeLabel(node) }}
        </div>
        <div
          v-else
          class="tree-node"
          :style="{ borderColor: getNodeColor(node) }"
        >
          <span
            class="tree-node-dot"
            :style="{ backgroundColor: getNodeColor(node) }"
          />
          <span class="tree-node-text">{{ getNodeLabel(node) }}</span>
          <button
            v-if="hasCollapsibleChildren(node)"
            type="button"
            class="tree-node-toggle"
            :style="{ borderColor: getNodeColor(node), color: getNodeColor(node) }"
            :title="isNodeCollapsed(node) ? '展开分支' : '收起分支'"
            @mousedown.stop
            @click.stop="toggleCollapse(node)"
          >
            {{ isNodeCollapsed(node) ? '+' : '−' }}
          </button>
        </div>
      </template>
    </RelationGraphCanvas>
  </div>
</template>

<style scoped>
.tree-relation-graph {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.tree-group-title {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 0 8px;
  color: #303133;
  font-size: 13px;
  font-weight: 600;
  background-color: #f7f9fd;
  border: 1px solid #e4e9f4;
  border-left: 3px solid var(--group-color);
  border-radius: 6px;
  box-sizing: border-box;
}

.tree-group-title-bar {
  display: none;
}

.tree-group-title-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tree-root-node {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 0 12px;
  overflow: hidden;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
  background: linear-gradient(135deg, #2f6bff, #5b8cff);
  border-radius: 20px;
  box-sizing: border-box;
  box-shadow: 0 3px 10px rgba(47, 107, 255, 0.28);
}

.tree-node {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 0 10px;
  overflow: hidden;
  color: #303133;
  font-size: 12px;
  background-color: #ffffff;
  border: 1px solid #dbe3f4;
  border-radius: 8px;
  box-sizing: border-box;
  box-shadow: 0 1px 4px rgba(31, 42, 68, 0.08);
}

.tree-node-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.tree-node-text {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tree-rich-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}

.tree-node-toggle.is-overlay {
  position: absolute;
  top: 50%;
  right: -8px;
  z-index: 3;
  transform: translateY(-50%);
  box-shadow: 0 1px 4px rgba(31, 42, 68, 0.15);
}

.tree-node-toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  background-color: #ffffff;
  border: 1px solid #9aa7c7;
  border-radius: 50%;
  box-sizing: border-box;
}
</style>
