<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Download } from '@element-plus/icons-vue';
import html2canvas from 'html2canvas';
import { getArticleById } from '../utils/storage';
import { getComponentLayoutHeight, getTopLevelComponents } from '../utils/layout';
import type { Article } from '../types/article';
import ComponentRenderer from '../components/bases/ComponentRenderer.vue';

const route = useRoute();
const articleId = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id;
const article = ref<Article | null>(null);
const previewRef = ref<HTMLElement | null>(null);
const loading = ref(true);

/** 顶层渲染组件（子组件由容器组件内部嵌套渲染） */
const topLevelComponents = computed(() =>
  article.value ? getTopLevelComponents(article.value.components) : [],
);

/** 根据组件位置计算预览容器所需的最小高度 */
const contentMinHeight = computed(() => {
  if (!article.value) return 600;
  const { components, containerConfig } = article.value;
  if (components.length === 0) return containerConfig.minHeight;
  let maxY = 0;
  for (const c of topLevelComponents.value) {
    const bottom = c.y + getComponentLayoutHeight(c);
    if (bottom > maxY) maxY = bottom;
  }
  return Math.max(maxY + 40, containerConfig.minHeight);
});

/** 文章整体宽度：取顶层组件（含承载排版的页面容器）右边界最大值 */
const articleWidth = computed(() => {
  let maxRight = 0;
  for (const c of topLevelComponents.value) {
    const right = c.x + c.margin.left + c.width + c.margin.right;
    if (right > maxRight) maxRight = right;
  }
  return maxRight;
});

/** 预览内容区宽度：按文章整体宽度收缩，配合 margin auto 实现整篇居中 */
const previewWidth = computed(() => {
  if (!article.value) return 0;
  const { containerConfig } = article.value;
  const baseWidth = containerConfig.terminal === 'mobile' ? 370 : articleWidth.value;
  return Math.max(baseWidth, containerConfig.minWidth);
});

onMounted(() => {
  const data = getArticleById(articleId);
  if (data) {
    article.value = data;
  } else {
    ElMessage.error('文章不存在');
  }
  loading.value = false;
});

async function handleExportImage(): Promise<void> {
  if (!previewRef.value) return;
  ElMessage.info('正在生成长图...');
  try {
    const canvas = await html2canvas(previewRef.value, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      logging: false,
      ignoreElements: (element) => element.classList.contains('relation-zoom-controls'),
    });
    const link = document.createElement('a');
    link.download = `${article.value?.title || 'article'}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    ElMessage.success('长图导出成功');
  } catch {
    ElMessage.error('长图导出失败');
  }
}
</script>

<template>
  <div class="article-preview">
    <header class="preview-header">
      <h2 class="preview-title">{{ article?.title || '文章预览' }}</h2>
      <el-button type="primary" :icon="Download" @click="handleExportImage">
        导出长图
      </el-button>
    </header>

    <div v-if="loading" class="preview-loading">
      <el-skeleton :rows="10" animated />
    </div>

    <div v-else-if="!article" class="preview-empty">
      <el-empty description="文章不存在" />
    </div>

    <div
      v-else
      ref="previewRef"
      class="preview-content"
      :style="{
        position: 'relative',
        width: `${previewWidth}px`,
        minHeight: `${contentMinHeight}px`,
        margin: '24px auto',
        backgroundColor: '#fff',
        padding: '20px',
        boxSizing: 'border-box',
      }"
    >
      <ComponentRenderer
        v-for="component in topLevelComponents"
        :key="component.id"
        :component="component"
        :all-components="article.components"
        readonly
      />
    </div>
  </div>
</template>

<style scoped>
.article-preview {
  min-height: 100vh;
  background-color: #f0f2f5;
  text-align: left;
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background-color: #fff;
  border-bottom: 1px solid #e4e7ed;
  position: sticky;
  top: 0;
  z-index: 100;
}

.preview-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.preview-loading,
.preview-empty {
  display: flex;
  justify-content: center;
  padding: 40px 20px;
}

.preview-content {
  margin: 24px auto;
  padding: 20px;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}
</style>
