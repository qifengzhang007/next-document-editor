<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Close } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { v4 as uuidv4 } from 'uuid';
import {
  ComponentType,
  createDefaultConnectionLineProps,
  createDefaultIconAggregationProps,
  createDefaultImageProps,
  createDefaultQRCodeProps,
  createDefaultTimelineProps,
  createDefaultVideoProps,
} from '../../types/article';
import type {
  ComponentProps,
  ConnectionLineProps,
  IconAggregationProps,
  ImageProps,
  QRCodeProps,
  RichTextProps,
  TimelineProps,
  VideoProps,
} from '../../types/article';
import {
  applyBlockAlignment,
  applyBlockLineHeight,
  applyInlineTextStyle,
  applyRichTextAnchorStyle,
  clearFormattingInRange,
  createRichTextAnchor,
  findClosestAnchor,
  getRichTextEmbedLayout,
  isEmbeddableComponentType,
  isRangeWithinEditor,
  restoreSelection,
  saveSelection,
} from '../../utils/richText';
import type { InlineTextStyleProp, TextAlignment } from '../../utils/richText';
import ImageComponent from './ImageComponent.vue';
import VideoComponent from './VideoComponent.vue';
import TimelineComponent from './TimelineComponent.vue';
import ConnectionLineComponent from './ConnectionLineComponent.vue';
import QRCodeComponent from './QRCodeComponent.vue';
import IconAggregationComponent from './IconAggregationComponent.vue';

interface OverlayRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const props = defineProps<{
  component: RichTextProps;
  readonly?: boolean;
  selectedId?: string;
}>();

