<script setup lang="ts">
import type { ContainerProps } from '../../types/article';

defineProps<{
  component: ContainerProps;
  readonly?: boolean;
}>();
</script>

<template>
  <div
    class="container-component"
    :style="{
      width: '100%',
      height: '100%',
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
</style>
