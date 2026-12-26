<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { CoverBackgroundImageMode, CoverProps } from '../../types/article';

const props = defineProps<{
  component: CoverProps;
  readonly?: boolean;
}>();

const bgFailed = ref(false);

const variant = computed<CoverProps['variant']>(() => {
  const raw = props.component.variant;
  return raw === 'image' || raw === 'minimal' ? raw : 'gradient';
});
const backgroundImage = computed(() => (props.component.backgroundImage ?? '').trim());
const useImage = computed(() => Boolean(backgroundImage.value) && !bgFailed.value);
const align = computed(() => (props.component.align === 'center' ? 'center' : 'left'));
const verticalAlign = computed(() => (props.component.verticalAlign === 'bottom' ? 'bottom' : 'top'));
const accentColor = computed(() => (props.component.accentColor ?? '').trim() || '#2f6bff');
const overlayOpacity = computed(() => {
  const value = props.component.overlayOpacity;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0.45;
  return Math.min(0.9, Math.max(0, value));
});

/** 背景图缩放方式（默认等比铺满，兼容旧数据） */
const backgroundImageMode = computed<CoverBackgroundImageMode>(() => {
  const raw = props.component.backgroundImageMode;
  return raw === 'tile' || raw === 'original' ? raw : 'cover';
});

/** 自定义背景图尺寸（>0 生效，优先于缩放方式） */
const customBackgroundWidth = computed(() => {
  const value = props.component.backgroundImageWidth;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
});
const customBackgroundHeight = computed(() => {
  const value = props.component.backgroundImageHeight;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
});

const isLightText = computed(() => variant.value !== 'minimal' && (variant.value === 'gradient' || useImage.value));

const rootStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {
    // 容器是 column 方向，align-items 控制的是水平方向：left 必须对应 flex-start，
    // 否则 align: 'left' 的标题块会被排到右侧（历史 bug）。
    alignItems: align.value === 'center' ? 'center' : 'flex-start',
    // 垂直方向由 justify-content 控制：默认贴顶，可选贴底（背景图封面常用）
    justifyContent: verticalAlign.value === 'bottom' ? 'flex-end' : 'flex-start',
    textAlign: align.value,
    '--cover-accent': accentColor.value,
  } as CSSProperties;

  if (variant.value === 'minimal') {
    style.background = 'var(--article-paper, #ffffff)';
    style.color = 'var(--article-ink, #1f2937)';
    style.border = '1px solid var(--article-line, #e5e7eb)';
    return style;
  }

  if (useImage.value) {
    style.backgroundImage = `linear-gradient(180deg, rgba(8, 15, 30, ${Math.max(0.1, overlayOpacity.value * 0.55)}) 0%, rgba(8, 15, 30, ${overlayOpacity.value}) 100%), url("${backgroundImage.value.replace(/"/g, '\\"')}")`;
    if (customBackgroundWidth.value > 0 || customBackgroundHeight.value > 0) {
      // 自定义宽高优先：按指定像素尺寸展示，不再平铺
      const width = customBackgroundWidth.value > 0 ? `${customBackgroundWidth.value}px` : 'auto';
      const height = customBackgroundHeight.value > 0 ? `${customBackgroundHeight.value}px` : 'auto';
      style.backgroundSize = `100% 100%, ${width} ${height}`;
      style.backgroundRepeat = 'no-repeat, no-repeat';
      style.backgroundPosition = 'center, center';
    } else if (backgroundImageMode.value === 'tile') {
      // 自适应（自动平铺）：按图片原始尺寸重复铺满
      style.backgroundSize = '100% 100%, auto';
      style.backgroundRepeat = 'no-repeat, repeat';
      style.backgroundPosition = 'center, left top';
    } else if (backgroundImageMode.value === 'original') {
      // 原尺寸：按图片原始尺寸居中显示，不缩放不平铺
      style.backgroundSize = '100% 100%, auto';
      style.backgroundRepeat = 'no-repeat, no-repeat';
      style.backgroundPosition = 'center, center';
    } else {
      style.backgroundSize = '100% 100%, cover';
      style.backgroundRepeat = 'no-repeat, no-repeat';
      style.backgroundPosition = 'center, center';
    }
    style.color = '#ffffff';
    return style;
  }

  style.background = `linear-gradient(135deg, ${accentColor.value} 0%, #16213e 100%)`;
  style.color = '#ffffff';
  return style;
});

watch(
  backgroundImage,
  (url) => {
    bgFailed.value = false;
    if (!url) return;
    const probe = new Image();
    probe.onerror = () => {
      if (backgroundImage.value === url) bgFailed.value = true;
    };
    probe.src = url;
  },
  { immediate: true },
);

const eyebrowText = computed(() => (props.component.eyebrow ?? '').trim());
const titleText = computed(() => (props.component.title ?? '').trim());
const subtitleText = computed(() => (props.component.subtitle ?? '').trim());
const metaText = computed(() => (props.component.meta ?? '').trim());
</script>

<template>
  <div class="cover-component" :class="[`is-${variant}`, { 'is-light-text': isLightText, 'is-center': align === 'center' }]" :style="rootStyle">
    <div class="cover-inner">
      <div v-if="eyebrowText" class="cover-eyebrow">
        <span class="cover-eyebrow-line" />
        <span>{{ eyebrowText }}</span>
      </div>
      <h1 v-if="titleText" class="cover-title">{{ titleText }}</h1>
      <p v-if="subtitleText" class="cover-subtitle">{{ subtitleText }}</p>
      <div v-if="metaText" class="cover-meta">{{ metaText }}</div>
    </div>
  </div>
</template>

<style scoped>
.cover-component {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 220px;
  padding: 36px 40px;
  overflow: hidden;
  border-radius: 16px;
  box-sizing: border-box;
}

.cover-inner {
  position: relative;
  z-index: 1;
  max-width: 760px;
}

.cover-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  opacity: 0.9;
}

.cover-component.is-center .cover-eyebrow {
  justify-content: center;
}

.cover-eyebrow-line {
  display: inline-block;
  width: 22px;
  height: 2px;
  background: var(--cover-accent, #2f6bff);
}

.cover-title {
  margin: 0;
  color: inherit;
  font-size: 34px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.2px;
  word-break: break-word;
}

.cover-subtitle {
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 1.7;
  opacity: 0.86;
  word-break: break-word;
}

.cover-meta {
  margin-top: 18px;
  font-size: 12.5px;
  opacity: 0.72;
  letter-spacing: 0.2px;
}

.cover-component.is-minimal .cover-subtitle,
.cover-component.is-minimal .cover-meta {
  color: var(--article-muted, #6b7280);
  opacity: 1;
}

@media (max-width: 640px) {
  .cover-component {
    padding: 24px 22px;
  }

  .cover-title {
    font-size: 24px;
  }
}
</style>
