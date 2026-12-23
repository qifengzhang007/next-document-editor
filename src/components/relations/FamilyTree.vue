<script setup lang="ts">
import { computed } from 'vue';
import type { FamilyTreeProps } from '../../types/article';
import { computeFamilyTreeLayout } from '../../utils/relationLayouts';
import RelationLayoutCanvas from './RelationLayoutCanvas.vue';

const props = defineProps<{
  component: FamilyTreeProps;
  readonly?: boolean;
}>();

const layout = computed(() =>
  computeFamilyTreeLayout({
    nodes: props.component.nodes ?? [],
    lines: props.component.lines ?? [],
    defaultNodeWidth: props.component.nodeWidth || 150,
    defaultNodeHeight: props.component.nodeHeight || 96,
    horizontalGap: props.component.horizontalGap ?? 36,
    verticalGap: props.component.verticalGap ?? 72,
    spouseGap: props.component.spouseGap ?? 28,
    lineColor: props.component.lineColor || '#6b8cce',
    lineWidth: props.component.lineWidth || 2,
    showLineLabels: props.component.showLineLabels ?? true,
    defaultNodeShape: props.component.defaultNodeShape ?? 'card',
    lineDashed: props.component.lineDashed ?? false,
    spouseBusOrigin: props.component.spouseBusOrigin ?? 'bottomCenter',
    spouseJunctionSymbol: props.component.spouseJunctionSymbol ?? 'none',
  }),
);
</script>

<template>
  <div
    class="family-tree-component"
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
    />
  </div>
</template>

<style scoped>
.family-tree-component {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
