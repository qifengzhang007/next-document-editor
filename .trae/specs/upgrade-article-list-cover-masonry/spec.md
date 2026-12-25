# 首页文档列表封面瀑布流升级 Spec

## Why

当前首页（`src/views/ArticleList.vue`，路由 `/`）仍是表格行式列表（每页固定 20 条），无法直观传达每篇文档的视觉主题。参考微信服务号内容展示页效果图 `事件展示形式/文档列表页/文档列表页参考图—微信服务号内容展示页面.jpg`，将首页全面升级为以封面主图为视觉核心、竖屏尺寸错落有致的卡片瀑布流，同时完整保留既有的新建、AI 创作/导入、状态筛选、搜索、审核流转、导出 JSON、编辑、删除、预览与底部分页能力。

## 用户已确认的口径（优先级高于一切歧义表述）

1. **封面取材**：采用「封面主图」方案——从独立封面编辑区 `Article.cover` 与正文页面提取主图 URL 列表按序展示；无可用图片或全部图片加载失败时，用文档标题海报兜底。**不在列表页挂载 `ComponentRenderer` 缩略渲染整页**。
2. **标题位置**：严格遵循原需求第 1 条与参考图的「上图下文」——上方是封面图片区域（干净主图，不叠加文档大标题），封面图下方是独立标题区。此前选项文案中的“叠加标题”以本次明确确认为准：标题放在封面图下方独立标题区。
3. **底部操作栏**：卡片底部栏右侧常驻原「编辑」图标（`Edit`）与独立「删除」图标（`Delete`，删除逻辑与二次确认弹窗完全沿用原 `handleDelete`），并保留精简「更多」下拉入口承载审核流转与导出 JSON；「更多」菜单内移除重复的「删除文档」项。
4. **预览打开方式**：点击整个封面图片区域进入预览页，沿用现有 `handlePreview(id)` 的 `window.open('/preview/:id', '_blank')` 行为，在新标签页打开，保留首页标签。
5. **分页与末行补全（按列数对齐 ≤50 容量）**：每页硬上限 50 篇；实际每页容量取不超过 50 且能被当前列数整除的最大值（`floor(50 / colCount) * colCount`），保证非末页的每个逻辑行都满列、各列卡片数相等；全库/当前筛选结果的最后一页不足整页时，按从左到右的自然顺序分配剩余卡片，不补假占位卡片、不跨页借调导致超过 50 张。

## What Changes

- **BREAKING（首页视觉形态变化）**：首页主体由 `el-table` 表格列表替换为封面卡片瀑布流（保留顶部品牌、AI 创作/导入、`+` 新建、状态筛选标签、关键词搜索、空态提示与底部 `el-pagination`）。
- **BREAKING（默认分页条数变化）**：分页常量由固定 `PAGE_SIZE = 20` 改为 `MAX_PAGE_SIZE = 50` 与按列数对齐的实际每页容量 `effectivePageSize`（2 列 50、3 列 48、4 列 48、5 列 50、6 列 48），底部分页组件保留。
- 新增纯数据工具模块 `src/utils/articleCover.ts`：封面候选 URL 提取与安全清洗、按文档 ID 确定性哈希生成竖屏为主的封面宽高比、容器宽度推导列数、按列数对齐每页容量、取模分栏算法。全部为纯函数，不依赖 DOM，便于 Node 侧直接验证。
- 卡片视觉结构：
  - 上方封面图片区域（`.doc-card-media`）：按确定性 `aspect-ratio` 撑出竖屏为主、尺寸不一的画幅，主图 `object-fit: cover` 展示，`loading="lazy"`、`decoding="async"`，加载失败自动顺延下一候选 URL，候选耗尽后渲染同尺寸标题海报兜底；点击整个区域（及下方标题）新标签页打开预览。
  - 下方独立内容区（`.doc-card-body`）：文档标题（最多 2 行省略）、精简元信息（创建者、页数、更新时间）、底部操作栏（左侧状态徽标 / AI 标记 / 驳回意见提示图标，右侧编辑图标、删除图标、精简「更多」入口）。
