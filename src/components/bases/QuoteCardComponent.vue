<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { QuoteCardProps } from '../../types/article';

const props = defineProps<{
  component: QuoteCardProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const QUOTE_FONT_SIZES: Record<'sm' | 'md' | 'lg', number> = {
  sm: 16,
  md: 20,
  lg: 24,
};

const QUOTE_LINE_HEIGHTS: Record<'sm' | 'md' | 'lg', number> = {
  sm: 1.75,
  md: 1.7,
  lg: 1.6,
};

const rootRef = ref<HTMLElement | null>(null);
const cardWidth = ref(props.component.width || 640);
const avatarFailed = ref(false);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const theme = computed(() => props.component.theme || 'light');
const sizeKey = computed(() => props.component.size || 'md');
const accentColor = computed(
  () => props.component.accentColor?.trim() || 'var(--article-accent, #8a6a24)',
);
const isNarrow = computed(() => cardWidth.value < 380);

const quoteText = computed(() => props.component.quote || '');
const authorText = computed(() => (props.component.author || '').trim());
const roleText = computed(() => (props.component.role || '').trim());
const sourceText = computed(() => (props.component.source || '').trim());
const sourceUrl = computed(() => (props.component.sourceUrl || '').trim());

const palette = computed(() => {
  let backgroundColor = '#fff';
  let textColor = 'var(--article-ink, #1f2937)';
  let mutedColor = 'var(--article-muted, #6b7280)';
  let borderColor = 'var(--article-line, #e5e7eb)';
  let dividerColor = 'var(--article-line, #e5e7eb)';

  if (theme.value === 'dark') {
    backgroundColor = '#1d212b';
    textColor = '#f8fafc';
    mutedColor = 'rgba(248, 250, 252, 0.72)';
    borderColor = 'rgba(255, 255, 255, 0.1)';
    dividerColor = 'rgba(255, 255, 255, 0.12)';
  } else if (theme.value === 'paper') {
    backgroundColor = '#f7f4ed';
    textColor = 'var(--article-ink, #2a2520)';
  }

  const customBg = props.component.backgroundColor?.trim();
  if (customBg && customBg.toLowerCase() !== 'transparent') {
    backgroundColor = customBg;
  }

  return { backgroundColor, textColor, mutedColor, borderColor, dividerColor };
});

const rootStyle = computed<CSSProperties>(() => ({
  backgroundColor: palette.value.backgroundColor,
  borderColor: palette.value.borderColor,
  color: palette.value.textColor,
}));

const quoteFontSize = computed(() => {
  const baseSize = QUOTE_FONT_SIZES[sizeKey.value] ?? 20;
  const length = quoteText.value.trim().length;
  const reduction = length > 360 ? 4 : length > 220 ? 2 : 0;
  return Math.max(14, baseSize - reduction);
});

const quoteBodyStyle = computed<CSSProperties>(() => ({
  fontSize: `${quoteFontSize.value}px`,
  lineHeight: QUOTE_LINE_HEIGHTS[sizeKey.value] ?? 1.7,
  color: palette.value.textColor,
}));

const showAuthorBlock = computed(
  () => props.component.showAuthor !== false && Boolean(authorText.value || roleText.value),
);
const showSourceBlock = computed(
  () => props.component.showSource !== false && Boolean(sourceText.value),
);
const showFooter = computed(() => showAuthorBlock.value || showSourceBlock.value);

const avatarInitial = computed(() => {
  const first = Array.from(authorText.value)[0];
  return first ? first.toUpperCase() : '“';
});

const showAvatarImage = computed(
  () => Boolean(props.component.avatar?.trim()) && !avatarFailed.value,
);

function handleAvatarError(): void {
  avatarFailed.value = true;
}

function measure(): void {
  if (disposed) return;
  const el = rootRef.value;
  if (!el) return;

  const rect = el.getBoundingClientRect();
  const measuredWidth = rect.width || el.clientWidth;
  if (measuredWidth > 0 && Math.abs(measuredWidth - cardWidth.value) >= 1) {
    cardWidth.value = measuredWidth;
    void nextTick(measure);
    return;
  }

  const height = Math.round(rect.height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

function scheduleMeasure(): void {
  void nextTick(measure);
}

onMounted(() => {
  measure();
  void nextTick(measure);
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      measure();
    });
    resizeObserver.observe(rootRef.value);
  }
});

