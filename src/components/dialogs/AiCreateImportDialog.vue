<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Download, MagicStick, Upload } from '@element-plus/icons-vue';
import {
  ArticleStatus,
  ComponentType,
  CURRENT_ARTICLE_SCHEMA_VERSION,
  DEFAULT_ARTICLE_PAGE_CHROME,
} from '../../types/article';
import type {
  Article,
  ArticlePage,
  ComponentProps,
  RichTextProps,
} from '../../types/article';
import {
  normalizeArticle,
  parseAndValidateImport,
  type ImportValidationResult,
} from '../../utils/articleValidation';
import {
  DEFAULT_AI_CREATION_BRIEF,
  buildAiAgentPrompt,
  buildArticleJsonSchema,
  buildExampleArticleJson,
  type AiCreationBrief,
} from '../../utils/aiTaskPackage';
import { downloadJsonFile, downloadTextFile } from '../../utils/fileDownload';
import { generateArticleId, saveArticle, StorageQuotaError } from '../../utils/storage';
import { getSourceNumberMap, normalizeCitationHtml } from '../../utils/citations';
import { collectArticleNotes, normalizeNoteHtml } from '../../utils/noteBadges';
import { paginatePagesByPaperHeight } from '../../utils/paperPagination';
import { VISUAL_STYLE_PRESETS, VisualStyleKey } from '../../utils/themePresets';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    inEditor?: boolean;
    currentArticle?: Article | null;
  }>(),
  {
    inEditor: false,
    currentArticle: null,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  imported: [article: Article];
  'applied-to-canvas': [payload: { title: string; pages: ArticlePage[]; cover?: ArticlePage }];
}>();

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024;

const SCENARIO_OPTIONS: { value: AiCreationBrief['scenario']; label: string }[] = [
  { value: 'event-review', label: '事件复盘' },
  { value: 'person-profile', label: '人物专题' },
  { value: 'deep-report', label: '深度报告' },
  { value: 'business-briefing', label: '产品或商业简报' },
  { value: 'courseware', label: '课件讲解' },
  { value: 'other', label: '其他' },
];

const NARRATIVE_OPTIONS: { value: AiCreationBrief['narrative']; label: string }[] = [
  { value: 'chronological', label: '编年体（按时间线）' },
  { value: 'biographical', label: '纪传体（按人物/主体行为）' },
  { value: 'analytical', label: '分析论证（按主题逻辑）' },
  { value: 'free', label: '自由结构' },
];

const LAYOUT_OPTIONS: { value: AiCreationBrief['layoutDirection']; label: string }[] = [
  { value: 'word-a4', label: 'Word A4 深度文档' },
  { value: 'ppt-16x9', label: 'PPT 16:9 精简演示' },
  { value: 'agent-choice', label: 'Word 与 PPT 由 Agent 选择' },
  { value: 'mobile', label: '移动端阅读（370px）' },
];

const VISUAL_STYLE_OPTIONS: { value: VisualStyleKey; label: string }[] = [
  { value: 'agent-choice', label: '由 Agent 按题材选择风格' },
  ...VISUAL_STYLE_PRESETS.map((preset) => ({ value: preset.key, label: preset.name })),
  { value: 'classic', label: '经典默认' },
];

const activeTab = ref<'brief' | 'import'>('brief');

// ── 第 1 步：创作需求单 ──
const briefForm = reactive<AiCreationBrief>({ ...DEFAULT_AI_CREATION_BRIEF });
const taskPackageReady = ref(false);
const generatedPrompt = ref('');
const generatedExample = ref<Article | null>(null);
const promptTextareaRef = ref<HTMLTextAreaElement | null>(null);

const exampleJsonText = computed(() =>
  generatedExample.value ? JSON.stringify(generatedExample.value, null, 2) : '',
);