- 预览点击事件只绑定在封面媒体区域（与标题）上，不绑定在最外层卡片容器上，从根本上避免点击编辑/删除/更多时冒泡误触预览；操作控件额外使用 `.stop` 防护。
- 同步 `AGENTS.md` 与 `readme.md` 中关于 `ArticleList.vue`、`每页 20 条`、表格列与眼睛预览按钮的过时描述。
- **不改动边界**：不修改 `Article` / `ArticleListItem` 类型与 `src/utils/storage.ts` 的存储契约；`schemaVersion` 保持 `2`，canonical `pages` 与独立封面 `Article.cover` 原样保留；不改动 `localStorage` 键名；不回滚、不覆盖工作区中用户已有的未提交改动（特别是 `article.cover` 独立封面、对照板、对话框等进行中改动）；编辑器与预览页业务逻辑保持不变。

## Impact

- Affected specs:
  - 完整替代 `.trae/specs/next-event-show-v1/spec.md` 的 `Requirement: 文章列表页面`（原“列表形式、每页 20 条、标题右侧眼睛图标/编辑图标”口径被下方 MODIFIED 需求替代；新建 `+`、编辑跳转编排器、预览文章的核心能力保留）。
  - 覆盖 `.trae/specs/build-multipage-and-ai-publishing/spec.md` 及 checklist 中「列表按 `updatedAt` 倒序且每页 20 条分页、表格列展示状态/页数/创建者/操作列」的呈现口径；其中状态筛选及准确数量、AI 标记、状态与页数、创建者、更新时间、`reviewComment` 提示、`updatedAt` 倒序、审核流转与导出 JSON 等业务规则全部保留并迁移到卡片中。
- Affected code:
  - 新增：`src/utils/articleCover.ts`
  - 修改：`src/views/ArticleList.vue`
  - 修改文档：`AGENTS.md`（`ArticleList.vue` 小节、相关列表说明）、`readme.md`（第 129 行附近每页 20 条分页口径等列表描述）
  - 只读复用（不修改）：`src/utils/storage.ts`、`src/types/article.ts`、`src/utils/articleWorkflow.ts`、`src/utils/articlePages.ts`、`src/router/index.ts`、`src/components/dialogs/AiCreateImportDialog.vue`

## MODIFIED Requirements

### Requirement: 文章列表页面（封面卡片瀑布流、既有操作保留与按列对齐分页）

系统 SHALL 在路由 `/` 提供以封面卡片瀑布流呈现的文档列表首页，默认按 `updatedAt` 倒序（无效日期按 0 处理、同值保持原顺序，沿用现有 `filteredArticles` 逻辑），在底部保留前台分页；每页展示数量不超过 50 且按当前瀑布流列数对齐，非末页最后一逻辑行自动满列无空槽，末页不足时从左到右自然排列不塞假卡片。列表卡片 SHALL 保持「封面图在上、标题在下」，点击封面图片区域在新标签页打开预览页；底部栏右侧提供原效果的「编辑」图标、独立「删除」图标以及收纳审核流转和导出 JSON 的精简「更多」入口。

#### 1. 顶部与工具区（保留既有功能与测试锚点）

- 页面根容器 `.article-list` 保留，外层改为适合封面画廊的浅灰画布与白色内容面板（或去掉厚重表格外框的干净面板），整体 `max-width: 100%`、`box-sizing: border-box`、桌面与移动端均无横向溢出。
- 品牌区保留蓝紫渐变底白色 `N` 标识（遵循 `AGENTS.md` 规则 24）与「文章列表」标题，保留系统全称「下一代文档创作系统(NextDocCreator)」字样（可在副标题中）。
- 右上角操作区保留：
  - 「AI 创作 / 导入」按钮（保留 `:icon="MagicStick"`、`data-testid="open-ai-dialog-btn"`，点击设置 `aiDialogVisible = true`）；
  - 原 `+` 新建按钮（保留 `:icon="Plus"`、class `create-btn`、`title="手动新建文章"`、`aria-label="新建文章"`，点击调用 `handleCreate()` 跳转 `/editor`）。
- 筛选与搜索区保留：
  - `el-radio-group v-model="filterStatus"` 四个选项 `all / pending_review / draft / published`，文案与数量徽标格式不变（`全部 (n)`、`待审核 (n)`、`草稿 (n)`、`已发布 (n)`），计数始终基于全量 `articleList`；
  - `el-input v-model="keyword"`（class `keyword-search`、`clearable`、`placeholder="搜索标题或创建者"`、`:prefix-icon="Search"`），匹配标题或创建者（沿用现有 trim + 小写包含逻辑）。
- 底部挂载 `<AiCreateImportDialog v-model="aiDialogVisible" @imported="handleImported" />` 保持不变；`handleImported` 仍刷新列表、切回 `all` 并回到第 1 页、弹出状态提示。

