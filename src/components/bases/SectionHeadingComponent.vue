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
      <component :is="headingTag" class="sh-title">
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
  font-family: var(--article-font-heading, 'Microsoft YaHei', 'PingFang SC', sans-serif);
  font-weight: var(--article-heading-weight, 800);
  font-size: var(--article-font-size-h2, 27px);
  line-height: 1.3 !important;
  letter-spacing: 0.5px;
  color: var(--article-ink, #101b2c) !important;
}

.section-heading.is-level-3 .sh-title {
  font-size: var(--article-font-size-h3, 20px);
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

<style>
/*
 * 章节标题装饰由根容器主题令牌 headingDecor 决定：
 * ComponentRenderer 在容器外壳输出 data-theme-decor，以下规则按装饰类型覆盖默认样式。
 */
.section-heading .sh-title::after {
  content: '';
  display: none;
}

[data-theme-decor='top-rule'] .section-heading {
  padding-top: 18px;
  border-top: 2px solid var(--article-ink, #1f2937);
}
[data-theme-decor='top-rule'] .section-heading .sh-divider {
  display: none;
}
[data-theme-decor='top-rule'] .section-heading .sh-index {
  min-width: 0;
  height: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  font-size: 13px;
  letter-spacing: 2px;
}

[data-theme-decor='left-bar'] .section-heading .sh-body {
  padding-left: 16px;
  border-left: 5px solid var(--article-accent, #2f6bff);
}
[data-theme-decor='left-bar'] .section-heading .sh-divider {
  display: none;
}

[data-theme-decor='underline'] .section-heading .sh-title::after {
  content: '';
  display: block;
  width: 48px;
  height: 3px;
  margin-top: 12px;
  background-color: var(--article-accent, #2f6bff);
}
[data-theme-decor='underline'] .section-heading .sh-divider {
  display: none;
}
[data-theme-decor='underline'] .section-heading .sh-index {
  min-width: 0;
  height: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  font-size: 13px;
  letter-spacing: 2px;
}

[data-theme-decor='double-rule'] .section-heading {
  padding: 12px 0;
  border-top: 3px solid var(--article-ink, #111);
  border-bottom: 1px solid var(--article-ink, #111);
}
[data-theme-decor='double-rule'] .section-heading .sh-divider {
  display: none;
}
[data-theme-decor='double-rule'] .section-heading .sh-index {
  min-width: 0;
  height: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  font-size: 13px;
  letter-spacing: 2px;
}

[data-theme-decor='plain'] .section-heading .sh-divider {
  display: none;
}
[data-theme-decor='plain'] .section-heading .sh-index {
  min-width: 0;
  height: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  font-size: 13px;
  letter-spacing: 0;
}
</style>
