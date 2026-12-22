<script setup lang="ts">
import type { ImageProps } from '../../types/article';

defineProps<{
  component: ImageProps;
  readonly?: boolean;
}>();
</script>

<template>
  <div
    class="image-component"
    :style="{
      width: '100%',
      height: component.height > 0 ? '100%' : 'auto',
      borderRadius: component.boxBorderRadius ? `${component.boxBorderRadius}px` : undefined,
    }"
  >
    <img
      v-if="component.src"
      :src="component.src"
      :alt="component.name"
      :style="{
        width: '100%',
        height: '100%',
        borderRadius: `${Math.max(0, Math.min(100, component.borderRadius))}%`,
        objectFit: component.objectFit,
      }"
    />
    <div v-else class="image-placeholder">
      请设置图片URL
    </div>
  </div>
</template>

<style scoped>
.image-component {
  box-sizing: border-box;
  overflow: hidden;
}

.image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 120px;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 14px;
}

img {
  display: block;
}
</style>