#### 2. 封面主图提取与兜底（`src/utils/articleCover.ts`）

`ArticleList.vue` 已经通过 `getAllArticles()` 维护 `fullArticles: Article[]`（用于审核流转与导出 JSON）。本变更 SHALL 用 computed 构建 `id -> Article` 映射（或直接复用 `getFullArticle(id)` 的映射结果），仅为当前页 `pagedArticles`（≤50 篇）计算封面候选列表，不为未在当前页的文章做无谓扫描；**不得为此修改 `ArticleListItem` 接口或 `getArticleList()` 返回结构**。

##### 2.1 URL 安全规范化 `sanitizeCoverImageUrl(value: unknown): string`

- 非字符串返回 `''`；`trim()` 后为空或包含控制字符（`\u0000-\u001f`）返回 `''`。
- 拒绝危险协议（大小写不敏感，且先剥离首尾空白）：`javascript:`、`vbscript:`、`file:`，以及非 `image/` 的 `data:`（尤其 `data:text/html`）。
- `data:` URL 仅允许图片 MIME（`/i`）：`data:image/png`、`jpeg`、`jpg`、`webp`、`gif`、`svg+xml`、`avif`（后跟 `;` 或 `,`）。
- 允许 `http:`、`https:`、协议相对 `//`、根路径 `/`、相对路径（如 `./img/a.png` 或 `images/a.png`）。
- 通过校验时返回 trim 后的字符串，否则返回 `''`。

##### 2.2 单页候选与整篇候选顺序 `resolveCoverImageCandidates(article: Article, maxCandidates = 8): string[]`

- 定义内部纯函数 `collectPageCandidates(page: ArticlePage): string[]`，直接遍历 `page.components` 扁平数组（不解析 HTML、不读取 `RichText.embeds`，控制性能），按以下优先级桶依次产出非空字段：
  1. `ComponentType.Cover` 的 `backgroundImage`（封面头图背景，按数组顺序）；
  2. `ComponentType.Image` 的 `src`：按展示面积 `Math.max(0, width) * Math.max(0, height)` **从大到小**排序（面积相同保持原数组先后顺序），让封面主视觉大图优先于小图标/头像；
  3. `ComponentType.ImageGallery` 的 `items`：按条目顺序取 `src`；
  4. `ComponentType.Video` 的 `coverImage`（按数组顺序）；
  5. `ComponentType.SocialPostCard`：当 `variant !== 'quote'` 时先取 `videoCover`、再按顺序取 `images` 各项；`variant === 'quote'` 跳过媒体（与组件本身隐藏媒体的规则一致）；
  6. `ComponentType.Audio` 的 `cover`（按数组顺序）；
  7. 顶层 `Container`（`parentId` 为空或指向不存在的组件，亦可直接复用现有 `getTopLevelComponents` 纯函数）的 `backgroundImage`（按数组顺序，排除纯根容器纯色背景之外的空值）。
- `resolveCoverImageCandidates` 按以下区域顺序拼接并去重、过滤非法 URL：
  1. 若 `article.cover` 存在且含组件：先取 `collectPageCandidates(article.cover)`（独立封面编辑区优先）；
  2. 再按 `article.pages` 页序依次取各页的 `collectPageCandidates(page)`（最多扫描前 5 个正文页，避免超长文档无效遍历；若前 5 页均无候选可停止）；
  3. 对每项先经 `sanitizeCoverImageUrl` 清洗，丢弃 `''`，用 `Set` 保持首次出现顺序去重，最后截断至 `maxCandidates`（默认 8）返回。
- 返回值可以为 `[]`（表示无封面主图，走标题海报兜底）；函数不得修改入参 `article` 或其组件对象（面积排序使用 `map` 后副本排序，禁止原地 `.sort()` 污染 `page.components`）。

##### 2.3 运行时裂图顺延与标题海报兜底

