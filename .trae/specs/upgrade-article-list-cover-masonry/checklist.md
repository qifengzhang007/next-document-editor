# 验收清单

> 所有检查点须经代码核查或真实浏览器实测通过后方可勾选；测试期间产生的临时脚本、截图、测试数据须全部清理并恢复测试前 `localStorage`。

## 一、封面数据与画幅纯函数（Task 1）

- [x] `src/utils/articleCover.ts` 存在并导出契约规定的接口：`MAX_PAGE_SIZE`（=50）、`COVER_ASPECT_WEIGHTS`、`sanitizeCoverImageUrl`、`resolveCoverImageCandidates`、`resolveCoverAspectRatio`、`resolveListColumnCount`、`resolveEffectivePageSize`、`distributeArticlesToColumns`；无 `enum`、无未使用变量/参数
- [x] `sanitizeCoverImageUrl` 能拦截 `javascript:`、`vbscript:`、`file:`、`data:text/html`（含大小写混写与前导空白）与控制字符；允许 `https:`、`http:`、根相对路径与合规 `data:image/png;base64,...` / `image/svg+xml` / `image/webp` 等图片 URL
- [x] 封面候选提取顺序符合口径：优先 `article.cover`（内部 `Cover.backgroundImage` → 面积降序的 `Image.src` → 画廊/视频/社媒非 quote 媒体/音频封面 → 顶层容器背景），再按 `pages` 页序（最多前 5 页）；去重且不超过 `maxCandidates`，排序不修改原 `components` 数组，社媒 `variant: 'quote'` 媒体被跳过
- [x] `resolveCoverAspectRatio` 对同一 seed 多次调用结果完全一致；比例池权重中严格竖屏（`w/h < 1`）占 90%、方图占 10%、横向为 0%；实测 500 个不同 seed 竖屏占比 ≥85%
- [x] `resolveListColumnCount` 宽度非法/≤0 回退 4，正常按 `min(6, max(2, floor(width/240)))` 输出 2–6；`resolveEffectivePageSize` 在 2–6 列分别返回 50、48、48、50、48；`distributeArticlesToColumns` 返回列数等于 `colCount`，元素不丢不重且第 `i` 项在第 `i % colCount` 列

## 二、首页视觉与卡片结构（Task 2）

- [x] 首页 `/` 不再渲染 `el-table` 表格，主体为 2–6 列 `.masonry-grid` / `.masonry-column` 瀑布流卡片；卡片按 `updatedAt` 倒序（无效日期按 0、同值稳定）
- [x] 每张卡片严格「上图下文」：上方 `.doc-card-media` 为封面图片区域（不叠加文档大标题），下方 `.doc-card-body` 依次有文档标题（2 行省略，`title` 悬停可见全名）、元信息（创建者、页数、更新时间）和底部操作栏
- [x] 封面画幅使用内联 `aspect-ratio`，宽度撑满列宽，尺寸有随机错落感但以竖屏为主；`object-fit: cover` 展示，`loading="lazy"`；同一文档在筛选切换、翻页返回、删除其他文档后画幅比例不变（未使用 render 期 `Math.random()`）
- [x] 封面主图加载失败（`@error`）时自动顺延到下一候选 URL；候选为空或全部失败时渲染与画幅同尺寸的 `.doc-card-cover-fallback` 标题海报，页面无裂图图标残留
- [x] 卡片为白色圆角轻阴影风格，浅灰背景衬托；hover 有轻微上浮与封面图平滑缩放，超出部分被裁切且不影响布局尺寸；`prefers-reduced-motion` 下动画关闭
- [x] 卡片作用域显式声明浅色文字/背景（`color-scheme: light` 与显式色值），在系统开启 `prefers-color-scheme: dark` 时白色卡片上的标题与元信息依然深色清晰可读

## 三、预览、编辑、删除与更多操作（Task 2）

