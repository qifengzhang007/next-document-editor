<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Edit, MagicStick, Plus, Search, View, Warning } from '@element-plus/icons-vue'
import {
  StorageQuotaError,
  deleteArticle,
  getAllArticles,
  getArticleById,
  getArticleList,
  saveArticle,
} from '../utils/storage'
import {
  buildStatusTransition,
  getArticleStatusMeta,
  type WorkflowAction,
} from '../utils/articleWorkflow'
import { downloadJsonFile } from '../utils/fileDownload'
import AiCreateImportDialog from '../components/dialogs/AiCreateImportDialog.vue'
import type { Article, ArticleListItem, ArticleStatus } from '../types/article'

const router = useRouter()

/** 每页展示条数 */
const PAGE_SIZE = 20

type FilterStatus = 'all' | ArticleStatus

const WORKFLOW_ACTIONS: readonly WorkflowAction[] = [
  'submit',
  'publish',
  'reject',
  'withdraw-review',
  'unpublish',
]

const WORKFLOW_SUCCESS_TEXT: Record<WorkflowAction, string> = {
  submit: '已提交审核',
  publish: '已通过并发布',
  reject: '已驳回为草稿',
  'withdraw-review': '已撤回送审',
  unpublish: '已撤回发布',
}

/** 文章列表摘要与完整对象缓存（完整对象用于状态流转与导出） */
const articleList = ref<ArticleListItem[]>(getArticleList())
const fullArticles = ref<Article[]>(getAllArticles())

/** 当前状态筛选与页码 */
const filterStatus = ref<FilterStatus>('all')
const keyword = ref('')
const currentPage = ref(1)
const aiDialogVisible = ref(false)

/** 状态筛选计数：始终基于全部列表统计，不受当前筛选影响 */
const statusCounts = computed(() => {
  const counts: Record<FilterStatus, number> = {
    all: articleList.value.length,
    pending_review: 0,
    draft: 0,
    published: 0,
  }
  for (const item of articleList.value) {
    if (item.status === 'pending_review' || item.status === 'draft' || item.status === 'published') {
      counts[item.status] += 1
    }
  }
  return counts
})

/** 先按状态与关键词筛选，再按 updatedAt 倒序（无效日期按 0 处理，同值保持原顺序） */
const filteredArticles = computed(() => {
  const status = filterStatus.value
  const kw = keyword.value.trim().toLowerCase()
  return articleList.value
    .filter((item) => {
      if (status !== 'all' && item.status !== status) return false
      if (!kw) return true
      return (
        (item.title ?? '').toLowerCase().includes(kw) ||
        (item.creator ?? '').toLowerCase().includes(kw)
      )
    })
    .map((article, index) => ({ article, index }))
    .sort((a, b) => {
      const timeA = Date.parse(a.article.updatedAt)
      const timeB = Date.parse(b.article.updatedAt)
      const safeA = Number.isFinite(timeA) ? timeA : 0
      const safeB = Number.isFinite(timeB) ? timeB : 0
      return safeB - safeA || a.index - b.index
    })
    .map(({ article }) => article)
})

const maxPage = computed(() =>
  Math.max(1, Math.ceil(filteredArticles.value.length / PAGE_SIZE)),
)

/** 当前页展示的数据 */
const pagedArticles = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredArticles.value.slice(start, start + PAGE_SIZE)
})

function clampCurrentPage(): void {
  if (currentPage.value > maxPage.value) {
    currentPage.value = maxPage.value
  } else if (currentPage.value < 1) {
    currentPage.value = 1
  }
}

watch(filterStatus, () => {
  currentPage.value = 1
})

watch(keyword, () => {
  currentPage.value = 1
})

watch(
  () => filteredArticles.value.length,
  () => {
    clampCurrentPage()
  },
)

/** 重新从 storage 读取摘要与完整对象 */
function refreshList(): void {
  articleList.value = getArticleList()
  fullArticles.value = getAllArticles()
  clampCurrentPage()
}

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

function hasReviewComment(row: ArticleListItem): boolean {
  return row.status === 'draft' && Boolean(row.reviewComment && row.reviewComment.trim())
}

