<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { IconAggregationProps, IconItem } from '../../types/article';

const props = defineProps<{
  component: IconAggregationProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const contentRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastAutoHeight = 0;

const showLabel = computed(() => Boolean(props.component.showLabel));
const labelPosition = computed(() => props.component.labelPosition ?? 'bottom');

/** 图标圆角：circle 50% / rounded 随尺寸 22% / rect 2px */
const iconBorderRadius = computed(() => {
  const shape = props.component.shape ?? 'circle';
  if (shape === 'rounded') {
    return `${Math.round(props.component.iconSize * 0.22)}px`;
  }
  if (shape === 'rect') {
    return '2px';
  }
  return '50%';
});

const rootStyle = computed<CSSProperties>(() => {
  if (!showLabel.value) {
    return {
      width: props.component.width > 0 ? `${props.component.width}px` : getTotalWidth(props.component.icons.length, props.component.iconSize, props.component.overlapRatio),
      height: `${props.component.iconSize}px`,
      position: 'relative',
    };
  }
  return {
    width: props.component.width > 0 ? `${props.component.width}px` : '100%',
    height: 'auto',
    position: 'relative',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: labelPosition.value === 'right' ? 'center' : 'flex-start',
    rowGap: '12px',
  };
});

function getItemStyle(index: number): CSSProperties {
  if (!showLabel.value) {
    return {
      left: getIconLeft(index, props.component.icons.length, props.component.iconSize, props.component.overlapRatio),
      width: `${props.component.iconSize}px`,
      height: `${props.component.iconSize}px`,
      zIndex: props.component.icons.length - index,
    };
  }
  const isLast = index === props.component.icons.length - 1;
  if (labelPosition.value === 'right') {
    return {
      position: 'relative',
      top: 'auto',
      left: 'auto',
      display: 'inline-flex',
      flexDirection: 'row',
      alignItems: 'center',
      gap: '8px',
      width: 'auto',
      height: 'auto',
      zIndex: 'auto',
      marginRight: isLast ? '0px' : '16px',
    };
  }
  return {
    position: 'relative',
    top: 'auto',
    left: 'auto',
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    width: 'auto',
    height: 'auto',
    zIndex: 'auto',
    marginRight: isLast ? '0px' : '16px',
  };
}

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

function measureAutoHeight(): void {
  if (!showLabel.value) {
    return;
  }
  const el = contentRef.value;
  if (!el) {
    return;
  }
  const height = el.getBoundingClientRect().height;
  if (height > 0) {
    const rounded = Math.ceil(height);
    if (rounded !== lastAutoHeight) {
      lastAutoHeight = rounded;
      emit('autoHeight', rounded);
    }
  }
}

function stopObserving(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
}

function startObserving(): void {
  stopObserving();
  if (showLabel.value && contentRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureAutoHeight());
    resizeObserver.observe(contentRef.value);
  }
}

onMounted(() => {
  measureAutoHeight();
  startObserving();
});

watch(
  showLabel,
  (value) => {
    if (value) {
      measureAutoHeight();
      startObserving();
      void nextTick(measureAutoHeight);
    } else {
      stopObserving();
      lastAutoHeight = 0;
    }
  },
  { flush: 'post' },
);

watch(
  () => [
    props.component.labelPosition,
    props.component.iconSize,
    props.component.width,
    props.component.icons.length,
  ],
  () => {
    if (showLabel.value) {
      measureAutoHeight();
      void nextTick(measureAutoHeight);
    }
  },
  { flush: 'post' },
);

onBeforeUnmount(() => {
  stopObserving();
});
</script>

<template>
  <div
    ref="contentRef"
    class="icon-aggregation-component"
    :class="{ 'is-labeled': showLabel }"
    :style="rootStyle"
  >
    <div v-if="component.icons.length === 0" class="icon-aggregation-empty">
      请添加图标
    </div>
    <template v-else-if="!showLabel">
      <div
        v-for="(icon, index) in component.icons"
        :key="icon.id"
        class="icon-item"
        :class="{ 'is-clickable': Boolean((icon.link ?? '').trim()) }"
        :title="icon.hoverText || icon.name"
        :style="getItemStyle(index)"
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
            borderRadius: iconBorderRadius,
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
            borderRadius: iconBorderRadius,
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
    </template>
    <template v-else>
      <div
        v-for="(icon, index) in component.icons"
        :key="icon.id"
        class="icon-item icon-item-labeled"
        :class="[`is-label-${labelPosition}`, { 'is-clickable': Boolean((icon.link ?? '').trim()) }]"
        :title="icon.hoverText || icon.name"
        :style="getItemStyle(index)"
        @mousedown="handleIconMousedown(icon, $event)"
        @click="handleIconClick(icon, $event)"
      >
        <div
          class="icon-box"
          :style="{
            position: 'relative',
            width: `${component.iconSize}px`,
            height: `${component.iconSize}px`,
            flexShrink: 0,
          }"
        >
          <img
            v-if="icon.src"
            :src="icon.src"
            :alt="icon.name"
            :style="{
              width: '100%',
              height: '100%',
              borderRadius: iconBorderRadius,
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
              borderRadius: iconBorderRadius,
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
        <span
          class="icon-label"
          :class="{ 'is-right': labelPosition === 'right' }"
          :title="icon.name"
        >{{ icon.name }}</span>
      </div>
    </template>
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

.icon-item-labeled {
  position: relative;
  top: auto;
  flex-shrink: 0;
}

.icon-box {
  position: relative;
}

.icon-label {
  display: block;
  max-width: 96px;
  overflow: hidden;
  color: var(--article-ink, #303133);
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.icon-label.is-right {
  text-align: left;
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