const downloadNameBase = computed(() => {
  const cleaned = briefForm.topic
    .trim()
    .replace(/[\/\\?%*:|"<>]/g, '')
    .slice(0, 40)
    .trim();
  return cleaned || 'ai-article';
});

function handleGenerateTaskPackage(): void {
  if (!briefForm.topic.trim()) {
    ElMessage.warning('请先填写「主题 / 核心问题」（必填）后再生成 AI 任务包');
    return;
  }
  generatedPrompt.value = buildAiAgentPrompt({ ...briefForm });
  generatedExample.value = buildExampleArticleJson({ ...briefForm });
  taskPackageReady.value = true;
}

async function copyTextToClipboard(
  text: string,
  label: string,
  sourceElement?: HTMLTextAreaElement | null,
): Promise<void> {
  if (!text) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      ElMessage.success(`已复制${label}`);
      return;
    }
    throw new Error('Clipboard API 不可用');
  } catch {
    let copied = false;
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.style.position = 'fixed';
      helper.style.left = '-9999px';
      helper.style.top = '0';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.focus();
      helper.select();
      copied = document.execCommand('copy');
      document.body.removeChild(helper);
    } catch {
      copied = false;
    }
    if (copied) {
      ElMessage.success(`已复制${label}`);
    } else {
      sourceElement?.focus();
      sourceElement?.select();
      ElMessage.warning('自动复制失败，已为您全选文本，请按 Ctrl+C 手动复制');
    }
  }
}

function handleDownloadPrompt(): void {
  downloadTextFile(
    generatedPrompt.value,
    `${downloadNameBase.value}-AI创作提示词.txt`,
    'text/plain;charset=utf-8',
  );
}

function handleDownloadSchema(): void {
  downloadJsonFile(buildArticleJsonSchema(), 'article-v2.schema.json');
}

function handleDownloadExample(): void {
  const example = generatedExample.value ?? buildExampleArticleJson({ ...briefForm });
  downloadJsonFile(example, `${downloadNameBase.value}-示例模板.json`);
}

function handleCopyExample(): void {
  const text = exampleJsonText.value || JSON.stringify(buildExampleArticleJson({ ...briefForm }), null, 2);
  void copyTextToClipboard(text, '示例模板 JSON');
}

// ── 第 2 步：粘贴 / 导入 JSON ──
const jsonText = ref('');
const targetStatus = ref<'pending_review' | 'draft'>(ArticleStatus.PendingReview);
const importMode = ref<'create-new' | 'apply-canvas'>('create-new');
const validationResult = ref<ImportValidationResult | null>(null);
const lastParsedText = ref('');
const hasParsed = ref(false);
const saving = ref(false);
const autoPaginateByPaper = ref(true);
const quotaErrorText = ref('');
const lastCandidateArticle = ref<Article | null>(null);

const fileInputRef = ref<HTMLInputElement | null>(null);

watch(
  jsonText,
  (value) => {
    if (value !== lastParsedText.value) {
      validationResult.value = null;
    }
  },
  { flush: 'sync' },
);

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) quotaErrorText.value = '';
  },
);

const isResultStale = computed(
  () => hasParsed.value && jsonText.value !== lastParsedText.value,
);

const canSubmit = computed(() => {
  const result = validationResult.value;
  if (!result || !result.ok || !result.normalized) return false;
  if (jsonText.value !== lastParsedText.value) return false;
  return !saving.value;
});

const paginationPreview = computed(() => {
  const result = validationResult.value;
  if (!result || !result.ok || !result.normalized) return null;
  if (!autoPaginateByPaper.value) {
    const original = result.normalized.pages.length;
    return {
      originalPageCount: original,
      pageCount: original,
      splitSourcePages: 0,
      oversizedCount: 0,
      keptAbsoluteCount: 0,
      warnings: [] as string[],
    };
  }
  return paginatePagesByPaperHeight(result.normalized.pages, {
    chrome: result.normalized.pageChrome,
  });
});

const isApplyToCanvasMode = computed(
  () => props.inEditor && importMode.value === 'apply-canvas',
);

const primaryButtonText = computed(() =>
  isApplyToCanvasMode.value ? '应用到当前画布' : '保存导入',
);

