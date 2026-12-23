<script setup lang="ts">
import { computed } from 'vue';
import type { ContainerProps } from '../../types/article';

const props = defineProps<{
  component: ContainerProps;
  readonly?: boolean;
}>();

const isFlow = computed(() => props.component.layoutMode === 'flow');
</script>

<template>
  <div
    class="container-component"
    :class="{ 'is-flow': isFlow }"
    :style="{
      width: '100%',
      height: isFlow ? 'auto' : '100%',
    }"
  >
    <slot />
  </div>
</template>

<style scoped>
.container-component {
  position: relative;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
}

.container-component.is-flow {
  height: auto;
  overflow: visible;
}
</style>
