<script setup lang="ts">
import { computed } from 'vue';
import type { EventOpinionGraphProps } from '../../types/article';
import { computeEventOpinionLayout } from '../../utils/relationLayouts';
import RelationLayoutCanvas from './RelationLayoutCanvas.vue';

const props = defineProps<{
  component: EventOpinionGraphProps;
  readonly?: boolean;
}>();

const layout = computed(() =>
  computeEventOpinionLayout({
    nodes: props.component.nodes ?? [],
    lines: props.component.lines ?? [],
    rootId: props.component.rootId ?? '',
    defaultNodeWidth: props.component.nodeWidth || 200,
    defaultNodeHeight: props.component.nodeHeight || 104,
    centerWidth: props.component.centerWidth || 320,
    centerHeight: props.component.centerHeight || 208,
    radiusGap: props.component.radiusGap ?? 88,
    lineColor: props.component.lineColor || '#6f9bd1',
    lineFontColor: props.component.lineFontColor || '#4c74a8',
    lineWidth: props.component.lineWidth || 2,
    defaultNodeShape: props.component.defaultNodeShape ?? 'card',
    lineStartArrow: props.component.lineStartArrow ?? false,
    lineEndArrow: props.component.lineEndArrow ?? true,
    lineDashed: props.component.lineDashed ?? false,
  }),
);
</script>

<template>
  <div
    class="event-opinion-graph-component"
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
      :label-color="component.lineFontColor || '#4c74a8'"
    />
  </div>
</template>

<style scoped>
.event-opinion-graph-component {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
