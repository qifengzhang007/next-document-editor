# 验收清单

> 按开发顺序（从易到难）列出全部验收点，每条均需代码核查或浏览器实测验证通过后方可勾选。

## 一、10 项功能验收（对应开发顺序 1–10）

### 1. 图表「数据来源/脚注」（Task 1）
- [x] `ChartProps` 新增可选 `sourceNote`、`sourceUrl`，全部 10 种图表的属性面板公共区均可编辑这两个字段，未填写时不渲染底栏、旧图表外观不变
- [x] 填写 `sourceNote`（含多行换行）与 `sourceUrl` 后，图表底部独立显示脚注文本与「原文链接 ↗」（`target="_blank"`、`rel="noopener noreferrer"`、阻止冒泡触发拖拽），副标题无需再塞出处；固定高度下图表 canvas 自适应缩高不溢出、不变形
- [x] `sourceNote` 以纯文本插值渲染（不执行 HTML）；导入时 `sourceUrl` 的 `javascript:` 等危险协议被清除；导出长图与打印 PDF 包含脚注内容

### 2. 数字看板自动 trend（Task 2）
- [x] `StatItem` 支持 `trendMode: 'manual' | 'auto'`（默认 manual）、`compareValue`、`trendDecimals`（0–4，默认 1）；`manual` 模式及旧数据表现与升级前一致
- [x] `auto` 模式下无需手填 `trend` 即自动显示趋势胶囊：`value 112.5 / compareValue 100` 显示绿色 `↑ +12.5%`，`value 95 / compareValue 100` 显示红色 `↓ -5.0%`，四舍五入后为 0 显示灰色 `→ 0.0%`
- [x] 基期为 0 或非数字时回退手填 trend 或不显示趋势行，绝不出现 `NaN%`/`Infinity%`；属性面板 auto 模式显示基期数值与小数位输入及计算预览

### 3. 图表双 Y 轴与对数轴（Task 3）
- [x] `line`/`bar`/`area` 支持 `dualYAxis`、`yAxisType`、`secondaryYAxisType`、`secondaryUnit` 与系列 `yAxisIndex: 0|1`；量纲悬殊系列（如 11000 与 100）分别绑定左右轴后两条折线/柱都清晰可读，右轴不重复画网格线、单位名正确显示
- [x] `dualYAxis` 与 `stacked` 同开时堆叠按轴分组不错误跨轴叠加；`bar` 横向时双轴开关禁用、回退单轴，`yAxisType: 'log'` 作用于数值横轴
- [x] `yAxisType: 'log'`（`logBase: 10`）正确按对数刻度渲染；含 `<= 0` 数据导入时产生非阻断警告但不拦截导入
- [x] 导入含 `yAxisIndex: 1` 的 JSON 后再导出，`yAxisIndex` 不被 `articleValidation` 重建逻辑丢弃；旧图表默认仍为单线性轴

### 4. 折叠面板分组/多组与互链锚点（Task 4）
- [x] 折叠面板支持 `groups` 分组（组头标题与可选组锚点）与条目 `groupId`，组头按 `groups` 顺序渲染且在导出长图与打印中可见；`groups` 为空时旧数据 DOM 与行为不变
- [x] 组件根 `anchorId`（全 DOM 唯一，不重复挂在 wrapper）、分组 `anchorId`、条目 `anchorId` 均真实渲染 `id` 并带 `scroll-margin-top`；属性面板可管理分组增删改/排序（删除分组后原条目归入未分组且不丢内容）、设置三级锚点与 `relatedAnchors`
- [x] 点击 `relatedAnchors` 互链 chip 或富文本内 `<a href="#目标锚点">` 可跨组件、跨页跳转（预览 PPT 模式也先切目标页再滚动），目标折叠条目在跳转后自动展开（单开模式下收起其他项）并回写自动高度；互链 chips 带 `.export-hide` 不导出
- [x] `parseAndValidateImport` 后 `groups`、`groupId`、条目 `anchorId`、`relatedAnchors` 全部保留不丢字段；重复/非法锚点自动去重并给 warning；失效 `groupId` 归入未分组，`relatedAnchors` 断链目标有非阻断警告

