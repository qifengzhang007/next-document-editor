# Tasks

> 实施全局约束：
> - 严格遵守 `tsconfig.app.json`：禁止 `enum`（`erasableSyntaxOnly`）、无未使用变量/参数（`noUnusedLocals`/`noUnusedParameters`）、`verbatimModuleSyntax` 下类型用 `import type`。
> - 不修改 `Article` / `ArticleListItem` 类型、`src/utils/storage.ts`、`schemaVersion: 2` 与 canonical `pages` 契约；不回滚用户工作区已有的未提交改动（特别是 `article.cover` 独立封面、对照板、ChatDialog 等改动）。
> - 首页卡片严格「上图下文」：上方封面主图（不叠大标题），下方独立标题区；预览沿用新标签页 `window.open('/preview/:id', '_blank')`；删除沿用原 `handleDelete` 二次确认与提示。

- [x] Task 1: 新建纯数据封面与瀑布流工具 `src/utils/articleCover.ts` 并完成纯函数验证
  - [x] SubTask 1.1: 创建 `src/utils/articleCover.ts`，导出 `MAX_PAGE_SIZE = 50`、`COVER_ASPECT_WEIGHTS`（固定权重：`2 / 3`→18、`3 / 4`→22、`4 / 5`→22、`5 / 7`→16、`9 / 16`→12、`1 / 1`→10，总权重 100）、`sanitizeCoverImageUrl(value: unknown): string`（trim、拒绝控制字符与 `javascript:`/`vbscript:`/`file:`/非图片 `data:`，仅放行白名单图片 MIME 的 `data:image/...`、`http(s):`、协议相对、根相对与相对路径，非法返回 `''`）。
  - [x] SubTask 1.2: 实现 `resolveCoverImageCandidates(article: Article, maxCandidates = 8): string[]`：内部按桶顺序提取单页候选（① `Cover.backgroundImage` → ② `Image.src` 按 `width*height` 面积降序稳定排序 → ③ `ImageGallery.items` 的 `src` → ④ `Video.coverImage` → ⑤ `SocialPostCard`（非 `quote` 变体才取 `videoCover`/`images`）→ ⑥ `Audio.cover` → ⑦ 顶层 `Container.backgroundImage`）；拼接顺序为 `article.cover`（若存在）→ `article.pages` 前 5 页（前 5 页都无候选即可停止），经 URL 清洗、`Set` 去重后截断至 `maxCandidates`；不得原地 `.sort()` 修改入参 `page.components`。
  - [x] SubTask 1.3: 实现 `resolveCoverAspectRatio(seed: string): string`（FNV-1a 32 位或等价稳定哈希，按权重区间从 `COVER_ASPECT_WEIGHTS` 选取，返回 `'3 / 4'` 等 CSS `aspect-ratio` 字符串）、`resolveListColumnCount(containerWidth: number): number`（非法或 `<=0` 回退 4，否则 `min(6, max(2, floor(containerWidth / 240)))`）、`resolveEffectivePageSize(colCount: number): number`（规范整数 `c >= 1` 后返回 `max(c, floor(50/c)*c)`，2..6 列分别为 50/48/48/50/48）与泛型 `distributeArticlesToColumns<T>(items: readonly T[], colCount: number): T[][]`（返回 `c` 个列数组，索引 `i` 放入第 `i % c` 列，不改入参）。
  - [x] SubTask 1.4: 编写临时验证脚本，用项目内 `esbuild` 打包到系统临时目录（如 `node:os` 的 `tmpdir()` 下）后用 `node` 执行断言：URL 安全清洗白名单/黑名单、候选优先级与封面大图优先于小图标、`quote` 社媒卡跳过媒体、去重与 `maxCandidates` 截断、入参不变性、500 个不同 seed 下竖屏（`w/h < 1`）占比 ≥85% 且无横向比例、同 seed 稳定、列数边界（宽度 100→2、600→2、1200→4、1300→5、1600→6、0/NaN→4）、容量 50/48/48/50/48、分栏后每列长度差 ≤1 且非末页各列严格相等。验证通过后删除全部临时脚本与打包产物，再运行 `npx vue-tsc -b --force` 确认类型通过。