function sanitizeFileName(title: string): string {
  const cleaned = (title || '未命名文档')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
    .replace(/[. ]+$/g, '')
  return (cleaned || '未命名文档').slice(0, 120)
}

function getFullArticle(id: string): Article | undefined {
  return fullArticles.value.find((item) => item.id === id) ?? getArticleById(id)
}

function isDialogCancel(error: unknown): boolean {
  return error === 'cancel' || error === 'close'
}

function exportArticleJson(article: Article): void {
  downloadJsonFile(article, `${sanitizeFileName(article.title)}.json`)
}

/** 本地存储空间不足时，提供一键导出当前文档 JSON 备份 */
function promptQuotaBackup(article: Article): void {
  ElMessageBox.confirm(
    '本地存储空间不足，状态未能保存。建议先导出该文档 JSON 备份或清理不需要的文档。',
    '本地存储空间不足',
    {
      type: 'warning',
      confirmButtonText: '导出 JSON 备份',
      cancelButtonText: '知道了',
    },
  )
    .then(() => {
      exportArticleJson(article)
      ElMessage.success('已导出 JSON 备份')
    })
    .catch(() => {
      // 用户取消备份或下载框关闭，无需额外报错
    })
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

/** AI 创作导入成功回调：切回全部并按 updatedAt 置顶展示 */
function handleImported(article: Article): void {
  refreshList()
  filterStatus.value = 'all'
  currentPage.value = 1
  const statusLabel = getArticleStatusMeta(article.status).label
  ElMessage.success(`已导入《${article.title}》，当前状态：${statusLabel}`)
}

async function handleRowAction(row: ArticleListItem, action: WorkflowAction): Promise<void> {
  const full = getFullArticle(row.id)
  if (!full) {
    ElMessage.error('未找到该文档，可能已被删除')
    refreshList()
    return
  }

  try {
    let comment: string | undefined
    if (action === 'publish') {
      await ElMessageBox.confirm(`确认通过并发布《${full.title}》？`, '审核通过', {
        type: 'success',
        confirmButtonText: '确认发布',
        cancelButtonText: '取消',
      })
    } else if (action === 'reject') {
      const result = await ElMessageBox.prompt('请输入驳回原因，作者修改后可重新送审', '驳回为草稿', {
        inputType: 'textarea',
        inputPlaceholder: '例如：第 2 页数据来源需补充日期与链接',
        inputValidator: (val) => Boolean(val && val.trim()) || '驳回意见不能为空',
        confirmButtonText: '确认驳回',
        cancelButtonText: '取消',
      })
      comment = result.value
    } else if (action === 'unpublish') {
      await ElMessageBox.confirm('撤回后该文档将回到草稿状态，确认撤回发布？', '撤回发布', {
        type: 'warning',
        confirmButtonText: '确认撤回',
        cancelButtonText: '取消',
      })
    }

    const next = buildStatusTransition(full, action, comment)
    saveArticle(next)
    refreshList()
    ElMessage.success(WORKFLOW_SUCCESS_TEXT[action])
  } catch (error) {
    if (isDialogCancel(error)) {
      return
    }
    if (error instanceof StorageQuotaError) {
      promptQuotaBackup(full)
      return
    }
    const message = error instanceof Error && error.message ? error.message : '操作失败'
    ElMessage.error(message)
  }
}

function handleExportJson(row: ArticleListItem): void {
  const full = getFullArticle(row.id)
  if (!full) {
    ElMessage.error('未找到该文档，无法导出')
    return
  }
  try {
    exportArticleJson(full)
    ElMessage.success('已导出 JSON')
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : '导出失败'
    ElMessage.error(message)
  }
}

async function handleDelete(row: ArticleListItem): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确定删除文档《${row.title}》吗？删除后不可恢复。`,
      '删除文档',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
      },
    )
    deleteArticle(row.id)
    refreshList()
    ElMessage.success('已删除文档')
  } catch (error) {
    if (isDialogCancel(error)) {
      return
    }
    const message = error instanceof Error && error.message ? error.message : '删除失败'
    ElMessage.error(message)
  }
}

function isWorkflowAction(value: string): value is WorkflowAction {
  return (WORKFLOW_ACTIONS as readonly string[]).includes(value)
}

function handleMenuCommand(row: ArticleListItem, command: string | number | object): void {
  const cmd = String(command)
  if (cmd === 'export-json') {
    void handleExportJson(row)
  } else if (cmd === 'delete') {
    void handleDelete(row)
  } else if (isWorkflowAction(cmd)) {
    void handleRowAction(row, cmd)
  }
}
</script>

<template>
  <div class="article-list">
    <el-card class="article-list-card" shadow="never">
      <div class="header">
        <div class="header-text">
          <div class="brand-line">
            <span class="brand-logo">N</span>
            <h2 class="title">文章列表</h2>
          </div>
          <p class="subtitle">下一代文档创作系统(NextDocCreator) · 组件化文档创作、审核与展示</p>
        </div>
        <div class="header-actions">
          <el-button
            type="primary"
            :icon="MagicStick"
            data-testid="open-ai-dialog-btn"
            @click="aiDialogVisible = true"
          >
            AI 创作 / 导入
          </el-button>
          <el-button
            type="primary"
            :icon="Plus"
            class="create-btn"
            title="手动新建文章"
            aria-label="新建文章"
            @click="handleCreate"
          />
        </div>
      </div>

      <div class="filter-bar">
        <el-radio-group v-model="filterStatus" class="status-filter">
          <el-radio-button value="all">全部 ({{ statusCounts.all }})</el-radio-button>
          <el-radio-button value="pending_review">
            待审核 ({{ statusCounts.pending_review }})
          </el-radio-button>
          <el-radio-button value="draft">草稿 ({{ statusCounts.draft }})</el-radio-button>
          <el-radio-button value="published">
            已发布 ({{ statusCounts.published }})
          </el-radio-button>
        </el-radio-group>
        <el-input
          v-model="keyword"
          class="keyword-search"
          clearable
          placeholder="搜索标题或创建者"
          :prefix-icon="Search"
        />
      </div>

      <div v-if="filteredArticles.length > 0" class="table-container">
        <el-table :data="pagedArticles" row-key="id" style="width: 100%">
          <el-table-column label="文章标题" min-width="280">
            <template #default="{ row }">
              <div class="title-cell">
                <div class="title-row">
                  <el-button
                    type="primary"
                    link
                    class="title-link"
                    :title="row.title + '（点击在新页面预览）'"
                    @click="handlePreview(row.id)"
                  >
                    <span class="title-text">{{ row.title }}</span>
                  </el-button>
                  <el-tag
                    v-if="row.source === 'ai'"
                    size="small"
                    type="info"
                    effect="plain"
                    class="ai-tag"
                  >
                    AI
                  </el-tag>
                </div>
                <el-tooltip
                  v-if="hasReviewComment(row)"
                  :content="`上次审核意见：${row.reviewComment}`"
                  placement="top"
                  :show-after="200"
                >
                  <div class="review-comment-line">上次审核意见：{{ row.reviewComment }}</div>
                </el-tooltip>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <div class="status-cell">
                <el-tag :type="getArticleStatusMeta(row.status).tagType" size="small">
                  {{ getArticleStatusMeta(row.status).label }}
                </el-tag>
                <el-tooltip
                  v-if="hasReviewComment(row)"
                  :content="`上次审核意见：${row.reviewComment}`"
                  placement="top"
                  :show-after="200"
                >
                  <el-icon class="review-warning-icon" aria-label="查看驳回意见">
                    <Warning />
                  </el-icon>
                </el-tooltip>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="页数" width="90">
            <template #default="{ row }">{{ row.pageCount }} 页</template>
          </el-table-column>

          <el-table-column
            prop="creator"
            label="创建者"
            width="130"
            show-overflow-tooltip
          />

          <el-table-column label="更新时间" width="170">
            <template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
          </el-table-column>

          <el-table-column label="操作" width="260" fixed="right">
            <template #default="{ row }">
              <div class="action-cell">
                <el-button
                  size="small"
                  class="preview-btn"
                  title="预览"
                  aria-label="预览"
                  :icon="View"
                  @click="handlePreview(row.id)"
                />
                <el-button
                  size="small"
                  class="edit-btn"
                  title="编辑"
                  aria-label="编辑"
                  :icon="Edit"
                  @click="handleEdit(row.id)"
                />
                <el-dropdown
                  trigger="click"
                  @command="handleMenuCommand(row, $event)"
                >
                  <el-button size="small" aria-label="更多操作" title="更多操作">
                    更多
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item v-if="row.status === 'draft'" command="submit">
                        提交审核
                      </el-dropdown-item>
                      <template v-else-if="row.status === 'pending_review'">
                        <el-dropdown-item command="publish">通过并发布</el-dropdown-item>
                        <el-dropdown-item command="reject">驳回为草稿</el-dropdown-item>
                        <el-dropdown-item command="withdraw-review">撤回送审</el-dropdown-item>
                      </template>
                      <el-dropdown-item
                        v-else-if="row.status === 'published'"
                        command="unpublish"
                      >
                        撤回发布
                      </el-dropdown-item>
                      <el-dropdown-item divided command="export-json">
                        导出 JSON
                      </el-dropdown-item>
                      <el-dropdown-item command="delete">
                        <span class="danger-menu-text">删除文档</span>
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <el-empty
        v-else
        :description="articleList.length === 0 ? '暂无文档' : '当前状态下暂无文档'"
      >
        <el-button
          v-if="articleList.length === 0"
          type="primary"
          size="small"
          :icon="MagicStick"
          @click="aiDialogVisible = true"
        >
          去 AI 创作
        </el-button>
        <el-button v-else size="small" @click="filterStatus = 'all'">
          查看全部
        </el-button>
      </el-empty>

      <el-pagination
        v-if="filteredArticles.length > 0"
        v-model:current-page="currentPage"
        class="pagination"
        layout="total, prev, pager, next"
        :page-size="PAGE_SIZE"
        :total="filteredArticles.length"
      />
    </el-card>

    <AiCreateImportDialog v-model="aiDialogVisible" @imported="handleImported" />
  </div>
</template>

<style scoped>
.article-list {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 20px;
  overflow-x: hidden;
  text-align: left;
}

.article-list-card {
  width: 100%;
  text-align: left;
}

.header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.brand-line {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-logo {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.5px;
  color: #fff;
  background: linear-gradient(135deg, #2f6bff, #5b8cff);
  border-radius: 9px;
  box-shadow: 0 4px 10px rgba(47, 107, 255, 0.28);
}

.title {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.header-actions .el-button + .el-button {
  margin-left: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 100%;
  margin-bottom: 16px;
}

.keyword-search {
  width: 240px;
  max-width: 100%;
}

.status-filter {
  flex-wrap: nowrap;
  white-space: nowrap;
}

.table-container {
  width: 100%;
  min-width: 0;
}

.title-cell {
  min-width: 0;
  padding: 2px 0;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.title-link {
  min-width: 0;
  max-width: 100%;
  height: auto;
  padding: 0;
  font-weight: 500;
  text-align: left;
  vertical-align: middle;
}

.title-link :deep(span) {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-tag {
  flex-shrink: 0;
}

.review-comment-line {
  max-width: 100%;
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-color-warning-dark-2, #b88230);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.review-warning-icon {
  flex-shrink: 0;
  color: #d97706;
  cursor: help;
}

.action-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.action-cell .el-button + .el-button {
  margin-left: 0;
}

.danger-menu-text {
  color: var(--el-color-danger);
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

@media (max-width: 768px) {
  .article-list {
    padding: 12px;
  }

  .header {
    flex-wrap: wrap;
    align-items: flex-start;
  }

  .title {
    font-size: 20px;
  }

  .header-actions {
    width: 100%;
  }

  .pagination {
    justify-content: flex-start;
    overflow-x: auto;
  }
}
</style>