watch(() => props.component.avatar, () => {
  avatarFailed.value = false;
});

watch(() => props.component, scheduleMeasure, { deep: true });

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="quote-card"
    :class="[`theme-${theme}`, { 'is-narrow': isNarrow }]"
    :style="rootStyle"
  >
    <span class="qc-accent-bar" :style="{ backgroundColor: accentColor }" aria-hidden="true" />
    <span
      v-if="component.showQuoteMark !== false"
      class="qc-quote-mark"
      :style="{ color: accentColor }"
      aria-hidden="true"
    >“</span>

    <div class="qc-content">
      <div v-if="quoteText" class="qc-quote-text" :style="quoteBodyStyle">{{ quoteText }}</div>

      <div
        v-if="showFooter"
        class="qc-footer"
        :class="{ 'is-stacked': isNarrow }"
        :style="{ borderTopColor: palette.dividerColor }"
      >
        <div v-if="showAuthorBlock" class="qc-author-block">
          <div class="qc-avatar" :style="{ backgroundColor: accentColor }">
            <img
              v-if="showAvatarImage"
              :src="component.avatar"
              :alt="authorText || '作者头像'"
              class="qc-avatar-img"
              @error="handleAvatarError"
            />
            <span v-else class="qc-avatar-initial">{{ avatarInitial }}</span>
          </div>
          <div class="qc-author-info">
            <div v-if="authorText" class="qc-author-name" :style="{ color: palette.textColor }">
              {{ authorText }}
            </div>
            <div v-if="roleText" class="qc-author-role" :style="{ color: palette.mutedColor }">
              {{ roleText }}
            </div>
          </div>
        </div>

        <div v-if="showSourceBlock" class="qc-source-block" :style="{ color: palette.mutedColor }">
          <a
            v-if="sourceUrl"
            :href="sourceUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="qc-source-link quote-no-drag rich-text-no-drag"
            :style="{ color: accentColor }"
            @click.stop
            @mousedown.stop
          ><span class="qc-source-label">{{ sourceText }}</span><span class="qc-external-symbol" aria-hidden="true">↗</span></a>
          <span v-else class="qc-source-plain">{{ sourceText }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quote-card {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  border: 1px solid;
  border-radius: var(--article-radius, 14px);
  box-shadow: var(--article-card-shadow, none);
}

.qc-accent-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 2;
  width: 4px;
  pointer-events: none;
}

.qc-quote-mark {
  position: absolute;
  top: 2px;
  right: 18px;
  z-index: 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 104px;
  line-height: 1;
  opacity: 0.2;
  pointer-events: none;
  user-select: none;
}

.quote-card.is-narrow .qc-quote-mark {
  top: 0;
  right: 12px;
  font-size: 76px;
}

.qc-content {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  padding: 26px 26px 24px 28px;
}

.quote-card.is-narrow .qc-content {
  padding: 20px 18px 20px 22px;
}

.qc-quote-text {
  margin: 0;
  max-width: 100%;
  font-family: inherit;
  font-weight: 500;
  letter-spacing: 0.3px;
  white-space: pre-line;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.qc-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  min-width: 0;
  max-width: 100%;
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid;
}

.qc-footer.is-stacked {
  flex-direction: column;
  align-items: flex-start;
}

.qc-author-block {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
}

.qc-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  color: #ffffff;
  border-radius: 50%;
}

.qc-avatar-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.qc-avatar-initial {
  font-size: 17px;
  font-weight: 700;
  line-height: 1;
}

.qc-author-info {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.qc-author-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.qc-author-role {
  font-size: 12px;
  font-weight: 400;
  line-height: 1.5;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.qc-source-block {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
  font-size: 12px;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.qc-source-link {
  display: inline;
  font-size: 12px;
  line-height: 1.6;
  text-decoration: none;
  cursor: pointer;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.qc-source-link:hover,
.qc-source-link:focus-visible {
  text-decoration: underline;
}

.qc-external-symbol {
  display: inline-block;
  margin-left: 4px;
  font-size: 11px;
  line-height: 1;
  white-space: nowrap;
}
</style>