- [x] Task 2: 改造 `src/views/ArticleList.vue` 为封面卡片瀑布流并保留全部既有业务逻辑（依赖 Task 1 文件已存在）
  - [x] SubTask 2.1: 更新 script 导入（移除不再使用的 `View`、`Edit` 保留并新增 `Delete`、`MoreFilled` 等实际用到的图标，`ComponentProps`/`Article` 类型按需 `import type`；引入 Task 1 的纯函数）与分页状态：移除 `PAGE_SIZE = 20`，新增 `containerWidth` / `colCount`（挂载前用 `window.innerWidth` 或 4 列初始化，挂载后用 `ResizeObserver` 观察瀑布流容器实际宽度并调用 `resolveListColumnCount`，`onBeforeUnmount` 断开 observer）、`effectivePageSize`、`pagedArticles`、`maxPage`、`masonryColumns`；新增 `watch(effectivePageSize, () => clampCurrentPage())`，保留筛选/关键词重置第 1 页与列表长度变化收敛页码。
  - [x] SubTask 2.2: 构建封面展示数据层：新增 `fullArticleById` computed（由 `fullArticles` 映射 `id -> Article`）与当前页候选缓存 computed（`Map<rowId, string[]>`，仅为 `pagedArticles` 中能找到完整对象的文章调用 `resolveCoverImageCandidates`，找不到时返回 `[]`）；新增响应式 `failedCoverUrls`（记录失败 URL 字符串集合，写入新集合触发响应式更新），实现按 `row.id` 查询的 `activeCoverUrl(row)`（取候选中未失败的第一个 URL）与 `handleCoverError(articleId, url)`（将 url 加入失败集合并触发更新；注意同一 URL 多卡共享或按行状态记录均可，但不得因函数返回非响应式字符串导致视图不更新——推荐维护 `failedCoverUrls = ref<string[]>([])` 或 `reactive(new Set<string>())` 并用方法读取）、`getCoverAspect(row)`（缓存或纯函数调用 `resolveCoverAspectRatio(row.id || row.title)`，保证同一文档渲染多次结果一致）以及海报兜底的确定性主题色样式（优先读完整文章 `cover` 根容器 `theme.paper`/`theme.accent` 或首屏页根 `theme`，无则用 5 组内置纸色/墨色组合按 id 哈希选取）。
  - [x] SubTask 2.3: 替换模板中的 `.table-container` + `el-table` 为瀑布流结构：外层保留 `v-if="filteredArticles.length > 0"` 的容器（class 可命名为 `masonry-container` 并挂 ref 供 ResizeObserver 观察），内部 `.masonry-grid` 按 `masonryColumns` 渲染 `.masonry-column`，列内渲染 `<article class="doc-card" :key="item.id">`：
    - 顶部 `<a class="doc-card-media" :href="`/preview/${encodeURIComponent(item.id)}`" target="_blank" rel="noopener noreferrer" :aria-label="`预览：${item.title}`" :title="item.title" :style="{ aspectRatio: getCoverAspect(item) }" @click.prevent="handlePreview(item.id)" @keydown.enter.prevent="handlePreview(item.id)">`，内有 `activeCoverUrl` 时渲染 `<img ... loading="lazy" decoding="async" @error="handleCoverError(item.id, ...)">`，否则渲染 `.doc-card-cover-fallback` 标题海报（含眉标 `NEXTDOC` 与海报标题字）；预览点击**只**绑在 `.doc-card-media`（与下方标题）上，不绑外层 `.doc-card`。
    - 下方 `.doc-card-body`：`<h3 class="doc-card-title" :title="item.title" @click="handlePreview(item.id)">`、`.doc-card-meta`（非空 `creator`、`item.pageCount 页`、`formatTime(item.updatedAt)`）、`.doc-card-footer`（左侧状态 `el-tag`、AI 标签、`hasReviewComment` 的 `Warning` + `el-tooltip`；右侧 `.edit-btn`（`:icon="Edit"`、`title="编辑"`、`aria-label="编辑"`、`@click.stop="handleEdit(item.id)"`）、`.delete-btn`（`:icon="Delete"`、`title="删除"`、`aria-label="删除"`、`@click.stop="handleDelete(item)"`）、`el-dropdown` 精简「更多」入口（`aria-label="更多操作"`、外层 `@click.stop`，菜单保留 5 种状态流转项与 `divided` 的「导出 JSON」，**移除下拉内 `command="delete"` 项**）。
  - [x] SubTask 2.4: 清理 `handleMenuCommand` 中无用的 `cmd === 'delete'` 分支；保留 `handleDelete`、`handleRowAction`、`handleExportJson`、`handleImported`、`handlePreview`、`handleEdit`、`handleCreate`、`promptQuotaBackup` 核心逻辑不变。确认 `el-empty` 保留原描述与「去 AI 创作」按钮，「查看全部」按钮点击时同时设置 `filterStatus = 'all'` 与 `keyword = ''`；`el-pagination` 保留在列表底部（`v-if="filteredArticles.length > 0"`、`layout="total, prev, pager, next"`、`:page-size="effectivePageSize"`、`:total="filteredArticles.length"`）。确认顶部 `data-testid="open-ai-dialog-btn"`、`+` 新建按钮（`aria-label="新建文章"`）与 `AiCreateImportDialog` 原样保留。
  - [x] SubTask 2.5: 重写 `<style scoped>` 中旧表格样式为画廊卡片样式（删除不再使用的 `.title-cell`/`.action-cell` 等死样式）：浅灰画布、白色卡片（圆角 10–12px、细边框、轻阴影）、媒体区 `overflow: hidden` 与图片 `object-fit: cover`、hover 卡片轻微上浮与图片 `scale(1.03)`（含 `prefers-reduced-motion` 降级）、标题 2 行 `line-clamp`（显式字号字重行高与 `#18191c` 色）、元信息单行省略、底栏左右分布、状态筛选 `:deep()` 轻量视觉；`.article-list` 或卡片容器显式 `color-scheme: light` 与显式文字/背景色避免全局 `prefers-color-scheme: dark` 洗白文字；移动端（≤768px）收紧内边距与列间距（10px）、标题 14px、筛选区允许横向滚动或换行不撑破页面、分页可横向滚动。
  - [x] SubTask 2.6: 运行 `npx vue-tsc -b --force` 通过（若与 Task 3 并行，确保本任务仅改 `src/views/ArticleList.vue` 及本任务文件，不碰文档文件）。

