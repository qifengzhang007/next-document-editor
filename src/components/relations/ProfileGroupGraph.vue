<script setup lang="ts">
import { computed } from 'vue';
import type { ProfileGroupGraphProps } from '../../types/article';
import { computeProfileGroupLayout } from '../../utils/relationLayouts';
import RelationLayoutCanvas from './RelationLayoutCanvas.vue';

const props = defineProps<{
  component: ProfileGroupGraphProps;
  readonly?: boolean;
}>();

const layout = computed(() =>
  computeProfileGroupLayout({
    nodes: props.component.nodes ?? [],
    lines: props.component.lines ?? [],
    groups: props.component.groups ?? [],
    defaultNodeWidth: props.component.nodeWidth || 200,
    defaultNodeHeight: props.component.nodeHeight || 150,
    groupGap: props.component.groupGap ?? 40,
    verticalGap: props.component.verticalGap ?? 16,
    lineColor: props.component.lineColor || '#c0392b',
    lineWidth: props.component.lineWidth || 2,
    defaultNodeShape: props.component.defaultNodeShape ?? 'card',
    columnsPerRow: props.component.columnsPerRow ?? 0,
    memberColumns: props.component.memberColumns ?? 1,
    headerStyle: props.component.headerStyle ?? 'bar',
  }),
);
</script>

<template>
  <div
    class="profile-group-graph-component"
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
      :label-color="component.lineColor || '#a61b1b'"
    />
  </div>
</template>

<style scoped>
.profile-group-graph-component {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
