<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { ElMessageBox } from 'element-plus';
import { PagePaperPreset } from '../../types/article';
import type {
  ArticlePage,
  ArticlePageChrome,
  PageOrientation,
} from '../../types/article';
import {
  COVER_DEFAULT_HEIGHT,
  COVER_DEFAULT_WIDTH,
  COVER_PAPER_LIMITS,
  DEFAULT_PAPER_LIMITS,
  PAGE_PAPER_PRESETS,
  PAGE_PAPER_PRESET_OPTIONS,
  resolvePaperDimensions,
} from '../../utils/articlePages';
import {
  clonePageChrome,
  estimatePageOverflowCount,
  getPageRootContainer,
  supportsLandscapeOrientation,
} from '../../utils/editorPagination';
import type { PageSettingsApplyPayload } from '../../utils/editorPagination';

const props = defineProps<{
  modelValue: boolean;
  page: ArticlePage | null;
  totalPages: number;
  chrome?: ArticlePageChrome;
  isCover?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  apply: [payload: PageSettingsApplyPayload];
}>();

interface LocalDraft {
  title: string;
  paperPreset: PagePaperPreset;
  orientation: PageOrientation;
  width: number;
  minHeight: number;
  applyToAllPaper: boolean;
  applyThemeToAll: boolean;
  showHeader: boolean;
  headerText: string;
  showFooter: boolean;
  showPageNumber: boolean;
}

const draft = reactive<LocalDraft>({
  title: '',
  paperPreset: PagePaperPreset.A4,
  orientation: 'portrait',
  width: PAGE_PAPER_PRESETS.custom.width,
  minHeight: PAGE_PAPER_PRESETS.custom.height,
  applyToAllPaper: false,
  applyThemeToAll: false,
  showHeader: false,
  headerText: '',
  showFooter: true,
  showPageNumber: true,
});

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const canChangeOrientation = computed(() => supportsLandscapeOrientation(draft.paperPreset));
const isCustomPaper = computed(() => draft.paperPreset === PagePaperPreset.Custom);
const paperLimits = computed(() =>
  props.isCover ? COVER_PAPER_LIMITS : DEFAULT_PAPER_LIMITS,
);

const candidateDims = computed(() =>
  resolvePaperDimensions(
    draft.paperPreset,
    draft.orientation,
    {
      width: draft.width,
      minHeight: draft.minHeight,
    },
    paperLimits.value,
  ),
);

const estimatedOverflowCount = computed(() =>
  estimatePageOverflowCount(props.page, candidateDims.value.width, candidateDims.value.minHeight),
);

const currentLayoutModeText = computed(() => {
  const root = getPageRootContainer(props.page);
  const mode = root?.layoutMode ?? props.page?.containerConfig?.layoutMode ?? 'flow';
  return mode === 'flow' ? '流式（flow，应用后保留原布局模式）' : '绝对定位（absolute，应用后保留原布局模式）';
});

function resetDraft(): void {
  const page = props.page;
  const paperPreset = page?.paperPreset ?? PagePaperPreset.A4;
  const orientation = page?.orientation ?? 'portrait';
  const root = getPageRootContainer(page);
  const fallbackDims = resolvePaperDimensions(
    paperPreset,
    orientation,
    {
      width: root?.width ?? page?.containerConfig?.width,
      minHeight: root?.minHeight ?? page?.containerConfig?.minHeight,
    },
    props.isCover ? COVER_PAPER_LIMITS : DEFAULT_PAPER_LIMITS,
  );
  draft.title = page?.title ?? '';
  draft.paperPreset = paperPreset;
  draft.orientation = orientation;
  draft.width = fallbackDims.width;
  draft.minHeight = fallbackDims.minHeight;
  draft.applyToAllPaper = false;
  draft.applyThemeToAll = false;

  const chrome = clonePageChrome(props.chrome);
  draft.showHeader = chrome.showHeader;
  draft.headerText = chrome.headerText;
  draft.showFooter = chrome.showFooter;
  draft.showPageNumber = chrome.showPageNumber;
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetDraft();
  },
  { immediate: true },
);

/** 用户切换纸张预设时套用预设默认尺寸；自定义纸张使用自定义默认宽高 */
function handlePaperPresetChange(preset: PagePaperPreset): void {
  const customSize =
    preset === PagePaperPreset.Custom && props.isCover
      ? { width: COVER_DEFAULT_WIDTH, minHeight: COVER_DEFAULT_HEIGHT }
      : undefined;
  const dims = resolvePaperDimensions(
    preset,
    draft.orientation,
    customSize,
    props.isCover ? COVER_PAPER_LIMITS : DEFAULT_PAPER_LIMITS,
  );
  draft.width = dims.width;
  draft.minHeight = dims.minHeight;
}

watch(
  () => draft.orientation,
  (orientation) => {
    if (draft.paperPreset === PagePaperPreset.Custom) return;
    const dims = resolvePaperDimensions(draft.paperPreset, orientation);
    draft.width = dims.width;
    draft.minHeight = dims.minHeight;
  },
);

