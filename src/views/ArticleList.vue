<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CSSProperties } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Delete,
  Edit,
  Grid,
  MagicStick,
  MoreFilled,
  Plus,
  Search,
  Warning,
} from '@element-plus/icons-vue'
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
import {
  distributeArticlesToColumns,
  resolveCoverAspectRatio,
  resolveCoverCandidates,
  resolveCompactMasonryLayout,
  resolveEffectivePageSize,
  type CoverFillMode,
} from '../utils/articleCover'
import { downloadJsonFile } from '../utils/fileDownload'
import AiCreateImportDialog from '../components/dialogs/AiCreateImportDialog.vue'
import type { Article, ArticleListItem, ArticleStatus } from '../types/article'

const router = useRouter()

type FilterStatus = 'all' | ArticleStatus
type ViewMode = 'grid' | 'list'

/** 列表视图每页条数 */
const LIST_PAGE_SIZE = 20

interface DocCardViewModel extends ArticleListItem {
  coverUrl: string
  coverAspect: string
  coverRender: 'image' | 'background'
  coverObjectFit: CSSProperties['objectFit']
  coverBackgroundStyle: CSSProperties
  posterStyle: CSSProperties
  metaText: string
}

const POSTER_PALETTES: readonly { paper: string; accent: string; ink: string }[] = [
  { paper: '#F7F3EA', accent: '#9A6B2F', ink: '#2B261E' },
  { paper: '#EEF3F8', accent: '#2D5B88', ink: '#182636' },
  { paper: '#EFF4EF', accent: '#3C6E52', ink: '#1E2E24' },
  { paper: '#F9EFEA', accent: '#B5533C', ink: '#35201A' },
  { paper: '#ECEEF2', accent: '#333C4D', ink: '#161B26' },
]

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

/** 文章列表摘要与完整对象缓存（完整对象用于状态流转、导出与封面提取） */
const articleList = ref<ArticleListItem[]>(getArticleList())
const fullArticles = ref<Article[]>(getAllArticles())

/** 当前状态筛选与页码 */
const filterStatus = ref<FilterStatus>('all')
const keyword = ref('')
const currentPage = ref(1)
const aiDialogVisible = ref(false)
/** 文档展示方式：默认封面卡片，可切换为列表 */
const viewMode = ref<ViewMode>('grid')

function resolveMasonryGap(): number {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches ? 10 : 16
}

/** 瀑布流列数与封面失败记录 */
const listContentRef = ref<HTMLElement | null>(null)
const initialMasonryLayout = resolveCompactMasonryLayout(
  typeof window !== 'undefined' ? window.innerWidth : 960,
  resolveMasonryGap(),
)
const colCount = ref(initialMasonryLayout.columnCount)
const masonryCardWidth = ref(initialMasonryLayout.cardWidth)
const failedCoverUrls = ref<string[]>([])

const effectivePageSize = computed(() =>
  viewMode.value === 'list' ? LIST_PAGE_SIZE : resolveEffectivePageSize(colCount.value),
)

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
  Math.max(1, Math.ceil(filteredArticles.value.length / effectivePageSize.value)),
)

/** 当前页展示的数据 */
const pagedArticles = computed(() => {
  const size = effectivePageSize.value
  const start = (currentPage.value - 1) * size
  return filteredArticles.value.slice(start, start + size)
})

const fullArticleById = computed(() => {
  const map = new Map<string, Article>()
  for (const article of fullArticles.value) {
    map.set(article.id, article)
  }
  return map
})

function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

function pickNonEmptyString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }
  return ''
}

function resolvePosterStyle(full: Article | undefined, seed: string): CSSProperties {
  const palette = POSTER_PALETTES[hashSeed(seed || 'nextdoc') % POSTER_PALETTES.length]
  const coverTheme = full?.cover?.containerConfig?.theme
  const firstPageTheme = full?.pages[0]?.containerConfig?.theme
  const paper = pickNonEmptyString(coverTheme?.paper, firstPageTheme?.paper) || palette.paper
  const accent = pickNonEmptyString(coverTheme?.accent, firstPageTheme?.accent) || palette.accent
  const ink = pickNonEmptyString(coverTheme?.ink, firstPageTheme?.ink) || palette.ink
  return {
    '--poster-bg': paper,
    '--poster-accent': accent,
    '--poster-ink': ink,
  } as CSSProperties
}

