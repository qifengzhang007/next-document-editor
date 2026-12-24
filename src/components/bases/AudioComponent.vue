<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { AudioProps } from '../../types/article';

const props = defineProps<{
  component: AudioProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const coverFailed = ref(false);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const src = computed(() => (props.component.src ?? '').trim());
const titleText = computed(() => (props.component.title ?? '').trim());
const artistText = computed(() => (props.component.artist ?? '').trim());
const captionText = computed(() => (props.component.caption ?? '').trim());
const coverUrl = computed(() => (props.component.cover ?? '').trim());
const showCover = computed(() => Boolean(coverUrl.value) && !coverFailed.value);
const showControls = computed(() => props.component.controls !== false);

function handleCoverError(): void {
  coverFailed.value = true;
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
    coverFailed.value = false;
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
  <div ref="rootRef" class="audio-card">
    <div v-if="showCover" class="audio-cover-wrap">
      <img
        :src="coverUrl"
        alt="音频封面"
        class="audio-cover"
        draggable="false"
        @error="handleCoverError"
      />
    </div>
    <div v-else class="audio-cover-fallback" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 18V6l10-2v12" />
        <circle cx="7" cy="18" r="2.2" />
        <circle cx="17" cy="16" r="2.2" />
      </svg>
    </div>
    <div class="audio-main">
      <div class="audio-head">
        <div class="audio-title">{{ titleText || '音频' }}</div>
        <div v-if="artistText" class="audio-artist">{{ artistText }}</div>
      </div>
      <audio
        v-if="src && showControls"
        class="audio-native export-hide"
        :src="src"
        :autoplay="Boolean(component.autoplay)"
        :loop="Boolean(component.loop)"
        controls
        preload="metadata"
        @mousedown.stop
        @click.stop
      ></audio>
      <div v-else-if="src" class="audio-static-bar export-hide" aria-hidden="true">
        <span class="audio-static-dot" />
        <span class="audio-static-text">音频已就绪（{{ artistText || '点击播放' }}）</span>
      </div>
      <div v-else class="audio-empty">请设置音频地址或选择本地音频文件</div>
      <div v-if="captionText" class="audio-caption">{{ captionText }}</div>
    </div>
  </div>
</template>

<style scoped>
.audio-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  background: var(--article-paper, #ffffff);
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: 12px;
  box-sizing: border-box;
}

.audio-cover-wrap,
.audio-cover-fallback {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border-radius: 10px;
}

.audio-cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.audio-cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--article-accent, #2f6bff);
  background: linear-gradient(135deg, #eef4ff, #e0ecff);
}

.audio-main {
  flex: 1;
  min-width: 0;
}

.audio-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.audio-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--article-ink, #1f2937);
  line-height: 1.4;
}

.audio-artist {
  font-size: 12px;
  color: var(--article-muted, #6b7280);
}

.audio-native {
  display: block;
  width: 100%;
  height: 40px;
}

.audio-static-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px;
  font-size: 12px;
  color: var(--article-muted, #6b7280);
  background: #f8fafc;
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: 8px;
}

.audio-static-dot {
  width: 8px;
  height: 8px;
  background: var(--article-accent, #2f6bff);
  border-radius: 50%;
}

.audio-empty {
  padding: 8px 10px;
  font-size: 12px;
  color: var(--article-muted, #94a3b8);
  background: #f8fafc;
  border: 1px dashed var(--article-line, #cbd5e1);
  border-radius: 8px;
}

.audio-caption {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--article-muted, #6b7280);
  white-space: pre-wrap;
}
</style>