- `ArticleList.vue` 维护响应式失败 URL 记录（如 `failedCoverUrls = ref(new Set<string>())` 或 `ref<string[]>`，按 URL 字符串记录），`<img>` 触发 `@error` 时将当前 URL 加入集合并触发更新；`activeCoverUrl` computed 取该文档候选列表中第一个不在失败集合里的 URL。
- 候选列表为空或全部候选均已失败时，不渲染 `<img>`（避免裂图图标残留），在 `.doc-card-media` 内渲染 `.doc-card-cover-fallback` 标题海报：
  - 保持相同的封面画幅容器尺寸与背景；
  - 背景色/强调色优先取 `article.cover?.containerConfig`（或其根容器 `theme` 的 `paper` / `accent`），无则用内置 4–6 组克制的编辑感纸色/墨色/强调色组合（由 `article.id` 哈希确定性选取，如暖纸金、雾蓝、墨绿、陶土、炭黑等，避免俗套紫色渐变），并通过内联 CSS 变量应用；
  - 海报内部展示装饰性眉标（如 `NEXTDOC` / `FEATURE`）与海报艺术字标题（海报内部排版字允许，与“封面图下方独立标题区”不冲突），纯 CSS 排版，不发起网络请求。

#### 3. 封面画幅随机但竖屏为主

- `src/utils/articleCover.ts` 导出比例池与确定性函数：
  - `export const COVER_ASPECT_WEIGHTS: readonly { ratio: string; weight: number }[]`，固定为：
    - `{ ratio: '2 / 3', weight: 18 }`
    - `{ ratio: '3 / 4', weight: 22 }`
    - `{ ratio: '4 / 5', weight: 22 }`
    - `{ ratio: '5 / 7', weight: 16 }`
    - `{ ratio: '9 / 16', weight: 12 }`
    - `{ ratio: '1 / 1', weight: 10 }`
    （总权重 100，其中 90% 为严格竖屏 `宽 < 高` 比例，10% 为 `1:1` 方图调节奏，0% 横向比例，满足“尺寸上随机，但竖屏效果为主”。）
  - `export function resolveCoverAspectRatio(seed: string): string`：对非空 seed（调用方传 `article.id || article.title || 'nextdoc'`）做稳定字符串哈希（如 FNV-1a 32 位，`hash >>> 0`），对总权重取模后按权重区间选中一项，返回其 `ratio` 字符串。
- 同一文档在重新渲染、筛选切换、翻页、删除其他文档、状态流转后宽高比**必须保持不变**（禁止使用 `Math.random()` 在 render/computed 中每次生成导致跳动）。
- 卡片媒体容器内联样式 `:style="{ aspectRatio: coverAspect }"`（浏览器原生支持 `aspect-ratio: w / h`），宽度撑满当前列宽，高度由宽高比自然推导，形成错落高度。

#### 4. 列数、对齐容量、末行补全与瀑布流分栏

`src/utils/articleCover.ts` 导出以下纯函数（`MAX_PAGE_SIZE` 固定为 `50`）：

- `export const MAX_PAGE_SIZE = 50`
- `export function resolveListColumnCount(containerWidth: number): number`：
  - `containerWidth` 非有限数或 `<= 0` 时回退为 `4`；
  - 否则返回 `Math.min(6, Math.max(2, Math.floor(containerWidth / 240)))`，即列数取值范围 `[2, 6]`。
- `export function resolveEffectivePageSize(colCount: number): number`：
  - 先将列数规范为有限整数 `c = Math.max(1, Math.floor(colCount))`（非有限按 4）；
  - 返回 `Math.max(c, Math.floor(MAX_PAGE_SIZE / c) * c)`；对本页实际 `c ∈ [2, 6]` 恒等于 `floor(50 / c) * c`，对应：
    - 2 列 → 50
    - 3 列 → 48
    - 4 列 → 48
    - 5 列 → 50
    - 6 列 → 48
- `export function distributeArticlesToColumns<T>(items: readonly T[], colCount: number): T[][]`：
  - 规范化列数 `c` 后初始化长度为 `c` 的空数组列，遍历 `items` 按索引 `i` 将 `items[i]` 放入第 `i % c` 列；不修改入参数组。

`ArticleList.vue` 布局与分页接线要求：

