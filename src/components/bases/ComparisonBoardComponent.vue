<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type {
  ComparisonBoardProps,
  ComparisonCellData,
  ComparisonColumn,
  ComparisonRow,
  ComparisonSection,
} from '../../types/article';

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

const contentWidth = ref(props.component.width || 760);

const sections = computed<ComparisonSection[]>(() => props.component.sections ?? []);
const columns = computed<ComparisonColumn[]>(() => props.component.columns ?? []);
const placement = computed(() => props.component.columnHeaderPlacement ?? 'top');
const mobileLayout = computed(() => props.component.mobileLayout ?? 'stack');

const isStacked = computed(() => contentWidth.value < 640 && mobileLayout.value !== 'scroll');
const isScroll = computed(() => contentWidth.value < 640 && mobileLayout.value === 'scroll');

const accentColor = computed(
  () => props.component.accentColor?.trim() || 'var(--article-accent, #2f6bff)',
);

const borderRadius = computed(() => Math.max(0, props.component.rowBorderRadius ?? 0));

const gridStyle = computed<Record<string, string>>(() => ({
  gridTemplateColumns:
    columns.value
      .map((col) => {
        const weight = typeof col.width === 'number' && col.width > 0 ? col.width : 1;
        return `minmax(0, ${Math.max(0.2, weight)}fr)`;
      })
      .join(' ') || 'minmax(0, 1fr)',
}));

const scrollInnerStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  if (isScroll.value) {
    style.minWidth = `${Math.max(240, 160 * Math.max(1, columns.value.length))}px`;
  }
  return style;
});

function getColumnColor(col: ComparisonColumn): string {
  return col.color?.trim() || accentColor.value;
}

function getColumnHeaderTextColor(bgColor: string): string {
  const hex = bgColor.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance > 0.62 ? '#1f2937' : '#ffffff';
  }
  return '#ffffff';
}

function getColumnHeaderStyle(col: ComparisonColumn): Record<string, string> {
  const bg = getColumnColor(col);
  return {
    backgroundColor: bg,
    color: getColumnHeaderTextColor(bg),
    borderRadius: `${borderRadius.value}px`,
  };
}

function getCellContentStyle(col: ComparisonColumn): Record<string, string> {
  return {
    backgroundColor: col.bgColor?.trim() || '#f8fafc',
    color: col.textColor?.trim() || 'var(--article-ink, #1f2937)',
  };
}

function isHighlighted(row: ComparisonRow, col: ComparisonColumn): boolean {
  const target = row.highlightColumnId?.trim();
  if (!target) return false;
  return target === 'all' || target === col.id;
}

function getCellStyle(row: ComparisonRow, col: ComparisonColumn): Record<string, string> {
  return {
    ...getCellContentStyle(col),
    borderRadius: `${borderRadius.value}px`,
    ...(isHighlighted(row, col)
      ? { boxShadow: `0 0 0 2px ${getColumnColor(col)}` }
      : {}),
  };
}

function getStackItemStyle(row: ComparisonRow, col: ComparisonColumn): Record<string, string> {
  return {
    borderRadius: `${borderRadius.value}px`,
    ...(isHighlighted(row, col)
      ? { boxShadow: `0 0 0 2px ${getColumnColor(col)}` }
      : {}),
  };
}

function getSectionRibbonStyle(section: ComparisonSection): Record<string, string> {
  return {
    backgroundColor:
      section.color?.trim() || props.component.accentColor?.trim() || 'var(--article-accent, #2f6bff)',
    color: '#ffffff',
  };
}

function getCell(row: ComparisonRow, colId: string): ComparisonCellData {
  return row.cells?.[colId] ?? { title: '' };
}

function getLogos(row: ComparisonRow, colId: string): string[] {
  const logos = getCell(row, colId).logos;
  return (logos ?? []).map((logo) => logo.trim()).filter(Boolean);
}

