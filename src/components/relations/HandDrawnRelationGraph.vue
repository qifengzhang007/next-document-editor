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
import type { HandDrawnRelationGraphProps } from '../../types/article';
import {
  getRelationNodeInitial,
  resolveRelationNodeHeight,
  resolveRelationNodeWidth,
} from '../../utils/relationGraph';
import RelationGraphCanvas from './RelationGraphCanvas.vue';
import { buildRelationJsonLine } from './relationGraphOptions';

const props = defineProps<{
  component: HandDrawnRelationGraphProps;
  readonly?: boolean;
}>();

const canvasRef = ref<InstanceType<typeof RelationGraphCanvas> | null>(null);
const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 92;
const DEFAULT_LEVEL_GAP = 190;

const nodeWidth = computed(() => Math.max(20, props.component.nodeWidth || DEFAULT_NODE_WIDTH));
const nodeHeight = computed(() => Math.max(20, props.component.nodeHeight || DEFAULT_NODE_HEIGHT));
const levelGap = computed(() => Math.max(60, props.component.levelGap || DEFAULT_LEVEL_GAP));

const filterId = computed(() => `hand-drawn-filter-${props.component.id}`);

/** 通过 CSS 变量把唯一 SVG 滤镜 id 传入深层样式 */
const rootStyle = computed(() => `--hand-drawn-filter: url(#${filterId.value});`);

const rootClass = computed(() => ({
  'is-hand-drawn': props.component.enableHandDrawn,
  'is-readonly': props.readonly,
}));

const nodeClassList = computed<string[]>(() => {
  if (!props.component.enableHandDrawn) {
    return ['is-plain'];
  }
  return [
    `border-${props.component.borderStyle}`,
    `texture-${props.component.texture}`,
  ];
});

function getNodeData(node: RGNode): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>;
}

function getNodeLabel(node: RGNode): string {
  const data = getNodeData(node);
  return typeof data.text === 'string' && data.text ? data.text : String(node.text ?? '');
}

function getNodeDescription(node: RGNode): string {
  const description = getNodeData(node).description;
  return typeof description === 'string' ? description : '';
}

function getNodeSubtitle(node: RGNode): string {
  const subtitle = getNodeData(node).subtitle;
  return typeof subtitle === 'string' ? subtitle : '';
}

function getNodeBadge(node: RGNode): string {
  const badge = getNodeData(node).badge;
  return typeof badge === 'string' ? badge : '';
}

function getNodeBadgeColor(node: RGNode): string {
  const color = getNodeData(node).badgeColor;
  return typeof color === 'string' && color ? color : '#f56c6c';
}

function getNodeTags(node: RGNode): string[] {
  const tags = getNodeData(node).tags;
  return Array.isArray(tags) ? tags.map((tag) => String(tag)).filter(Boolean) : [];
}

function getNodeIcon(node: RGNode): string {
  const icon = getNodeData(node).icon;
  return typeof icon === 'string' ? icon : '';
}

function getNodeColor(node: RGNode): string {
  const color = getNodeData(node).color;
  if (typeof color === 'string' && color) {
    return color;
  }
  return '#2f6bff';
}

function getNodeBorderColor(node: RGNode): string {
  const borderColor = getNodeData(node).borderColor;
  if (
    typeof borderColor === 'string' &&
    borderColor &&
    borderColor.toLowerCase() !== '#ffffff' &&
    borderColor.toLowerCase() !== '#fff'
  ) {
    return borderColor;
  }
  // 默认白色边框在纸张背景上不可见，未设置时跟随节点主色
  return getNodeColor(node);
}

function getNodeStyle(node: RGNode): string {
  return `border-color: ${getNodeBorderColor(node)}; --node-accent: ${getNodeColor(node)};`;
}

const graphOptions = computed<RGOptions>(() => ({
  backgroundColor: 'transparent',
  viewHeight: '100%',
  showToolBar: false,
  debug: false,
  disableDragLine: true,
  defaultExpandHolderPosition: 'hide',
  defaultNodeShape: RGNodeShape.rect,
  defaultNodeWidth: nodeWidth.value,
  defaultNodeHeight: nodeHeight.value,
  defaultNodeColor: 'transparent',
  defaultNodeBorderWidth: 0,
  defaultLineShape: props.component.enableHandDrawn
    ? RGLineShape.Curve8
    : RGLineShape.StandardStraight,
  defaultJunctionPoint: RGJunctionPoint.border,
  defaultLineTextOnPath: props.component.labelOnPath,
  lineTextMaxLength: 100,
  defaultLineColor: props.component.lineColor,
  defaultLineWidth: Math.max(1, props.component.lineWidth),
  layout: {
    layoutName: 'center',
    levelGaps: [levelGap.value, levelGap.value, levelGap.value],
    alignItemsX: 'center',
    alignItemsY: 'center',
  },
}));

