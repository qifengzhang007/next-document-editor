<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ProfileCardProps } from '../../types/article';
import { withColorAlpha } from '../../utils/relationGraph';

const props = defineProps<{
  component: ProfileCardProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const cardWidth = ref(620);
const avatarFailed = ref(false);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;

const accentHex = computed(() => {
  const raw = (props.component.accentColor || '').trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw) ? raw : '';
});

/** 强调色优先组件配置，其次主题令牌 CSS 变量 */
const resolvedAccent = computed(
  () => accentHex.value || 'var(--article-accent, #2f6bff)',
);

const accentSoftBg = computed(() =>
  accentHex.value ? withColorAlpha(accentHex.value, 0.12) : 'rgba(127, 127, 127, 0.1)',
);

const accentSoftBorder = computed(() =>
  accentHex.value ? withColorAlpha(accentHex.value, 0.4) : resolvedAccent.value,
);

const avatarInitial = computed(() => {
  const name = (props.component.name || '').trim();
  if (!name) return '档';
  const ch = Array.from(name)[0];
  return ch.toUpperCase();
});

const showAvatarImage = computed(
  () => Boolean(props.component.avatar?.trim()) && !avatarFailed.value,
);

function handleAvatarError(): void {
  avatarFailed.value = true;
}

const effectiveLayout = computed(() => {
  if (props.component.layout === 'horizontal' && cardWidth.value < 560) {
    return 'vertical';
  }
  return props.component.layout;
});

const columnCount = computed(() => {
  const setting = props.component.fieldColumns ?? 'auto';
  if (setting === 2 || setting === 3) return setting;
  if (cardWidth.value >= 860) return 3;
  if (cardWidth.value >= 560) return 2;
  return 1;
});

function isImageIcon(icon?: string): boolean {
  if (!icon) return false;
  return /^(https?:|data:|blob:|\/)/i.test(icon);
}

const palette = computed(() => {
  if (props.component.theme === 'dark') {
    return {
      backgroundColor: '#151C28',
      borderColor: 'rgba(255,255,255,0.1)',
      titleColor: '#F9FAFB',
      textColor: '#E5E7EB',
      mutedColor: '#9CA3AF',
    };
  }
  if (props.component.theme === 'paper') {
    return {
      backgroundColor: props.component.backgroundColor !== 'transparent' ? props.component.backgroundColor : '#F7F4ED',
      borderColor: 'var(--article-line, #E6DFD2)',
      titleColor: 'var(--article-ink, #101B2C)',
      textColor: 'var(--article-ink, #1F2937)',
      mutedColor: 'var(--article-muted, #6B7280)',
    };
  }
  return {
    backgroundColor: props.component.backgroundColor !== 'transparent' ? props.component.backgroundColor : '#FFFFFF',
    borderColor: 'var(--article-line, #E5E7EB)',
    titleColor: 'var(--article-ink, #101B2C)',
    textColor: 'var(--article-ink, #1F2937)',
    mutedColor: 'var(--article-muted, #6B7280)',
  };
});