/** 判断媒体标识是否为图片 URL（支持 http/https/data/blob/本地路径与常见图片后缀） */
function isLogoImage(logo: string): boolean {
  return (
    /^(https?:|data:image\/|blob:|\/|\.\/)/i.test(logo) ||
    /\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i.test(logo)
  );
}

function measureContentWidth(): void {
  const root = rootRef.value;
  if (!root) return;
  const style = window.getComputedStyle(root);
  const horizontalPadding =
    (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  const width = root.clientWidth - horizontalPadding;
  if (width > 0 && Math.abs(width - contentWidth.value) > 0.5) {
    contentWidth.value = width;
  }
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
  const height = root.getBoundingClientRect().height;
  if (height > 0 && Math.abs(height - lastHeight) > 0.5) {
    lastHeight = height;
    emit('autoHeight', Math.ceil(height));
  }
}

function handleResize(): void {
  measureContentWidth();
  measureHeight();
}

onMounted(() => {
  handleResize();
  if (rootRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => handleResize());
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
      <div class="cb-title-accent" :style="{ backgroundColor: accentColor }" />
    </header>

    <div class="cb-body-scroll" :class="{ 'is-scroll': isScroll }">
      <div class="cb-body-inner" :style="scrollInnerStyle">
        <!-- 顶部列头（top 或 eachSection 首分区前渲染一次） -->
        <div
          v-if="!isStacked && columns.length > 0 && placement !== 'afterFirstSection'"
          class="cb-columns"
          :class="{ 'is-each': placement === 'eachSection' }"
          :style="gridStyle"
        >
          <div
            v-for="col in columns"
            :key="col.id"
            class="cb-col-head"
            :style="getColumnHeaderStyle(col)"
          >
            <span class="cb-col-title">{{ col.title }}</span>
            <span v-if="col.date" class="cb-col-date">{{ col.date }}</span>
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
          <div
            v-if="!isStacked && columns.length > 0 && placement === 'afterFirstSection' && sIndex === 0"
            class="cb-columns is-after-first"
            :style="gridStyle"
          >
            <div
              v-for="col in columns"
              :key="col.id"
              class="cb-col-head"
              :style="getColumnHeaderStyle(col)"
            >
              <span class="cb-col-title">{{ col.title }}</span>
              <span v-if="col.date" class="cb-col-date">{{ col.date }}</span>
            </div>
          </div>

          <!-- 每个分区各自带列头 -->
          <div
            v-if="!isStacked && columns.length > 0 && placement === 'eachSection' && sIndex > 0"
            class="cb-columns is-each"
            :style="gridStyle"
          >
            <div
              v-for="col in columns"
              :key="col.id"
              class="cb-col-head"
              :style="getColumnHeaderStyle(col)"
            >
              <span class="cb-col-title">{{ col.title }}</span>
              <span v-if="col.date" class="cb-col-date">{{ col.date }}</span>
            </div>
          </div>

          <template v-for="row in section.rows" :key="row.id">
            <!-- 窄屏纵向堆叠卡片 -->
            <div v-if="isStacked" class="cb-stack-card">
              <div
                v-for="col in columns"
                :key="col.id"
                class="cb-stack-item"
                :style="getStackItemStyle(row, col)"
              >
                <div class="cb-stack-label">
                  <span
                    class="cb-stack-dot"
                    :style="{ backgroundColor: getColumnColor(col) }"
                  />
                  <span class="cb-stack-label-text">{{ col.title }}</span>
                </div>
                <div class="cb-cell cb-cell-stacked" :style="getCellContentStyle(col)">
                  <div class="cb-cell-title">{{ getCell(row, col.id).title }}</div>
                  <div v-if="getCell(row, col.id).subtitle" class="cb-cell-subtitle">
                    {{ getCell(row, col.id).subtitle }}
                  </div>
                  <div v-if="getLogos(row, col.id).length > 0" class="cb-logos">
                    <template v-for="(logo, index) in getLogos(row, col.id)" :key="index">
                      <img v-if="isLogoImage(logo)" class="cb-logo-img" :src="logo" alt="" draggable="false" />
                      <span v-else class="cb-logo">{{ logo }}</span>
                    </template>
                  </div>
                </div>
              </div>
              <div v-if="row.source?.trim()" class="cb-row-source cb-stack-source">
                来源：{{ row.source }}
              </div>
            </div>

            <!-- 常规多列对照行 -->
            <div v-else class="cb-row" :style="gridStyle">
              <div
                v-for="col in columns"
                :key="col.id"
                class="cb-cell"
                :style="getCellStyle(row, col)"
              >
                <div class="cb-cell-title">{{ getCell(row, col.id).title }}</div>
                <div v-if="getCell(row, col.id).subtitle" class="cb-cell-subtitle">
                  {{ getCell(row, col.id).subtitle }}
                </div>
                <div v-if="getLogos(row, col.id).length > 0" class="cb-logos">
                  <template v-for="(logo, index) in getLogos(row, col.id)" :key="index">
                    <img v-if="isLogoImage(logo)" class="cb-logo-img" :src="logo" alt="" draggable="false" />
                    <span v-else class="cb-logo">{{ logo }}</span>
                  </template>
                </div>
              </div>
              <div v-if="row.source?.trim()" class="cb-row-source">
                来源：{{ row.source }}
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <div v-if="columns.length === 0" class="cb-empty">
      请添加对照列（支持 2–4 列）与对照内容
    </div>
    <div v-else-if="sections.length === 0" class="cb-empty">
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
  color: var(--article-muted, #6b7280);
  font-size: 13px;
  line-height: 1.6;
}

.cb-title-accent {
  width: 40px;
  height: 3px;
  margin: 10px auto 0;
  border-radius: 2px;
}

.cb-body-scroll {
  width: 100%;
}

.cb-body-scroll.is-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 4px;
  box-sizing: border-box;
}

.cb-body-inner {
  width: 100%;
  box-sizing: border-box;
}

.cb-columns {
  display: grid;
  gap: 8px;
  margin-bottom: 14px;
}

.cb-columns.is-after-first {
  margin-top: 4px;
}

.cb-col-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  padding: 8px 12px;
  text-align: center;
  box-sizing: border-box;
}

.cb-col-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 1px;
  word-break: break-word;
}

