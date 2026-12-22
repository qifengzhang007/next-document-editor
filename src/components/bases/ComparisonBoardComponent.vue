<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComparisonBoardProps, ComparisonRow, ComparisonSection } from '../../types/article';

const props = defineProps<{
  component: ComparisonBoardProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = 0;

const sections = computed<ComparisonSection[]>(() => props.component.sections ?? []);
const placement = computed(() => props.component.columnHeaderPlacement ?? 'top');

const leftHeaderStyle = computed<Record<string, string>>(() => ({
  backgroundColor: props.component.leftColor || '#1f1f1f',
  color: props.component.leftTextColor || '#ffffff',
}));

const rightHeaderStyle = computed<Record<string, string>>(() => ({
  backgroundColor: props.component.rightColor || '#009a6f',
  color: props.component.rightTextColor || '#ffffff',
}));

function getCellStyle(side: 'left' | 'right'): Record<string, string> {
  const isLeft = side === 'left';
  return {
    backgroundColor: isLeft
      ? props.component.leftBgColor || '#232323'
      : props.component.rightBgColor || '#009a6f',
    color: isLeft
      ? props.component.leftTextColor || '#ffffff'
      : props.component.rightTextColor || '#ffffff',
    borderRadius: `${Math.max(0, props.component.rowBorderRadius ?? 0)}px`,
  };
}

function getSectionRibbonStyle(section: ComparisonSection): Record<string, string> {
  return {
    backgroundColor: section.color || props.component.rightColor || '#009a6f',
    color: props.component.rightTextColor || '#ffffff',
  };
}

function getLogos(row: ComparisonRow, side: 'left' | 'right'): string[] {
  const logos = side === 'left' ? row.leftLogos : row.rightLogos;
  return (logos ?? []).map((logo) => logo.trim()).filter(Boolean);
}

/** 判断媒体标识是否为图片 URL（支持 http/https/data/blob/本地路径与常见图片后缀） */
function isLogoImage(logo: string): boolean {
  return (
    /^(https?:|data:image\/|blob:|\/|\.\/)/i.test(logo) ||
    /\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i.test(logo)
  );
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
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

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div ref="rootRef" class="comparison-board-component">
    <header class="cb-header">
      <h2 class="cb-title" :style="{ color: component.titleColor || undefined }">{{ component.title || '对照板' }}</h2>
      <p v-if="component.subtitle" class="cb-subtitle">
        {{ component.subtitle }}
      </p>
    </header>

    <!-- 左右列头（顶部模式或每个分区模式） -->
    <div v-if="placement !== 'afterFirstSection'" class="cb-columns" :class="{ 'is-each': placement === 'eachSection' }">
      <div class="cb-col-head" :style="leftHeaderStyle">
        <span class="cb-col-title">{{ component.leftTitle || '左侧主题' }}</span>
        <span v-if="component.leftDate" class="cb-col-date">/ {{ component.leftDate }}</span>
      </div>
      <div class="cb-col-head" :style="rightHeaderStyle">
        <span class="cb-col-title">{{ component.rightTitle || '右侧主题' }}</span>
        <span v-if="component.rightDate" class="cb-col-date">/ {{ component.rightDate }}</span>
      </div>
    </div>

    <div
      v-for="(section, sIndex) in sections"
      :key="section.id"
      class="cb-section"
    >
      <div class="cb-section-head">
        <span class="cb-section-ribbon" :style="getSectionRibbonStyle(section)">
          <span class="cb-section-ribbon-text">{{ section.title }}</span>
        </span>
      </div>

      <!-- 列头位于首个分区之后 -->
      <div v-if="placement === 'afterFirstSection' && sIndex === 0" class="cb-columns is-after-first">
        <div class="cb-col-head" :style="leftHeaderStyle">
          <span class="cb-col-title">{{ component.leftTitle || '左侧主题' }}</span>
          <span v-if="component.leftDate" class="cb-col-date">/ {{ component.leftDate }}</span>
        </div>
        <div class="cb-col-head" :style="rightHeaderStyle">
          <span class="cb-col-title">{{ component.rightTitle || '右侧主题' }}</span>
          <span v-if="component.rightDate" class="cb-col-date">/ {{ component.rightDate }}</span>
        </div>
      </div>

      <!-- 每个分区各自带列头 -->
      <div v-if="placement === 'eachSection' && sIndex > 0" class="cb-columns is-each">
        <div class="cb-col-head" :style="leftHeaderStyle">
          <span class="cb-col-title">{{ component.leftTitle || '左侧主题' }}</span>
          <span v-if="component.leftDate" class="cb-col-date">/ {{ component.leftDate }}</span>
        </div>
        <div class="cb-col-head" :style="rightHeaderStyle">
          <span class="cb-col-title">{{ component.rightTitle || '右侧主题' }}</span>
          <span v-if="component.rightDate" class="cb-col-date">/ {{ component.rightDate }}</span>
        </div>
      </div>

      <div
        v-for="row in section.rows"
        :key="row.id"
        class="cb-row"
      >
        <div class="cb-cell" :style="getCellStyle('left')">
          <div class="cb-cell-title">{{ row.leftTitle }}</div>
          <div v-if="row.leftSubtitle" class="cb-cell-subtitle">{{ row.leftSubtitle }}</div>
          <div v-if="getLogos(row, 'left').length > 0" class="cb-logos">
            <template v-for="(logo, index) in getLogos(row, 'left')" :key="index">
              <img v-if="isLogoImage(logo)" class="cb-logo-img" :src="logo" alt="" draggable="false" />
              <span v-else class="cb-logo">{{ logo }}</span>
            </template>
          </div>
        </div>

        <div class="cb-cell" :style="getCellStyle('right')">
          <div class="cb-cell-title">{{ row.rightTitle }}</div>
          <div v-if="row.rightSubtitle" class="cb-cell-subtitle">{{ row.rightSubtitle }}</div>
          <div v-if="getLogos(row, 'right').length > 0" class="cb-logos">
            <template v-for="(logo, index) in getLogos(row, 'right')" :key="index">
              <img v-if="isLogoImage(logo)" class="cb-logo-img" :src="logo" alt="" draggable="false" />
              <span v-else class="cb-logo">{{ logo }}</span>
            </template>
          </div>
        </div>
      </div>
    </div>

    <div v-if="sections.length === 0" class="cb-empty">
      请添加对照分区与对照内容
    </div>

    <footer
      v-if="component.footerName || component.footerNote"
      class="cb-footer"
    >
      <div v-if="component.footerName" class="cb-footer-name">{{ component.footerName }}</div>
      <div v-if="component.footerNote" class="cb-footer-note">{{ component.footerNote }}</div>
    </footer>
  </div>
</template>

<style scoped>
.comparison-board-component {
  width: 100%;
  height: auto;
  min-height: 60px;
  padding: 24px 28px;
  box-sizing: border-box;
  user-select: none;
}

.cb-header {
  margin-bottom: 16px;
  text-align: center;
}

.cb-title {
  margin: 0;
  color: #1f2328;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.35;
  letter-spacing: 1px;
  word-break: break-word;
}

.cb-subtitle {
  margin: 8px 0 0;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.6;
}

.cb-columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.cb-columns.is-after-first {
  margin-top: 4px;
}

.cb-col-head {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: inherit;
  box-sizing: border-box;
}

.cb-col-title {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 2px;
}

.cb-col-date {
  font-size: 11px;
  opacity: 0.82;
}

.cb-section {
  margin-bottom: 18px;
}

.cb-section:last-of-type {
  margin-bottom: 8px;
}

.cb-section-head {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}

.cb-section-ribbon {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 4px 30px;
  clip-path: polygon(
    0 50%,
    10px 0,
    calc(100% - 10px) 0,
    100% 50%,
    calc(100% - 10px) 100%,
    10px 100%
  );
}

.cb-section-ribbon-text {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  line-height: 1.5;
}

.cb-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}

.cb-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 72px;
  padding: 12px 14px;
  text-align: center;
  box-sizing: border-box;
}

.cb-cell-title {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 1px;
  word-break: break-word;
}

.cb-cell-subtitle {
  font-size: 12px;
  line-height: 1.5;
  opacity: 0.87;
  word-break: break-word;
}

.cb-logos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 7px;
}

.cb-logo {
  padding: 1px 7px;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.4px;
  white-space: nowrap;
  background-color: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.36);
  border-radius: 3px;
  box-sizing: border-box;
}

.cb-logo-img {
  display: block;
  max-width: 92px;
  height: 24px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.88);
  border-radius: 3px;
}

.cb-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  color: #909399;
  font-size: 13px;
  background-color: rgba(245, 247, 250, 0.85);
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
}

.cb-footer {
  margin-top: 8px;
  padding-top: 10px;
  text-align: center;
  border-top: 1px solid rgba(229, 231, 235, 0.7);
}

.cb-footer-name {
  color: #6b7280;
  font-size: 12px;
  line-height: 1.6;
}

.cb-footer-note {
  margin-top: 2px;
  color: #9ca3af;
  font-size: 11px;
  line-height: 1.6;
}
</style>