- [x] Task 3: 同步 `AGENTS.md` 与 `readme.md` 的列表页口径（仅改这两个 `.md` 文件，可与 Task 2 并行）
  - [x] SubTask 3.1: 更新 `AGENTS.md`「5.4 `src/views/`」下 `ArticleList.vue` 小节：改为封面卡片瀑布流（上图下文、`article.cover` → 正文头图/大图等候选 → 标题海报兜底、`resolveCoverAspectRatio` 按 id 哈希竖屏为主、`MAX_PAGE_SIZE = 50` 与 `resolveEffectivePageSize` 按 2–6 列对齐容量 48/50、`distributeArticlesToColumns` 按 `index % colCount` 分栏、点击封面/标题 `handlePreview` 新标签页打开、底栏右侧编辑图标 `handleEdit` + 独立删除图标 `handleDelete` + 精简「更多」菜单保留审核流转与导出 JSON）。在 5.2 `src/utils/` 工具表/列表中补充 `articleCover.ts` 条目。
  - [x] SubTask 3.2: 检查 `AGENTS.md` 中涉及当前列表页 `PAGE_SIZE = 20`、`每页 20 条`、「眼睛图标」的现行描述并同步为最新口径（保留历史变更日志性质或明确属于其他模块的表述，不误改撤销上限 50 等无关条目）。
  - [x] SubTask 3.3: 更新 `readme.md` 第 129 行附近「按 `updatedAt` 倒序（保留 20 条/页分页）」等现行列表说明为封面卡片瀑布流 + 每页上限 50 且按列数对齐分页，并同步列表点击预览/编辑/删除入口说明（第 72 行若保留作 V1.0 历史说明需注明演进或更新为现行描述，避免读者误解当前首页仍是眼睛图标表格）。