- 用 `ResizeObserver` 观察瀑布流外层容器（或列表内容区 `.masonry-container`）的实际 `clientWidth`，驱动 `colCount = ref(resolveListColumnCount(width))`；`onBeforeUnmount` 中断 `ResizeObserver` 并移除可能注册的 `window` resize 回退监听。组件首次渲染未完成挂载前用 `window.innerWidth`（或默认 4 列）初始化 `colCount`，避免首帧列数明显跳动。
- `effectivePageSize = computed(() => resolveEffectivePageSize(colCount.value))`。
- `maxPage = computed(() => Math.max(1, Math.ceil(filteredArticles.value.length / effectivePageSize.value)))`。
- `pagedArticles = computed(() => { const size = effectivePageSize.value; const start = (currentPage.value - 1) * size; return filteredArticles.value.slice(start, start + size) })`。
- `masonryColumns = computed(() => distributeArticlesToColumns(pagedArticles.value, colCount.value))`。
- 页码收敛：
  - 保留 `clampCurrentPage()`（`< 1` 归 1，`> maxPage` 归 `maxPage`）；
  - 保留 `watch(filterStatus, ...)` 与 `watch(keyword, ...)` 将 `currentPage` 重置为 1；
  - 保留对 `filteredArticles.length` 的 watch 调用 `clampCurrentPage`（删除文档、审核状态变化导致当前筛选结果减少时自动回退合法页）；
  - 新增 `watch(effectivePageSize, () => clampCurrentPage())`，窗口缩放改变列数/容量时自动收敛页码，保证不会出现空白越界页。
- 分栏 DOM 结构：
  - `.masonry-grid`：`display: flex; align-items: flex-start`，横向间距桌面 16px（窄屏 10–12px）；
  - `v-for="(column, colIndex) in masonryColumns"` 渲染 `colCount` 个 `.masonry-column`（`flex: 1 1 0; min-width: 0; display: flex; flex-direction: column`，纵向间距与横向一致）；
  - 每列内部按数组顺序渲染 `<article class="doc-card" :key="item.id">`。
- 分页与末行效果（数学保证）：
  - 非最后一页 `pagedArticles.length === effectivePageSize`（为 `colCount` 整数倍），每个 `.masonry-column` 恰好分到 `effectivePageSize / colCount` 张卡片，任意一个逻辑行（每连续 `colCount` 张为一行）在每列都有 1 张卡片，不存在空槽；因各卡封面画幅不同，各列底部自然错落不齐。
  - 全库/筛选结果的最后一页不足 `effectivePageSize` 时，剩余 `r` 张按 `i % colCount` 依次落入前若干列，从左到右排列、不插占位卡、不超 50 张。
  - 当实际文档总数 `<= effectivePageSize` 时，第 1 页即最后一页，自然按上述规则排列，`el-pagination` 按 `total` 正常展示（共 1 页时与原有行为一致）。

#### 5. 卡片视觉与交互细则（上图下文、底栏图标、原效果保留）

##### 5.1 卡片 DOM 与布局顺序

每张卡片 `.doc-card`（`<article>`）内部从上到下依次为：

1. `.doc-card-media`（封面图片区域，位于卡片最上方，上方无标题覆盖）：
   - 使用 `<a class="doc-card-media" :href="`/preview/${encodeURIComponent(row.id)}`" target="_blank" rel="noopener noreferrer" :aria-label="`预览：${row.title}`" :title="row.title" @click.prevent="handlePreview(row.id)" @keydown.enter.prevent="handlePreview(row.id)">`（或等价的可键盘聚焦 `role="link"` 容器调用 `handlePreview`），样式 `display: block; position: relative; width: 100%; overflow: hidden; cursor: pointer`，背景为柔和浅色占位色。
   - 内部 `<img v-if="activeCoverUrl" :src="activeCoverUrl" :alt="row.title" loading="lazy" decoding="async" class="doc-card-cover" @error="handleCoverError(row.id, activeCoverUrl)" />`：`width: 100%; height: 100%; object-fit: cover; display: block`。
   - 无 `activeCoverUrl` 时渲染上述 `.doc-card-cover-fallback`。
   - 图片区域不放大标题、不放编辑/删除按钮（编辑/删除在下方底栏），保持参考图干净的大图视觉；可保留极轻量非必需装饰，默认不加遮挡主图的角标。