const emit = defineEmits<{
  update: [component: RichTextProps];
  select: [id: string];
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
const bodyRef = ref<HTMLElement | null>(null);
const editorRef = ref<HTMLElement | null>(null);

/** 工具栏当前值（仅作为控件显示状态，实际样式写入正文 HTML） */
const fontFamilyValue = ref('Microsoft YaHei');
const fontSizeValue = ref(16);
const lineHeightValue = ref(1.6);
const fontColor = ref('#333333');
const textBgColor = ref('');
/** 当前选区加粗/删除线激活状态（用于工具栏按钮高亮） */
const boldActive = ref(false);
const strikeActive = ref(false);

const fontFamilyOptions = [
  { label: '微软雅黑', value: 'Microsoft YaHei' },
  { label: '宋体', value: 'SimSun' },
  { label: '黑体', value: 'SimHei' },
  { label: '楷体', value: 'KaiTi' },
  { label: '仿宋', value: 'FangSong' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Times New Roman', value: 'Times New Roman' },
];
const fontSizeOptions = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48];
const lineHeightOptions = [1, 1.2, 1.5, 1.6, 1.8, 2, 2.5];

/** 嵌入组件浮层矩形（相对 .rich-text-body） */
const overlayRects = ref<Record<string, OverlayRect>>({});
/** height=0 的自适应嵌入组件测量高度 */
const embedMeasuredHeights = ref<Record<string, number>>({});

/** 保存的文本选区 */
let savedRange: Range | null = null;
let overlayRaf: number | null = null;
let autoHeightRaf: number | null = null;
let selectionRestoreTimer: number | null = null;
let rootResizeObserver: ResizeObserver | null = null;
let unmounted = false;
let keepSelectionHighlight = false;
let customHighlightActive = false;

const SELECTION_HIGHLIGHT_NAME = 'rich-text-format-selection';

interface HighlightRegistryLike {
  set: (name: string, highlight: unknown) => void;
  delete: (name: string) => void;
}

interface HighlightConstructor {
  new (...ranges: Range[]): unknown;
}

function cloneComponent(): RichTextProps {
  return JSON.parse(JSON.stringify(props.component)) as RichTextProps;
}

function emitUpdate(options?: { embeds?: ComponentProps[]; content?: string }): void {
  const draft = cloneComponent();
  if (options?.content !== undefined) {
    draft.content = options.content;
  } else if (editorRef.value) {
    draft.content = editorRef.value.innerHTML;
  }
  if (options?.embeds) {
    draft.embeds = options.embeds;
  }
  emit('update', draft);
}

function findAnchor(embedId: string): HTMLElement | null {
  const editor = editorRef.value;
  if (!editor) {
    return null;
  }
  const anchors = editor.querySelectorAll<HTMLElement>('.rich-text-embed-anchor');
  for (const anchor of anchors) {
    if (anchor.dataset.embedId === embedId) {
      return anchor;
    }
  }
  return null;
}

/** 按 embeds 数据恢复所有锚点的流内占位样式 */
function applyAllAnchorStyles(): void {
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const anchors = editor.querySelectorAll<HTMLElement>('.rich-text-embed-anchor');
  for (const anchor of anchors) {
    const embedId = anchor.dataset.embedId;
    if (!embedId) {
      continue;
    }
    const embed = props.component.embeds.find((item) => item.id === embedId);
    if (!embed) {
      continue;
    }
    applyRichTextAnchorStyle(anchor, embed, embedMeasuredHeights.value[embedId]);
  }
}

/** 写入/同步编辑器内容 */
function renderEditorContent(): void {
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const content = props.component.content || '';
  if (editor.innerHTML !== content) {
    editor.innerHTML = content;
  }
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
}

/** 计算嵌入组件浮层位置与尺寸 */
function updateOverlayRects(): void {
  if (unmounted) {
    return;
  }
  const body = bodyRef.value;
  const editor = editorRef.value;
  if (!body || !editor) {
    return;
  }
  const bodyRect = body.getBoundingClientRect();
  const next: Record<string, OverlayRect> = {};
  for (const embed of props.component.embeds) {
    const anchor = findAnchor(embed.id);
    if (!anchor) {
      continue;
    }
    const anchorRect = anchor.getBoundingClientRect();
    const layout = getRichTextEmbedLayout(embed);
    const fallbackHeight = embedMeasuredHeights.value[embed.id] ?? anchorRect.height ?? 100;
    const componentHeight = embed.height > 0 ? embed.height : fallbackHeight;
    if (layout.wrapMode === 'around') {
      next[embed.id] = {
        left: anchorRect.left - bodyRect.left,
        top: anchorRect.top - bodyRect.top,
        width: anchorRect.width || (embed.width > 0 ? embed.width : 100),
        height: anchorRect.height || componentHeight,
      };
      continue;
    }
    const rowWidth = anchorRect.width;
    const rawWidth = embed.width > 0 ? embed.width : rowWidth || 100;
    const itemWidth = rowWidth > 0 ? Math.min(rawWidth, rowWidth) : rawWidth;
    const ratio = layout.blockAlign === 'center' ? 0.5 : layout.blockAlign === 'right' ? 1 : 0;
    next[embed.id] = {
      left: anchorRect.left - bodyRect.left + (rowWidth - itemWidth) * ratio,
      top: anchorRect.top - bodyRect.top,
      width: itemWidth,
      height: componentHeight,
    };
  }
  overlayRects.value = next;
  nextTick(() => {
    measureAutoHeightEmbeds();
  });
}

function scheduleOverlayUpdate(): void {
  if (unmounted || overlayRaf !== null) {
    return;
  }
  overlayRaf = requestAnimationFrame(() => {
    overlayRaf = null;
    updateOverlayRects();
  });
}

/** 测量 height=0 的自适应嵌入组件高度并回填锚点 */
function measureAutoHeightEmbeds(): void {
  if (unmounted) {
    return;
  }
  const body = bodyRef.value;
  if (!body) {
    return;
  }
  let changed = false;
  const nextMeasured = { ...embedMeasuredHeights.value };
  for (const embed of props.component.embeds) {
    if (embed.height > 0) {
      continue;
    }
    const item = body.querySelector<HTMLElement>(
      `.rich-text-embed-item[data-embed-id="${embed.id}"]`,
    );
    if (!item) {
      continue;
    }
    const measured = Math.ceil(item.offsetHeight);
    if (measured > 0 && nextMeasured[embed.id] !== measured) {
      nextMeasured[embed.id] = measured;
      changed = true;
    }
  }
  if (changed) {
    embedMeasuredHeights.value = nextMeasured;
    applyAllAnchorStyles();
    updateOverlayRects();
  }
}

/** 测量富文本整体高度，回写 autoHeight 供容器扩展与预览使用 */
function scheduleAutoHeight(): void {
  if (props.readonly || unmounted || autoHeightRaf !== null) {
    return;
  }
  autoHeightRaf = requestAnimationFrame(() => {
    autoHeightRaf = null;
    const root = rootRef.value;
    if (!root) {
      return;
    }
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (height > 0 && height !== (props.component.autoHeight ?? 0)) {
      emit('autoHeight', height);
    }
  });
}

function handleWindowResize(): void {
  scheduleOverlayUpdate();
}

/** 刷新工具栏加粗/删除线按钮的激活状态 */
function refreshFormatState(): void {
  if (props.readonly) {
    return;
  }
  try {
    boldActive.value = document.queryCommandState('bold');
    strikeActive.value = document.queryCommandState('strikeThrough');
  } catch {
    boldActive.value = false;
    strikeActive.value = false;
  }
}

/** 保存编辑器内文本选区 */
function getHighlightRegistry(): HighlightRegistryLike | null {
  if (typeof CSS === 'undefined') {
    return null;
  }
  const css = CSS as unknown as { highlights?: HighlightRegistryLike };
  return css.highlights ?? null;
}

function getHighlightConstructor(): HighlightConstructor | null {
  const win = window as unknown as { Highlight?: HighlightConstructor };
  return win.Highlight ?? null;
}

function clearCustomSelectionHighlight(): void {
  if (!customHighlightActive) {
    return;
  }
  getHighlightRegistry()?.delete(SELECTION_HIGHLIGHT_NAME);
  customHighlightActive = false;
}

/**
 * 当工具栏控件（下拉/取色器）抢走焦点时，用 CSS Custom Highlight 绘制已保存选区的蓝色高亮，
 * 避免打开面板期间选中文本的蓝色背景消失。
 */
function syncCustomSelectionHighlight(forceShow = false): void {
  const editor = editorRef.value;
  if (!editor || props.readonly) {
    clearCustomSelectionHighlight();
    return;
  }
  const eligible =
    keepSelectionHighlight &&
    !!savedRange &&
    !savedRange.collapsed &&
    isRangeWithinEditor(editor, savedRange);
  const shouldShow = eligible && (forceShow || document.activeElement !== editor);
  if (!shouldShow) {
    clearCustomSelectionHighlight();
    return;
  }
  const registry = getHighlightRegistry();
  const HighlightCtor = getHighlightConstructor();
  if (!registry || !HighlightCtor || !savedRange) {
    return;
  }
  registry.set(SELECTION_HIGHLIGHT_NAME, new HighlightCtor(savedRange));
  customHighlightActive = true;
}

function handleToolbarControlMouseDown(): void {
  keepSelectionHighlight = true;
  syncCustomSelectionHighlight();
}

function handleEditorFocus(): void {
  keepSelectionHighlight = false;
  clearCustomSelectionHighlight();
}

function handleEditorBlur(): void {
  // 焦点被 Element Plus 下拉/取色器输入框抢走时，立即补上蓝色选区高亮
  syncCustomSelectionHighlight(true);
  window.setTimeout(() => {
    if (!unmounted) {
      syncCustomSelectionHighlight();
    }
  }, 0);
}

function handleDocumentMouseDown(event: MouseEvent): void {
  if (!keepSelectionHighlight) {
    return;
  }
  const target = event.target as Element | null;
  if (!target) {
    return;
  }
  if (
    target.closest('.rich-text-component') ||
    target.closest('.el-popper') ||
    target.closest('.el-select-dropdown') ||
    target.closest('.el-color-picker__panel') ||
    target.closest('.el-overlay')
  ) {
    return;
  }
  keepSelectionHighlight = false;
  clearCustomSelectionHighlight();
}

function updateSavedSelection(): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const range = saveSelection(editor);
  if (range) {
    savedRange = range;
    refreshFormatState();
  } else if (keepSelectionHighlight) {
    syncCustomSelectionHighlight();
  }
}

