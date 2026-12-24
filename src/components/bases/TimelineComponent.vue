<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { ComponentProps, TimelineProps, TimelineTrack } from '../../types/article';
import { groupTimelineNodesByTrack, normalizeTimelineTracks, sortTimelineNodes } from '../../utils/timeline';
import TimelineLane from './TimelineLane.vue';

const props = defineProps<{
  component: TimelineProps;
  readonly?: boolean;
  allComponents?: ComponentProps[];
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const contentWidth = ref(props.component.width || 800);
let resizeObserver: ResizeObserver | null = null;
let lastMeasuredHeight = 0;

/** 组件内排序状态（支持预览态点击切换正倒序，不回写文章内容）；多轨时全部泳道共享 */
const localSortOrder = ref<'asc' | 'desc'>(props.component.sortOrder ?? 'asc');
watch(
  () => props.component.sortOrder,
  (value) => {
    localSortOrder.value = value === 'desc' ? 'desc' : 'asc';
  },
);

function toggleSortOrder(): void {
  localSortOrder.value = localSortOrder.value === 'asc' ? 'desc' : 'asc';
}

const sortedNodes = computed(() =>
  sortTimelineNodes(props.component.nodes ?? [], localSortOrder.value),
);

const tracks = computed(() => normalizeTimelineTracks(props.component.tracks));

const lanes = computed(() => {
  if (tracks.value.length < 2) return [];
  return groupTimelineNodesByTrack(
    props.component.nodes ?? [],
    tracks.value,
    localSortOrder.value,
  );
});

const isMultiTrack = computed(() => lanes.value.length >= 2);

/** 内容宽 >=640 并列泳道；<640 或多轨时配置了横向方向，则纵向堆叠各泳道 */
const stackLanesVertically = computed(() =>
  contentWidth.value < 640 || props.component.orientation === 'horizontal',
);

const tracksGridStyle = computed<CSSProperties>(() => {
  if (stackLanesVertically.value) {
    return {
      display: 'flex',
      flexDirection: 'column',
      rowGap: '22px',
    };
  }
  return {
    display: 'grid',
    gridTemplateColumns: `repeat(${lanes.value.length}, minmax(0, 1fr))`,
    columnGap: '18px',
    rowGap: '18px',
  };
});

function resolveTrackColor(track: TimelineTrack): string {
  return track.color?.trim() || 'var(--article-accent, #2f6bff)';
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
  const measuredWidth = root.clientWidth || root.getBoundingClientRect().width;
  if (measuredWidth > 0 && Math.abs(measuredWidth - contentWidth.value) >= 1) {
    contentWidth.value = measuredWidth;
  }
  const height = Math.ceil(root.getBoundingClientRect().height);
  if (height > 0 && height !== lastMeasuredHeight) {
    lastMeasuredHeight = height;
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

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div ref="rootRef" class="timeline-root">
    <header
      v-if="component.headerTitle || component.headerSubtitle || component.showSortToggle"
      class="timeline-header"
    >
      <div class="timeline-header-text">
        <div v-if="component.headerTitle" class="timeline-header-title">{{ component.headerTitle }}</div>
        <div v-if="component.headerSubtitle" class="timeline-header-subtitle">{{ component.headerSubtitle }}</div>
      </div>
      <button
        v-if="component.showSortToggle"
        type="button"
        class="timeline-sort-btn"
        @mousedown.stop
        @click.stop="toggleSortOrder"
      >
        ⇅ {{ localSortOrder === 'asc' ? '时间正序' : '时间倒序' }}
      </button>
    </header>

    <TimelineLane
      v-if="!isMultiTrack"
      :nodes="sortedNodes"
      :component="component"
      :all-components="allComponents"
      :lane-mode="false"
    />

    <div
      v-else
      class="tl-tracks-grid"
      :class="{ 'is-stacked': stackLanesVertically }"
      :style="tracksGridStyle"
    >
      <div v-for="lane in lanes" :key="lane.track.id" class="tl-track-lane">
        <div class="tl-track-header">
          <span class="tl-track-dot" :style="{ backgroundColor: resolveTrackColor(lane.track) }"></span>
          <span class="tl-track-name">{{ lane.track.name || '未命名轨道' }}</span>
        </div>
        <TimelineLane
          :nodes="lane.nodes"
          :component="component"
          :all-components="allComponents"
          :lane-mode="true"
          :lane-track-color="resolveTrackColor(lane.track)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.timeline-root {
  width: 100%;
  box-sizing: border-box;
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.timeline-header-title {
  color: var(--article-ink, #1f2937);
  font-size: 22px;
  font-weight: 800;
  line-height: 1.3;
}

.timeline-header-subtitle {
  margin-top: 4px;
  color: var(--article-muted, #909399);
  font-size: 13px;
}

.timeline-sort-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  color: var(--article-accent, #409eff);
  font-size: 12px;
  cursor: pointer;
  background: rgba(64, 158, 255, 0.08);
  border: 1px solid var(--article-line, #d9ecff);
  border-radius: 14px;
}

.tl-track-lane {
  min-width: 0;
  box-sizing: border-box;
  padding: 12px 14px;
  background: transparent;
  border: 1px solid var(--article-line, #e5e7eb);
  border-radius: 10px;
}

.tl-track-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--article-line, #e5e7eb);
}

.tl-track-dot {
  flex-shrink: 0;
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.tl-track-name {
  min-width: 0;
  color: var(--article-ink, #1f2937);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
}
</style>
