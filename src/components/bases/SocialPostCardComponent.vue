<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { SocialPostCardProps } from '../../types/article';

const props = defineProps<{
  component: SocialPostCardProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  update: [component: SocialPostCardProps];
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = 0;

const isDark = computed(() => props.component.theme === 'dark');
const isQuote = computed(() => (props.component.variant ?? 'post') === 'quote');

/** 卡片主题样式（通过 CSS 变量统一控制浅色/深色配色） */
const rootStyle = computed<Record<string, string>>(() => ({
  '--spc-bg': isDark.value ? '#15202b' : '#ffffff',
  '--spc-text': isDark.value ? '#e7e9ea' : '#1f2328',
  '--spc-muted': isDark.value ? '#8b98a5' : '#8a919c',
  '--spc-border': isDark.value ? '#2f3b47' : '#e8eaed',
  '--spc-accent': props.component.accentColor || '#1d9bf0',
  height: props.component.height > 0 ? '100%' : 'auto',
}));

const quoteContentStyle = computed<Record<string, string>>(() => ({
  fontSize: '16px',
  lineHeight: '1.7',
  borderLeft: '3px solid var(--spc-accent)',
  paddingLeft: '12px',
}));

/** 作者名称首字占位 */
const authorInitial = computed(() => {
  const trimmed = (props.component.authorName ?? '').trim();
  return trimmed ? Array.from(trimmed)[0] : '?';
});

/** 展示图片列表（最多 9 张） */
const visibleImages = computed(() =>
  (props.component.images ?? []).map((url) => url.trim()).filter(Boolean).slice(0, 9),
);

/** 图片网格列数样式 */
const imageGridClass = computed(() => {
  const count = visibleImages.value.length;
  if (count <= 1) {
    return 'is-single';
  }
  if (count === 2 || count === 4) {
    return 'is-two';
  }
  return 'is-three';
});

/** 数据格式化 */
function formatMetric(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '0';
  }
  return value.toLocaleString('en-US');
}

/** 测量实际内容高度，通知父级写入 autoHeight */
function measureHeight(): void {
  const root = rootRef.value;
  if (!root) {
    return;
  }
  const height = Math.ceil(root.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  measureHeight();
  if (rootRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureHeight());
    resizeObserver.observe(rootRef.value);
  }
});

