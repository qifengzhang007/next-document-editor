<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import type { CodeBlockProps } from '../../types/article';

hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('python', python);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('java', java);
hljs.registerLanguage('go', go);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('markdown', markdown);

const props = defineProps<{
  component: CodeBlockProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = -1;
let disposed = false;

const codeText = computed(() => props.component.code ?? '');
const language = computed(() => (props.component.language || 'plaintext').toLowerCase());
const titleText = computed(() => (props.component.title ?? '').trim());
const showLineNumbers = computed(() => props.component.showLineNumbers !== false);
const wrapLines = computed(() => Boolean(props.component.wrapLines));
const isDark = computed(() => (props.component.theme ?? 'dark') !== 'light');
const fontSize = computed(() => {
  const size = props.component.fontSize;
  return typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 13;
});

const highlightedHtml = computed(() => {
  const code = codeText.value;
  if (!code) return '';
  try {
    const lang = language.value;
    if (hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
    }
    return hljs.highlight(code, { language: 'plaintext', ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(code);
  }
});

const lineNumbers = computed(() => {
  const count = Math.max(1, codeText.value.split('\n').length);
  return Array.from({ length: count }, (_, index) => index + 1);
});

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function handleCopy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(codeText.value);
    ElMessage.success('代码已复制');
  } catch {
    ElMessage.warning('当前环境不支持自动复制，请手动选择代码复制');
  }
}

function measure(): void {
  if (disposed) return;
  const el = rootRef.value;
  if (!el) return;
  const height = Math.round(el.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
}

function setupResizeObserver(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (typeof ResizeObserver === 'undefined' || !rootRef.value) return;
  resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(rootRef.value);
}

onMounted(() => {
  nextTick(() => {
    measure();
    setupResizeObserver();
  });
});

watch(
  () => props.component,
  () => {
    nextTick(() => measure());
  },
  { deep: true },
);

onBeforeUnmount(() => {
  disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="code-block"
    :class="{ 'is-dark': isDark, 'is-light': !isDark }"
  >
    <div v-if="titleText || language" class="code-block-header">
      <span class="code-block-title">{{ titleText || language }}</span>
      <span class="code-block-lang">{{ language }}</span>
      <button
        type="button"
        class="code-block-copy export-hide"
        title="复制代码"
        @mousedown.stop
        @click.stop="handleCopy"
      >
        复制
      </button>
    </div>
    <div class="code-block-body">
      <div v-if="showLineNumbers" class="code-block-gutter" aria-hidden="true">
        <span
          v-for="line in lineNumbers"
          :key="line"
          class="code-block-line-number"
          :style="{ fontSize: `${fontSize}px` }"
        >{{ line }}</span>
      </div>
      <pre
        class="code-block-pre"
        :class="{ 'is-wrap': wrapLines }"
        :style="{ fontSize: `${fontSize}px` }"
      ><code class="hljs" v-html="highlightedHtml"></code></pre>
    </div>
  </div>
</template>

<style scoped>
.code-block {
  width: 100%;
  border-radius: 10px;
  overflow: hidden;
  box-sizing: border-box;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
}

.code-block.is-dark {
  --cb-bg: #1b1f2a;
  --cb-header-bg: #232838;
  --cb-border: rgba(255, 255, 255, 0.08);
  --cb-title: #e5e7eb;
  --cb-lang: #94a3b8;
  --cb-gutter: #64748b;
  --cb-text: #e2e8f0;
  --cb-keyword: #c792ea;
  --cb-string: #c3e88d;
  --cb-number: #f78c6c;
  --cb-comment: #6b7a90;
  --cb-function: #82aaff;
  --cb-type: #ffcb6b;
  --cb-attr: #f07178;
  --cb-tag: #f07178;
  --cb-meta: #89ddff;
  --cb-builtin: #89ddff;
}

.code-block.is-light {
  --cb-bg: #f8fafc;
  --cb-header-bg: #eef2f7;
  --cb-border: #e2e8f0;
  --cb-title: #1f2937;
  --cb-lang: #64748b;
  --cb-gutter: #94a3b8;
  --cb-text: #1f2937;
  --cb-keyword: #7c3aed;
  --cb-string: #15803d;
  --cb-number: #b45309;
  --cb-comment: #6b7280;
  --cb-function: #1d4ed8;
  --cb-type: #b45309;
  --cb-attr: #b91c1c;
  --cb-tag: #b91c1c;
  --cb-meta: #0369a1;
  --cb-builtin: #0369a1;
}

.code-block-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  background: var(--cb-header-bg);
  border-bottom: 1px solid var(--cb-border);
}

.code-block-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--cb-title);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.code-block-lang {
  font-size: 11px;
  color: var(--cb-lang);
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.code-block-copy {
  padding: 2px 8px;
  font-size: 11px;
  color: var(--cb-title);
  background: transparent;
  border: 1px solid var(--cb-border);
  border-radius: 5px;
  cursor: pointer;
}

.code-block-copy:hover {
  border-color: var(--cb-lang);
}

.code-block-body {
  display: flex;
  align-items: stretch;
  background: var(--cb-bg);
  overflow: auto;
}

.code-block-gutter {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 8px 12px 12px;
  text-align: right;
  color: var(--cb-gutter);
  line-height: 1.65;
  user-select: none;
  border-right: 1px solid var(--cb-border);
}

.code-block-line-number {
  display: block;
  font-variant-numeric: tabular-nums;
}

.code-block-pre {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 12px 14px;
  overflow-x: auto;
  color: var(--cb-text);
  line-height: 1.65;
  white-space: pre;
  tab-size: 2;
}

.code-block-pre.is-wrap {
  white-space: pre-wrap;
  word-break: break-word;
}

.code-block-pre code {
  display: block;
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  color: var(--cb-text);
  background: transparent;
  padding: 0;
  border-radius: 0;
  white-space: inherit;
}

.code-block :deep(.hljs-keyword),
.code-block :deep(.hljs-selector-tag),
.code-block :deep(.hljs-literal),
.code-block :deep(.hljs-section),
.code-block :deep(.hljs-doctag) {
  color: var(--cb-keyword);
}

.code-block :deep(.hljs-string),
.code-block :deep(.hljs-regexp),
.code-block :deep(.hljs-addition),
.code-block :deep(.hljs-template-tag) {
  color: var(--cb-string);
}

.code-block :deep(.hljs-number),
.code-block :deep(.hljs-symbol),
.code-block :deep(.hljs-bullet),
.code-block :deep(.hljs-variable) {
  color: var(--cb-number);
}

.code-block :deep(.hljs-comment),
.code-block :deep(.hljs-quote),
.code-block :deep(.hljs-deletion) {
  color: var(--cb-comment);
  font-style: italic;
}

.code-block :deep(.hljs-title),
.code-block :deep(.hljs-function),
.code-block :deep(.hljs-name) {
  color: var(--cb-function);
}

.code-block :deep(.hljs-type),
.code-block :deep(.hljs-class),
.code-block :deep(.hljs-title.class_) {
  color: var(--cb-type);
}

.code-block :deep(.hljs-attr),
.code-block :deep(.hljs-attribute),
.code-block :deep(.hljs-property) {
  color: var(--cb-attr);
}

.code-block :deep(.hljs-tag),
.code-block :deep(.hljs-selector-id),
.code-block :deep(.hljs-selector-class) {
  color: var(--cb-tag);
}

.code-block :deep(.hljs-meta),
.code-block :deep(.hljs-built_in),
.code-block :deep(.hljs-params),
.code-block :deep(.hljs-operator),
.code-block :deep(.hljs-punctuation) {
  color: var(--cb-builtin);
}
</style>