- [x] 点击整个封面图片区域调用 `handlePreview(row.id)`，通过 `window.open('/preview/' + id, '_blank')` 在新标签页打开预览，当前首页标签保留；点击下方标题同样打开预览
- [x] 预览点击处理未绑定在最外层 `.doc-card` 容器上（仅绑定在封面媒体区与标题），点击卡片底部操作栏任何按钮/下拉均不会触发预览（按钮另有 `@click.stop` 防护）
- [x] 底部栏右侧常驻编辑图标按钮（`Edit`、class `edit-btn`、`aria-label="编辑"`、`title="编辑"`），点击跳转 `/editor/:id`，行为与原 `handleEdit` 一致
- [x] 底部栏右侧常驻独立删除图标按钮（`Delete`、class `delete-btn`、`aria-label="删除"`、`title="删除"`，危险色提示），点击直接调用原 `handleDelete(row)`：弹出原文案确认框，取消不删除，确认后删除 localStorage 对应文档、刷新列表并提示「已删除文档」，异常走原错误提示
- [x] 底部栏保留精简「更多」下拉（`aria-label="更多操作"`），按状态显示提交审核 / 通过并发布、驳回为草稿（非空意见必填）、撤回送审 / 撤回发布与分隔后的「导出 JSON」，**不再包含重复的「删除文档」菜单项**；审核流转、`StorageQuotaError` 配额备份提示与导出 JSON 功能与原实现一致
- [x] 状态徽标（草稿/待审核/已发布）、AI 标记（`source === 'ai'`）和驳回意见 `Warning` 图标 + `el-tooltip` 在卡片中正常显示且提示内容正确

## 四、末行补全、分页、筛选搜索与空态（Task 2）

- [x] 底部保留 `el-pagination`（`layout="total, prev, pager, next"`），`:page-size` 绑定 `effectivePageSize`（≤50 且为当前列数整数倍），`:total` 为筛选结果数，桌面居中、移动端可横滑使用
- [x] 非最后一页的卡片数等于 `effectivePageSize`，每个 `.masonry-column` 的卡片数量严格相等（每逻辑行满列、无空槽）；最后一页不足整页时剩余卡片从左到右自然分配（第 `i` 张在第 `i % colCount` 列），不插入假占位卡片、不跨页借调导致页面超过 50 张
- [x] 切换状态筛选或输入关键词时页码重置为 1；删除当前页最后一条或审核流转导致结果数减少、或窗口缩放改变列数/容量（48↔50）时，`currentPage` 自动收敛到 `1..maxPage` 合法区间，不出现空白越界页
- [x] 顶部品牌区（蓝紫渐变白色 `N`、系统全称「下一代文档创作系统(NextDocCreator)」）、状态筛选四个标签及全量计数、关键词搜索（标题/创建者）均正常
- [x] 右上角「AI 创作 / 导入」（`data-testid="open-ai-dialog-btn"`）打开 `AiCreateImportDialog`，导入成功回调仍切回「全部」第 1 页并刷新；`+` 新建按钮（`aria-label="新建文章"`）跳转 `/editor`
- [x] 无匹配结果时显示 `el-empty` 与原状态提示文案；全库为空时有「去 AI 创作」，筛选无结果时有「查看全部」且点击后同时重置 `filterStatus = 'all'` 与清空 `keyword` 回到有数据视图

## 五、响应式、构建、文档与工作区安全（Task 2–4）

- [x] 移动端约 375–390px 视口呈 2 列卡片流，列间距收紧，筛选标签与搜索框正常排列，`document.documentElement.scrollWidth <= window.innerWidth` 无页面横向溢出
- [x] `AGENTS.md`（`ArticleList.vue` 小节、工具表 `articleCover.ts`、旧 `PAGE_SIZE = 20` / 眼睛图标表述）与 `readme.md`（20 条/页分页与列表操作口径）已同步为新封面瀑布流与 50 上限按列对齐分页口径
- [x] 未修改 `Article` / `ArticleListItem` 接口、`src/utils/storage.ts`、`schemaVersion: 2` 与 canonical `pages` 契约；除封面浏览所需只读读取外不写脏数据；用户已有的未提交改动（`article.cover`、对照板等）未被回滚或覆盖
- [x] `npx vue-tsc -b --force` 与 `npm run build` 均通过；本次代码无 `enum`、无未使用变量/参数、无残留调试 `console.log`
- [x] 真实浏览器 E2E（桌面多宽度、封面优先级与裂图兜底、预览新标签页、编辑/删除/更多、筛选搜索分页、移动端 2 列与暗色偏好）全部通过，控制台无新增未处理错误或 Vue key 重复警告；测试后已恢复测试前 `localStorage` 并删除全部临时脚本/截图/下载/打包产物
