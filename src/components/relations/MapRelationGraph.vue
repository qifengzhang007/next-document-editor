<script setup lang="ts">
import { ref } from 'vue';
import type { MapRelationGraphProps } from '../../types/article';
import {
  createDefaultMapAnchor,
  createDefaultMapCard,
  createDefaultMapLine,
} from '../../utils/mapRelationGraph';
import MapRelationCanvas from './MapRelationCanvas.vue';

const props = defineProps<{
  component: MapRelationGraphProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  update: [component: MapRelationGraphProps];
}>();

const canvasRef = ref<InstanceType<typeof MapRelationCanvas> | null>(null);

function cloneComponent(): MapRelationGraphProps {
  return JSON.parse(JSON.stringify(props.component)) as MapRelationGraphProps;
}

/** 锚点拖动结束：回写锚点坐标（底图坐标） */
function handleAnchorDragEnd(anchorId: string, x: number, y: number): void {
  if (props.readonly) {
    return;
  }
  const next = cloneComponent();
  const anchor = next.anchors.find((item) => item.id === anchorId);
  if (!anchor || (anchor.x === x && anchor.y === y)) {
    return;
  }
  anchor.x = x;
  anchor.y = y;
  emit('update', next);
}

/** 点击底图新增锚点（内置地图命中省份时自动取省份简称） */
function handleAnchorAdd(x: number, y: number, name: string): void {
  if (props.readonly) {
    return;
  }
  const next = cloneComponent();
  next.anchors.push(
    createDefaultMapAnchor({
      name: name || `区域 ${next.anchors.length + 1}`,
      x,
      y,
      color: '',
      showLabel: true,
    }),
  );
  emit('update', next);
}

/** 卡片拖动结束：回写卡片坐标 */
function handleCardDragEnd(cardId: string, x: number, y: number): void {
  if (props.readonly) {
    return;
  }
  const next = cloneComponent();
  const card = next.cards.find((item) => item.id === cardId);
  if (!card || (card.x === x && card.y === y)) {
    return;
  }
  card.x = x;
  card.y = y;
  emit('update', next);
}

/** 拖线落在已有卡片：建立锚点 → 卡片连线（同一组合不重复创建） */
function handleLineConnect(anchorId: string, cardId: string): void {
  if (props.readonly) {
    return;
  }
  const next = cloneComponent();
  if (!next.anchors.some((item) => item.id === anchorId)) {
    return;
  }
  if (!next.cards.some((item) => item.id === cardId)) {
    return;
  }
  if (next.lines.some((line) => line.anchorId === anchorId && line.cardId === cardId)) {
    return;
  }
  next.lines.push(createDefaultMapLine(anchorId, cardId));
  emit('update', next);
}

/** 拖线落在画布空白处：在落点新建图文卡片并连线 */
function handleCardCreate(anchorId: string, x: number, y: number): void {
  if (props.readonly) {
    return;
  }
  const next = cloneComponent();
  if (!next.anchors.some((item) => item.id === anchorId)) {
    return;
  }
  const card = createDefaultMapCard({ x, y });
  next.cards.push(card);
  next.lines.push(createDefaultMapLine(anchorId, card.id));
  emit('update', next);
}

defineExpose({
  fitView: (): void => canvasRef.value?.fitView(),
});
</script>

<template>
  <div
    class="map-relation-graph"
    :class="{ 'is-readonly': readonly }"
  >
    <MapRelationCanvas
      ref="canvasRef"
      :anchors="component.anchors ?? []"
      :cards="component.cards ?? []"
      :lines="component.lines ?? []"
      :map-source="component.mapSource ?? 'builtin-china'"
      :map-image="component.mapImage ?? ''"
      :map-width="component.mapWidth"
      :map-height="component.mapHeight"
      :line-shape="component.lineShape ?? 'straight'"
      :line-color="component.lineColor || '#303133'"
      :line-width="component.lineWidth || 2"
      :line-label-color="component.lineLabelColor || '#606266'"
      :line-start-arrow="component.lineStartArrow ?? false"
      :line-end-arrow="component.lineEndArrow ?? false"
      :line-dashed="component.lineDashed ?? false"
      :anchor-size="component.anchorSize || 12"
      :anchor-color="component.anchorColor || '#d03050'"
      :show-anchor-label="component.showAnchorLabel !== false"
      :readonly="readonly"
      :show-controls="readonly ? component.showControls === true : component.showControls !== false"
      :max-fit-scale="component.maxFitScale"
      :fit-to-box="component.fitToBox ?? true"
      :aria-label="component.name"
      @anchor-drag-end="handleAnchorDragEnd"
      @anchor-add="handleAnchorAdd"
      @card-drag-end="handleCardDragEnd"
      @line-connect="handleLineConnect"
      @card-create="handleCardCreate"
    />
  </div>
</template>

<style scoped>
.map-relation-graph {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