function handleEditorMouseDown(event: MouseEvent): void {
  if (props.readonly) {
    return;
  }
  event.stopPropagation();
  emit('select', props.component.id);
}

/** 根据编辑器 DOM 中的锚点同步嵌入组件列表（移除已删除锚点对应的嵌入组件） */
function syncEmbedsFromDom(): ComponentProps[] | null {
  const editor = editorRef.value;
  if (!editor) {
    return null;
  }
  const anchors = Array.from(editor.querySelectorAll<HTMLElement>('.rich-text-embed-anchor'));
  const embedIds = new Set(props.component.embeds.map((embed) => embed.id));
  const anchorIdsInDom = new Set<string>();
  for (const anchor of anchors) {
    const embedId = anchor.dataset.embedId ?? '';
    if (!embedId || !embedIds.has(embedId)) {
      anchor.remove();
      continue;
    }
    anchorIdsInDom.add(embedId);
  }
  return props.component.embeds.filter((embed) => anchorIdsInDom.has(embed.id));
}

function handleEditorInput(): void {
  if (props.readonly) {
    return;
  }
  const nextEmbeds = syncEmbedsFromDom();
  if (!nextEmbeds) {
    return;
  }
  emitUpdate({ embeds: nextEmbeds });
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  refreshFormatState();
}

function ensureTextSelection(): Range | null {
  const editor = editorRef.value;
  if (!editor) {
    return null;
  }
  const range = isRangeWithinEditor(editor, savedRange)
    ? savedRange
    : saveSelection(editor);
  if (!range || range.collapsed) {
    ElMessage.warning('请先选中需要设置样式的文本');
    return null;
  }
  return range;
}

/**
 * 恢复编辑器焦点与选区，保证工具栏操作后蓝色选区不丢失。
 * 同步恢复一次，并在下拉/取色器弹层层级处理完成后补恢复一次。
 */
function restoreEditorSelection(range: Range | null): void {
  if (!range || props.readonly || unmounted) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const restore = (): void => {
    if (unmounted || props.readonly || !editorRef.value) {
      return;
    }
    if (!isRangeWithinEditor(editor, range)) {
      return;
    }
    keepSelectionHighlight = false;
    clearCustomSelectionHighlight();
    editor.focus({ preventScroll: true });
    restoreSelection(range);
    savedRange = range.cloneRange();
  };
  restore();
  nextTick(() => {
    restore();
  });
  if (selectionRestoreTimer !== null) {
    window.clearTimeout(selectionRestoreTimer);
  }
  selectionRestoreTimer = window.setTimeout(() => {
    selectionRestoreTimer = null;
    restore();
    refreshFormatState();
  }, 0);
}

