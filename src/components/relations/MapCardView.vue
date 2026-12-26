<script setup lang="ts">
import { computed, ref } from 'vue';
import type { MapCardTextBlock, MapInfoCard } from '../../types/article';

const props = defineProps<{
  card: MapInfoCard;
}>();

/** 记录加载失败的图片地址，避免展示破损图标 */
const failedUrls = ref<Record<string, boolean>>({});

const visibleImage = computed(() => {
  const image = props.card.image;
  return image && !failedUrls.value[image.url] ? image : null;
});

const layoutClass = computed(() => `is-image-${props.card.image?.position ?? 'top'}`);

const cardStyle = computed(() => ({
  backgroundColor: props.card.backgroundColor,
  borderColor: props.card.borderColor,
  borderWidth: `${props.card.borderWidth}px`,
  borderRadius: `${props.card.borderRadius}px`,
  padding: `${props.card.padding}px`,
}));

const imageStyle = computed(() => {
  const image = visibleImage.value;
  if (!image) {
    return {};
  }
  return {
    width: `${image.width}px`,
    height: `${image.height}px`,
    borderRadius: `${image.borderRadius}px`,
  };
});

function blockStyle(block: MapCardTextBlock): Record<string, string> {
  return {
    fontFamily: block.fontFamily,
    fontSize: `${block.fontSize}px`,
    color: block.color,
    fontWeight: block.bold ? '700' : '400',
    fontStyle: block.italic ? 'italic' : 'normal',
    textDecoration: block.underline ? 'underline' : 'none',
    textAlign: block.align,
    lineHeight: String(block.lineHeight),
  };
}

function handleImageError(): void {
  const image = props.card.image;
  if (image) {
    failedUrls.value = { ...failedUrls.value, [image.url]: true };
  }
}
</script>

<template>
  <div class="map-card" :class="layoutClass" :style="cardStyle">
    <div v-if="visibleImage" class="map-card-image" :style="imageStyle">
      <img
        :src="visibleImage.url"
        :style="{ objectFit: visibleImage.fit }"
        alt=""
        draggable="false"
        @error="handleImageError"
      />
    </div>
    <div class="map-card-texts">
      <p
        v-for="block in card.blocks"
        :key="block.id"
        class="map-card-block"
        :style="blockStyle(block)"
      >{{ block.text }}</p>
    </div>
  </div>
</template>

<style scoped>
.map-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  border-style: solid;
  user-select: none;
}

.map-card.is-image-left,
.map-card.is-image-right {
  flex-direction: row;
  align-items: flex-start;
}

.map-card.is-image-right .map-card-image {
  order: 2;
}

.map-card-image {
  flex: none;
  overflow: hidden;
}

.map-card-image img {
  display: block;
  width: 100%;
  height: 100%;
}

.map-card-texts {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.map-card-block {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