function measure(): void {
  const el = rootRef.value;
  if (!el) return;
  cardWidth.value = el.clientWidth || cardWidth.value;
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
  <div
    ref="rootRef"
    class="profile-card"
    :class="[`layout-${effectiveLayout}`, `theme-${component.theme}`]"
    :style="{
      backgroundColor: palette.backgroundColor,
      borderColor: palette.borderColor,
      color: palette.textColor,
    }"
  >
    <div class="pc-main">
      <div
        class="pc-avatar"
        :style="{
          backgroundColor: showAvatarImage ? accentSoftBg : resolvedAccent,
          color: '#FFFFFF',
        }"
      >
        <img
          v-if="showAvatarImage"
          :src="component.avatar"
          alt=""
          class="pc-avatar-img"
          @error="handleAvatarError"
        />
        <span v-else class="pc-avatar-initial">{{ avatarInitial }}</span>
      </div>

      <div class="pc-header-info">
        <div class="pc-name-row">
          <span class="pc-name" :style="{ color: palette.titleColor }">{{ component.name || '未命名主体' }}</span>
          <span v-if="component.latinName" class="pc-latin" :style="{ color: palette.mutedColor }">
            {{ component.latinName }}
          </span>
        </div>
        <div v-if="component.title" class="pc-title" :style="{ color: resolvedAccent }">
          {{ component.title }}
        </div>
        <p v-if="component.subtitle" class="pc-subtitle" :style="{ color: palette.mutedColor }">
          {{ component.subtitle }}
        </p>
        <div v-if="component.tags && component.tags.length > 0" class="pc-tags">
          <span
            v-for="(tag, index) in component.tags"
            :key="index"
            class="pc-tag"
            :style="{
              backgroundColor: accentSoftBg,
              borderColor: accentSoftBorder,
              color: resolvedAccent,
            }"
          >
            {{ tag }}
          </span>
        </div>
      </div>
    </div>

    <div
      v-if="component.fields && component.fields.length > 0"
      class="pc-fields"
      :style="{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }"
    >
      <div
        v-for="field in component.fields"
        :key="field.id"
        class="pc-field"
        :style="{ borderColor: palette.borderColor }"
      >
        <div class="pc-field-label" :style="{ color: palette.mutedColor }">
          <img
            v-if="isImageIcon(field.icon)"
            :src="field.icon"
            alt=""
            class="pc-field-icon"
          />
          <span v-else-if="field.icon" class="pc-field-symbol">{{ field.icon }}</span>
          <span>{{ field.label }}</span>
        </div>
        <div class="pc-field-value" :style="{ color: palette.textColor }">{{ field.value }}</div>
      </div>
    </div>

    <div
      v-if="component.sourceNote"
      class="pc-source-note"
      :style="{ color: palette.mutedColor, borderColor: palette.borderColor }"
    >
      {{ component.sourceNote }}
    </div>
  </div>
</template>

<style scoped>
.profile-card {
  box-sizing: border-box;
  border: 1px solid;
  border-radius: var(--article-radius, 14px);
  box-shadow: var(--article-card-shadow, none);
  overflow: hidden;
}

.pc-main {
  display: flex;
  gap: 20px;
  align-items: flex-start;
  padding: 22px 24px 14px;
}

.layout-vertical .pc-main {
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.layout-vertical .pc-tags,
.layout-vertical .pc-name-row {
  justify-content: center;
}

.layout-compact .pc-main {
  padding: 14px 18px 10px;
  gap: 14px;
}

.pc-avatar {
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.layout-compact .pc-avatar {
  width: 60px;
  height: 60px;
}

.pc-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pc-avatar-initial {
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
}

.layout-compact .pc-avatar-initial {
  font-size: 24px;
}

.pc-header-info {
  flex: 1;
  min-width: 0;
}

.pc-name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.pc-name {
  font-size: 24px;
  font-weight: 800;
  line-height: 1.3;
}

.layout-compact .pc-name {
  font-size: 19px;
}

.pc-latin {
  font-size: 13px;
  letter-spacing: 1px;
}

.pc-title {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 700;
}

.pc-subtitle {
  margin: 8px 0 0;
  font-size: 14px;
  line-height: 1.7;
}

.pc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.pc-tag {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  font-size: 12px;
  line-height: 1.5;
  border: 1px solid;
  border-radius: 999px;
}

.pc-fields {
  display: grid;
  gap: 12px 20px;
  padding: 6px 24px 18px;
}

.layout-compact .pc-fields {
  padding: 4px 18px 12px;
}

.pc-field {
  min-width: 0;
  padding-top: 10px;
  border-top: 1px dashed;
}

.pc-field-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  letter-spacing: 0.5px;
}

.pc-field-icon {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.pc-field-value {
  margin-top: 4px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.pc-source-note {
  padding: 10px 24px;
  font-size: 12px;
  line-height: 1.6;
  border-top: 1px solid;
}
</style>