function applyInlineStyle(cssProp: InlineTextStyleProp, value: string): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor || !value) {
    return;
  }
  const range = ensureTextSelection();
  if (!range) {
    return;
  }
  // 直接基于已保存选区操作 DOM，不依赖工具栏控件当前焦点，避免点击顶栏时选区丢失
  const nextRange = applyInlineTextStyle(editor, range, cssProp, value);
  if (!nextRange) {
    ElMessage.warning('请先选中需要设置样式的文本');
    return;
  }
  savedRange = nextRange.cloneRange();
  emitUpdate();
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  restoreEditorSelection(nextRange);
}

function handleFontFamilyChange(value: string): void {
  applyInlineStyle('font-family', value);
}

function handleFontSizeChange(value: number): void {
  applyInlineStyle('font-size', `${value}px`);
}

function handleFontColorChange(value: string | null): void {
  fontColor.value = value ?? '';
  if (value) {
    applyInlineStyle('color', value);
  }
}

function handleBgColorChange(value: string | null): void {
  textBgColor.value = value ?? '';
  if (!value) {
    return;
  }
  applyInlineStyle('background-color', value);
}

/** 执行浏览器原生编辑命令（加粗、删除线、段落对齐），并同步内容与工具栏状态 */
function applyEditorCommand(command: string, requireTextSelection: boolean): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const range = requireTextSelection
    ? ensureTextSelection()
    : isRangeWithinEditor(editor, savedRange)
      ? savedRange
      : saveSelection(editor);
  if (!range) {
    if (!requireTextSelection) {
      ElMessage.warning('请将光标置于需要设置对齐方式的段落中');
    }
    return;
  }
  editor.focus({ preventScroll: true });
  restoreSelection(range);
  if (!saveSelection(editor)) {
    ElMessage.warning('请先选中需要设置的文本');
    return;
  }
  document.execCommand('styleWithCSS', false, 'false');
  document.execCommand(command, false);
  const nextRange = saveSelection(editor) ?? range;
  savedRange = nextRange.cloneRange();
  emitUpdate();
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  restoreEditorSelection(nextRange);
  refreshFormatState();
}

function handleBoldToggle(): void {
  applyEditorCommand('bold', true);
}

function handleStrikeToggle(): void {
  applyEditorCommand('strikeThrough', true);
}

function handleAlignChange(align: TextAlignment): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const range = isRangeWithinEditor(editor, savedRange) ? savedRange : saveSelection(editor);
  if (!range) {
    ElMessage.warning('请将光标置于需要设置对齐方式的段落中');
    return;
  }
  const applied = applyBlockAlignment(editor, range, align);
  if (!applied) {
    // 没有块级元素时回退到浏览器对齐命令
    editor.focus({ preventScroll: true });
    restoreSelection(range);
    const commandMap = {
      left: 'justifyLeft',
      center: 'justifyCenter',
      right: 'justifyRight',
      justify: 'justifyFull',
    } as const;
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(commandMap[align], false);
    const fallbackRange = saveSelection(editor);
    if (fallbackRange) {
      savedRange = fallbackRange.cloneRange();
    }
    emitUpdate();
    applyAllAnchorStyles();
    scheduleOverlayUpdate();
    scheduleAutoHeight();
    restoreEditorSelection(fallbackRange ?? range);
    refreshFormatState();
    return;
  }
  emitUpdate();
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  restoreEditorSelection(range);
  refreshFormatState();
}

/** 清除选中文本的全部标签与样式，只保留纯文本 */
function handleClearFormatting(): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const range = ensureTextSelection();
  if (!range || !editor.contains(range.commonAncestorContainer)) {
    return;
  }
  editor.focus();
  restoreSelection(range);
  clearFormattingInRange(editor, range);
  const nextEmbeds = syncEmbedsFromDom();
  emitUpdate({ embeds: nextEmbeds ?? props.component.embeds });
  savedRange = null;
  keepSelectionHighlight = false;
  clearCustomSelectionHighlight();
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  refreshFormatState();
}

function handleLineHeightChange(value: number): void {
  if (props.readonly) {
    return;
  }
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const range = isRangeWithinEditor(editor, savedRange)
    ? savedRange
    : saveSelection(editor);
  if (!range) {
    ElMessage.warning('请将光标置于需要设置行间距的段落中');
    return;
  }
  const applied = applyBlockLineHeight(editor, range, String(value));
  if (!applied) {
    ElMessage.warning('请将光标置于需要设置行间距的段落中');
    return;
  }
  emitUpdate();
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  restoreEditorSelection(range);
}

