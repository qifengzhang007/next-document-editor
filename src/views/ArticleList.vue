<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Edit, Plus, View } from '@element-plus/icons-vue'
import { getArticleList } from '../utils/storage'
import type { ArticleListItem } from '../types/article'

const router = useRouter()

/** 每页展示条数 */
const PAGE_SIZE = 20

/** 文章列表数据 */
const articleList = ref<ArticleListItem[]>(getArticleList())

/** 当前页码 */
const currentPage = ref(1)

/** 当前页展示的数据 */
const pagedArticles = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return articleList.value.slice(start, start + PAGE_SIZE)
})

/** 格式化时间为 YYYY-MM-DD HH:mm */
function formatTime(time: string): string {
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const pad = (value: number): string => String(value).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

/** 跳转到文章编排器页面（新建文章） */
function handleCreate(): void {
  router.push('/editor')
}

/** 在新窗口预览文章 */
function handlePreview(id: string): void {
  window.open(`/preview/${id}`, '_blank')
}

/** 跳转到文章编排器页面（编辑文章） */
function handleEdit(id: string): void {
  router.push(`/editor/${id}`)
}
</script>

<template>
  <div class="article-list">
    <el-card class="article-list-card">
      <div class="header">
        <h2 class="title">文章列表</h2>
        <el-button type="primary" :icon="Plus" @click="handleCreate" />
      </div>

      <el-table v-if="articleList.length > 0" :data="pagedArticles" style="width: 100%">
        <el-table-column prop="title" label="文章标题" min-width="320" />
        <el-table-column prop="creator" label="创建者" width="160" />
        <el-table-column label="生成时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button type="primary" link @click="handlePreview(row.id)">
              <el-icon><View /></el-icon>
            </el-button>
            <el-button type="primary" link @click="handleEdit(row.id)">
              <el-icon><Edit /></el-icon>
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty
        v-else
        description="暂无文章，点击右上角 + 创建第一篇文章"
      />

      <el-pagination
        v-if="articleList.length > 0"
        v-model:current-page="currentPage"
        class="pagination"
        layout="total, prev, pager, next"
        :page-size="PAGE_SIZE"
        :total="articleList.length"
      />
    </el-card>
  </div>
</template>

<style scoped>
.article-list {
  padding: 20px;
}

.article-list-card {
  text-align: left;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.title {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
  color: var(--text-h);
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>