watch(isQuote, () => {
  void nextTick(measureHeight);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="social-post-card"
    :class="{ 'is-dark': isDark, 'is-quote': isQuote }"
    :style="rootStyle"
  >
    <!-- 作者信息 -->
    <div class="spc-header">
      <div class="spc-avatar">
        <img
          v-if="component.authorAvatar"
          :src="component.authorAvatar"
          :alt="component.authorName"
          draggable="false"
        />
        <span v-else class="spc-avatar-initial">{{ authorInitial }}</span>
      </div>
      <div class="spc-author">
        <div class="spc-author-line">
          <span class="spc-author-name">{{ component.authorName || '未命名作者' }}</span>
          <span v-if="component.verified" class="spc-verified" title="已认证">✓</span>
          <span v-if="component.platformLabel && !isQuote" class="spc-platform">
            {{ component.platformLabel }}
          </span>
        </div>
        <div class="spc-author-sub">
          <span v-if="component.authorHandle">{{ component.authorHandle }}</span>
          <template v-if="component.authorHandle && component.publishedAt"> · </template>
          <span v-if="component.publishedAt">{{ component.publishedAt }}</span>
          <template v-if="component.sourceLabel"> · {{ component.sourceLabel }}</template>
        </div>
      </div>
    </div>

    <!-- 帖子正文 -->
    <div
      v-if="component.content"
      class="spc-content"
      :class="{ 'is-quote': isQuote }"
      :style="isQuote ? quoteContentStyle : undefined"
    >
      {{ component.content }}
    </div>

    <!-- 视频封面 -->
    <div v-if="component.videoCover && !isQuote" class="spc-video-cover">
      <img
        :src="component.videoCover"
        :alt="component.content || '视频封面'"
        draggable="false"
      />
      <span class="spc-play" aria-hidden="true" />
    </div>

    <!-- 图片网格 -->
    <div
      v-else-if="visibleImages.length > 0 && !isQuote"
      class="spc-images"
      :class="imageGridClass"
    >
      <div
        v-for="(url, index) in visibleImages"
        :key="`${index}_${url}`"
        class="spc-image-cell"
      >
        <img
          :src="url"
          :alt="`图片 ${index + 1}`"
          draggable="false"
        />
      </div>
    </div>

    <!-- 互动数据 -->
    <div v-if="component.showMetrics && !isQuote" class="spc-metrics">
      <span class="spc-metric" title="转发">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M17 2l4 4-4 4" />
          <path d="M3 11V9a3 3 0 0 1 3-3h15" />
          <path d="M7 22l-4-4 4-4" />
          <path d="M21 13v2a3 3 0 0 1-3 3H3" />
        </svg>
        <span>{{ formatMetric(component.metrics?.reposts) }}</span>
      </span>
      <span class="spc-metric" title="评论">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.9 8.9 0 0 1-3.9-.9L3 21l1.9-4.6A8.4 8.4 0 1 1 21 11.5z" />
        </svg>
        <span>{{ formatMetric(component.metrics?.comments) }}</span>
      </span>
      <span class="spc-metric" title="点赞">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6z" />
        </svg>
        <span>{{ formatMetric(component.metrics?.likes) }}</span>
      </span>
      <span v-if="component.metrics?.views" class="spc-metric" title="浏览">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>{{ formatMetric(component.metrics?.views) }}</span>
      </span>
    </div>

    <div v-if="component.footerNote" class="spc-footer">
      {{ component.footerNote }}
    </div>
  </div>
</template>

<style scoped>
.social-post-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 14px 16px;
  overflow: hidden;
  color: var(--spc-text);
  background-color: var(--spc-bg);
  border: 1px solid var(--spc-border);
  border-radius: var(--article-radius, 12px);
  box-shadow: var(--article-card-shadow, none);
  box-sizing: border-box;
  user-select: none;
}

.spc-header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.spc-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  overflow: hidden;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  background-color: var(--spc-accent);
  border-radius: 50%;
}

.spc-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.spc-author {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.spc-author-line {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.spc-author-name {
  overflow: hidden;
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.spc-verified {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  background-color: var(--spc-accent);
  border-radius: 50%;
}

.spc-platform {
  flex-shrink: 0;
  padding: 1px 6px;
  color: var(--spc-accent);
  font-size: 10px;
  line-height: 15px;
  background-color: rgba(29, 155, 240, 0.12);
  border-radius: 4px;
}

.spc-author-sub {
  overflow: hidden;
  color: var(--spc-muted);
  font-size: 11px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.spc-content {
  color: var(--spc-text);
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.spc-content.is-quote {
  padding-left: 12px;
  font-size: 16px;
  line-height: 1.7;
  border-left: 3px solid var(--spc-accent);
}

.spc-video-cover {
  position: relative;
  overflow: hidden;
  border-radius: 10px;
  aspect-ratio: 16 / 9;
  background-color: #000000;
}

.spc-video-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.spc-play {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  border-top: 14px solid transparent;
  border-bottom: 14px solid transparent;
  border-left: 22px solid rgba(255, 255, 255, 0.92);
  transform: translate(-40%, -50%);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
}

.spc-images {
  display: grid;
  gap: 4px;
  overflow: hidden;
  border-radius: 10px;
}

.spc-images.is-single {
  grid-template-columns: minmax(0, 1fr);
}

.spc-images.is-two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.spc-images.is-three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.spc-image-cell {
  overflow: hidden;
  background-color: var(--spc-border);
  aspect-ratio: 16 / 10;
}

.spc-images.is-single .spc-image-cell {
  aspect-ratio: 16 / 9;
}

.spc-image-cell img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.spc-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding-top: 8px;
  color: var(--spc-muted);
  font-size: 12px;
  border-top: 1px solid var(--spc-border);
}

.spc-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  line-height: 1.4;
}

.spc-metric svg {
  flex-shrink: 0;
}

.spc-footer {
  padding-top: 6px;
  color: var(--spc-muted);
  font-size: 11px;
  line-height: 1.5;
  border-top: 1px dashed var(--spc-border);
}
</style>