/** 创建可嵌入富文本的非文本组件 */
function createEmbedComponent(type: ComponentType): ComponentProps | null {
  const id = `${type}_${uuidv4()}`;
  let component: ComponentProps;
  switch (type) {
    case ComponentType.Image:
      component = createDefaultImageProps(id);
      break;
    case ComponentType.Video:
      component = createDefaultVideoProps(id);
      break;
    case ComponentType.Timeline:
      component = createDefaultTimelineProps(id);
      break;
    case ComponentType.ConnectionLine:
      component = createDefaultConnectionLineProps(id);
      break;
    case ComponentType.QRCode:
      component = createDefaultQRCodeProps(id);
      break;
    case ComponentType.IconAggregation:
      component = createDefaultIconAggregationProps(id);
      break;
    default:
      return null;
  }
  component.richTextLayout = {
    wrapMode: 'avoid',
    floatSide: 'left',
    blockAlign: 'left',
  };
  return component;
}

type CaretRangeDocument = Document & {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

/** 获取拖放落点对应的文本插入 Range（超出编辑区则追加到末尾） */
function getDropRange(editor: HTMLElement, event: DragEvent): Range {
  const doc = document as CaretRangeDocument;
  let range: Range | null = null;
  if (typeof doc.caretRangeFromPoint === 'function') {
    range = doc.caretRangeFromPoint(event.clientX, event.clientY);
  } else if (typeof document.caretPositionFromPoint === 'function') {
    const position = document.caretPositionFromPoint(event.clientX, event.clientY);
    if (position) {
      range = document.createRange();
      range.setStart(position.offsetNode, position.offset);
      range.collapse(true);
    }
  }
  if (!range || !editor.contains(range.commonAncestorContainer)) {
    const endRange = document.createRange();
    endRange.selectNodeContents(editor);
    endRange.collapse(false);
    return endRange;
  }
  const anchor = findClosestAnchor(range.commonAncestorContainer);
  if (anchor && anchor.parentNode) {
    const afterRange = document.createRange();
    afterRange.setStartAfter(anchor);
    afterRange.collapse(true);
    return afterRange;
  }
  return range;
}

function handleEditorDragOver(event: DragEvent): void {
  if (props.readonly) {
    return;
  }
  const types = event.dataTransfer?.types;
  if (types && Array.from(types).includes('componentType')) {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }
}

function handleEditorDrop(event: DragEvent): void {
  if (props.readonly) {
    return;
  }
  const rawType = event.dataTransfer?.getData('componentType');
  if (!rawType) {
    return;
  }
  const type = rawType as ComponentType;
  if (!isEmbeddableComponentType(type)) {
    // 不可嵌入类型继续冒泡给画布 onDrop，按独立组件放置
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const editor = editorRef.value;
  if (!editor) {
    return;
  }
  const newComponent = createEmbedComponent(type);
  if (!newComponent) {
    return;
  }
  const range = getDropRange(editor, event);
  range.deleteContents();
  const anchor = createRichTextAnchor(newComponent.id);
  applyRichTextAnchorStyle(anchor, newComponent);
  range.insertNode(anchor);

  const afterRange = document.createRange();
  afterRange.setStartAfter(anchor);
  afterRange.collapse(true);
  restoreSelection(afterRange);
  editor.focus();

  const nextEmbeds = [...props.component.embeds, newComponent];
  emitUpdate({ embeds: nextEmbeds });
  applyAllAnchorStyles();
  scheduleOverlayUpdate();
  scheduleAutoHeight();
  emit('select', newComponent.id);
}

function handleEmbedMouseDown(embed: ComponentProps, event: MouseEvent): void {
  if (props.readonly) {
    return;
  }
  event.preventDefault();
  emit('select', embed.id);
}

function removeEmbed(embedId: string): void {
  if (props.readonly) {
    return;
  }
  const anchor = findAnchor(embedId);
  anchor?.remove();
  const nextEmbeds = props.component.embeds.filter((embed) => embed.id !== embedId);
  const nextMeasured = { ...embedMeasuredHeights.value };
  delete nextMeasured[embedId];
  embedMeasuredHeights.value = nextMeasured;
  emitUpdate({ embeds: nextEmbeds });
  if (props.selectedId === embedId) {
    emit('select', '');
  }
  scheduleOverlayUpdate();
  scheduleAutoHeight();
}

function embedItemStyle(embed: ComponentProps): Record<string, string> {
  const rect = overlayRects.value[embed.id];
  if (!rect) {
    return {
      position: 'absolute',
      left: '0px',
      top: '0px',
      width: '0px',
      height: '0px',
      visibility: 'hidden',
      pointerEvents: 'none',
    };
  }
  return {
    position: 'absolute',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: embed.height > 0 ? `${rect.height}px` : 'auto',
    padding: `${embed.padding.top}px ${embed.padding.right}px ${embed.padding.bottom}px ${embed.padding.left}px`,
    border: `${embed.borderWidth}px ${embed.borderStyle} ${embed.borderColor}`,
    backgroundColor: embed.backgroundColor !== 'transparent' ? embed.backgroundColor : 'transparent',
    visibility: 'visible',
    pointerEvents: props.readonly ? 'none' : 'auto',
  };
}

/** 模板中按类型分发业务组件所需的属性断言函数 */
function asImageProps(component: ComponentProps): ImageProps {
  return component as ImageProps;
}
function asVideoProps(component: ComponentProps): VideoProps {
  return component as VideoProps;
}
function asTimelineProps(component: ComponentProps): TimelineProps {
  return component as TimelineProps;
}
function asConnectionLineProps(component: ComponentProps): ConnectionLineProps {
  return component as ConnectionLineProps;
}
function asQRCodeProps(component: ComponentProps): QRCodeProps {
  return component as QRCodeProps;
}
function asIconAggregationProps(component: ComponentProps): IconAggregationProps {
  return component as IconAggregationProps;
}

watch(
  () => props.component.content,
  (value) => {
    const editor = editorRef.value;
    if (!editor) {
      return;
    }
    if (!props.readonly && document.activeElement === editor) {
      return;
    }
    if (editor.innerHTML !== (value || '')) {
      editor.innerHTML = value || '';
    }
    applyAllAnchorStyles();
    scheduleOverlayUpdate();
    scheduleAutoHeight();
  },
);

watch(
  () => props.component.embeds,
  () => {
    const validIds = new Set(props.component.embeds.map((embed) => embed.id));
    const nextMeasured: Record<string, number> = {};
    for (const [id, height] of Object.entries(embedMeasuredHeights.value)) {
      if (validIds.has(id)) {
        nextMeasured[id] = height;
      }
    }
    embedMeasuredHeights.value = nextMeasured;
    applyAllAnchorStyles();
    scheduleOverlayUpdate();
    scheduleAutoHeight();
  },
  { deep: true },
);

onMounted(() => {
  renderEditorContent();
  document.addEventListener('selectionchange', updateSavedSelection);
  document.addEventListener('mousedown', handleDocumentMouseDown, true);
  window.addEventListener('resize', handleWindowResize);
  if (typeof ResizeObserver !== 'undefined') {
    rootResizeObserver = new ResizeObserver(() => {
      scheduleOverlayUpdate();
      scheduleAutoHeight();
    });
    if (rootRef.value) {
      rootResizeObserver.observe(rootRef.value);
    }
  }
  if (!props.readonly) {
    scheduleAutoHeight();
  }
  nextTick(() => {
    renderEditorContent();
    updateOverlayRects();
  });
  if (document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      scheduleOverlayUpdate();
    });
  }
});

