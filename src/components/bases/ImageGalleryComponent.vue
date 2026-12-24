<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { ImageGalleryProps } from '../../types/article';

const props = defineProps<{
  component: ImageGalleryProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const failedIds = ref<Record<string, boolean>>({});
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const items = computed(() => props.component.items ?? []);
watch(
  () => items.value.map((item) => item.src ?? '').join('|'),
  () => {
    failedIds.value = {};
  },
);
const gap = computed(() => {
  const value = props.component.gap;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 12;
});
const columns = computed(() => props.component.columns ?? 'auto');
const aspectRatio = computed(() => props.component.aspectRatio ?? '4:3');
const showCaption = computed(() => props.component.showCaption !== false);
const captionAlign = computed(() => props.component.captionAlign ?? 'center');
const imageRadius = computed(() => {
  const value = props.component.imageRadius;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 10;
});

const gridStyle = computed<CSSProperties>(() => ({
  display: 'grid',
  gap: `${gap.value}px`,
  gridTemplateColumns:
    columns.value === 'auto'
      ? 'repeat(auto-fill, minmax(180px, 1fr))'
      : `repeat(${Math.max(1, Number(columns.value) || 1)}, minmax(0, 1fr))`,
}));

const aspectCss = computed(() => (aspectRatio.value === 'auto' ? '' : aspectRatio.value.replace(':', ' / ')));

function handleImageError(id: string): void {
  failedIds.value = { ...failedIds.value, [id]: true };
}

function imageVisible(src: string | undefined, id: string): boolean {
  return Boolean((src ?? '').trim()) && !failedIds.value[id];
}

function measure(): void {
  if (disposed) return;
  const el = rootRef.value;
  if (!el) return;
  const height = Math.round(el.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

function setupResizeObserver(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (typeof ResizeObserver === 'undefined' || !rootRef.value) return;
  resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(rootRef.value);
}

onMounted(() => {
  nextTick(() => {
    measure();
    setupResizeObserver();
  });
});

watch(
  () => props.component,
  () => {
    nextTick(() => measure());
  },
  { deep: true },
);

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div ref="rootRef" class="gallery-grid" :style="gridStyle">
    <figure
      v-for="item in items"
      :key="item.id"
      class="gallery-item"
    >
      <div
        class="gallery-media"
        :class="{ 'is-fixed-ratio': Boolean(aspectCss) }"
        :style="{
          aspectRatio: aspectCss || undefined,
          borderRadius: `${imageRadius}px`,
        }"
      >
        <img
          v-if="imageVisible(item.src, item.id)"
          :src="item.src"
          :alt="item.caption || '画廊图片'"
          class="gallery-image"
          :class="{ 'is-auto-height': !aspectCss }"
          loading="lazy"
          draggable="false"
          @error="handleImageError(item.id)"
        />
        <div v-else class="gallery-placeholder">
          <span>暂无图片</span>
        </div>
      </div>
      <figcaption
        v-if="showCaption && (item.caption || item.credit || item.sourceUrl)"
        class="gallery-caption"
        :style="{ textAlign: captionAlign }"
      >
        <span v-if="item.caption" class="gallery-caption-text">{{ item.caption }}</span>
        <span
          v-if="item.credit || item.sourceUrl"
          class="gallery-caption-meta"
          :style="{ justifyContent: captionAlign === 'center' ? 'center' : 'flex-start' }"
        >
          <span v-if="item.credit">{{ item.credit }}</span>
          <a
            v-if="item.sourceUrl"
            class="gallery-source-link gallery-no-drag"
            :href="item.sourceUrl"
            target="_blank"
            rel="noopener noreferrer"
            @mousedown.stop
            @click.stop
          >原文链接 ↗</a>
        </span>
      </figcaption>
    </figure>
  </div>
</template>

<style scoped>
.gallery-grid {
  width: 100%;
  box-sizing: border-box;
}

.gallery-item {
  margin: 0;
  min-width: 0;
}

.gallery-media {
  position: relative;
  overflow: hidden;
  background: #f1f5f9;
  border: 1px solid var(--article-line, #e5e7eb);
  box-sizing: border-box;
}

.gallery-media.is-fixed-ratio {
  width: 100%;
}

.gallery-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gallery-image.is-auto-height {
  height: auto;
}

.gallery-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 120px;
  font-size: 12px;
  color: var(--article-muted, #94a3b8);
  background: repeating-linear-gradient(
    45deg,
    #f8fafc,
    #f8fafc 10px,
    #f1f5f9 10px,
    #f1f5f9 20px
  );
}

.gallery-caption {
  margin-top: 6px;
  line-height: 1.5;
}

.gallery-caption-text {
  display: block;
  font-size: 12.5px;
  color: var(--article-ink, #374151);
}

.gallery-caption-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--article-muted, #6b7280);
}

.gallery-source-link {
  color: var(--article-accent, #2f6bff);
  text-decoration: none;
}

.gallery-source-link:hover {
  text-decoration: underline;
}
</style>