### 5. 目录/大纲收录富文本标题与加粗小标题（Task 5）
- [x] `Toc` 与预览大纲 `OutlineTree` 按真实文档流序交错收录 `SectionHeading` 与 `RichText` 内的 `<h2>`（2 级）、`<h3>`（3 级）和带 `data-toc-level="2|3"` 的块，按 `maxLevel` 正确过滤与缩进；未加 `data-toc-level` 的普通 `<strong>` 段落、空文本块、纯 `<h4>` 不自动进目录
- [x] 保存与导入规范化自动为缺失 `id` 的富文本标题/标记小标题写入确定性唯一 `id`；DOMPurify 保留 `id` 与 `data-toc-level`；HTML 内 `id` 与已有组件锚点冲突时自动重命名并给 warning
- [x] 点击目录/大纲中的富文本小标题可跨页定位（预览 PPT 分页模式先切目标页、同步 `?page=` 再滚动），滚动阅读时对应小标题高亮正常
- [x] 富文本工具栏「正文 / H2 / H3」和「小标题」切换按钮可用、入撤销历史且触发高度回写；`Toc` 的 `includeRichTextHeadings: false` 可关闭富文本条目而预览大纲仍完整

### 6. 表格单元格合并（Task 6）
- [x] `TableCell` 支持 `rowspan`/`colspan` 并以原生 `<td rowspan colspan>` 渲染；合并为非破坏性（被覆盖格数据保留在 `cells` 原索引位置，不删除文字），「取消合并」后原被覆盖格文字完整恢复
- [x] 属性面板「第 N 列相邻相同文本自动合并」一键将首列相邻非空且相同 `title` 的连续行纵向合并（解决同分区多行首列合并场景）；「向下/向右合并 1 行/列」「取消合并」可用且入撤销历史，遇边界或其他独立合并块冲突时安全拒绝不出重叠错位
- [x] 选中高亮覆盖整个合并单元格，合并主格可正常内联编辑标题/备注/来源；行列增删（表格内与属性面板两处）后 `row.cells.length === columns.length` 且跨度无越界/重叠、无表格错位
- [x] 导入规范化对齐 `cells` 长度并规范 `rowspan`/`colspan` 为正整数；合并表格导出 JSON 再导入 0 阻断错误，长图导出与打印中合并结构完整

### 7. 时间线多轨并列（Task 7）
- [x] 配置 ≥2 条 `tracks` 时启用并列多轨编年（如「制度线」「技术线」）：桌面宽（≥640px）横向并列泳道，每泳道有轨道色标识与名称头，泳道内部各自按时间正/倒序排列且轴线/圆点默认呈现轨道色；组件正倒序切换对全部泳道同步生效
- [x] 泳道内部统一左轴右卡、不跨泳道交错重叠；`sourceId` 信源角标（编号正确可跳信源）、`status` 状态标签、`detail` 折叠详情与卡片样式正常，`autoHeight` 随内容整体高度正确回写
- [x] 窄屏/移动端（<640px 或半宽分栏）自动纵向堆叠各泳道并保留轨道名标题，无横向溢出；导出长图完整呈现全部轨道节点
- [x] 未配置 `tracks` 或仅 1 条轨道时（含旧数据 `horizontal`/`alternate`/`timePosition` 等设置）单轨外观与行为与改造前完全一致；非法/已删 `trackId` 节点自动归入首轨不丢失；PropertyPanel 轨道增删与节点「所属轨道」下拉可用