onBeforeUnmount(() => {
  unmounted = true;
  document.removeEventListener('selectionchange', updateSavedSelection);
  document.removeEventListener('mousedown', handleDocumentMouseDown, true);
  clearCustomSelectionHighlight();
  window.removeEventListener('resize', handleWindowResize);
  rootResizeObserver?.disconnect();
  rootResizeObserver = null;
  if (overlayRaf !== null) {
    cancelAnimationFrame(overlayRaf);
    overlayRaf = null;
  }
  if (autoHeightRaf !== null) {
    cancelAnimationFrame(autoHeightRaf);
    autoHeightRaf = null;
  }
  if (selectionRestoreTimer !== null) {
    window.clearTimeout(selectionRestoreTimer);
    selectionRestoreTimer = null;
  }
});
</script>

<template>
  <div
    ref="rootRef"
    class="rich-text-component"
    :class="{ 'is-fixed-height': !readonly && component.height > 0 }"
  >
    <!-- 文本样式工具栏（仅编辑态显示；除具体控件外，整条顶栏可拖动组件） -->
    <div v-if="!readonly" class="rich-text-toolbar">
      <span class="rich-text-drag-handle" title="按住拖动富文本组件">⋮⋮</span>
      <div class="rich-text-toolbar-controls">
        <span class="rich-text-toolbar-item">
          <span class="rt-toolbar-label">字体：</span>
          <span class="rich-text-control rich-text-no-drag" @mousedown.stop.prevent="handleToolbarControlMouseDown">
            <el-select
              v-model="fontFamilyValue"
              size="small"
              class="rt-select rt-font-family"
              placeholder="字体"
              @change="handleFontFamilyChange"
            >
              <el-option
                v-for="item in fontFamilyOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </span>
        </span>
        <span class="rich-text-toolbar-item">
          <span class="rt-toolbar-label">字号：</span>
          <span class="rich-text-control rich-text-no-drag" @mousedown.stop.prevent="handleToolbarControlMouseDown">
            <el-select
              v-model="fontSizeValue"
              size="small"
              class="rt-select rt-font-size"
              placeholder="字号"
              @change="handleFontSizeChange"
            >
              <el-option
                v-for="size in fontSizeOptions"
                :key="size"
                :label="`${size}px`"
                :value="size"
              />
            </el-select>
          </span>
        </span>
        <span class="rich-text-toolbar-item">
          <span class="rt-toolbar-label">文本色：</span>
          <span class="rich-text-control rich-text-no-drag" @mousedown.stop.prevent="handleToolbarControlMouseDown">
            <el-color-picker
              :model-value="fontColor"
              size="small"
              title="文本颜色"
              @update:model-value="(value: string | null) => handleFontColorChange(value)"
            />
          </span>
        </span>
        <span class="rich-text-toolbar-item">
          <span class="rt-toolbar-label">背景色：</span>
          <span class="rich-text-control rich-text-no-drag" @mousedown.stop.prevent="handleToolbarControlMouseDown">
            <el-color-picker
              :model-value="textBgColor"
              size="small"
              title="背景色"
              @update:model-value="(value: string | null) => handleBgColorChange(value)"
            />
          </span>
        </span>
        <span class="rich-text-toolbar-item">
          <span class="rt-toolbar-label">段落行间距：</span>
          <span class="rich-text-control rich-text-no-drag" @mousedown.stop.prevent="handleToolbarControlMouseDown">
            <el-select
              v-model="lineHeightValue"
              size="small"
              class="rt-select rt-line-height"
              placeholder="行间距"
              @change="handleLineHeightChange"
            >
              <el-option
                v-for="line in lineHeightOptions"
                :key="line"
                :label="`行距 ${line}`"
                :value="line"
              />
            </el-select>
          </span>
        </span>
        <span class="rich-text-toolbar-item">
          <span class="rich-text-control rich-text-no-drag rt-style-buttons" @mousedown.stop>
            <button
              type="button"
              class="rt-icon-btn rt-btn-bold"
              :class="{ 'is-active': boldActive }"
              title="加粗"
              aria-label="加粗"
              @mousedown.prevent
              @click.stop="handleBoldToggle"
            >
              B
            </button>
            <button
              type="button"
              class="rt-icon-btn rt-btn-strike"
              :class="{ 'is-active': strikeActive }"
              title="删除线"
              aria-label="删除线"
              @mousedown.prevent
              @click.stop="handleStrikeToggle"
            >
              S
            </button>
            <button
              type="button"
              class="rt-icon-btn rt-btn-broom"
              title="清除格式（仅保留纯文本）"
              aria-label="清除格式"
              @mousedown.prevent
              @click.stop="handleClearFormatting"
            >
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M11 2.5v4.5" />
                <path d="M8 7h6l1.5 6.5h-9z" />
                <path d="M9 9.5v2.9M11 9.5v2.9M13 9.5v2.9" />
              </svg>
            </button>
          </span>
          <span class="rich-text-control rich-text-no-drag rt-align-buttons" @mousedown.stop>
            <button
              type="button"
              class="rt-icon-btn"
              title="左对齐"
              aria-label="左对齐"
              @mousedown.prevent
              @click.stop="handleAlignChange('left')"
            >
              <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M2 3h10M2 6h6M2 9h10M2 12h6" />
              </svg>
            </button>
            <button
              type="button"
              class="rt-icon-btn"
              title="居中对齐"
              aria-label="居中对齐"
              @mousedown.prevent
              @click.stop="handleAlignChange('center')"
            >
              <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M2 3h10M4 6h6M2 9h10M4 12h6" />
              </svg>
            </button>
            <button
              type="button"
              class="rt-icon-btn"
              title="右对齐"
              aria-label="右对齐"
              @mousedown.prevent
              @click.stop="handleAlignChange('right')"
            >
              <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M2 3h10M6 6h6M2 9h10M6 12h6" />
              </svg>
            </button>
            <button
              type="button"
              class="rt-icon-btn"
              title="两端对齐"
              aria-label="两端对齐"
              @mousedown.prevent
              @click.stop="handleAlignChange('justify')"
            >
              <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M2 3h10M2 6h10M2 9h10M2 12h10" />
              </svg>
            </button>
          </span>
        </span>
      </div>
    </div>

    <div
      ref="bodyRef"
      class="rich-text-body"
      @dragover.capture="handleEditorDragOver"
      @drop.capture="handleEditorDrop"
    >
      <div
        ref="editorRef"
        class="rich-text-editor"
        :class="{ 'is-readonly': readonly, 'rich-text-no-drag': !readonly }"
        :contenteditable="readonly ? 'false' : 'true'"
        data-placeholder="请输入正文内容，可从左侧拖入图片、视频等组件"
        @input="handleEditorInput"
        @mousedown="handleEditorMouseDown"
        @focus="handleEditorFocus"
        @blur="handleEditorBlur"
        @keyup="updateSavedSelection"
        @mouseup="updateSavedSelection"
        @scroll="scheduleOverlayUpdate"
      ></div>

      <!-- 嵌入组件浮层：覆盖在隐藏的流内锚点上 -->
      <div class="rich-text-overlay">
        <div
          v-for="embed in component.embeds"
          :key="embed.id"
          class="rich-text-embed-item"
          :class="{
            'is-selected': !readonly && selectedId === embed.id,
            'has-embed-border': !readonly,
            'rich-text-no-drag': !readonly,
          }"
          :data-embed-id="embed.id"
          :style="embedItemStyle(embed)"
          @mousedown.stop="handleEmbedMouseDown(embed, $event)"
          @click.stop
        >
          <div
            v-if="!readonly"
            class="rich-text-embed-toolbar"
            @mousedown.stop.prevent
            @click.stop
          >
            <span class="rich-text-embed-name">{{ embed.name }}</span>
            <el-icon
              class="rich-text-embed-delete"
              @mousedown.stop.prevent
              @click.stop="removeEmbed(embed.id)"
            >
              <Close />
            </el-icon>
          </div>

          <ImageComponent
            v-if="embed.type === ComponentType.Image"
            :component="asImageProps(embed)"
            :readonly="readonly"
          />
          <VideoComponent
            v-else-if="embed.type === ComponentType.Video"
            :component="asVideoProps(embed)"
            :readonly="readonly"
          />
          <TimelineComponent
            v-else-if="embed.type === ComponentType.Timeline"
            :component="asTimelineProps(embed)"
            :readonly="readonly"
          />
          <ConnectionLineComponent
            v-else-if="embed.type === ComponentType.ConnectionLine"
            :component="asConnectionLineProps(embed)"
            :readonly="readonly"
          />
          <QRCodeComponent
            v-else-if="embed.type === ComponentType.QRCode"
            :component="asQRCodeProps(embed)"
            :readonly="readonly"
          />
          <IconAggregationComponent
            v-else-if="embed.type === ComponentType.IconAggregation"
            :component="asIconAggregationProps(embed)"
            :readonly="readonly"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rich-text-component {
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
}