2. `.doc-card-body`（封面下方独立内容区）：
   - 标题行：`<h3 class="doc-card-title" :title="row.title" @click="handlePreview(row.id)">{{ row.title }}</h3>`（或使用链接样式），显式设置字号 15–16px、字重 600、行高约 1.45、文字色 `#18191c`（不依赖全局 `h2` 样式）、2 行 `line-clamp` 截断，鼠标手型，点击标题同样调用 `handlePreview`。
   - 元信息行 `.doc-card-meta`：展示非空 `creator`（若有）、`${row.pageCount} 页`、`formatTime(row.updatedAt)`（沿用现有 `YYYY-MM-DD HH:mm` 格式化函数），用 `·` 分隔，12px 弱色单行省略，`title` 放完整信息。驳回审核提示不在此重复刷屏（放底栏图标 tooltip，或沿用 `hasReviewComment` 的轻量提示图标）。
   - 底部操作栏 `.doc-card-footer`（`display: flex; align-items: center; justify-content: space-between; gap: 8px`）：
     - 左侧 `.card-status-group`：
       - `<el-tag :type="getArticleStatusMeta(row.status).tagType" size="small">{{ getArticleStatusMeta(row.status).label }}</el-tag>`；
       - `row.source === 'ai'` 时显示轻量 `AI` 标记（保留 `el-tag size="small" type="info" effect="plain"`）；
       - `hasReviewComment(row)` 为 true 时显示 `Warning` 小图标，外包 `el-tooltip`（`:content="`上次审核意见：${row.reviewComment}`"`、`placement="top"`、`:show-after="200"`），保留原驳回原因查看能力。
     - 右侧 `.card-action-group`（`display: flex; align-items: center; gap: 6px`）：
       - **编辑图标按钮**：`el-button`（`size="small"`、`class="edit-btn"`、`:icon="Edit"`、`title="编辑"`、`aria-label="编辑"`、`@click.stop="handleEdit(row.id)"`），点击跳转 `/editor/:id`，与原 `handleEdit` 完全一致。
       - **删除图标按钮**：`el-button`（`size="small"`、`class="delete-btn"`、`:icon="Delete"`、`title="删除"`、`aria-label="删除"`、`@click.stop="handleDelete(row)"`），图标常态弱色、hover 危险红（`var(--el-color-danger)`），点击直接执行原 `handleDelete(row)`：弹出 `ElMessageBox.confirm`（标题「删除文档」、正文 `确定删除文档《${row.title}》吗？删除后不可恢复。`、确认按钮「确认删除」、取消按钮「取消」），确认后 `deleteArticle(row.id)` → `refreshList()` → `ElMessage.success('已删除文档')`，取消/关闭静默返回，异常 `ElMessage.error`——与原实现逐行一致。
       - **精简「更多」入口**：`el-dropdown`（`trigger="click"`，`@command="handleMenuCommand(row, $event)"`），触发按钮为紧凑小按钮（`size="small"`、`aria-label="更多操作"`、`title="更多操作"`，用 `:icon="MoreFilled"` 或简洁「更多」文字，外层加 `@click.stop`），下拉菜单项与原一致但**去掉最后的删除项**：
         - `v-if="row.status === 'draft'"`：`command="submit"`「提交审核」
         - `v-else-if="row.status === 'pending_review'"`：`command="publish"`「通过并发布」、`command="reject"`「驳回为草稿」、`command="withdraw-review"`「撤回送审」
         - `v-else-if="row.status === 'published'"`：`command="unpublish"`「撤回发布」
         - `divided command="export-json"`「导出 JSON」
       - `handleMenuCommand` 同步移除已无入口的 `cmd === 'delete'` 分支（删除统一走卡片上的独立删除图标），其余 `'export-json'` 与 `isWorkflowAction(cmd)` 分支保持原样。

##### 5.2 底部分页与空态（保留）

- 空态：当 `filteredArticles.length === 0` 时，不渲染空瀑布流与分页，渲染原 `el-empty`（描述 `articleList.length === 0 ? '暂无文档' : '当前状态下暂无文档'`），按钮逻辑保留：
  - 全库为空时显示 `type="primary"` 带 `MagicStick` 图标的「去 AI 创作」（打开 `aiDialogVisible`）；
  - 否则显示「查看全部」，点击后 `filterStatus = 'all'` 并同时清空 `keyword = ''`（避免有关键词残留时点“查看全部”仍为空），由既有 watch 自动重置到第 1 页。
- 分页：当 `filteredArticles.length > 0` 时，在瀑布流底部渲染原 `el-pagination`（class `pagination`）：
  - `v-model:current-page="currentPage"`
  - `layout="total, prev, pager, next"`
  - `:page-size="effectivePageSize"`
  - `:total="filteredArticles.length"`
  - 桌面端居中（`justify-content: center`），移动端允许横向滚动避免挤压换行。

##### 5.3 视觉方向（参考微信服务号双列流，适配 PC 多列宽屏）