.cb-col-date {
  font-size: 12px;
  line-height: 1.35;
  opacity: 0.85;
  word-break: break-word;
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
  gap: 8px;
  margin-bottom: 10px;
  align-items: stretch;
}

.cb-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 72px;
  padding: 12px 14px;
  text-align: center;
  box-sizing: border-box;
}

.cb-cell-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: inherit;
  word-break: break-word;
}

.cb-cell-subtitle {
  font-size: 12px;
  line-height: 1.5;
  color: var(--article-muted, #6b7280);
  word-break: break-word;
}

.cb-row-source {
  grid-column: 1 / -1;
  margin-top: -3px;
  padding: 0 2px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--article-muted, #6b7280);
  text-align: left;
  word-break: break-word;
}

.cb-stack-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
  padding: 10px;
  background-color: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-sizing: border-box;
}

.cb-stack-item {
  overflow: hidden;
  background-color: #f8fafc;
  border: 1px solid #eef0f3;
  box-sizing: border-box;
}

.cb-stack-label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  color: #374151;
  background-color: #f3f4f6;
}

.cb-stack-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.cb-stack-label-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cb-cell-stacked {
  min-height: 0;
  padding: 10px 12px;
  border-radius: 0;
}

.cb-stack-source {
  margin-top: 0;
  padding: 0 2px 2px;
}

.cb-logos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 6px;
}

.cb-logo {
  padding: 1px 7px;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.4px;
  white-space: nowrap;
  color: inherit;
  background-color: rgba(128, 128, 128, 0.12);
  border: 1px solid rgba(128, 128, 128, 0.26);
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