:global(::highlight(rich-text-format-selection)) {
  background-color: #3390ff;
  color: #ffffff;
}

.rich-text-component.is-fixed-height {
  height: 100%;
}

.rich-text-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 4px 86px 4px 6px;
  cursor: move;
  user-select: none;
  background-color: #fafcff;
  border-bottom: 1px solid #eef1f7;
  box-sizing: border-box;
}

.rich-text-drag-handle {
  flex-shrink: 0;
  padding: 2px 4px;
  font-size: 12px;
  line-height: 1;
  color: #a3abbd;
  cursor: move;
  letter-spacing: -1px;
}

.rich-text-toolbar-controls {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.rich-text-toolbar-item {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}

.rt-toolbar-label {
  flex-shrink: 0;
  font-size: 12px;
  line-height: 1;
  color: #606266;
  white-space: nowrap;
}

.rich-text-control {
  display: inline-flex;
  align-items: center;
  cursor: default;
}

.rt-style-buttons,
.rt-align-buttons {
  gap: 2px;
}

.rt-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  font-size: 13px;
  line-height: 1;
  color: #606266;
  cursor: pointer;
  background-color: #ffffff;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  box-sizing: border-box;
}

.rt-icon-btn:hover {
  color: #409eff;
  background-color: #ecf5ff;
  border-color: #b3d8ff;
}

