# Tasks

- [x] Task 1: 建立多页数据模型、迁移层、纸张预设与本地存储兼容
  - [x] SubTask 1.1: 在 `src/types/article.ts` 新增 `PagePaperPreset`、`PageOrientation`、`ArticlePage`、`ArticleStatus` 等常量/联合类型（禁止 enum），扩展 `Article`（`schemaVersion: 2`、`pages`、状态与审核字段，旧 `components`/`containerConfig` 标为可选兼容输入）与 `ArticleListItem`（`status/pageCount/source/reviewComment`）
  - [x] SubTask 1.2: 新建 `src/utils/articlePages.ts`：集中维护纸张预设像素/方向、按预设创建独立根容器与新页面、推断旧页预设、按页序扁平化组件、计算每页宽高与流式/绝对高度口径、克隆页面及子树并重映射组件/嵌入 ID 与 `data-embed-id`
  - [x] SubTask 1.3: 新建 `src/utils/articleValidation.ts` 的基础归一化能力 `normalizeArticle`（旧单页转一页、补齐页与组件基础默认值、不写死双数据源、纯深拷贝）并接入 `src/utils/storage.ts` 的读写与 `getArticleList`，保持预置文章注入/删除不重复逻辑有效；给两篇内置预置 JSON 显式补 `status: "published"` 或注入时等价处理
  - [x] SubTask 1.4: 在 `storage.ts` 识别并透传 localStorage 配额异常；运行 `npx vue-tsc -b --force` 确认基础模型通过

- [x] Task 2: 改造编辑器多页面状态、紧凑页签条与全页历史/保存体系
  - [x] SubTask 2.1: 将 `ArticleEditor.vue` 的页面数据改为 `pages` + `activePageId`，以 computed getter/setter 代理现有 `components` 与 `containerConfig`，深拷贝初始数据避免污染预置；适配新建默认页、onMounted 根容器初始化、画布宽度/高度与标尺计算
  - [x] SubTask 2.2: 在 `.canvas-area` 最上方左端紧贴顶边实现页签条组件（可放 `src/components/editor/PageTabStrip.vue`）：紧凑数字页签 `1..N`、`+` 按钮、横向溢出滚动、tooltip、右键/下拉菜单（重命名、复制、左移、右移、页面设置、仅多页可删除）及右端页面设置入口；实现新增/切换/复制/删除/重排与切页时选中态、表格选中态、参考线和合并历史 key 清理
  - [x] SubTask 2.3: 将撤销/重做快照升级为 `{ pages, activePageId }`（上限 50 步、保留自动高度不入栈和 600ms 同源合并，切页重置合并 key，恢复时保证激活页有效）
  - [x] SubTask 2.4: 改造 `buildAndPersistArticle` 与自动保存：遍历全部页规整根容器高度、同步各页 `containerConfig`、按页序扁平计算全局引用编号并处理每页全部 RichText，仅写 canonical `pages`，保存/自动保存不隐式改变工作流 `status`
  - [x] SubTask 2.5: 升级编辑器 `CitationHost` 与根捕获点击：跨全部页查询/新增信源、跨页点击引用时先切激活页再 `scrollAndFlash`；保证跨页新增章节标题时 `anchorId` 不与其他页冲突

- [x] Task 3: 实现页面设置、分页辅助、跨页组件移动/复制与 JSON 备份导出
  - [x] SubTask 3.1: 实现页面设置对话框与预览态页眉/页脚/页码层：纸张预设、A4/Letter 横向、自定义宽高、应用到当前页或全部页、主题应用到全部页、页眉/页脚/页码开关；启用页眉/页脚自动保证根容器上下 padding ≥48px，应用新尺寸前提示越界组件数量
  - [x] SubTask 3.2: 在编辑器画布增加纸高参考线与超页/越界提示，实现「在当前组件后分页」和「按纸高自动拆分本页」（只迁移整组直接流内子项及后代、新建根容器改 `parentId`、局部 absolute 悬浮项留原页并提示，整次操作一步撤销）
  - [x] SubTask 3.3: 实现选中非根、非富文本嵌入组件的「移动到页面… / 复制到页面…」入口（属性面板或明确上下文入口）：迁移完整子树并处理 flow/absolute 目标归属与几何规则，复制重新生成子树全部 ID 与嵌入锚点映射，一步可撤销
  - [x] SubTask 3.4: 在编辑器和列表实现单文档 v2 JSON 导出；所有保存/导入路径捕获 localStorage 配额异常并提供「导出当前 JSON 备份」操作；运行类型检查