### 8. 「推断/未核实」统一角标与说明列表（Task 8）
- [x] 新增 `ComponentType.NoteList = 'noteList'`（无 `enum`）与 `NoteListComponent`，完成全部注册点（默认工厂两处映射、`AUTO_HEIGHT_COMPONENT_TYPES`、`COMPONENT_PREVIEW_MAP` 与 `public/component-previews/note-list.svg`、`ComponentRenderer` 分发、`PropertyPanel` 属性分组、`ArticleEditor` 组件库与 `componentFactories`）；代码中组件类型总数为 **46**，文档与提示词口径同步为 46（基础/内容 26 + 图表 10 + 关系图 10）；`noteList` 不在 RichText 嵌入白名单中
- [x] 富文本工具栏「标注」弹窗支持选择已有 `NoteItem` 或新建（`inference`/`unverified`、选填短标签、必填说明、可选关联信源），插入 `<sup class="rich-text-note" data-note-id="..." contenteditable="false">` 行内角标（样式与信源 `rich-text-cite` 独立不冲突）
- [x] 有效角标自动显示 `[短名 n]`（默认 `推断`/`未核实`）与对应颜色类，全局跨页编号连续；修改 `NoteItem.kind`/`label` 后正文角标文本与颜色自动同步；删除条目/组件后编号自动重排、断链角标显示 `[!]` 且点击不报错不跳转；保存前 `buildNormalizedPagesForSave` 规范化所有 RichText（含子容器内）角标
- [x] 点击正文角标在捕获阶段拦截处理（不被外壳 `click.stop` 吞掉）：跨页（含预览 PPT 模式）自动切页后滚动到对应 `noteList` 条目并闪烁高亮；`noteList` 的「正文定位」（`.export-hide`）反向跳回正文首个对应角标，关联 `sourceId` 时 `[m]` 信源角标可跳对应信源
- [x] `DOMPurify` 显式保留 `data-note-id` 且清洗 `script`/`on*`；导入时重复 `NoteItem.id` 为阻断 error 禁用保存，`data-note-id` 断链与失效 `sourceId` 为非阻断 warning；正文角标与 `noteList` 说明在打印与导出长图中完整可见

### 9. 对照板 2–8 列与富文本/内嵌图表单元格（Task 9）
- [x] 属性面板可添加至最多 8 列（第 9 列禁用，最少 2 列保护不变），增删列同步所有分区所有行 `row.cells` 并清理失效 `highlightColumnId`；列数 >8 的导入 JSON 不被截断或报错
- [x] ≤4 列且未设 `columnMinWidth` 时布局与旧版一致；>4 列或设置 `columnMinWidth` 时启用内部横向滚动和单列最小宽度防挤压；窄屏 `stack` 模式纵向堆叠且正常显示全部列
- [x] 单元格 `richText` 非空时优先渲染富文本（支持加粗/列表/链接等，导入与属性面板提交均经 `sanitizeRichTextHtml` 清洗、计入清洗警告），为空时原 `title`/`subtitle`/`logos` 渲染不变；常规行与窄屏堆叠卡片两处模板均已接入统一单元格渲染
- [x] 单元格 `embeds` 仅允许 10 种图表白名单（不污染 `EMBEDDABLE_RICH_TEXT_TYPES`），按数组顺序在文本下方按明确高度（默认 240px）直接渲染 `ChartComponent`（不套拖拽外壳、不塌缩）；点击内嵌图表可选中并在右侧 `PropertyPanel` 编辑完整图表属性、修改实时生效且可撤销、可删除
- [x] 编辑器 `findComponentDeep`/`replaceComponentDeep`/删除及跨页移动入口排除规则适配 `cell.embeds`；`articlePages.ts` 克隆 ID 重映射覆盖 cell `embeds`（复制页/跨页复制对照板后所有内嵌图表 ID 全新且不冲突）；导入全局 ID 查重覆盖 cell `embeds`、非图表 embed 或重复 ID 报带精确路径的阻断 error；导出 v2 JSON 原样再导入 0 阻断错误