.rt-icon-btn.is-active {
  color: #409eff;
  background-color: #e6f0ff;
  border-color: #79bbff;
}

.rt-btn-bold {
  font-weight: 800;
}

.rt-btn-strike {
  text-decoration: line-through;
}

.rt-select {
  width: 88px;
}

.rt-font-family {
  width: 102px;
}

.rt-font-size {
  width: 72px;
}

.rt-line-height {
  width: 92px;
}

.rich-text-toolbar-controls :deep(.el-select__wrapper) {
  min-height: 24px;
  padding: 0 6px;
  font-size: 12px;
}

.rich-text-body {
  position: relative;
  min-height: 100px;
}

.rich-text-component.is-fixed-height .rich-text-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.rich-text-editor {
  min-height: 100px;
  padding: 12px;
  cursor: text;
  font-family: 'Microsoft YaHei', sans-serif;
  font-size: 16px;
  line-height: 1.6;
  color: #333333;
  word-break: break-word;
  outline: none;
  box-sizing: border-box;
}

.rich-text-component.is-fixed-height .rich-text-editor {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.rich-text-editor:empty::before {
  color: #c0c4cc;
  content: attr(data-placeholder);
  pointer-events: none;
}

.rich-text-editor.is-readonly:empty::before {
  content: '';
}

.rich-text-editor :deep(p) {
  margin: 0 0 0.5em;
}

.rich-text-editor :deep(.rich-text-embed-anchor) {
  visibility: hidden;
  pointer-events: none;
}

.rich-text-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}

.rich-text-embed-item {
  box-sizing: border-box;
}

.rich-text-embed-item.has-embed-border {
  outline: 1px dashed #409eff;
  outline-offset: 1px;
}

.rich-text-embed-item.is-selected {
  outline: 2px solid #409eff;
  outline-offset: 1px;
}

.rich-text-embed-toolbar {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  background-color: rgba(255, 255, 255, 0.9);
  border-bottom-left-radius: 4px;
}

.rich-text-embed-name {
  font-size: 11px;
  line-height: 1;
  color: #909399;
  user-select: none;
}

.rich-text-embed-delete {
  font-size: 14px;
  line-height: 1;
  color: #909399;
  cursor: pointer;
}

.rich-text-embed-delete:hover {
  color: #f56c6c;
}
</style>