- [x] Task 4: 生产构建与真实浏览器端到端验收、清理临时产物
  - [x] SubTask 4.1: 确认 Task 1–3 代码与文档全部就位后执行 `npx vue-tsc -b --force` 与 `npm run build`，全部通过；全局确认本次改动代码无 `enum`、无未使用变量、无残留 `console.log` 调试代码。
  - [x] SubTask 4.2: 启动开发服务器（`npm run dev`，确认端口可访问），在隔离浏览器会话中备份相关 `localStorage` 键（`next_event_show_articles`、`next_event_show_builtin_seeded_ids`）后注入一组测试文章（建议 ≥120 篇，覆盖：有独立 `Article.cover` 大图、只有正文 `Cover.backgroundImage`、只有普通 `Image`、完全无图、坏 URL 触发 `@error` 回退、三种审核状态、`origin: 'ai'`、带 `reviewComment` 的草稿，封面图可使用内联 SVG DataURL 或本地 `src/assets/demo-img/*.svg` 的 URL 确保可控加载），执行真实浏览器 E2E：
    - 桌面多宽度：验证 5 列时容量 50、4/6 列时容量 48、3 列时容量 48；检查非末页每列卡片数相等、末页（如 113 条在 4 列 → 容量 48，第 3 页 17 条按列分配 `[5,4,4,4]` 或首 1 列多 1 张）无假占位卡、页面卡片数恒 ≤50。
    - 上图下文与比例稳定：断言卡片内 `.doc-card-media` 在 `.doc-card-title` 之前、媒体区无文档大标题覆盖；记录若干卡片 `aspect-ratio` 后切换筛选再切回，比例保持不变；抽样竖屏占比 ≥85%。
    - 预览/编辑/删除/更多：点击封面区域拦截/确认新标签页打开 `/preview/:id`（可用监听 popup 或临时 stub `window.open` 记录参数两种方式之一并恢复）；点击编辑跳转 `/editor/:id` 且无新预览；点击删除出现原确认弹窗，取消不删除不跳页，确认后条目消失并提示；「更多」菜单无重复删除项，提交审核/导出 JSON/驳回流程正常，审核意见 tooltip 可见。
    - 裂图与海报：坏 URL 自动切下一候选，全部失败渲染 `.doc-card-cover-fallback` 且无可见裂图 `<img>`。
    - 筛选/搜索/分页/入口：状态标签计数与筛选正确、关键词搜索重置到第 1 页、删除/翻页边界页码收敛、空态「查看全部」清空筛选与关键词、「去 AI 创作」与右上「AI 创作 / 导入」打开 `AiCreateImportDialog`、`+` 跳 `/editor`；底部 `el-pagination` 存在且页码切换正常。
    - 移动端与暗色：375–390px 视口为 2 列、无 `document.documentElement.scrollWidth > window.innerWidth` 横向溢出；模拟 `prefers-color-scheme: dark` 时卡片标题计算色与白色卡片背景对比清晰。
    - 检查浏览器控制台无新增未处理错误（尤其无未捕获 Promise rejection、组件 key 重复警告）。
  - [x] SubTask 4.3: 测试结束后恢复测试前备份的 `localStorage`（或清理注入的测试文档，保留用户原有数据），关闭本次启动的临时服务/标签页，删除所有临时脚本、截图、下载文件与临时打包产物；运行 `git status --short` 确认除预期文件（`src/utils/articleCover.ts`、`src/views/ArticleList.vue`、`AGENTS.md`、`readme.md` 以及本规格目录）外没有误改或删除用户文件。

# Task Dependencies

- **Task 1** 无前置依赖，最先独立执行（纯函数 + 临时脚本验证，产出 `src/utils/articleCover.ts` 的确切导出接口，接口签名已在 `spec.md` 固定）。
- **Task 2** 依赖 **Task 1** 完成（`ArticleList.vue` 需导入并调用 `articleCover.ts` 的导出函数才能通过 `vue-tsc`）。
- **Task 3** 仅修改 `AGENTS.md` 与 `readme.md`，与 **Task 2** 修改的文件完全不重叠，可在 **Task 1** 完成后与 **Task 2 并行**执行（导出函数名与行为契约以 `spec.md` 为准）。
- **Task 4** 依赖 **Task 1、Task 2、Task 3 全部完成**，统一执行最终 `npm run build` 与浏览器端到端验收。
