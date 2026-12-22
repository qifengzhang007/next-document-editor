<script setup lang="ts">
import type { VideoProps } from '../../types/article';

defineProps<{
  component: VideoProps;
  readonly?: boolean;
}>();
</script>

<template>
  <div
    class="video-component"
    :style="{
      width: component.width > 0 ? `${component.width}px` : '100%',
      height: component.height > 0 ? `${component.height}px` : 'auto',
    }"
  >
    <video
      v-if="component.videoUrl"
      :src="component.videoUrl"
      :poster="component.coverImage || undefined"
      :autoplay="component.autoplay"
      :controls="component.controls"
      :style="{
        width: '100%',
        height: '100%',
        borderRadius: '4px',
      }"
    />
    <div v-else class="video-placeholder">
      请设置视频链接地址
    </div>
  </div>
</template>

<style scoped>
.video-component {
  box-sizing: border-box;
  overflow: hidden;
}

.video-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 200px;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 14px;
}

video {
  display: block;
}
</style>
