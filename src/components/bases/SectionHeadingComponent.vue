<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { SectionHeadingProps } from '../../types/article';

const props = defineProps<{
  component: SectionHeadingProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;

const accentColor = computed(
  () => props.component.accentColor?.trim() || 'var(--article-accent, #2f6bff)',
);

const headingTag = computed(() => (props.component.level === 3 ? 'h3' : 'h2'));

function measure(): void {
  const el = rootRef.value;
  if (!el) return;
  const height = Math.ceil(el.getBoundingClientRect().height);
  if (height > 0 && Math.abs(height - lastHeight) >= 1) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  measure();
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(rootRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <section
    :id="component.anchorId"
    ref="rootRef"
    class="section-heading"
    :class="{ 'is-level-3': component.level === 3 }"
  >
    <div class="sh-body">
      <div class="sh-meta-row">
        <span
          v-if="component.index"
          class="sh-index"
          :style="{ color: accentColor, borderColor: accentColor }"
        >
          {{ component.index }}
        </span>
        <span v-if="component.englishLabel" class="sh-eyebrow" :style="{ color: accentColor }">
          {{ component.englishLabel }}
        </span>
      </div>
      <component :is="headingTag" class="sh-title" :style="{ fontSize: component.level === 3 ? '20px' : '27px' }">
        {{ component.title }}
      </component>
      <p
        v-if="component.intro"
        class="sh-intro"
        :style="{ color: 'var(--article-muted, #6b7280)' }"
      >
        {{ component.intro }}
      </p>
    </div>
    <div
      v-if="component.divider !== false"
      class="sh-divider"
      :style="{ backgroundColor: accentColor }"
    />
  </section>
</template>

<style scoped>
.section-heading {
  scroll-margin-top: 80px;
  box-sizing: border-box;
  width: 100%;
  padding: 6px 0 16px;
}

.sh-meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sh-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 24px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
  border: 1px solid;
  border-radius: 6px;
}

.sh-eyebrow {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 2.5px;
  text-transform: uppercase;
}

.sh-title {
  margin: 8px 0 0 !important;
  font-family: 'Microsoft YaHei', sans-serif;
  font-weight: 800;
  line-height: 1.3 !important;
  letter-spacing: 0.5px;
  color: var(--article-ink, #101b2c) !important;
}

.sh-intro {
  margin: 10px 0 0 !important;
  font-size: 14px;
  line-height: 1.8;
  max-width: 880px;
}

.sh-divider {
  height: 2px;
  margin-top: 16px;
  opacity: 0.85;
  border-radius: 1px;
}
</style>
