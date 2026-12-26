<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  name: string;
  color: string;
  size: number;
  showLabel: boolean;
  editable?: boolean;
}>();

const emit = defineEmits<{
  lineDragStart: [event: PointerEvent];
}>();

const dotStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  backgroundColor: props.color,
}));

function handlePointerDown(event: PointerEvent): void {
  if (!props.editable || event.button !== 0) {
    return;
  }
  emit('lineDragStart', event);
}
</script>

<template>
  <div class="map-anchor">
    <span class="map-anchor-dot" :style="dotStyle" />
    <span v-if="showLabel && name" class="map-anchor-label">{{ name }}</span>
    <span
      v-if="editable"
      class="map-anchor-handle"
      title="按住拖出连线"
      @mousedown.stop
      @touchstart.stop
      @pointerdown="handlePointerDown"
    />
  </div>
</template>

<style scoped>
.map-anchor {
  position: relative;
  width: 100%;
  height: 100%;
}

.map-anchor-dot {
  display: block;
  box-sizing: border-box;
  border: 2px solid #ffffff;
  border-radius: 50%;
  box-shadow:
    0 0 0 1px rgba(31, 45, 61, 0.35),
    0 1px 4px rgba(31, 45, 61, 0.35);
}

.map-anchor-label {
  position: absolute;
  top: 100%;
  left: 50%;
  padding: 1px 6px;
  font-size: 12px;
  line-height: 1.5;
  color: #1f2d3d;
  white-space: nowrap;
  background-color: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(31, 45, 61, 0.12);
  border-radius: 3px;
  transform: translate(-50%, 3px);
  cursor: move;
}

.map-anchor-handle {
  position: absolute;
  top: 50%;
  left: 100%;
  width: 10px;
  height: 10px;
  margin: -5px 0 0 3px;
  box-sizing: border-box;
  background-color: #ffffff;
  border: 1.5px solid var(--article-accent, #409eff);
  border-radius: 50%;
  cursor: crosshair;
}

.map-anchor-handle:hover {
  background-color: var(--article-accent, #409eff);
}
</style>