### 10. AI JSON 按纸高自动分页（Task 10）
- [x] `src/utils/paperPagination.ts` 为纯数据函数（无 DOM 依赖，Node 可直接运行）：正确按纸张 `minHeight`（含方向交换、custom 根 `minHeight`、页眉页脚/根 padding 预留）计算可用流高并估算组件高度（多轨时间线取最大泳道高、横向 flow 子容器取最大子项高而非求和）
- [x] 贪心整组装箱不切断任何直接流内子组件及其 `parentId` 子树；箱尾连续 `sectionHeading` 孤行标题自动移到下一箱开头；超大单组件独占一页并给 warning；`flowChildren.length < 2` 页不拆，已不超纸高的页不拆，重复执行幂等不再增生页面
- [x] 新页紧跟原页插入、有全新唯一 `page.id` 与新根容器 ID、继承纸张/方向/主题与根配置（标题带「（续）」、`containerConfig` 同步），迁移子树仅改组根 `parentId` 指向本页新根且无跨页 `parentId`、原业务组件 ID/`data-cite-id`/`data-note-id`/`anchorId` 全部不变；局部悬浮项留原页并计数提示
- [x] AI 导入对话框默认勾选「按纸高自动拆分超页流式页」，显示原页数 → 预计分页后页数与分页提示且不影响 `canSubmit`；「创建新文档」与「应用到当前编辑器画布」两条路径分页结果一致（先分页后全局规范化引用编号），应用到画布一步可撤销且不立即写 localStorage；取消勾选时导入页数与原 JSON 完全一致
- [x] 编辑器分页辅助区新增「按纸高拆分全部超页（估算）」按钮，复用同一纯函数、一步可撤销、保留有效激活页；原 DOM 实测「按纸高自动拆分本页」入口保持可用；AI 提示词已说明导入自动分页约定

## 二、全局工程、安全与回归验收（Task 11）

- [x] 代码中无任何 `enum`（遵守 `erasableSyntaxOnly`），无未使用变量/参数，无残留调试代码；`npx vue-tsc -b --force` 与 `npm run build` 全部通过
- [x] canonical `pages` 与 `schemaVersion: 2` 保持不变，保存/导入不双写顶层 `components`/`containerConfig`，跨页 `parentId` 为零；既有撤销/重做（50 步上限、600ms 同源合并、自动高度不入栈）与自动保存默认关闭行为未回归
- [x] 导入安全：所有新增富文本 HTML（单元格 `richText` 等）经 DOMPurify 清洗，`script`/`style`/`iframe`/`on*` 属性与 `javascript:`/`vbscript:` URL 被清除，`data-cite-id`/`data-note-id`/`data-embed-id`/`id`/`data-toc-level` 按白名单保留，外链补 `rel="noopener noreferrer"`
- [x] 导入/导出闭环：包含全部新字段、`noteList` 与对照板 cell `embeds` 的文档导出 JSON 后原样再导入为 **0 阻断 error**（仅合理 warning），且往返后新字段不丢失
- [x] 主题与导出一致性：新增 UI 配色跟随 `--article-*` 主题令牌；长图导出与打印 PDF 不含蓝虚线框/工具按钮/互链 chips/正文定位按钮，但完整包含图表脚注、展开后的折叠内容与分组头、时间线各轨道节点、正文推断角标与说明列表、合并表格与单元格内嵌图表
- [x] 旧数据兼容：四篇内置预置文章（`BUILTIN_PRESET_ARTICLES`：`dreameJdArticle.json`、`yuHaoDreameArticle.json`、`ascend950DtCompareArticle.json`、`visibleWealthAiEraArticle.json`）与旧版 localStorage 文章读取/编辑/预览正常，无内容丢失或样式回归
- [x] 真实浏览器端到端验证通过（桌面与移动视口），覆盖 10 项新功能与跨页引用/目录/角标跳转、导入导出与审核流冒烟，控制台无新增未处理错误
- [x] `AGENTS.md`、`readme.md`、`.trae/documents/component-guide.md` 已同步全部新数据契约、组件总数（46 种）与自动分页口径；本次验证产生的临时脚本、截图、下载文件与临时目录已全部删除，用户无关改动未被回滚