const footerStatusNote = computed(() => {
  if (isApplyToCanvasMode.value) {
    const currentTitle = props.currentArticle?.title
      ? `当前文档《${props.currentArticle.title}》`
      : '当前文档';
    const coverNote = validationResult.value?.normalized?.cover
      ? '，并应用导入的封面图'
      : '，保留当前封面图（如有）';
    return `应用到画布：将替换${currentTitle}的标题与全部正文页面${coverNote}（保留原 id、creator 与审核状态，可撤销），不会立即写 localStorage，保存后生效。`;
  }
  return targetStatus.value === 'pending_review'
    ? '入库说明：创建全新文档（分配新文章 ID，不复用导入 JSON 自带 id），状态为「待审核」，可在列表/预览继续审核流转。'
    : '入库说明：创建全新文档（分配新文章 ID），状态为「草稿」，可在编辑器继续修改后再送审。';
});

const visibleErrors = computed(() => (validationResult.value?.errors ?? []).slice(0, 100));
const visibleWarnings = computed(() => (validationResult.value?.warnings ?? []).slice(0, 100));
const typeCountEntries = computed(() =>
  Object.entries(validationResult.value?.summary.typeCounts ?? {}),
);

function handleParseAndValidate(): void {
  lastParsedText.value = jsonText.value;
  hasParsed.value = true;
  quotaErrorText.value = '';
  validationResult.value = parseAndValidateImport(jsonText.value);
}

async function readJsonFile(file: File): Promise<void> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    ElMessage.error('文件过大（超过 30MB），请精简或拆分后再导入');
    return;
  }
  try {
    const text = await file.text();
    jsonText.value = text;
    handleParseAndValidate();
    ElMessage.success(`已读取文件：${file.name}`);
  } catch {
    ElMessage.error('读取文件失败，请重新选择或改为直接粘贴 JSON 文本');
  }
}

function handleDrop(event: DragEvent): void {
  const file = event.dataTransfer?.files?.[0];
  if (file) void readJsonFile(file);
}

function handleFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) void readJsonFile(file);
  input.value = '';
}