- 整体基调：克制、干净的编辑杂志画廊感。背景浅暖灰（如 `#f5f6f8` / `#f7f8fa`），卡片纯白 `#ffffff`、圆角 `10px`–`12px`、细边框 `1px solid rgba(15, 23, 42, 0.06)` 与极浅阴影，避免厚重边框与俗套紫色大渐变。
- 卡片交互：hover 时卡片轻微上浮（`transform: translateY(-2px)`，阴影略加深），封面图 `transform: scale(1.03)` 平滑过渡（`transition: transform .35s ease`），过渡加在图片上不影响外部布局尺寸；图片容器加 `overflow: hidden` 裁切放大边缘。媒体查询 `@media (prefers-reduced-motion: reduce)` 下关闭位移与缩放动画。
- 颜色隔离：由于 `src/style.css` 存在 `@media (prefers-color-scheme: dark)` 全局变量，`ArticleList.vue` 根节点或卡片作用域显式指定浅色纸张文字体系（例如 `.article-list-card { color-scheme: light; background: #f6f7f9; color: #1f2329; }` 及卡片标题/元信息显式色值），确保系统处于暗色偏好时白色卡片上文字依然清晰可读。
- 顶部 `el-card` 若继续使用 `article-list-card`，可通过 CSS 变量（`--el-card-bg-color` 等）或自定义容器让背景干净统一；状态筛选 `el-radio-button` 可在 scoped `:deep()` 下收敛为轻巧的胶囊/页签观感，但不破坏其可访问性与选中态辨识度。
- 移动端（如视口宽 375–430px）：由 `resolveListColumnCount` 自然落到 **2 列**（容器宽约 350px 时 `floor(350/240)=1` 被下限 2 兜住，正好契合微信参考图的 2 列大图流），卡片间距收紧至 10px，标题字号 14px，状态栏标签与搜索框换行排列不横向溢出，底部操作图标保持可点击触控尺寸。

#### 6. 业务逻辑零回归要求

以下现有函数与行为 SHALL 保留且语义不变（允许位置移动或适配模板调用，不改核心规则）：

- `statusCounts`、`filteredArticles`（`filterStatus` + `keyword` 筛选、`updatedAt` 倒序与同值稳定排序）、`refreshList`、`formatTime`、`hasReviewComment`、`getFullArticle`、`sanitizeFileName`、`isDialogCancel`。
- `handleCreate` → `router.push('/editor')`；`handleEdit(id)` → `router.push('/editor/' + id)`；`handlePreview(id)` → `window.open('/preview/' + id, '_blank')`（列表中由封面媒体 `<a @click.prevent="handlePreview">` 与标题点击触发）。
- `handleImported`（刷新、切 `all`、回第 1 页、成功提示）。
- `handleRowAction`（5 种工作流动作、`publish`/`unpublish` 二次确认、`reject` 必填非空驳回意见、`buildStatusTransition` + `saveArticle` + `refreshList`、`StorageQuotaError` 导出备份引导 `promptQuotaBackup`、取消对话框静默处理）保持不变；状态流转成功后若当前处于某筛选标签导致条目移出该标签，`refreshList` + `filteredArticles.length` watch 会自动收敛页码。
- `handleExportJson`（导出 v2 JSON、成功/失败提示）与 `handleDelete`（原确认文案、`deleteArticle`、`refreshList`、成功提示、异常处理）保持不变。
- canonical 数据契约不变：本变更**只读** `getArticleList()` 与 `getAllArticles()` 的结果来展示，不在首页新增字段写库；除审核流转（`saveArticle(next)`）与删除（`deleteArticle`）外不触碰 localStorage。

#### 7. 场景验收（WHEN / THEN）

##### Scenario: 桌面宽屏封面瀑布流与上图下文
- **WHEN** 用户在桌面容器宽度约 1200px（4 列）打开首页，库中有 100 篇文档
- **THEN** 列表主体不再出现 `el-table` 表格，而是 4 列 `.masonry-column` 瀑布流；每页展示 `floor(50/4)*4 = 48` 篇，共 3 页（48 / 48 / 4）；前 2 页每列各 12 张卡片；每张卡片顶部为封面图（画幅竖屏为主、不同卡高度不同），图片下方依次是标题、元信息、含状态标签与右下编辑/删除/更多的底栏

##### Scenario: 点击封面图新标签页预览且不干扰操作按钮
- **WHEN** 用户点击某卡片封面图片区域
- **THEN** 通过 `window.open` 在新标签页打开 `/preview/{id}`，当前首页保留在原标签页
- **WHEN** 用户点击该卡片右下角的「编辑」图标
- **THEN** 当前窗口路由跳转到 `/editor/{id}`，且不触发预览新窗口
- **WHEN** 用户点击「删除」图标并在确认框点击「取消」
- **THEN** 关闭确认框、文档未删除、不触发预览、路由不跳转