- [x] Task 4: 构建预览页左右工作台、目录导航与全页缩略图
  - [x] SubTask 4.1: 重构 `ArticlePreview.vue` 外层布局为固定视口高度的顶栏 + 左右两栏（建议拆分子组件到 `src/components/preview/`），左侧导航宽约 272px、收缩后仅留约 48px 图标轨，窄屏（≤900px）默认收起并以覆盖抽屉展开
  - [x] SubTask 4.2: 实现带 tooltip 与 aria-label 的「目录结构预览」「缩略图预览」图标按钮及收起/展开交互：点击切换面板、点击激活图标或收起按钮收缩至图标轨、跳转后窄屏自动关抽屉
  - [x] SubTask 4.3: 实现按页分组与 H2/H3 层级的大纲树（单页扁平优化、无标题页兜底可点、超 20 页默认展开当前组与展开/收起全部、当前阅读位置高亮、右侧滚动同步）；接入统一 `navigateToPage` / `navigateToAnchor` 导航方法，支持连续模式滚动定位与分页模式先切页再定位，支持 `?page=N` 与 hash 初始定位
  - [x] SubTask 4.4: 实现缩略图卡片与面板：页数严格等于 `pages.length`、页码与标题提示、真实 `ComponentRenderer readonly` 等比 `transform: scale` 渲染、固定外框尺寸与 overflow 裁切、克隆数据关闭视频自动播放/关系图控件/吸顶、基于 IntersectionObserver 的邻近惰性挂载与卸载、独立滚轮滚动、点击切换/定位及选中项 `nearest` 跟随
  - [x] SubTask 4.5: 提供文档级上下文注入与导航器（`layout.ts` 增加注入 key），修改 `TocComponent.vue`、`SourceListComponent.vue` 及必要的 `ComponentRenderer` 转发：支持全篇 `Toc` 跳转、跨页信源编号与引用统计、`SourceList`「正文定位」跨页切页定位

- [x] Task 5: 升级 Word/PPT 视觉、连续/分页双模式、缩放全屏与打印/图片导出
  - [x] SubTask 5.1: 实现单页纸张/幻灯片框与每页独立尺寸计算（沿用 mobile 370 收敛、flow 自然加高、absolute 有效高度），视觉采用中性灰工作台、白/纸色纸张、细边框与柔和阴影、0–2px 圆角，无编辑态蓝虚线
  - [x] SubTask 5.2: 实现「连续阅读（Word）」与「分页演示（PPT）」切换及按纸张预设智能默认值：连续模式纵向纸张堆叠与阅读线追踪当前页；分页模式单页舞台、上一页/下一页与页码跳转、`transform: scale` 外层占位同步；提供适应宽度/适应页面与 50%–200% 缩放
  - [x] SubTask 5.3: 实现键盘翻页（Arrow/PageUp/PageDown/Home/End，输入态与修饰键跳过）、全屏演示（`requestFullscreen` 及降级提示）、翻页时 `router.replace` 同步 `?page=`，以及「只读阅读模式」开关（隐藏审核/编辑控件）
  - [x] SubTask 5.4: 改造 `handlePrintPdf` 与打印 CSS：打印前准备全部页面未缩放连续渲染并等待 `nextTick`/字体/双 rAF，`afterprint` 与兜底定时器恢复模式与页码；每页分页断开、隐藏全部导航/工具控件、展开折叠详情、解除 sticky/overflow
  - [x] SubTask 5.5: 扩展图片导出范围为「当前页」与「全部页面拼接长图」，对未缩放导出 DOM 使用既有 html2canvas 安全配置与画布像素上限降倍率保护，文件名带页码/总页数并在结束后恢复预览；运行类型检查

