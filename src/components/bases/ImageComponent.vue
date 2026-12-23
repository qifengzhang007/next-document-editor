<script setup lang="ts">
import { computed } from 'vue';
import type { ImageProps } from '../../types/article';

const props = defineProps<{
  component: ImageProps;
  readonly?: boolean;
}>();

const captionText = computed(() => (props.component.caption ?? '').trim());
const creditText = computed(() => (props.component.credit ?? '').trim());
const sourceUrl = computed(() => (props.component.sourceUrl ?? '').trim());
const showCaptionBar = computed(
  () => Boolean(captionText.value || creditText.value || sourceUrl.value),
);
</script>

<template>
  <div
    class="image-component"
    :style="{
      width: '100%',
      height: component.height > 0 ? '100%' : 'auto',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      borderRadius: component.boxBorderRadius ? `${component.boxBorderRadius}px` : undefined,
    }"
  >
    <img
      v-if="component.src"
      class="image-main"
      :src="component.src"
      :alt="component.name"
      :style="{
        width: '100%',
        height: '100%',
        flex: '1 1 auto',
        minHeight: component.height > 0 ? '0px' : '140px',
        borderRadius: `${Math.max(0, Math.min(100, component.borderRadius))}%`,
        objectFit: component.objectFit,
      }"
    />
    <div
      v-else
      class="image-placeholder"
      :style="{
        flex: '1 1 auto',
        minHeight: component.height > 0 ? '0px' : '120px',
      }"
    >
      请设置图片URL
    </div>

    <div
      v-if="showCaptionBar"
      class="image-caption-bar"
      :style="{
        flexShrink: 0,
        padding: '6px 2px 2px',
        lineHeight: 1.45,
        fontSize: '12px',
        textAlign: component.captionAlign ?? 'center',
      }"
    >
      <div v-if="captionText" class="image-caption-text">
        {{ component.caption }}
      </div>
      <div v-if="creditText || sourceUrl" class="image-caption-sub">
        <span v-if="creditText" class="image-credit">{{ component.credit }}</span>
        <a
          v-if="sourceUrl"
          class="image-source-link rich-text-no-drag"
          :class="{ 'has-credit': Boolean(creditText) }"
          :href="sourceUrl"
          target="_blank"
          rel="noopener noreferrer"
          @click.stop
          @mousedown.stop
        >原文链接 ↗</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.image-component {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.image-main {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  height: 100%;
}

.image-placeholder {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 0;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 14px;
}

.image-caption-bar {
  box-sizing: border-box;
  flex-shrink: 0;
  padding: 6px 2px 2px;
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
}

.image-caption-text {
  color: var(--article-ink, #303133);
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.image-caption-sub {
  margin-top: 2px;
  color: var(--article-muted, #909399);
  word-break: break-word;
}

.image-source-link {
  color: var(--article-accent, #2f6bff);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.image-source-link.has-credit {
  margin-left: 8px;
}

.image-source-link:hover {
  text-decoration: underline;
}

img {
  display: block;
}
</style>