##### Scenario: 删除图标沿用原删除效果
- **WHEN** 用户点击「删除」图标并在确认框点击「确认删除」
- **THEN** 弹出与原实现一致的确认文案，确认后从 localStorage 删除该文档、刷新列表并提示「已删除文档」；若删除的是当前最后一页唯一一条，页码自动收敛到新的最大页

##### Scenario: 底部更多菜单保留审核流转与导出
- **WHEN** 用户打开某「草稿」卡片右下角的「更多」
- **THEN** 菜单包含「提交审核」「导出 JSON」，不包含重复「删除文档」项；点击「提交审核」仍按原确认与 `buildStatusTransition` 流程将状态改为「待审核」并刷新卡片状态标签（若当前在「草稿」筛选下则该卡移出筛选）

##### Scenario: 封面候选优先级与裂图海报兜底
- **WHEN** 文档 A 有 `Article.cover`（内含一张大图 `coverHero.png`），正文首图是 `bodyFirst.png`；文档 B 无 `cover` 但正文首页有 `Cover.backgroundImage = 'headerBg.png'`；文档 C 完全没有图片字段；文档 D 封面候选 URL 全部返回 404
- **THEN** A 卡片优先显示 `coverHero.png`，B 显示 `headerBg.png`，C 直接显示与封面同画幅的标题海报兜底，D 的主图加载失败后自动尝试下一候选 URL，全部失败后切换为标题海报且不残留裂图图标

##### Scenario: 竖屏为主且比例稳定
- **WHEN** 同一批文章在页面上反复触发筛选切换、翻页返回、删除其他卡片或窗口 resize
- **THEN** 同一 `article.id` 的封面 `aspect-ratio` 值始终一致；统计一批文章画幅，至少 85% 以上为严格竖屏（`宽 / 高 < 1`），无横向画幅比例（`宽 / 高 > 1`）

##### Scenario: 按列数对齐每页容量与末行自然排列
- **WHEN** 筛选结果共有 110 篇，当前分别为 5 列（容量 50）与 4 列（容量 48）视口宽度
- **THEN** 5 列时第 1、2 页各 50 篇、每列各 10 篇，第 3 页 10 篇均分在 5 列（每列 2 篇），无占位假卡；切换到 4 列时 `effectivePageSize` 变为 48，`el-pagination` 的 `page-size` 同步更新，总页数按 48 重新计算，当前页码收敛在合法范围内且每页不超过 50 篇

##### Scenario: 移动端双列与暗色系统偏好可读
- **WHEN** 在约 390px 宽移动视口且操作系统开启深色模式时打开首页
- **THEN** 瀑布流呈现 2 列（与参考图移动端双列一致），页面无横向滚动条，筛选标签与搜索框正常换行可用，白色卡片上的标题与元信息文字仍为深色清晰可读，封面图下方标题与底栏图标完整显示

#### 8. 文档同步

- `AGENTS.md`：
  - 更新「5.4 `src/views/` — 页面」下 `ArticleList.vue` 小节（第 336–341 行附近）：改为封面卡片瀑布流说明（上图下文、封面候选优先级 `article.cover` → 正文头图/首图 → 海报兜底、按 `id` 哈希竖屏比例、`PAGE_SIZE` 上限 50 且按 `colCount ∈ [2,6]` 对齐容量、`index % colCount` 分栏、封面点击 `handlePreview` 新标签页、底部栏右侧编辑/删除图标 + 更多菜单保留审核与导出 JSON）；新增 `src/utils/articleCover.ts` 到 5.2 工具表（如 5.2 顶部正文列了文件名也一并补充）。
  - 全文检索 `每页 20`、`PAGE_SIZE = 20`、列表「眼睛图标」等仅指旧列表的表述并更新（不要误改撤销历史上限 50、第 20 条规则等其他无关内容）。
- `readme.md`：
  - 更新第 129 行附近「按 `updatedAt` 倒序（保留 20 条/页分页）」为「按 `updatedAt` 倒序，封面卡片瀑布流展示，底部保留分页（每页上限 50 条并按当前 2–6 列对齐容量）」；第 72 行 V1.0 原始历史描述若属历史背景可保留，但如有当前列表操作说明（眼睛图标）应补充/更新为现行封面点击预览 + 卡片编辑/删除图标说明。