const graphData = computed<RGJsonData>(() => {
  const component = props.component;
  return {
    rootId: component.nodes[0]?.id ?? '',
    nodes: component.nodes.map((node) => ({
      id: node.id,
      text: node.text,
      width: resolveRelationNodeWidth(node, nodeWidth.value),
      height: resolveRelationNodeHeight(node, nodeHeight.value),
      nodeShape: RGNodeShape.rect,
      color: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      data: { ...node },
    })),
    lines: component.lines.map((line) =>
      buildRelationJsonLine(line, {
        lineShape: component.enableHandDrawn ? RGLineShape.Curve8 : RGLineShape.StandardStraight,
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
</script>

<template>
  <div
    class="hand-drawn-relation-graph"
    :class="rootClass"
    :style="rootStyle"
  >
    <svg
      class="hand-drawn-filter-defs"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter
          :id="filterId"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
          color-interpolation-filters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.016"
            numOctaves="2"
            seed="6"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.6"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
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
      empty-text="暂无手绘关系图节点，请在右侧属性面板添加节点或恢复示例数据"
      @node-expand="handleNodeExpand"
      @node-collapse="handleNodeCollapse"
    >
      <template #node="{ node }">
        <div
          class="hand-drawn-node"
          :class="nodeClassList"
          :style="getNodeStyle(node)"
        >
          <div class="hand-drawn-node-head">
            <span class="hand-drawn-node-mark">
              <img
                v-if="getNodeIcon(node)"
                :src="getNodeIcon(node)"
                alt=""
                draggable="false"
              />
              <span v-else>{{ getRelationNodeInitial(getNodeLabel(node)) }}</span>
            </span>
            <span class="hand-drawn-node-title">{{ getNodeLabel(node) }}</span>
          </div>
          <div
            v-if="getNodeSubtitle(node)"
            class="hand-drawn-node-subtitle"
          >
            {{ getNodeSubtitle(node) }}
          </div>
          <div
            v-if="getNodeDescription(node)"
            class="hand-drawn-node-desc"
          >
            {{ getNodeDescription(node) }}
          </div>
          <div
            v-if="getNodeTags(node).length"
            class="hand-drawn-node-tags"
          >
            <span
              v-for="(tag, index) in getNodeTags(node)"
              :key="index"
            >{{ tag }}</span>
          </div>
          <span
            v-if="getNodeBadge(node)"
            class="hand-drawn-node-badge"
            :style="{ backgroundColor: getNodeBadgeColor(node) }"
          >{{ getNodeBadge(node) }}</span>
        </div>
      </template>
    </RelationGraphCanvas>
  </div>
</template>

<style scoped>
.hand-drawn-relation-graph {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
  background-color: #fbf6ea;
  background-image:
    radial-gradient(circle at 18% 22%, rgba(147, 116, 73, 0.08) 0 1px, transparent 1.4px),
    radial-gradient(circle at 72% 68%, rgba(147, 116, 73, 0.06) 0 1px, transparent 1.4px),
    linear-gradient(135deg, rgba(255, 255, 255, 0.55), rgba(250, 243, 228, 0.35));
  background-size: 22px 22px, 31px 31px, 100% 100%;
}

.hand-drawn-relation-graph:not(.is-hand-drawn) {
  background-color: #ffffff;
  background-image: none;
}

.hand-drawn-filter-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  pointer-events: none;
}

.hand-drawn-relation-graph.is-hand-drawn :deep(.rg-node) {
  filter: var(--hand-drawn-filter);
}

.hand-drawn-relation-graph.is-hand-drawn :deep(.rg-line) {
  filter: var(--hand-drawn-filter);
}

.hand-drawn-relation-graph.is-hand-drawn :deep(.rg-line-text) {
  font-family: "KaiTi", "STKaiti", "Comic Sans MS", "Microsoft YaHei", sans-serif;
  filter: var(--hand-drawn-filter);
}

.hand-drawn-relation-graph.is-hand-drawn :deep(.rg-linetext-container .rg-line-label) {
  padding: 3px 10px;
  font-family: "KaiTi", "STKaiti", "Comic Sans MS", "Microsoft YaHei", sans-serif;
  font-size: 12px;
  line-height: 1.3;
  color: #5b4f43;
  background-color: #fffdf6;
  border: 1.5px dashed #7c6f5c;
  border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
  box-shadow: 1px 2px 0 rgba(74, 62, 46, 0.1);
  filter: var(--hand-drawn-filter);
}

.hand-drawn-node {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 10px 12px;
  overflow: hidden;
  box-sizing: border-box;
  color: #3a3128;
  text-align: center;
  background-color: #fffdf7;
  border: 2px solid #8b7b66;
  border-radius: 8px;
  cursor: move;
  user-select: none;
  transition: border-radius 0.2s ease, border-width 0.2s ease, box-shadow 0.2s ease;
}

.hand-drawn-node::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
}

.hand-drawn-node.is-plain {
  background-color: #ffffff;
  border-width: 1px;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(31, 42, 68, 0.08);
}

.hand-drawn-node.is-plain::after {
  display: none;
}

.hand-drawn-node.border-rough {
  border-width: 2px;
  border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
  box-shadow: 2px 3px 0 rgba(74, 62, 46, 0.12);
}

.hand-drawn-node.border-pencil {
  border-width: 1.5px;
  border-radius: 18px 225px 20px 255px / 255px 20px 225px 18px;
  box-shadow: 1px 2px 0 rgba(74, 62, 46, 0.08);
}

.hand-drawn-node.border-thick {
  border-width: 4px;
  border-radius: 4px 6px 4px 10px / 8px 4px 10px 5px;
  box-shadow: 3px 4px 0 rgba(74, 62, 46, 0.14);
}

.hand-drawn-node.texture-paper::after {
  background-image:
    radial-gradient(circle at 20% 30%, rgba(126, 98, 58, 0.1) 0 1px, transparent 1.2px),
    radial-gradient(circle at 75% 65%, rgba(126, 98, 58, 0.07) 0 1px, transparent 1.2px),
    repeating-linear-gradient(0deg, rgba(126, 98, 58, 0.03) 0 1px, transparent 1px 5px);
  background-size: 17px 17px, 23px 23px, 100% 5px;
}

.hand-drawn-node.texture-diagonal::after {
  background-image: repeating-linear-gradient(
    45deg,
    rgba(126, 98, 58, 0.11) 0 1.5px,
    transparent 1.5px 9px
  );
}

.hand-drawn-node.texture-grid::after {
  background-image:
    repeating-linear-gradient(0deg, rgba(126, 98, 58, 0.1) 0 1px, transparent 1px 10px),
    repeating-linear-gradient(90deg, rgba(126, 98, 58, 0.1) 0 1px, transparent 1px 10px);
}

.hand-drawn-node.texture-dots::after {
  background-image: radial-gradient(rgba(126, 98, 58, 0.2) 1.1px, transparent 1.2px);
  background-size: 8px 8px;
}

.hand-drawn-node-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  max-width: 100%;
}

.hand-drawn-node-mark {
  display: inline-flex;
  flex: 0 0 24px;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  overflow: hidden;
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
  background-color: var(--node-accent, #2f6bff);
  border-radius: 50%;
  box-sizing: border-box;
  box-shadow: 1px 1px 0 rgba(60, 48, 32, 0.25);
}

.hand-drawn-node-mark img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.hand-drawn-node-title {
  max-width: 100%;
  overflow: hidden;
  font-family: "KaiTi", "STKaiti", "Comic Sans MS", "Microsoft YaHei", sans-serif;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.25;
  color: #3a3128;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hand-drawn-node-desc {
  position: relative;
  z-index: 1;
  display: -webkit-box;
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.35;
  color: #7a6a56;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.hand-drawn-node-subtitle {
  position: relative;
  z-index: 1;
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.3;
  color: var(--node-accent, #7a6a56);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hand-drawn-node-tags {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  max-height: 18px;
  overflow: hidden;
}

.hand-drawn-node-tags span {
  padding: 0 5px;
  font-size: 10px;
  line-height: 16px;
  color: var(--node-accent, #8b7b66);
  background-color: #fffdf6;
  border: 1px solid var(--node-accent, #8b7b66);
  border-radius: 3px;
}

.hand-drawn-node-badge {
  position: absolute;
  top: -7px;
  right: -7px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  color: #ffffff;
  white-space: nowrap;
  border-radius: 9px;
}
</style>
