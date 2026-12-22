<script setup lang="ts">
import type { IconAggregationProps, IconItem } from '../../types/article';

defineProps<{
  component: IconAggregationProps;
  readonly?: boolean;
}>();

/** 点击图标打开跳转链接（仅配置了链接时阻止事件冒泡，避免触发组件选中与拖拽） */
function handleIconClick(icon: IconItem, event: MouseEvent): void {
  const link = (icon.link ?? '').trim();
  if (!link) {
    return;
  }
  event.stopPropagation();
  window.open(link, '_blank', 'noopener,noreferrer');
}

/** 按下图标时阻止拖拽（仅配置了链接时） */
function handleIconMousedown(icon: IconItem, event: MouseEvent): void {
  if (!(icon.link ?? '').trim()) {
    return;
  }
  event.stopPropagation();
}

function getIconLeft(index: number, total: number, iconSize: number, overlapRatio: number): string {
  if (total <= 1) return '0px';
  const step = iconSize * (1 - overlapRatio);
  return `${index * step}px`;
}

function getTotalWidth(icons: number, iconSize: number, overlapRatio: number): string {
  if (icons <= 1) return `${iconSize}px`;
  const step = iconSize * (1 - overlapRatio);
  return `${iconSize + (icons - 1) * step}px`;
}
</script>

<template>
  <div
    class="icon-aggregation-component"
    :style="{
      width: component.width > 0 ? `${component.width}px` : getTotalWidth(component.icons.length, component.iconSize, component.overlapRatio),
      height: `${component.iconSize}px`,
      position: 'relative',
    }"
  >
    <div v-if="component.icons.length === 0" class="icon-aggregation-empty">
      请添加图标
    </div>
    <div
      v-for="(icon, index) in component.icons"
      :key="icon.id"
      class="icon-item"
      :class="{ 'is-clickable': Boolean((icon.link ?? '').trim()) }"
      :title="icon.hoverText || icon.name"
      :style="{
        left: getIconLeft(index, component.icons.length, component.iconSize, component.overlapRatio),
        width: `${component.iconSize}px`,
        height: `${component.iconSize}px`,
        zIndex: component.icons.length - index,
      }"
      @mousedown="handleIconMousedown(icon, $event)"
      @click="handleIconClick(icon, $event)"
    >
      <img
        v-if="icon.src"
        :src="icon.src"
        :alt="icon.name"
        :style="{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          objectFit: 'cover',
          border: '2px solid #fff',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        }"
        draggable="false"
      />
      <div
        v-else
        class="icon-placeholder"
        :style="{
          backgroundColor: icon.bgColor || '#409eff',
          color: icon.textColor || '#ffffff',
        }"
      >
        {{ icon.name || '?' }}
      </div>
      <span
        v-if="icon.badge"
        class="icon-badge"
        :class="`is-${icon.badgePosition || 'top-right'}`"
        :style="{ backgroundColor: icon.badgeColor || '#1f2d3d' }"
      >{{ icon.badge }}</span>
    </div>
  </div>
</template>

<style scoped>
.icon-aggregation-component {
  box-sizing: border-box;
}

.icon-aggregation-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 48px;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 14px;
}

.icon-item {
  position: absolute;
  top: 0;
}

.icon-item.is-clickable {
  cursor: pointer;
}

.icon-badge {
  position: absolute;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border: 2px solid #ffffff;
  border-radius: 10px;
  box-sizing: border-box;
  pointer-events: none;
}

.icon-badge.is-top-right {
  top: -4px;
  right: -4px;
}

.icon-badge.is-top-left {
  top: -4px;
  left: -4px;
}

.icon-badge.is-bottom-right {
  right: -4px;
  bottom: -4px;
}

.icon-badge.is-bottom-left {
  bottom: -4px;
  left: -4px;
}

.icon-badge.is-bottom {
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
}

.icon-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background-color: #409eff;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  border: 2px solid #fff;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

img {
  display: block;
}
</style>