- [x] Task 6: 实现外部 AI 创作任务包、JSON 严格校验与安全导入
  - [x] SubTask 6.1: 安装 `dompurify`（使用其自带类型声明），在 `articleValidation.ts` 完善导入校验：代码围栏剥离、`schemaVersion` 检查、标题/非空页/合法页 ID、29 种组件类型、含 `embeds` 的全局组件 ID 唯一、有限数值、`parentId` 同页有效且无环、缺根容器补建/多根或散落顶层收编到主根容器并给警告、唯一合法 `anchorId`、SourceItem ID 与引用断链统计
  - [x] SubTask 6.2: 使用默认工厂补齐缺失可选字段、清理富文本嵌入项 `parentId`；用 DOMPurify 清洗所有 RichText HTML（保留排版内联样式/class/data-cite-id/data-embed-id/contenteditable，禁用 script/style/iframe/object/embed/link/meta/form/on* 属性并处理危险 URL 协议），强制外链 `rel="noopener noreferrer"`，清理图片/视频/链接危险协议，统计清洗处数作为警告
  - [x] SubTask 6.3: 新建 `src/utils/aiTaskPackage.ts`：根据需求单生成完整 Agent 提示词（检索交叉核验、去重分类、真实性等级、禁编造、纯 JSON、多页/主题/parentId/flow/唯一 anchorId 规范、29 组件选型矩阵、SourceList 与 data-cite-id 引用规则、Word/PPT 不同密度策略），生成 JSON Schema 对象与最小双页示例 JSON
  - [x] SubTask 6.4: 实现 AI 创作导入对话框（放 `src/components/dialogs/`）：第一步需求单表单（主题必填及各业务字段），第二步任务包复制/下载 `.txt`、Schema `.json`、示例 `.json`；第三步（或同对话框清晰分区）JSON 粘贴/拖入/文件选择、解析摘要（页数/组件类型统计/信源数）与精确路径错误及警告列表（最多展示前 100 条并显示总数）
  - [x] SubTask 6.5: 实现导入落库：新建文章（默认目标状态 `pending_review`，可选 `draft`）并提示可预览审核；从编辑器打开额外提供「应用到当前文档画布」（确认后替换标题与 pages、压一步撤销、保留文档 ID/状态且不立即写 localStorage）；列表与编辑器菜单接入入口，复制 API 不可用时提供 textarea 复制降级

- [x] Task 7: 实现本地审核发布状态流与列表筛选
  - [x] SubTask 7.1: 新建共享工作流工具/组件逻辑：提交审核、通过并发布（仅限 `pending_review`）、驳回（弹窗强制非空意见回 `draft`）、撤回送审、撤回发布（确认回 `draft`），正确维护 `reviewComment/submittedAt/reviewedAt/publishedAt`
  - [x] SubTask 7.2: 在编辑器顶栏加入状态徽标、主状态操作按钮、已发布无快照提示与驳回意见提示；在预览页加入状态徽标、待审核操作横幅/按钮（通过发布、驳回、撤回送审）及非发布态只读阅读开关；状态操作落库并处理配额错误
  - [x] SubTask 7.3: 改造 `ArticleList.vue`：右上角并排「AI 创作 / 导入」与原 `+` 新建；新增全部/待审核/草稿/已发布筛选标签（含数量）、AI 标记、页数列、状态列与 `reviewComment` 展示/提示，按 `updatedAt` 倒序并保留每页 20 条分页、预览/编辑与导出 JSON/撤回等操作菜单

- [x] Task 8: 同步项目约定文档并完成系统级验证与清理
  - [x] SubTask 8.1: 更新 `AGENTS.md` 与 `readme.md`：记录 `pages` canonical 模型与旧版自动迁移、页签与页设置、双预览模式、跨页引用/目录规则、AI 需求单与外部 Agent 输出 Schema 约定、导入校验/DOMPurify 边界、本地三状态流与无发布快照/无公网托管限制
  - [x] SubTask 8.2: 执行 `npx vue-tsc -b --force` 与 `npm run build`，修复全部类型与构建错误
  - [x] SubTask 8.3: 启动开发服务器并使用真实浏览器执行端到端验证：旧预置文章迁移、新增/复制/重排/删除页及撤销、flow 分页拆分、跨页移动/复制与引用跳转、双预览模式/目录/缩略图数量与滚动点击/折叠/键盘全屏、打印预览全页与两种图片导出、AI 任务包复制下载、合法与非法/XSS JSON 导入、完整送审→驳回→重送→发布/撤回流程与列表筛选、移动端抽屉与存储配额异常提示
  - [x] SubTask 8.4: 检查并删除本次验证产生的全部临时脚本、截图、下载文件与临时目录（保留代码、规格文档及必要的可复用脚本），不改动用户无关改动

# Task Dependencies

- Task 1 是所有后续任务的前置基础。
- Task 2 依赖 Task 1；Task 3 依赖 Task 2。
- Task 4 依赖 Task 1 与 Task 2 的全页数据结构（跨页引用部分同时依赖 Task 2.5 的语义约定）；Task 5 依赖 Task 4 的预览页面结构与激活页状态。
- Task 6 的校验/Schema 基础可在 Task 1 后并行准备，但「应用到当前文档画布」和编辑器入口依赖 Task 2 的 `pages` 状态与历史栈完成。
- Task 7 依赖 Task 1 的状态类型，并与 Task 2 的编辑器顶栏、Task 5 的预览顶栏完成集成；建议在 Task 2/5 相关 UI 就绪后收尾接线。
- Task 8 依赖 Task 1–7 全部完成。