/** 与编辑界面一致的填充方式映射：平铺/原尺寸走 CSS 背景，其余走 object-fit */
function resolveCoverRenderMode(fillMode: CoverFillMode): 'image' | 'background' {
  return fillMode === 'tile' || fillMode === 'original' ? 'background' : 'image'
}

function resolveCoverObjectFit(fillMode: CoverFillMode): CSSProperties['objectFit'] {
  if (
    fillMode === 'contain' ||
    fillMode === 'fill' ||
    fillMode === 'none' ||
    fillMode === 'scale-down'
  ) {
    return fillMode
  }
  return 'cover'
}

function resolveCoverBackgroundStyle(
  url: string,
  fillMode: CoverFillMode,
  customWidth = 0,
  customHeight = 0,
): CSSProperties {
  const style: CSSProperties = {
    backgroundImage: `url("${url.replace(/"/g, '\\"')}")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'center',
  }
  if (fillMode === 'tile') {
    style.backgroundRepeat = 'repeat'
    style.backgroundPosition = 'left top'
    style.backgroundSize = 'auto'
    return style
  }
  const width = customWidth > 0 ? `${customWidth}px` : 'auto'
  const height = customHeight > 0 ? `${customHeight}px` : 'auto'
  style.backgroundSize = `${width} ${height}`
  return style
}

/** 仅为当前页文章计算封面展示字段 */
const cardViewModels = computed<DocCardViewModel[]>(() => {
  const failed = failedCoverUrls.value
  const byId = fullArticleById.value
  return pagedArticles.value.map((row) => {
    const full = byId.get(row.id)
    const candidates = full ? resolveCoverCandidates(full) : []
    const active = candidates.find((item) => !failed.includes(item.url))
    const coverUrl = active ? active.url : ''
    const fillMode: CoverFillMode = active ? active.fillMode : 'cover'
    const metaParts: string[] = []
    const creator = row.creator ? row.creator.trim() : ''
    if (creator) metaParts.push(creator)
    metaParts.push(`${row.pageCount} 页`)
    const timeText = formatTime(row.updatedAt)
    if (timeText) metaParts.push(timeText)
    const seed = row.id || row.title || 'nextdoc'
    return {
      ...row,
      coverUrl,
      coverAspect: (active && active.aspectRatio) || resolveCoverAspectRatio(seed),
      coverRender: resolveCoverRenderMode(fillMode),
      coverObjectFit: resolveCoverObjectFit(fillMode),
      coverBackgroundStyle: active
        ? resolveCoverBackgroundStyle(
            active.url,
            fillMode,
            active.customWidth ?? 0,
            active.customHeight ?? 0,
          )
        : {},
      posterStyle: resolvePosterStyle(full, seed),
      metaText: metaParts.join(' · '),
    }
  })
})

const masonryColumns = computed(() => {
  const renderCount = Math.min(colCount.value, Math.max(1, cardViewModels.value.length))
  return distributeArticlesToColumns(cardViewModels.value, renderCount)
})

function handleCoverError(url: string): void {
  if (url && !failedCoverUrls.value.includes(url)) {
    failedCoverUrls.value = [...failedCoverUrls.value, url]
  }
}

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

watch(viewMode, () => {
  currentPage.value = 1
})

function toggleViewMode(): void {
  viewMode.value = viewMode.value === 'grid' ? 'list' : 'grid'
}

watch(
  () => filteredArticles.value.length,
  () => {
    clampCurrentPage()
  },
)

watch(effectivePageSize, () => {
  clampCurrentPage()
})

let resizeObserver: ResizeObserver | null = null

function updateColumnCount(width: number): void {
  const next = resolveCompactMasonryLayout(width, resolveMasonryGap())
  if (next.columnCount !== colCount.value) {
    colCount.value = next.columnCount
  }
  if (next.cardWidth !== masonryCardWidth.value) {
    masonryCardWidth.value = next.cardWidth
  }
}

function handleWindowResize(): void {
  if (listContentRef.value) {
    updateColumnCount(listContentRef.value.clientWidth)
  } else if (typeof window !== 'undefined') {
    updateColumnCount(window.innerWidth)
  }
}

onMounted(() => {
  const el = listContentRef.value
  if (el) {
    updateColumnCount(el.clientWidth)
  }
  if (typeof ResizeObserver !== 'undefined') {
    if (el) {
      resizeObserver = new ResizeObserver(() => {
        updateColumnCount(el.clientWidth)
      })
      resizeObserver.observe(el)
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleWindowResize)
  }
})

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleWindowResize)
  }
})

/** 重新从 storage 读取摘要与完整对象 */
function refreshList(): void {
  articleList.value = getArticleList()
  fullArticles.value = getAllArticles()
  failedCoverUrls.value = []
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

/** 在新标签页打开文章编排器（编辑文章，保留当前列表页地址） */
function handleEdit(id: string): void {
  window.open(`/editor/${id}`, '_blank')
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
  } else if (isWorkflowAction(cmd)) {
    void handleRowAction(row, cmd)
  }
}

function handleResetFilter(): void {
  filterStatus.value = 'all'
  keyword.value = ''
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
          <el-button
            class="view-toggle-btn"
            :title="viewMode === 'grid' ? '切换到列表视图' : '切换到卡片视图'"
            :aria-label="viewMode === 'grid' ? '切换到列表视图' : '切换到卡片视图'"
            data-testid="toggle-view-btn"
            @click="toggleViewMode"
          >
            <el-icon v-if="viewMode === 'grid'"><Grid /></el-icon>
            <el-icon v-else>
              <svg
                class="list-view-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </el-icon>
          </el-button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="status-filter-wrap">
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
        </div>
        <el-input
          v-model="keyword"
          class="keyword-search"
          clearable
          placeholder="搜索标题或创建者"
          :prefix-icon="Search"
        />
      </div>

      <div ref="listContentRef" class="list-content">
        <div v-if="filteredArticles.length > 0 && viewMode === 'grid'" class="masonry-container">
          <div class="masonry-grid" :class="{ 'masonry-grid--compact': masonryCardWidth < 160 }">
            <div
              v-for="(column, colIndex) in masonryColumns"
              :key="colIndex"
              class="masonry-column"
              :style="{ width: `${masonryCardWidth}px` }"
            >
              <article v-for="item in column" :key="item.id" class="doc-card">
                <a
                  class="doc-card-media"
                  :href="`/preview/${encodeURIComponent(item.id)}`"
                  target="_blank"
                  rel="noopener noreferrer"
                  :aria-label="`预览：${item.title}`"
                  :title="item.title"
                  :style="{ aspectRatio: item.coverAspect }"
                  @click.prevent="handlePreview(item.id)"
                  @keydown.enter.prevent="handlePreview(item.id)"
                >
                  <img
                    v-if="item.coverUrl && item.coverRender === 'image'"
                    :src="item.coverUrl"
                    :alt="item.title"
                    loading="lazy"
                    decoding="async"
                    class="doc-card-cover"
                    :style="{ objectFit: item.coverObjectFit }"
                    @error="handleCoverError(item.coverUrl)"
                  />
                  <div
                    v-else-if="item.coverUrl"
                    class="doc-card-cover doc-card-cover-bg"
                    :style="item.coverBackgroundStyle"
                  >
                    <img
                      class="doc-card-cover-probe"
                      :src="item.coverUrl"
                      alt=""
                      aria-hidden="true"
                      @error="handleCoverError(item.coverUrl)"
                    />
                  </div>
                  <div v-else class="doc-card-cover-fallback" :style="item.posterStyle">
                    <div class="poster-head">
                      <span class="poster-eyebrow">NEXTDOC</span>
                      <span class="poster-bar" aria-hidden="true"></span>
                    </div>
                    <div class="poster-body">
                      <div class="poster-title">{{ item.title }}</div>
                    </div>
                    <div class="poster-foot">FEATURE STORY</div>
                  </div>
                </a>

                <div class="doc-card-body">
                  <h3 class="doc-card-title" :title="item.title" @click="handlePreview(item.id)">
                    {{ item.title }}
                  </h3>
                  <div class="doc-card-meta" :title="item.metaText">{{ item.metaText }}</div>
                  <div class="doc-card-footer">
                    <div class="card-status-group">
                      <el-tag :type="getArticleStatusMeta(item.status).tagType" size="small">
                        {{ getArticleStatusMeta(item.status).label }}
                      </el-tag>
                      <el-tag
                        v-if="item.source === 'ai'"
                        size="small"
                        type="info"
                        effect="plain"
                        class="ai-tag"
                      >
                        AI
                      </el-tag>
                      <el-tooltip
                        v-if="hasReviewComment(item)"
                        :content="`上次审核意见：${item.reviewComment}`"
                        placement="top"
                        :show-after="200"
                      >
                        <el-icon class="review-warning-icon" aria-label="查看驳回意见">
                          <Warning />
                        </el-icon>
                      </el-tooltip>
                    </div>
                    <div class="card-action-group">
                      <el-button
                        size="small"
                        class="edit-btn"
                        title="编辑"
                        aria-label="编辑"
                        :icon="Edit"
                        @click.stop="handleEdit(item.id)"
                      />
                      <el-button
                        size="small"
                        class="delete-btn"
                        title="删除"
                        aria-label="删除"
                        :icon="Delete"
                        @click.stop="handleDelete(item)"
                      />
                      <span class="more-action-wrap" @click.stop>
                        <el-dropdown
                          trigger="click"
                          @command="handleMenuCommand(item, $event)"
                        >
                          <el-button
                            size="small"
                            class="more-btn"
                            aria-label="更多操作"
                            title="更多操作"
                            :icon="MoreFilled"
                          />
                          <template #dropdown>
                            <el-dropdown-menu>
                              <el-dropdown-item v-if="item.status === 'draft'" command="submit">
                                提交审核
                              </el-dropdown-item>
                              <template v-else-if="item.status === 'pending_review'">
                                <el-dropdown-item command="publish">通过并发布</el-dropdown-item>
                                <el-dropdown-item command="reject">驳回为草稿</el-dropdown-item>
                                <el-dropdown-item command="withdraw-review">撤回送审</el-dropdown-item>
                              </template>
                              <el-dropdown-item
                                v-else-if="item.status === 'published'"
                                command="unpublish"
                              >
                                撤回发布
                              </el-dropdown-item>
                              <el-dropdown-item divided command="export-json">
                                导出 JSON
                              </el-dropdown-item>
                            </el-dropdown-menu>
                          </template>
                        </el-dropdown>
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>

        <div v-else-if="filteredArticles.length > 0" class="doc-list">
          <div v-for="item in pagedArticles" :key="item.id" class="doc-list-item">
            <div class="doc-list-main">
              <h3 class="doc-list-title" :title="item.title" @click="handlePreview(item.id)">
                {{ item.title }}
              </h3>
              <div class="doc-list-status">
                <el-tag :type="getArticleStatusMeta(item.status).tagType" size="small">
                  {{ getArticleStatusMeta(item.status).label }}
                </el-tag>
                <el-tag
                  v-if="item.source === 'ai'"
                  size="small"
                  type="info"
                  effect="plain"
                  class="ai-tag"
                >
                  AI
                </el-tag>
                <el-tooltip
                  v-if="hasReviewComment(item)"
                  :content="`上次审核意见：${item.reviewComment}`"
                  placement="top"
                  :show-after="200"
                >
                  <el-icon class="review-warning-icon" aria-label="查看驳回意见">
                    <Warning />
                  </el-icon>
                </el-tooltip>
              </div>
            </div>
            <div class="card-action-group doc-list-actions">
              <el-button
                size="small"
                class="edit-btn"
                title="编辑"
                aria-label="编辑"
                :icon="Edit"
                @click.stop="handleEdit(item.id)"
              />
              <el-button
                size="small"
                class="delete-btn"
                title="删除"
                aria-label="删除"
                :icon="Delete"
                @click.stop="handleDelete(item)"
              />
              <span class="more-action-wrap" @click.stop>
                <el-dropdown trigger="click" @command="handleMenuCommand(item, $event)">
                  <el-button
                    size="small"
                    class="more-btn"
                    aria-label="更多操作"
                    title="更多操作"
                    :icon="MoreFilled"
                  />
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item v-if="item.status === 'draft'" command="submit">
                        提交审核
                      </el-dropdown-item>
                      <template v-else-if="item.status === 'pending_review'">
                        <el-dropdown-item command="publish">通过并发布</el-dropdown-item>
                        <el-dropdown-item command="reject">驳回为草稿</el-dropdown-item>
                        <el-dropdown-item command="withdraw-review">撤回送审</el-dropdown-item>
                      </template>
                      <el-dropdown-item v-else-if="item.status === 'published'" command="unpublish">
                        撤回发布
                      </el-dropdown-item>
                      <el-dropdown-item divided command="export-json">
                        导出 JSON
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </span>
            </div>
          </div>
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
          <el-button v-else size="small" @click="handleResetFilter">
            查看全部
          </el-button>
        </el-empty>

        <el-pagination
          v-if="filteredArticles.length > 0"
          v-model:current-page="currentPage"
          class="pagination"
          layout="total, prev, pager, next"
          :page-size="effectivePageSize"
          :total="filteredArticles.length"
        />
      </div>
    </el-card>

    <AiCreateImportDialog v-model="aiDialogVisible" @imported="handleImported" />
  </div>
</template>

<style scoped>
.article-list {
  width: 100%;
  max-width: 100%;
  min-height: 100svh;
  flex: 1;
  box-sizing: border-box;
  padding: 20px;
  overflow-x: hidden;
  text-align: left;
  color-scheme: light;
  color: #1f2329;
  background: #f6f7f9;
  font-family: var(--sans, system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif);
  letter-spacing: 0;
}

.article-list,
.article-list *,
.article-list *::before,
.article-list *::after {
  box-sizing: border-box;
}

.article-list-card {
  width: 100%;
  max-width: 100%;
  text-align: left;
  color-scheme: light;
  color: #1f2329;
  background-color: #f6f7f9;
  border: 1px solid rgba(15, 23, 42, 0.04);
  border-radius: 14px;
  --el-card-bg-color: #f6f7f9;
  --el-card-border-color: rgba(15, 23, 42, 0.04);
  --el-bg-color: #ffffff;
  --el-bg-color-overlay: #ffffff;
  --el-fill-color-blank: #ffffff;
  --el-text-color-primary: #1f2329;
  --el-text-color-regular: #4e5969;
  --el-text-color-secondary: #86909c;
}

.article-list-card :deep(.el-card__body) {
  padding: 22px;
}

.header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.header-text {
  min-width: 0;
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
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
  color: #1f2329;
  letter-spacing: -0.2px;
}

.subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: #6b7280;
  word-break: break-word;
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

.create-btn,
.view-toggle-btn {
  flex-shrink: 0;
}

.view-toggle-btn {
  width: 32px;
  padding: 0;
  color: #4e5969;
  border-color: #dcdfe6;
  background: #ffffff;
}

.view-toggle-btn:hover,
.view-toggle-btn:focus-visible {
  color: #2f6bff;
  border-color: rgba(47, 107, 255, 0.45);
  background: #f2f6ff;
}

.view-toggle-btn .list-view-icon {
  width: 1em;
  height: 1em;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  max-width: 100%;
  margin-bottom: 18px;
}

.status-filter-wrap {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.status-filter-wrap::-webkit-scrollbar {
  display: none;
}

.status-filter {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  max-width: none;
  padding: 3px;
  white-space: nowrap;
  background: #e9ecf1;
  border-radius: 10px;
  --el-radio-button-checked-bg-color: #2f6bff;
  --el-radio-button-checked-border-color: #2f6bff;
  --el-radio-button-checked-text-color: #ffffff;
}

.status-filter :deep(.el-radio-button) {
  display: inline-flex;
  flex-shrink: 0;
}

.status-filter :deep(.el-radio-button__inner),
.status-filter :deep(.el-radio-button:first-child .el-radio-button__inner),
.status-filter :deep(.el-radio-button:last-child .el-radio-button__inner) {
  padding: 6px 14px;
  font-size: 13px;
  line-height: 1.3;
  color: #4e5969;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  outline: none;
  box-shadow: none !important;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.status-filter :deep(.el-radio-button__inner:hover) {
  color: #2f6bff;
  background: rgba(255, 255, 255, 0.65);
}

.status-filter :deep(.el-radio-button.is-active .el-radio-button__original-radio:not(:disabled) + .el-radio-button__inner) {
  font-weight: 600;
  color: #ffffff;
  background: #2f6bff;
  border-color: #2f6bff;
  box-shadow: 0 2px 6px rgba(47, 107, 255, 0.24) !important;
}

.keyword-search {
  width: 240px;
  max-width: 100%;
  flex-shrink: 0;
}

.list-content {
  width: 100%;
  min-width: 0;
}

.masonry-container {
  width: 100%;
  min-width: 0;
}

.masonry-grid {
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 16px;
  width: 100%;
}

.masonry-column {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.doc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.doc-list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 12px 16px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.06);
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.03);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.doc-list-item:hover {
  border-color: rgba(47, 107, 255, 0.28);
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.07);
}

.doc-list-main {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.doc-list-title {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  color: #18191c;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease;
}

.doc-list-title:hover {
  color: #2f6bff;
}

.doc-list-status {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}

.doc-list-status :deep(.el-tag) {
  margin: 0;
}

.doc-list-actions {
  flex: 0 0 auto;
}

.doc-card {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.06);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.doc-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.09);
}

.doc-card-media {
  position: relative;
  display: block;
  width: 100%;
  overflow: hidden;
  text-decoration: none;
  cursor: pointer;
  background: #eef0f4;
}

.doc-card-media:focus-visible {
  outline: 2px solid #2f6bff;
  outline-offset: -2px;
}

.doc-card-cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.35s ease;
}

.doc-card-cover-bg {
  position: relative;
  background-color: #eef0f4;
}

.doc-card-cover-probe {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.doc-card:hover .doc-card-cover {
  transform: scale(1.03);
}

.doc-card-cover-fallback {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 18px 16px;
  overflow: hidden;
  color: var(--poster-ink, #2b261e);
  background-color: var(--poster-bg, #f7f3ea);
  background-image:
    radial-gradient(circle at 88% 10%, rgba(255, 255, 255, 0.5), transparent 58%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0) 40%);
  transition: transform 0.35s ease;
}

.doc-card:hover .doc-card-cover-fallback {
  transform: scale(1.02);
}

.poster-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex-shrink: 0;
  gap: 9px;
}

.poster-eyebrow {
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 2.2px;
  color: var(--poster-accent, #9a6b2f);
}

.poster-bar {
  display: block;
  width: 26px;
  height: 3px;
  background: var(--poster-accent, #9a6b2f);
  border-radius: 2px;
}

.poster-body {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  min-height: 0;
  padding: 10px 0;
}

.poster-title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.38;
  letter-spacing: 0.3px;
  color: var(--poster-ink, #2b261e);
  overflow-wrap: anywhere;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
}

.poster-foot {
  flex-shrink: 0;
  padding-top: 10px;
  font-size: 9px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 1.8px;
  color: var(--poster-ink, #2b261e);
  opacity: 0.55;
  border-top: 1px solid color-mix(in srgb, var(--poster-accent, #9a6b2f) 24%, transparent);
}

.doc-card-body {
  padding: 12px 12px 10px;
  background: #ffffff;
}

.doc-card-title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 0;
  color: #18191c;
  overflow-wrap: anywhere;
  cursor: pointer;
  transition: color 0.2s ease;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.doc-card-title:hover {
  color: #2f6bff;
}

.doc-card-meta {
  margin-top: 8px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  color: #86909c;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #f1f2f5;
}

.card-status-group {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.card-status-group :deep(.el-tag) {
  max-width: 100%;
  margin: 0;
}

.ai-tag {
  flex-shrink: 0;
}

.review-warning-icon {
  flex-shrink: 0;
  font-size: 14px;
  color: #d97706;
  cursor: help;
}

.card-action-group {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}

.card-action-group .el-button {
  width: 28px;
  height: 28px;
  padding: 0;
  margin-left: 0;
  color: #4e5969;
  border-color: #e5e6eb;
  background: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.card-action-group .el-button:hover,
.card-action-group .el-button:focus-visible {
  color: #2f6bff;
  border-color: rgba(47, 107, 255, 0.4);
  background: #f2f6ff;
}

.card-action-group .delete-btn {
  color: #646a73;
}

.card-action-group .delete-btn:hover,
.card-action-group .delete-btn:focus-visible {
  color: var(--el-color-danger, #f56c6c);
  border-color: rgba(245, 108, 108, 0.45);
  background: #fef2f2;
}

.more-action-wrap {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

.more-action-wrap :deep(.el-dropdown) {
  display: inline-flex;
  line-height: 1;
  vertical-align: middle;
}

.pagination {
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  max-width: 100%;
  margin-top: 24px;
}

@media (prefers-reduced-motion: reduce) {
  .doc-card,
  .doc-card-cover,
  .doc-card-cover-fallback,
  .doc-card-title,
  .status-filter :deep(.el-radio-button__inner) {
    transition: none !important;
  }

  .doc-card:hover {
    transform: none;
  }

  .doc-card:hover .doc-card-cover,
  .doc-card:hover .doc-card-cover-fallback {
    transform: none;
  }
}

@media (max-width: 768px) {
  .article-list {
    padding: 12px;
  }

  .article-list-card {
    border-radius: 12px;
  }

  .article-list-card :deep(.el-card__body) {
    padding: 12px;
  }

  .header {
    align-items: flex-start;
    margin-bottom: 14px;
  }

  .title {
    font-size: 20px;
  }

  .subtitle {
    font-size: 12px;
  }

  .header-actions {
    width: 100%;
  }

  .filter-bar {
    gap: 10px;
    margin-bottom: 14px;
  }

  .status-filter-wrap {
    flex: 1 1 100%;
    width: 100%;
    max-width: 100%;
  }

  .status-filter :deep(.el-radio-button__inner),
  .status-filter :deep(.el-radio-button:first-child .el-radio-button__inner),
  .status-filter :deep(.el-radio-button:last-child .el-radio-button__inner) {
    padding: 6px 10px;
    font-size: 12px;
  }

  .keyword-search {
    width: 100%;
    max-width: 100%;
  }

  .masonry-grid {
    gap: 10px;
  }

  .masonry-column {
    gap: 10px;
  }

  .doc-list-item {
    gap: 8px;
    padding: 10px 12px;
  }

  .doc-list-main {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .doc-list-title {
    max-width: 100%;
    font-size: 14px;
  }

  .doc-list-actions {
    gap: 4px;
  }

  .doc-list-actions .el-button {
    width: 26px;
    height: 26px;
  }

  .doc-card {
    border-radius: 10px;
  }

  .doc-card-cover-fallback {
    padding: 12px 10px;
  }

  .poster-title {
    font-size: 15px;
    -webkit-line-clamp: 4;
  }

  .poster-eyebrow {
    font-size: 9px;
    letter-spacing: 1.6px;
  }

  .poster-foot {
    font-size: 8px;
    letter-spacing: 1px;
  }

  .doc-card-body {
    padding: 10px 10px 8px;
  }

  .doc-card-title {
    font-size: 14px;
  }

  .doc-card-meta {
    margin-top: 6px;
    font-size: 11px;
  }

  .doc-card-footer {
    gap: 4px;
    margin-top: 8px;
    padding-top: 8px;
  }

  .card-status-group {
    gap: 4px;
  }

  .card-status-group :deep(.el-tag) {
    height: 20px;
    padding: 0 5px;
    font-size: 11px;
  }

  .card-action-group {
    gap: 4px;
  }

  .card-action-group .el-button {
    width: 26px;
    height: 26px;
  }

  .pagination {
    justify-content: flex-start;
    overflow-x: auto;
    margin-top: 18px;
  }
}

.masonry-grid--compact .doc-card {
  border-radius: 10px;
}

.masonry-grid--compact .doc-card-cover-fallback {
  padding: 10px 8px;
}

.masonry-grid--compact .poster-head {
  gap: 6px;
}

.masonry-grid--compact .poster-eyebrow {
  font-size: 9px;
  letter-spacing: 1.2px;
}

.masonry-grid--compact .poster-bar {
  width: 20px;
  height: 2px;
}

.masonry-grid--compact .poster-body {
  padding: 6px 0;
}

.masonry-grid--compact .poster-title {
  font-size: 14px;
  line-height: 1.3;
  letter-spacing: 0;
  -webkit-line-clamp: 3;
}

.masonry-grid--compact .poster-foot {
  padding-top: 6px;
  font-size: 8px;
  letter-spacing: 0.8px;
  white-space: nowrap;
}

.masonry-grid--compact .doc-card-body {
  padding: 10px;
}

.masonry-grid--compact .doc-card-title {
  font-size: 13px;
}

.masonry-grid--compact .doc-card-meta {
  margin-top: 6px;
  font-size: 11px;
}

.masonry-grid--compact .doc-card-footer {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  margin-top: 8px;
  padding-top: 8px;
}

.masonry-grid--compact .card-status-group {
  flex: 0 0 auto;
}

.masonry-grid--compact .card-action-group {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}

.masonry-grid--compact .card-action-group .el-button {
  width: 26px;
  height: 26px;
  min-height: 26px;
}
</style>