async function handleConfirm(): Promise<void> {
  if (estimatedOverflowCount.value > 0) {
    try {
      await ElMessageBox.confirm(
        `预计有 ${estimatedOverflowCount.value} 个组件超出新纸张边界，仍要应用吗？`,
        '纸张边界越界预估',
        {
          confirmButtonText: '仍要应用',
          cancelButtonText: '取消',
          type: 'warning',
        },
      );
    } catch {
      return;
    }
  }

  emit('apply', {
    title: draft.title.trim(),
    paperPreset: draft.paperPreset,
    orientation: draft.orientation,
    width: candidateDims.value.width,
    minHeight: candidateDims.value.minHeight,
    applyToAllPaper: props.isCover ? false : draft.applyToAllPaper,
    applyThemeToAll: props.isCover ? false : draft.applyThemeToAll,
    chrome: {
      showHeader: draft.showHeader,
      headerText: draft.headerText,
      showFooter: draft.showFooter,
      showPageNumber: draft.showPageNumber,
    },
  });
  emit('update:modelValue', false);
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="isCover ? '封面图设置' : '页面设置'"
    width="520px"
    append-to-body
    class="page-settings-dialog"
  >
    <el-form label-width="118px" label-position="left" size="default" class="page-settings-form">
      <el-form-item :label="isCover ? '封面名称' : '页标题'">
        <el-input
          v-model="draft.title"
          placeholder="留空显示为「未命名页面」"
          maxlength="80"
          clearable
        />
      </el-form-item>

      <el-form-item label="纸张预设">
        <el-select
          v-model="draft.paperPreset"
          style="width: 100%"
          @change="handlePaperPresetChange"
        >
          <el-option
            v-for="option in PAGE_PAPER_PRESET_OPTIONS"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="方向">
        <div class="field-column">
          <el-radio-group v-model="draft.orientation" :disabled="!canChangeOrientation">
            <el-radio value="portrait">纵向</el-radio>
            <el-radio value="landscape">横向</el-radio>
          </el-radio-group>
          <div v-if="!canChangeOrientation" class="field-tip">
            {{ isCover ? '自定义封面可直接调整下方宽高比例（默认 320×540 竖屏）' : '仅 A4 / Letter 支持切换纵向 / 横向' }}
          </div>
        </div>
      </el-form-item>

      <el-form-item label="自定义宽度">
        <div class="field-column">
          <el-input-number
            v-model="draft.width"
            :min="isCover ? COVER_PAPER_LIMITS.minWidth : 320"
            :max="2000"
            :step="10"
            :disabled="!isCustomPaper"
            controls-position="right"
            style="width: 100%"
          />
          <div class="field-tip">
            仅「自定义」纸张可编辑（{{ isCover ? `${COVER_PAPER_LIMITS.minWidth}–2000` : '320–2000' }}px）
          </div>
        </div>
      </el-form-item>

      <el-form-item label="最小高度">
        <div class="field-column">
          <el-input-number
            v-model="draft.minHeight"
            :min="isCover ? COVER_PAPER_LIMITS.minHeight : 300"
            :max="3000"
            :step="10"
            :disabled="!isCustomPaper"
            controls-position="right"
            style="width: 100%"
          />
          <div class="field-tip">
            仅「自定义」纸张可编辑（{{ isCover ? `${COVER_PAPER_LIMITS.minHeight}–3000` : '300–3000' }}px）
          </div>
        </div>
      </el-form-item>

      <el-form-item v-if="!isCover" label="应用范围">
        <div class="field-column">
          <el-checkbox v-model="draft.applyToAllPaper">
            将纸张规格应用到全部页面（共 {{ totalPages }} 页）
          </el-checkbox>
          <el-checkbox v-model="draft.applyThemeToAll">
            将当前页主题配色应用到全部页面
          </el-checkbox>
        </div>
      </el-form-item>

      <el-form-item label="布局与边界">
        <div class="field-column">
          <div class="layout-mode-note">{{ currentLayoutModeText }}</div>
          <div v-if="estimatedOverflowCount > 0" class="overflow-warning">
            越界预估：约 {{ estimatedOverflowCount }} 个组件可能超出新纸张边界（不会修改组件坐标）
          </div>
          <div v-else class="field-tip">预估没有组件超出新纸张边界（仅粗略估算）</div>
        </div>
      </el-form-item>

      <template v-if="!isCover">
        <el-divider content-position="left">页眉页脚</el-divider>
        <div class="chrome-section-note">页眉、页脚与页码为文档级设置，启用后自动保证页面上 / 下内边距不小于 48px</div>

        <el-form-item label="显示页眉">
          <el-switch v-model="draft.showHeader" />
        </el-form-item>

        <el-form-item label="页眉文字">
          <el-input
            v-model="draft.headerText"
            placeholder="留空则显示文档标题"
            maxlength="120"
            clearable
          />
        </el-form-item>

        <el-form-item label="显示页脚">
          <el-switch v-model="draft.showFooter" />
        </el-form-item>

        <el-form-item label="显示页码">
          <div class="field-column">
            <el-switch v-model="draft.showPageNumber" :disabled="!draft.showFooter" />
            <div v-if="draft.showFooter" class="field-tip">页码格式：第 X / Y 页</div>
          </div>
        </el-form-item>
      </template>
    </el-form>

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.page-settings-form {
  max-height: 68vh;
  overflow-y: auto;
  padding-right: 6px;
}

.field-column {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
}

.field-tip {
  font-size: 11px;
  line-height: 1.4;
  color: #9099ad;
}

.layout-mode-note {
  font-size: 12px;
  color: #4b5563;
}

.overflow-warning {
  font-size: 12px;
  line-height: 1.45;
  color: #b45309;
}

.chrome-section-note {
  margin: -6px 0 12px 118px;
  font-size: 11px;
  line-height: 1.45;
  color: #9099ad;
}
</style>
