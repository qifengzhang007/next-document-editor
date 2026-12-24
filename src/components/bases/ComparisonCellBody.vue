<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue';
import type { ChartProps, ComparisonCellData } from '../../types/article';
import { isComparisonCellEmbeddableType } from '../../types/article';

const ChartComponent = defineAsyncComponent(() => import('./ChartComponent.vue'));

const props = defineProps<{
  cell: ComparisonCellData;
  selectedId?: string;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
}>();

const richWrapRef = ref<HTMLElement | null>(null);

const hasRichText = computed(() => Boolean(props.cell.richText?.trim()));
const richHtml = computed(() => props.cell.richText ?? '');
const logos = computed(() =>
  (props.cell.logos ?? []).map((logo) => logo.trim()).filter(Boolean),
);
const validEmbeds = computed(() =>
  (props.cell.embeds ?? []).filter((embed) => isComparisonCellEmbeddableType(embed?.type)),
);

/** 确保链接带安全 rel/target（外链新窗口，#hash 内链留给捕获委托跨页跳转） */
function normalizeLinksInDom(): void {
  const root = richWrapRef.value;
  if (!root) return;
  root.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => {
    const href = a.getAttribute('href') ?? '';
    if (!href) return;
    if (!href.startsWith('#')) {
      a.setAttribute('target', '_blank');
    }
    a.setAttribute('rel', 'noopener noreferrer');
  });
}

watch(richHtml, () => {
  nextTick(() => normalizeLinksInDom());
});

onMounted(() => {
  normalizeLinksInDom();
});

function isLogoImage(logo: string): boolean {
  return (
    /^(https?:|data:image\/|blob:|\/|\.\/)/i.test(logo) ||
    /\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i.test(logo)
  );
}

function getEmbedHeight(embed: ChartProps): number {
  const raw = typeof embed.height === 'number' ? embed.height : 0;
  return Math.max(160, raw > 0 ? raw : 240);
}

function handleEmbedClick(id: string): void {
  if (props.readonly) return;
  emit('select', id);
}
</script>

<template>
  <div class="cb-cell-body">
    <div
      v-if="hasRichText"
      ref="richWrapRef"
      class="cb-cell-rich"
      @mousedown.stop
      @click.stop
      v-html="richHtml"
    ></div>
    <template v-else>
      <div class="cb-cell-title">{{ cell.title }}</div>
      <div v-if="cell.subtitle" class="cb-cell-subtitle">{{ cell.subtitle }}</div>
    </template>

    <div v-if="logos.length > 0" class="cb-logos">
      <template v-for="(logo, index) in logos" :key="index">
        <img v-if="isLogoImage(logo)" class="cb-logo-img" :src="logo" alt="" draggable="false" />
        <span v-else class="cb-logo">{{ logo }}</span>
      </template>
    </div>

    <div v-if="validEmbeds.length > 0" class="cb-cell-embeds">
      <div
        v-for="embed in validEmbeds"
        :key="embed.id"
        class="cb-cell-embed-item rich-text-no-drag"
        :class="{
          'is-selectable': !readonly,
          'is-selected': !readonly && selectedId === embed.id,
        }"
        :style="{ height: `${getEmbedHeight(embed as ChartProps)}px` }"
        @mousedown.stop
        @click.stop="handleEmbedClick(embed.id)"
      >
        <ChartComponent
          :component="embed as ChartProps"
          :readonly="true"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.cb-cell-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  min-width: 0;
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

.cb-cell-rich {
  width: 100%;
  font-size: 13px;
  line-height: 1.55;
  color: inherit;
  text-align: left;
  word-break: break-word;
  user-select: text;
}

.cb-cell-rich :deep(p) {
  margin: 0 0 4px;
}

.cb-cell-rich :deep(p:last-child) {
  margin-bottom: 0;
}

.cb-cell-rich :deep(ul),
.cb-cell-rich :deep(ol) {
  margin: 4px 0;
  padding-left: 18px;
}

.cb-cell-rich :deep(li) {
  margin: 2px 0;
}

.cb-cell-rich :deep(a) {
  color: var(--article-accent, #2f6bff);
  text-decoration: underline;
}

.cb-logos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 4px;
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

.cb-cell-embeds {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 4px;
}

.cb-cell-embed-item {
  position: relative;
  width: 100%;
  padding: 4px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(229, 231, 235, 0.9);
  border-radius: 6px;
  box-sizing: border-box;
  overflow: hidden;
}

.cb-cell-embed-item.is-selectable {
  cursor: pointer;
}

.cb-cell-embed-item.is-selectable:hover {
  border-color: rgba(47, 107, 255, 0.45);
}

.cb-cell-embed-item.is-selected {
  border-color: var(--article-accent, #2f6bff);
  box-shadow: 0 0 0 2px rgba(47, 107, 255, 0.2);
}

.cb-cell-embed-item :deep(.chart-component) {
  min-height: 0;
  height: 100%;
}

.cb-cell-embed-item :deep(.chart-canvas) {
  min-height: 0;
}
</style>