function openFilePicker(): void {
  fileInputRef.value?.click();
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizePagesCitations(
  pages: ArticlePage[],
  cover?: ArticlePage,
): { pages: ArticlePage[]; cover?: ArticlePage } {
  const clonedPages = deepClone(pages);
  const clonedCover = cover ? deepClone(cover) : undefined;
  const orderedPages = clonedCover ? [clonedCover, ...clonedPages] : clonedPages;
  const allComponents = orderedPages.flatMap((page) => page.components);
  const numberMap = getSourceNumberMap(allComponents);
  const validIds = new Set<string>(numberMap.keys());
  const notes = collectArticleNotes(allComponents);

  const visit = (comp: ComponentProps): void => {
    if (comp.type === ComponentType.RichText) {
      const rt = comp as RichTextProps;
      rt.content = normalizeNoteHtml(normalizeCitationHtml(rt.content, numberMap, validIds), notes);
      if (Array.isArray(rt.embeds)) rt.embeds.forEach(visit);
    }
  };

  orderedPages.forEach((page) => page.components.forEach(visit));
  return { pages: clonedPages, cover: clonedCover };
}

/** 统一落库/上画布最终页构建：封面图独立保留，仅正文页做纸高自动分页，引用按封面→正文顺序编号 */
function buildFinalImportContent(normalized: Article): {
  pages: ArticlePage[];
  cover?: ArticlePage;
} {
  const pages = autoPaginateByPaper.value
    ? paginatePagesByPaperHeight(normalized.pages, {
        chrome: normalized.pageChrome,
      }).pages
    : normalized.pages;
  return normalizePagesCitations(pages, normalized.cover);
}

function buildNewDocumentFromResult(result: ImportValidationResult): Article {
  const normalized = result.normalized!;
  const nowIso = new Date().toISOString();
  const rawCreator = typeof normalized.creator === 'string' ? normalized.creator.trim() : '';
  const creator = rawCreator ? rawCreator.slice(0, 50) : 'AI 生成';
  const finalContent = buildFinalImportContent(normalized);

  const article: Article = {
    id: generateArticleId(),
    title: normalized.title.trim(),
    creator,
    createdAt: nowIso,
    updatedAt: nowIso,
    schemaVersion: CURRENT_ARTICLE_SCHEMA_VERSION,
    pages: finalContent.pages,
    status: targetStatus.value,
    reviewComment: '',
    origin: 'ai',
    pageChrome: {
      ...DEFAULT_ARTICLE_PAGE_CHROME,
      ...(normalized.pageChrome ?? {}),
    },
  };
  if (finalContent.cover) article.cover = finalContent.cover;
  return article;
}

function handleDownloadCandidateBackup(): void {
  const candidate = lastCandidateArticle.value;
  if (!candidate) {
    ElMessage.warning('暂无可下载的候选 JSON');
    return;
  }
  const safeTitle = candidate.title.replace(/[\/\\?%*:|"<>]/g, '').trim() || 'article-backup';
  downloadJsonFile(candidate, `${safeTitle}.json`);
}

function handleCancel(): void {
  emit('update:modelValue', false);
}

async function handlePrimaryAction(): Promise<void> {
  const result = validationResult.value;
  if (!result || !result.ok || !result.normalized || !canSubmit.value) return;

  if (isApplyToCanvasMode.value) {
    const previewPages =
      paginationPreview.value && autoPaginateByPaper.value
        ? `（将按纸高自动拆分为 ${paginationPreview.value.pageCount} 页）`
        : '';
    try {
      await ElMessageBox.confirm(
        `确认将《${result.normalized.title}》应用到当前编辑器画布吗${previewPages}？此操作将替换当前画布标题与全部页面（保留原文章 ID、创建者与审核状态，可撤销），且不会立即写入 localStorage，需检查后点击保存。`,
        '应用到当前画布确认',
        {
          type: 'warning',
          confirmButtonText: '确认应用',
          cancelButtonText: '取消',
        },
      );
    } catch {
      return;
    }

    const finalContent = buildFinalImportContent(result.normalized);
    emit('applied-to-canvas', {
      title: result.normalized.title,
      pages: finalContent.pages,
      cover: finalContent.cover,
    });
    emit('update:modelValue', false);
    ElMessage.success('已应用到当前画布（尚未写入本地存储），请检查后点击保存');
    return;
  }

  const article = buildNewDocumentFromResult(result);
  lastCandidateArticle.value = article;
  saving.value = true;

  try {
    saveArticle(article);
    const savedArticle = normalizeArticle(article);
    quotaErrorText.value = '';
    emit('imported', savedArticle);
    emit('update:modelValue', false);
    ElMessage.success(
      `已入库《${savedArticle.title}》，当前状态：${savedArticle.status === 'pending_review' ? '待审核' : '草稿'}`,
    );
  } catch (error) {
    const errName = (error as { name?: string } | null)?.name;
    if (
      error instanceof StorageQuotaError ||
      errName === 'StorageQuotaError' ||
      errName === 'QuotaExceededError'
    ) {
      quotaErrorText.value = '本地存储空间不足（localStorage 配额已满），文档尚未写入。请先点击右侧「下载 JSON 备份」保存当前候选文档，清理浏览器存储后再重新导入。';
      ElMessage.error('本地存储空间不足，可立即下载当前 JSON 备份');
    } else {
      ElMessage.error(`保存失败：${error instanceof Error ? error.message : String(error)}`);
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="920px"
    top="5vh"
    class="ai-create-import-dialog"
    append-to-body
    :close-on-click-modal="false"
    title="AI 创作 / 导入 JSON"
  >
    <el-tabs v-model="activeTab" class="ai-tabs">
      <!-- 1. 创作需求单 -->
      <el-tab-pane label="1. 创作需求单" name="brief">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="mb-14"
          title="系统不持有模型或搜索 Key，也不伪造联网搜索进度。填写需求单生成提示词后交给外部 AI 智能体联网检索并返回纯 JSON，再回到第 2 步导入。"
        />

        <el-form label-position="top" class="brief-form" @submit.prevent>
          <el-form-item label="主题 / 核心问题（必填）" required>
            <el-input
              v-model="briefForm.topic"
              placeholder="例如：某公司 2026 年供应链危机复盘 / 某人物职业转折点专题"
              maxlength="200"
              clearable
            />
          </el-form-item>

          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="目标读者">
                <el-input v-model="briefForm.audience" placeholder="面向谁阅读" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="使用场景">
                <el-select v-model="briefForm.scenario" style="width: 100%">
                  <el-option
                    v-for="opt in SCENARIO_OPTIONS"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>

          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="叙事方式">
                <el-select v-model="briefForm.narrative" style="width: 100%">
                  <el-option
                    v-for="opt in NARRATIVE_OPTIONS"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="版式方向">
                <el-select v-model="briefForm.layoutDirection" style="width: 100%">
                  <el-option
                    v-for="opt in LAYOUT_OPTIONS"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>

          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="视觉风格">
                <el-select v-model="briefForm.visualStyle" style="width: 100%">
                  <el-option
                    v-for="opt in VISUAL_STYLE_OPTIONS"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>

          <el-row :gutter="16">
            <el-col :span="8">
              <el-form-item label="期望页数或幻灯片数范围">
                <el-input v-model="briefForm.pageRange" placeholder="如 4-8 页 / 8-15 页" />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="单页信息密度">
                <el-select v-model="briefForm.density" style="width: 100%">
                  <el-option label="精简（少字重图表）" value="concise" />
                  <el-option label="均衡（推荐）" value="balanced" />
                  <el-option label="丰富深入" value="rich" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="最少信源数">
                <el-input-number
                  v-model="briefForm.minSources"
                  :min="1"
                  :max="200"
                  controls-position="right"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
          </el-row>

          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="时间范围">
                <el-input v-model="briefForm.timeScope" placeholder="如 2024-01 至今 / 近 5 年" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="地域 / 语言">
                <el-input v-model="briefForm.regionLanguage" placeholder="如 中文，含海外英文原始信源" />
              </el-form-item>
            </el-col>
          </el-row>

          <el-form-item label="必须覆盖的问题清单（每行一个或用分号分隔）">
            <el-input
              v-model="briefForm.mustCover"
              type="textarea"
              :rows="3"
              placeholder="每行一个子问题，或用分号分隔；留空则由 Agent 根据主题提炼核心问题"
            />
          </el-form-item>

          <el-form-item label="参考链接或用户已有资料">
            <el-input
              v-model="briefForm.referenceMaterial"
              type="textarea"
              :rows="3"
              placeholder="粘贴参考 URL（每行一个）或已有资料摘录，供外部 Agent 优先核实"
            />
          </el-form-item>

          <el-form-item label="信源偏好">
            <el-input v-model="briefForm.sourcePreference" type="textarea" :rows="2" />
          </el-form-item>

          <div class="brief-actions">
            <el-button type="primary" :icon="MagicStick" @click="handleGenerateTaskPackage">
              生成 AI 任务包
            </el-button>
            <span class="hint-text">本地即时生成提示词、Schema 与示例模板，不发起任何网络请求</span>
          </div>
        </el-form>

        <div v-if="taskPackageReady" class="task-package-result">
          <el-divider content-position="left">AI 任务包（已生成）</el-divider>
          <el-alert
            type="success"
            :closable="false"
            show-icon
            class="mb-12"
            title="复制下方提示词交给外部 AI 智能体（如 TRAE）执行联网搜索与生成；拿到纯 JSON 后回到本窗口第 2 步粘贴导入。系统不会伪造联网搜索进度。"
          />

          <textarea
            ref="promptTextareaRef"
            :value="generatedPrompt"
            class="prompt-textarea"
            rows="10"
            readonly
          ></textarea>

          <div class="package-buttons">
            <el-button type="primary" @click="copyTextToClipboard(generatedPrompt, '提示词', promptTextareaRef)">
              复制提示词
            </el-button>
            <el-button :icon="Download" @click="handleDownloadPrompt">下载提示词 .txt</el-button>
            <el-button :icon="Download" @click="handleDownloadSchema">下载 JSON Schema</el-button>
            <el-button :icon="Download" @click="handleDownloadExample">下载示例模板 JSON</el-button>
            <el-button @click="handleCopyExample">复制示例模板</el-button>
            <el-button type="success" plain @click="activeTab = 'import'">
              已拿到 JSON，去导入 →
            </el-button>
          </div>
        </div>
      </el-tab-pane>

      <!-- 2. 粘贴 / 导入 JSON -->
      <el-tab-pane label="2. 粘贴 / 导入 JSON" name="import">
        <div class="import-config-bar">
          <div v-if="inEditor" class="config-row">
            <span class="config-label">导入方式</span>
            <el-radio-group v-model="importMode">
              <el-radio value="create-new">创建为新文档入库</el-radio>
              <el-radio value="apply-canvas">应用到当前编辑器画布（可撤销，保存后生效）</el-radio>
            </el-radio-group>
          </div>
          <div class="config-row">
            <span class="config-label">目标状态</span>
            <el-radio-group v-model="targetStatus" :disabled="isApplyToCanvasMode">
              <el-radio value="pending_review">待审核（推荐：AI 生成后等待审核）</el-radio>
              <el-radio value="draft">草稿</el-radio>
            </el-radio-group>
          </div>
        </div>

        <div
          class="drop-zone"
          @dragover.prevent
          @dragenter.prevent
          @drop.prevent="handleDrop"
        >
          <el-icon class="drop-icon"><Upload /></el-icon>
          <div class="drop-text">
            拖拽 .json 文件到此处，或点击下方按钮选择文件（最大 30MB）
          </div>
          <el-button size="small" @click="openFilePicker">选择 .json 文件</el-button>
          <input
            ref="fileInputRef"
            type="file"
            accept=".json,application/json"
            style="display: none"
            @change="handleFileChange"
          />
        </div>

        <textarea
          v-model="jsonText"
          class="json-textarea"
          rows="9"
          placeholder="粘贴纯 JSON 或带 ```json 围栏文本（自动剥离围栏、严格校验结构并用 DOMPurify 清洗富文本）"
        ></textarea>

        <div class="parse-bar">
          <el-button type="primary" plain @click="handleParseAndValidate">解析与校验</el-button>
          <span class="hint-text">
            导出后再导入的 JSON 原样校验可通过；修改文本后需重新解析才能保存
          </span>
        </div>

        <el-alert
          v-if="isResultStale"
          type="warning"
          :closable="false"
          show-icon
          class="mb-12"
          title="内容已修改，请重新解析与校验后再保存（旧解析结果已失效）"
        />

        <el-alert
          v-if="quotaErrorText"
          type="error"
          :closable="false"
          show-icon
          class="mb-12 quota-alert"
        >
          <template #title>
            <div class="quota-alert-body">
              <span>{{ quotaErrorText }}</span>
              <el-button
                type="danger"
                size="small"
                :icon="Download"
                @click="handleDownloadCandidateBackup"
              >
                下载 JSON 备份
              </el-button>
            </div>
          </template>
        </el-alert>

        <div v-if="validationResult" class="validation-report">
          <div class="summary-cards">
            <div class="summary-card">
              <div class="summary-value">{{ validationResult.summary.pageCount }}</div>
              <div class="summary-label">页数</div>
            </div>
            <div class="summary-card">
              <div class="summary-value">{{ validationResult.summary.componentCount }}</div>
              <div class="summary-label">组件总数</div>
            </div>
            <div class="summary-card">
              <div class="summary-value">{{ validationResult.summary.sourceCount }}</div>
              <div class="summary-label">信源数</div>
            </div>
            <div class="summary-card" :class="{ 'is-error': validationResult.summary.errorCount > 0 }">
              <div class="summary-value">{{ validationResult.summary.errorCount }}</div>
              <div class="summary-label">错误数</div>
            </div>
            <div class="summary-card" :class="{ 'is-warning': validationResult.summary.warningCount > 0 }">
              <div class="summary-value">{{ validationResult.summary.warningCount }}</div>
              <div class="summary-label">警告数</div>
            </div>
          </div>

          <div class="summary-title-line">
            文档标题：<strong>{{ validationResult.summary.title || '（无标题）' }}</strong>
          </div>

          <el-alert
            v-if="validationResult.ok"
            type="success"
            :closable="false"
            show-icon
            class="mb-10"
            :title="`结构与引用校验通过（${validationResult.summary.warningCount} 条警告提示不阻止导入，可放心入库）`"
          />

          <div
            v-if="validationResult.ok && paginationPreview"
            class="auto-paginate-panel mb-10"
          >
            <el-checkbox v-model="autoPaginateByPaper">
              按纸高自动拆分超页流式页（整组件拆分，不切断内部）
            </el-checkbox>
            <div class="auto-paginate-preview">
              原 {{ paginationPreview.originalPageCount }} 页 → 分页后 {{ paginationPreview.pageCount }} 页
              <template v-if="autoPaginateByPaper && paginationPreview.pageCount > paginationPreview.originalPageCount">
                （拆分 {{ paginationPreview.splitSourcePages }} 个超页源页）
              </template>
              <template v-else-if="autoPaginateByPaper">
                （当前无需新增页面）
              </template>
              <template v-else>（已关闭自动分页，保持原页数）</template>
            </div>
            <div v-if="autoPaginateByPaper && paginationPreview.oversizedCount > 0" class="auto-paginate-meta">
              {{ paginationPreview.oversizedCount }} 个超大组件估算高度超过单页可用高度，已各自独占一页（不会切断组件内部）。
            </div>
            <div v-if="autoPaginateByPaper && paginationPreview.keptAbsoluteCount > 0" class="auto-paginate-meta">
              {{ paginationPreview.keptAbsoluteCount }} 个局部悬浮组件保留在原第 1 页，请分页后检查是否与续页内容协调。
            </div>
            <div v-if="autoPaginateByPaper && paginationPreview.warnings.length" class="auto-paginate-warn-box">
              <div class="auto-paginate-warn-title">自动分页提示（{{ paginationPreview.warnings.length }} 条，非阻断、不影响导入）：</div>
              <ul>
                <li v-for="(warn, idx) in paginationPreview.warnings.slice(0, 10)" :key="idx">{{ warn }}</li>
              </ul>
              <div v-if="paginationPreview.warnings.length > 10" class="auto-paginate-meta">
                …其余 {{ paginationPreview.warnings.length - 10 }} 条提示省略
              </div>
            </div>
          </div>
          <el-alert
            v-else
            type="error"
            :closable="false"
            show-icon
            class="mb-10"
            :title="`存在 ${validationResult.summary.errorCount} 个错误，已禁止导入，请修正后重新解析`"
          />

          <div
            v-if="validationResult.ok && validationResult.normalized && typeCountEntries.length"
            class="type-counts"
          >
            <span class="section-mini-title">组件类型统计：</span>
            <el-tag
              v-for="[type, count] in typeCountEntries"
              :key="type"
              size="small"
              effect="plain"
              class="type-tag"
            >
              {{ type }}: {{ count }}
            </el-tag>
          </div>

          <div v-if="validationResult.errors.length" class="issue-group">
            <div class="issue-header error-text">
              错误列表（共 {{ validationResult.errors.length }} 条）
            </div>
            <div class="issue-list">
              <div v-for="(issue, idx) in visibleErrors" :key="`err-${idx}`" class="issue-item">
                <code>{{ issue.path }}</code>
                <span>{{ issue.message }}</span>
              </div>
            </div>
            <div v-if="validationResult.errors.length > 100" class="issue-more">
              共 {{ validationResult.errors.length }} 条，仅显示前 100 条
            </div>
          </div>

          <div v-if="validationResult.warnings.length" class="issue-group">
            <div class="issue-header warning-text">
              警告列表（共 {{ validationResult.warnings.length }} 条）
            </div>
            <div class="issue-list">
              <div v-for="(issue, idx) in visibleWarnings" :key="`warn-${idx}`" class="issue-item">
                <code>{{ issue.path }}</code>
                <span>{{ issue.message }}</span>
              </div>
            </div>
            <div v-if="validationResult.warnings.length > 100" class="issue-more">
              共 {{ validationResult.warnings.length }} 条，仅显示前 100 条
            </div>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <template #footer>
      <div class="dialog-footer">
        <div class="footer-note">{{ footerStatusNote }}</div>
        <div class="footer-actions">
          <el-button @click="handleCancel">取消</el-button>
          <el-button
            type="primary"
            :disabled="!canSubmit"
            :loading="saving"
            @click="handlePrimaryAction"
          >
            {{ primaryButtonText }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style>
.ai-create-import-dialog {
  max-width: 95vw;
}
</style>

<style scoped>
.ai-tabs {
  margin-top: -6px;
}

.mb-14 {
  margin-bottom: 14px;
}

.mb-12 {
  margin-bottom: 12px;
}

.mb-10 {
  margin-bottom: 10px;
}

.brief-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.brief-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}

.hint-text {
  font-size: 12px;
  color: #909399;
}

.task-package-result {
  margin-top: 4px;
}

.prompt-textarea,
.json-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  padding: 10px 12px;
  font-family: 'JetBrains Mono', Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.6;
  color: #303133;
  background: #fafbfc;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
}

.prompt-textarea:focus,
.json-textarea:focus {
  border-color: #409eff;
  background: #fff;
}

.package-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.package-buttons .el-button + .el-button {
  margin-left: 0;
}

.import-config-bar {
  background: #f7f9fc;
  border: 1px solid #edf0f5;
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 12px;
}

.config-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 4px 0;
}

.config-label {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  min-width: 60px;
}

.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  border: 1.5px dashed #c0c4cc;
  border-radius: 8px;
  background: #fcfcfd;
  margin-bottom: 12px;
}

.drop-zone:hover {
  border-color: #409eff;
  background: #f4f9ff;
}

.drop-icon {
  font-size: 26px;
  color: #909399;
}

.drop-text {
  font-size: 12px;
  color: #606266;
}

.json-textarea {
  font-family: 'JetBrains Mono', Consolas, 'Courier New', monospace;
}

.parse-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0;
}

.summary-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  margin-bottom: 10px;
}

.summary-card {
  background: #f5f7fa;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 10px 8px;
  text-align: center;
}

.summary-card.is-error {
  background: #fef0f0;
  border-color: #fbc4c4;
}

.summary-card.is-warning {
  background: #fdf6ec;
  border-color: #f5dab1;
}

.summary-value {
  font-size: 20px;
  font-weight: 700;
  color: #303133;
}

.summary-card.is-error .summary-value {
  color: #f56c6c;
}

.summary-card.is-warning .summary-value {
  color: #e6a23c;
}

.summary-label {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}

.summary-title-line {
  font-size: 13px;
  color: #303133;
  margin-bottom: 10px;
}

.auto-paginate-panel {
  padding: 10px 12px;
  background: #f7faff;
  border: 1px solid #d9e6ff;
  border-radius: 6px;
}

.auto-paginate-preview {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.auto-paginate-meta {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: #606266;
}

.auto-paginate-warn-box {
  margin-top: 8px;
  padding: 6px 10px;
  background: #fffaf0;
  border: 1px solid #f5dab1;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: #8a5a00;
}

.auto-paginate-warn-box ul {
  margin: 4px 0 0;
  padding-left: 18px;
}

.auto-paginate-warn-title {
  font-weight: 600;
}

.type-counts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.section-mini-title {
  font-size: 12px;
  color: #606266;
}

.issue-group {
  margin-top: 10px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  overflow: hidden;
}

.issue-header {
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 600;
  background: #f5f7fa;
}

.error-text {
  color: #f56c6c;
}

.warning-text {
  color: #e6a23c;
}

.issue-list {
  max-height: 200px;
  overflow-y: auto;
  padding: 6px 10px;
}

.issue-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  line-height: 1.6;
  padding: 2px 0;
  color: #303133;
}

.issue-item code {
  flex-shrink: 0;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  background: #f5f7fa;
  border-radius: 3px;
  padding: 0 5px;
  color: #c7254e;
  font-size: 11px;
}

.issue-more {
  padding: 5px 10px;
  font-size: 12px;
  color: #909399;
  border-top: 1px dashed #ebeef5;
  background: #fafafa;
}

.quota-alert-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
}

.footer-note {
  flex: 1;
  text-align: left;
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}

.footer-actions {
  flex-shrink: 0;
}
</style>
