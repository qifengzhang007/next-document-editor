<script setup lang="ts">
import { computed } from 'vue';
import type { MindMapProps } from '../../types/article';
import { computeMindMapLayout } from '../../utils/relationLayouts';
import RelationLayoutCanvas from './RelationLayoutCanvas.vue';

const props = defineProps<{
  component: MindMapProps;
  readonly?: boolean;
}>();

const layout = computed(() =>
  computeMindMapLayout({
    nodes: props.component.nodes ?? [],
    lines: props.component.lines ?? [],
    rootId: props.component.rootId,
    direction: props.component.direction ?? 'both',
    defaultNodeWidth: props.component.nodeWidth || 170,
    defaultNodeHeight: props.component.nodeHeight || 56,
    levelGap: props.component.levelGap ?? 64,
    branchGap: props.component.branchGap ?? 14,
    lineColor: props.component.lineColor || '#c79a4b',
    lineWidth: props.component.lineWidth || 2,
    showSectionFrame: props.component.showSectionFrame ?? true,
    defaultNodeShape: props.component.defaultNodeShape ?? 'auto',
    lineStartArrow: props.component.lineStartArrow ?? false,
    lineEndArrow: props.component.lineEndArrow ?? false,
    lineDashed: props.component.lineDashed ?? false,
    branchLineStyle: props.component.branchLineStyle ?? 'curve',
  }),
);
</script>

<template>
  <div
    class="mind-map-component"
    :class="{ 'is-readonly': readonly }"
  >
    <RelationLayoutCanvas
      :layout="layout"
      :box-width="component.width"
      :box-height="component.height"
      :fit-to-box="component.fitToBox ?? true"
      :show-controls="readonly ? component.showControls === true : component.showControls !== false"
      :max-fit-scale="component.maxFitScale"
      :readonly="readonly"
      :aria-label="component.name"
      :marker-prefix="component.id"
      :label-color="component.lineColor || '#8a6d3b'"
    />
  </div>
</template>

<style scoped>
.mind-map-component {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
