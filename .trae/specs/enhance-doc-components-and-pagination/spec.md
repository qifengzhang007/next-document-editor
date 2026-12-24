# 文档创作组件增强与 AI 自动分页 Spec

## Why

在真实创作长文/报告（如 AI 专题、产业对比、双轨编年 FAQ）时，现有组件与 AI 导入闭环暴露出 10 项功能不足：双量纲图表被同轴压平、图表出处只能挤进副标题、看板趋势要手填文本、表格无法合并分区首列、富文本小标题进不了目录、FAQ 无法分组拆锚点互链、时间线只有单轨、对照板被 2–4 列和纯文本单元格限制、正文「作者推断/未核实」无法像信源引用一样点击跳转说明、AI 生成的 JSON 无法按纸高自动分页。

本规格在分析现有代码契约的基础上，明确每一项的最小可用数据契约、渲染/编辑/校验/AI 提示词同步口径，并按**从易到难**给出开发任务顺序，保证所有增强向后兼容、可撤销、可安全导入导出，且编辑器、预览、打印与长图导出效果一致。

## What Changes

### 全局兼容性约束（所有任务共同遵守）

- **无 BREAKING 变更**：`schemaVersion` 保持 `2`（`SUPPORTED_ARTICLE_SCHEMA_VERSION` 不变），`pages` 仍是唯一 canonical 组件数据源，不双写顶层 `components`/`containerConfig`。所有新增字段均为可选字段，默认值保持旧数据原有表现（显式行为优化除外，已在对应条目标注）。
- **禁止 `enum`**：沿用「常量对象 + 同名联合类型」或字符串联合类型；遵守 `noUnusedLocals` / `noUnusedParameters`（`erasableSyntaxOnly`）。
- **组件属性纯 JSON 可序列化**：新增子项 ID 前缀遵循 `AGENTS.md`（`note_UUID`、`track_UUID`、分组 `accgroup_UUID` 等）。
- **字段不被导入归一化裁掉**：`src/utils/articleValidation.ts` 的 `parseAndValidateImport` 在 `normalizeComponentTree` 中对 `series`、`Accordion.items` 等子对象按白名单重新构造对象；新增子字段（如 `series[].yAxisIndex`、`AccordionItem` 新字段）必须同步加入对应重建映射，否则导入即丢失。导入后「导出的 v2 JSON 原样再导入」必须保持 **0 阻断错误**。
- **安全清洗**：富文本 HTML 新增字段统一走 `sanitizeRichTextHtml`；新增 `data-*` 属性显式加入 `DOMPURIFY_CONFIG.ADD_ATTR`；链接 URL 清理危险协议（`javascript:`/`vbscript:` 等），外链 `target="_blank"` 补 `rel="noopener noreferrer"`。
- **主题令牌与导出**：子组件强调色优先跟随 `--article-accent` 等主题令牌，不硬编码蓝色；交互按钮/互链跳转按钮加 `.export-hide`（长图导出忽略），而图表脚注、折叠分组头、正文推断角标、折叠详情正文等内容必须在预览、打印与导出长图中完整可见（沿用 `.is-collapsed` 常驻 DOM + `onclone`/打印展开机制）。
- **AI 任务包同步**：每次新增/放宽组件字段或规则时同步更新 `src/utils/aiTaskPackage.ts`（`buildAiAgentPrompt` 字段模板与选型说明、`buildArticleJsonSchema()` 相关 description），保证外部 Agent 能直接产出新能力且 JSON 可过校验。

### 从易到难开发顺序总表（对应 `tasks.md` Task 1–10）

| 开发顺序 | 痛点 | 难度 | 核心改动与为什么排在这里 | 主要涉及文件 |
| --- | --- | --- | --- | --- |
| **1** | 图表无独立数据来源/脚注 | XS | 仅加 `sourceNote`/`sourceUrl` 两个可选字段 + 底栏展示 + 2 个输入框 + 提示词说明，无算法与跨页逻辑 | `types/article.ts`、`ChartComponent.vue`、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **2** | 数字看板 trend 只能手填 | XS–S | 加 `trendMode`/`compareValue`/`trendDecimals` 与一个纯计算函数，复用现有 `trendDirection` 颜色与 ↑/↓/→ 箭头渲染，无结构变化 | `types/article.ts`、`StatGridComponent.vue`、`PropertyPanel.vue`（可新建小工具 `utils/statGrid.ts`）、`aiTaskPackage.ts` |
| **3** | 图表不支持双 Y 轴/对数轴 | S–M | 局限在 Cartesian `line`/`bar`/`area` 的 option 构建与系列 `yAxisIndex`；含 `articleValidation` series 重建白名单补字段，不碰组件树与跨页 | `types/article.ts`、`ChartComponent.vue`、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **4** | 折叠面板无分组/多组与互链锚点 | M | 引入 `groups`/`groupId`/条目 `anchorId`/`relatedAnchors`，新建轻量统一锚点索引 `utils/anchors.ts` 与「跳转先展开」事件，供任务 5 复用 | `types/article.ts`、`AccordionComponent.vue`、`utils/anchors.ts`（新建）、`layout.ts`/`editorPagination.ts`/`articleContext.ts`、`ArticleEditor.vue`、`ArticlePreview.vue`、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **5** | 目录只收录 SectionHeading | M | 复用任务 4 的锚点索引；解析 RichText 内 `h2`/`h3` 与显式标记的加粗小标题，按流序与 SectionHeading 交错合并，补稳定 DOM `id` 并打通跨页查找与工具栏 | `layout.ts`、`articleContext.ts`、`TocComponent.vue`、`OutlineTree.vue`、`RichTextComponent.vue`、`ArticleEditor.vue`、`ArticlePreview.vue`、`editorPagination.ts`、`articleValidation.ts`、`PropertyPanel.vue`、`aiTaskPackage.ts` |
| **6** | 表格不支持单元格合并 | M+ | 单组件内闭环：非破坏式 `rowspan`/`colspan` 跨度矩阵纯函数（被覆盖格数据保留可恢复）+ 行/列增删跨度修正 + 一键同列相邻相同值合并，不涉跨页 | `types/article.ts`、`utils/tableSpan.ts`（新建）、`TableComponent.vue`、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **7** | 时间线仅单轨 | M+ | 需把现有多模式（orientation/alternate/timePosition）时间线节点模板与 scoped CSS 抽为内部泳道子组件，多轨并列布局与窄屏堆叠降级，保持单轨像素级不变 | `types/article.ts`、`utils/timeline.ts`、`TimelineComponent.vue`、`TimelineLane.vue`（内部子组件）、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **8** | 缺少「推断/未核实」统一可跳转角标 | H− | 新增 1 种业务组件 `noteList`（组件总数 45→46，走完整 8 步注册）+ 富文本行内 `<sup data-note-id>` 角标（严格仿照 `SourceList`/`citations.ts` 范式，纯 HTML 属性无需克隆重映射）+ 编辑器/预览捕获点击、编号同步、断链与工具栏弹窗 | `types/article.ts`、`NoteListComponent.vue`（新建）、`utils/noteBadges.ts`（新建）、`ComponentRenderer.vue`、`PropertyPanel.vue`、`RichTextComponent.vue`、`ArticleEditor.vue`、`ArticlePreview.vue`、`articleContext.ts`、`layout.ts`、`editorPagination.ts`、`articleValidation.ts`、`componentPreviews.ts`、`style.css`、`public/component-previews/note-list.svg`、`aiTaskPackage.ts` |
| **9** | 对照板最多 4 列且单元格不支持富文本 | H | 列数放宽到 2–8 并防挤压横滚；`cell.richText`（DOMPurify 清洗）+ `cell.embeds`（内嵌 10 种图表）引入了 `RichText.embeds` 之外的新嵌套组件存储位置，必须打通编辑器深查找/替换/删除、`articlePages.ts` 克隆 ID 重映射与导入全局 ID 查重 | `types/article.ts`、`ComparisonBoardComponent.vue`、`ComparisonCellBody.vue`（内部子组件）、`ComparisonBoardComponent`/`ChartComponent` 分发、`ArticleEditor.vue`、`articlePages.ts`、`ComponentRenderer.vue`、`PropertyPanel.vue`、`articleValidation.ts`、`aiTaskPackage.ts` |
| **10** | AI 生成 JSON 无按纸高自动分页 | H+ | 现有 `splitPageByMeasuredGroups` 依赖编辑器 DOM 实测位置，无法在导入纯 JSON 阶段运行；需新建无 DOM 的高度估算 + 多页流式子树整体拆分纯函数（含孤行标题保护、超大组件独占页幂等），接入导入对话框双落库路径与编辑器全文重排入口 | `utils/paperPagination.ts`（新建）、`AiCreateImportDialog.vue`、`ArticleEditor.vue`、`aiTaskPackage.ts` |

开发顺序 11（`tasks.md` Task 11）为全部完成后的统一文档核对、类型检查、生产构建与真实浏览器端到端回归。

## Impact

- **Affected specs（能力域）**：
  - 图表渲染与属性配置（Cartesian 双 Y 轴/对数轴、图表来源脚注，覆盖 10 种图表共享的 `ChartProps` 底栏）
  - 数字看板指标趋势（手动/按基期自动同比与方向箭头）
  - 折叠面板（主题分组、组件/分组/条目三级锚点、互链跳转自动展开）
  - 目录 `Toc` 与预览大纲 `OutlineTree`、跨页锚点导航（收录富文本 H2/H3 与显式加粗小标题）
  - 表格模型与交互（`rowspan`/`colspan` 合并、非破坏覆盖恢复、行列增删跨度保持、列内相同值自动合并）
  - 时间线（多轨道并列泳道编年，单轨向后兼容）
  - 信源/标注体系扩展（新增 `noteList` 组件与 `data-note-id` 行内角标，组件总数 45 → 46）
  - 对照板模型（2–8 列与多列横滚、单元格 `richText` 与 `embeds` 图表嵌入、嵌套组件 ID 克隆与查重）
  - AI 创作任务包与导入落库（新字段/新组件 Schema 与提示词、导入按纸高自动分页、编辑器全文估算分页）
- **Affected code（关键文件/系统）**：
  - 数据契约与工厂：`src/types/article.ts`（`ChartProps`、`ChartSeries`、`StatItem`、`AccordionProps`/`AccordionItem`、新增 `AccordionGroup`、`TimelineProps`/`TimelineNode`、新增 `TimelineTrack`、`NoteItem`/`NoteListProps`/`ComponentType.NoteList`、`ComparisonCellData`/`ComparisonBoardProps`、`TocProps`、`TableCell`、`MAX_COMPARISON_COLUMNS` 常量、默认工厂）
  - 工具层：`src/utils/anchors.ts`（新建）、`src/utils/statGrid.ts`（新建）、`src/utils/tableSpan.ts`（新建）、`src/utils/paperPagination.ts`（新建）、`src/utils/noteBadges.ts`（新建）、`src/utils/layout.ts`、`src/utils/articleContext.ts`、`src/utils/citations.ts`（不动契约，仅相邻协作）、`src/utils/editorPagination.ts`、`src/utils/articlePages.ts`、`src/utils/articleValidation.ts`、`src/utils/aiTaskPackage.ts`、`src/utils/timeline.ts`
  - 业务组件：`ChartComponent.vue`、`StatGridComponent.vue`、`AccordionComponent.vue`、`TocComponent.vue`、`RichTextComponent.vue`、`TableComponent.vue`、`TimelineComponent.vue`、新建 `TimelineLane.vue`（内部子组件，不计入组件类型数）、`ComparisonBoardComponent.vue`、新建 `ComparisonCellBody.vue`（内部子组件）、新建 `NoteListComponent.vue`（业务组件）、`SourceListComponent.vue`（仅参考/编号联动无需改）、`ComponentRenderer.vue`、`PropertyPanel.vue`
  - 页面与对话框：`src/views/ArticleEditor.vue`、`src/views/ArticlePreview.vue`、`src/components/dialogs/AiCreateImportDialog.vue`、预览大纲 `src/components/preview/OutlineTree.vue`
  - 配置/样式/静态资源/文档：`src/config/componentPreviews.ts`、`src/style.css`、`public/component-previews/note-list.svg`、`AGENTS.md`、`readme.md`、`.trae/documents/component-guide.md`

## ADDED Requirements

### Requirement: 推断/未核实统一角标与说明列表（开发顺序 8）

系统 SHALL 提供与信源引用（`data-cite-id` + `SourceList`）同构、但相互独立的「推断/未核实」标注体系：

1. **新组件类型 `noteList`（`ComponentType.NoteList = 'noteList'`，显示名「推断/未核实说明」）**：
   - 组件类型常量对象与联合类型、新增 `NoteItem`（`id`（`note_UUID`）/`kind: 'inference' | 'unverified'`/`label?: string`/`content: string`/`sourceId?: string`）与 `NoteListProps`（`title?` 默认「推断与未核实说明」、`items: NoteItem[]`、`showSource?` 默认 true、`showBodyLocate?` 默认 true、`accentColor?`、`autoHeight?`），并加入 `ComponentProps` 联合类型、`createDefaultNoteListProps`。
   - 组件总数由 **45 变为 46**（基础/内容组件 25→26，图表 10、关系图 10 不变）；同步所有 `Record<ComponentType, ...>` 映射（`articlePages.ts` 默认工厂映射、`ArticleEditor.vue` `componentFactories`、`COMPONENT_PREVIEW_MAP`）、左侧组件库 `componentLibrary` 入口、`ComponentRenderer.vue` 分发分支、`PropertyPanel.vue` 独立属性分组、`layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES`、预览图 `public/component-previews/note-list.svg` 与 `componentPreviews.ts` 映射。
   - `noteList` 不加入富文本嵌入白名单 `EMBEDDABLE_RICH_TEXT_TYPES`（作为页面级流式组件使用）。
2. **正文行内角标 HTML 契约**：
   - 格式为 `<sup class="rich-text-note" data-note-id="NoteItem.id" contenteditable="false">[推断]</sup>`（只允许使用 `rich-text-note` 类，禁止复用 `rich-text-cite`，确保不被 `normalizeCitationHtml` 改写）。
   - 角标样式定义在全局 `src/style.css`：小号圆角药丸/上标样式、可点击指针、`is-inference`（琥珀/橙色系或主题 warning 令牌）与 `is-unverified`（警示/灰红区分色系）两种视觉、`.is-dangling`（断链 `[!]`）样式；角标属正文内容，预览、打印与导出长图均可见（不加 `.export-hide`）。
3. **自动文案、编号与断链同步（`src/utils/noteBadges.ts`，仿 `citations.ts`）**：
   - 提供 `collectArticleNotes(allComponents)`（按传入顺序收集全部 `NoteList.items` 并按 `id` 去重）、`getNoteNumberMap`（1..N 全局连续编号）、`normalizeNoteHtml`（HTML 字符串同步）、`syncNoteDom`（已渲染 DOM 同步，不触发 `input`）。
   - 有效角标文本与修饰类按目标 `NoteItem` 实时规范化：默认短名 `kind === 'inference' ? '推断' : '未核实'`，若 `label` 非空则用 `label`，正文显示 `[短名 n]`（如 `[推断 1]`、`[未核实 2]`）并设置对应 `is-inference`/`is-unverified` 类；因此用户在 `noteList` 修改 `kind`/`label` 后正文角标文案与配色自动同步。
   - 指向不存在 `NoteItem` 的角标写 `[!]` 并加 `is-dangling`（点击不跳转）；移除 `NoteList` 条目或组件后，`nextTick` 统一重排编号与断链状态（编辑器挂载到现有 `syncCitationDom` 的触发点，预览挂载到 `syncPreviewCitations`）。
   - `buildNormalizedPagesForSave` 对全部页的所有 `RichText`（含嵌套容器内，按扁平数组遍历）同步 `normalizeNoteHtml`。
4. **点击跳转与反向「正文定位」**：
   - `ArticleNavigationHost`（`articleContext.ts`）新增可选方法 `navigateToNote?(noteId: string): Promise<void> | void` 与 `navigateToNoteReference?(noteId: string): Promise<void> | void`。
   - 正文角标点击：编辑器 `handleRootCaptureClick`（L2246 附近）与预览 `handlePreviewCaptureClick`（L488 附近）在捕获阶段处理 `.rich-text-note[data-note-id]`（保留原信源 `citeEl` 分支优先级），`preventDefault + stopPropagation`，断链忽略；目标说明条目若在另一页，先切到该页（预览 PPT 模式同步切 `activePageId` 并 `router.replace` 页码，Word 模式定位对应纸张）再对 `NoteList` 条目行（`:data-note-item-id="item.id"`）执行 `scrollAndFlash`；找不到说明条目时提示「未找到该角标对应的说明条目」。
   - `NoteList` 每条提供「正文定位」按钮（`.export-hide`，受 `showBodyLocate` 控制）：跳到正文首个 `data-note-id` 对应该条目的角标并 `scrollAndFlash`（跨页同样先切页）；支持 `sourceId` 时条目内显示关联信源 `[n]` 角标（复用现有信源编号 `getSourceNumberMap` 与跳转 `ARTICLE_NAVIGATOR_KEY.navigateToSource`）。
   - `noteBadges.ts` 提供 `NOTE_HOST_KEY` 与 `NoteHost`（`getNotes`/`ensureNote`）：编辑器 `provide`，`ensureNote` 优先复用已有 `id`，否则追加到全篇第一个 `noteList`（无 `noteList` 时在当前激活页 flow 根容器末尾自动创建一个默认 `noteList`），压入撤销历史并返回 `noteId`（参照 `CitationHost.ensureSource` 的既有实现方式）。
5. **富文本工具栏插入入口（`RichTextComponent.vue`）**：
   - 工具栏在「引用 [n]」旁新增「标注」按钮（带 `rich-text-no-drag`、`export-hide`），弹窗支持两种模式：① 选择已有说明条目（下拉列出全篇 `NoteItem` 并显示类型徽标与内容摘要）；② 新建说明（选择 `kind` 推断/未核实、选填短标签、必填说明内容 `content`、可选关联信源 `sourceId`），调用 `noteHost.ensureNote` 获取/创建 `NoteItem.id`。
   - 在保存的选区 `savedRange` 插入角标 DOM（参照现有 `confirmInsertCitation` 的 `isRangeWithinEditor`/`restoreSelection` 与光标折叠插入方式），插入后立即执行一次本地编号/DOM 同步与高度测量，并触发正文 `update` 回写（入撤销合并历史）。
6. **导入校验与安全（`articleValidation.ts`）**：
   - `DOMPURIFY_CONFIG.ADD_ATTR` 显式加入 `'data-note-id'`。
   - 新增 `type === ComponentType.NoteList` 归一化分支：`items` 数组每条保证 `id` 非空（缺失补 `note_${uuidv4()}`）、`kind` 合法（非法归 `'unverified'`）、`content`/`label`/`sourceId` 类型正确；保留 `title/showSource/showBodyLocate/accentColor`。
   - 导入校验：`NoteItem.id` 非空且全篇 `NoteItem` 之间不得重复（重复报阻断 error，路径精确到 `pages[i].components[j].items[k].id`）；正文 `data-note-id` 找不到对应 `NoteItem` 时记入非阻断 `warnings`（含断链总数与示例 id，提示显示 `[!]`）；`NoteItem.sourceId` 指向不存在的信源时给非阻断 warning（或忽略显示不崩溃）。
7. **AI 任务包与文档同步**：`aiTaskPackage.ts` 选型矩阵、精确字段模板、长文推荐结构与自检清单加入 `noteList` 与 `data-note-id` 规则，并把硬编码的 `'A. 通用与内容组件（25 种）'` 更新为 26 种（检查脚本内其他写死的 25/45 种文案一并修正）；`AGENTS.md`、`.trae/documents/component-guide.md`、`readme.md` 中组件总数（45→46，基础/内容 25→26）与字段/引用契约同步更新。

#### Scenario: 插入推断角标并点击跳转到说明
- **WHEN** 用户在富文本中点击「标注」→ 新建「推断」说明并输入依据内容后插入角标，随后点击正文中的 `[推断 1]` 角标
- **THEN** 正文出现带主题协调配色的可点角标且显示 `[推断 1]`；点击后跨页时自动切换激活页（预览 PPT 模式亦切页），滚动到对应 `noteList` 条目并闪烁高亮

#### Scenario: 修改类型与删除条目自动同步角标
- **WHEN** 用户在 `noteList` 属性面板把某条 `kind` 从 `inference` 改为 `unverified`，或删除某条已被正文引用的说明条目
- **THEN** 修改类型后正文对应角标文本与颜色类自动变为「未核实」样式；删除条目后剩余角标编号自动重排，被删条目的正文角标变为断链 `[!]` 且点击不跳转（不抛 JS 异常）

#### Scenario: 导入安全清洗与断链警告
- **WHEN** AI JSON 中含 `<sup class="rich-text-note" data-note-id="missing_id">[x]</sup>` 或携带 `onclick`/`script` 的富文本，同时 `noteList` 中有重复的 `NoteItem.id`
- **THEN** 脚本/on* 属性被清洗，`data-note-id` 被保留；`data-note-id` 断链只产生非阻断 warning（角标显示 `[!]`），而重复 `NoteItem.id` 产生阻断 error 并禁用保存

#### Scenario: 导出长图包含正文角标与说明列表
- **WHEN** 对包含推断/未核实角标与 `noteList` 的文档导出长图或打印 PDF
- **THEN** 正文角标与 `noteList` 条目（含类型标签与说明正文）均清晰可见，「正文定位」交互按钮不导出

---

### Requirement: AI 生成 JSON 按纸高自动分页（开发顺序 10）

系统 SHALL 在 AI JSON 导入落库阶段提供**不依赖 DOM 渲染**、纯数据驱动的按纸高自动分页能力，并在编辑器提供复用同一纯函数的「全文按估算纸高拆分超页」入口；编辑器的既有「按纸高自动拆分本页」（DOM 实测 `splitPageByMeasuredGroups`）保持原样可用。

1. **纯函数模块 `src/utils/paperPagination.ts`**（无浏览器 DOM 依赖，可在 Node 直接运行）：
   - 纸高与可用流高口径：
     - 固定预设纸张用 `resolvePaperDimensions(page.paperPreset, page.orientation).minHeight`（注意返回值字段名是 `minHeight` 而非 `height`）；`custom` 预设优先取根容器 `minHeight`（回退 `PAGE_PAPER_PRESETS.custom.height`）。
     - 上下预留：`topReserve = Math.max(root.padding.top, chrome?.showHeader ? 48 : 0)`、`bottomReserve = Math.max(root.padding.bottom, chrome?.showFooter ? 48 : 0)`，`usableHeight = Math.max(100, paperHeight - topReserve - bottomReserve)`。
     - 内容宽 `contentWidth`：取根容器有效宽减左右 padding（`mobile` 预设沿用 `getPagePreviewWidth` 的 320–370 收敛口径）。
   - 高度估算函数 `estimateComponentFlowHeight(comp, contentWidth, allPageComponents)`（公式透明确定、结果为正有限数）：
     - 非自动高度组件：`height > 0` 用 `height`；否则用类型兜底高度（图表 360、图片 320、视频 360、封面 340、关系图 520、二维码 180 等）。
     - 文本类按视觉宽度单位折行估算（CJK 字符计 1、ASCII 计约 0.55，`charsPerLine = max(8, floor(availableWidth / fontSize))`，行高 = `fontSize × lineHeight`），并累加组件 `padding.top + padding.bottom`：
       - `richText`：按块标签（`p/div/h2/h3/h4/li/blockquote`）分别估算行高并加块间距（h2 约 20px、h3 约 18px、正文 16px、lineHeight 1.6），`<img>` 每张加约 220px，`embeds` 内嵌组件逐个累加估算高与间距，保底 ≥48px。
       - `table`：`headerHeight`（默认 48）+ 各行按列宽权重分摊宽度估最大换行数后的行高（不小于 `bodyRowHeight` 或默认 56），跨列合并按合并列宽估算，再加 padding 与密度修正。
       - `comparisonBoard`：头部标题区 + 分区丝带（约 40/个）+ 各 `row` 按各列宽估算 `richText || title/subtitle` 高度与该格 `embeds` 图表高度之和（取各列最大值）+ footer。
       - `timeline`：单轨按节点卡片估算高之和 + `nodeGap × (n−1)`；当 `tracks` ≥2 条有效轨道时，多轨泳道高度取**各轨道节点估算总高的最大值**（而非求和）+ 轨道列头高。
       - `accordion`：按默认展开状态估算（`items.length` 个标题栏高 + `defaultOpenFirst !== false` 时首项正文估算高 + 非空分组头高）；注明导出/打印全展开折叠详情可能超出估算属已知边界。
       - `statGrid`：按 `columns` 与 `contentWidth` 复用看板断点（≥860 4 列、≥600 3 列、≥380 2 列、否则 1 列并受配置封顶）算行数 × 单项卡高（约 132px）+ 标题与间距。
       - `sectionHeading` / `sourceList` / `profileCard` / `quoteCard` / `callout` / `codeBlock` / `eventStream` / `imageGallery`：各给简单确定的文本/条目数量公式（`codeBlock` 按换行数 × 行高；`imageGallery` 按列数算行高）。
     - 嵌套 `container`：`layoutMode === 'flow'` 且纵向时 = 其直接子项（从 `allPageComponents` 按 `parentId` 解析）估算高之和 + `flowGap` 间距 + 自身 padding；`flowDirection === 'horizontal'` 时取各直接子项估算高的**最大值** + padding。
   - 分页纯函数 `paginatePagesByPaperHeight(pages: ArticlePage[], options?: { chrome?: ArticlePageChrome }): PaperPaginationResult`（返回 `{ pages, originalPageCount, pageCount, splitSourcePages, oversizedCount, keptAbsoluteCount, warnings }`，纯函数深拷贝不改入参）：
     - **只处理 `layoutMode === 'flow'` 且有合法根容器的页**；`absolute` 海报页原样保留跳过。
     - 页面流式直接子项不足 2 个（`getDirectFlowChildren` 复用 `editorPagination.ts` 现成函数）时直接跳过不拆（保证单组件独占页幂等）。
     - 估算整页总高（含 `(n-1) × flowGap`）`<= usableHeight` 时不拆，保持原页不变。
     - 需要拆时按数组流序**贪心整组装箱**，绝不切断单个直接流内子组件内部或其 `parentId` 子树后代：
       - **孤行标题保护（keep-with-next）**：封箱前若当前箱末尾有连续的 `sectionHeading` 且后面仍有组件未装箱，把这些尾部 `sectionHeading` 移到下一箱开头（移动后当前箱仍非空才移动）。
       - **超大单组件独占页**：某直接子项估算高 `> usableHeight` 时，先封当前未满箱，再让该组件独占一箱并计数 `oversizedCount++`、生成非阻断 warning（含组件名/类型/估算高/可用纸高），不阻断分页。
     - 分箱数 ≥2 时：
       - 第 1 箱保留在原 `page.id` 页（页标题不变），后续各箱用 `createArticlePage({ sourcePage, title: 原标题 ? 原标题 + '（续）' : '' })` 生成新页 ID（继承纸张预设、方向、根容器主题/padding/minHeight/width），新页紧跟原页插入返回数组，不改变阅读顺序。
       - 每组根项所在子树（用 `getComponentSubtreeIds` 收集全部 `parentId` 后代）完整迁移到对应页：`components` 扁平数组包含新根容器及全部迁入组件；每组**直接根项**改写 `parentId` 为新根 ID、`flowPlacement='flow'`、垂直 margin 归零、自动高度类/子容器 `height=0`，子树内部 `parentId` 关系保持不变（严禁产生跨页 `parentId`）。
       - 局部悬浮项（`flowPlacement='absolute'`）保留在原第 1 页（与 `paginateAfterComponent` 一致），累计 `keptAbsoluteCount` 并写入提示 warning。
       - 每页 `containerConfig` 同步为该页根容器深拷贝，根 `height=0`、`autoHeight=0`；**不重新生成任何原业务组件 ID**，因此 `data-cite-id`、`data-note-id`、全部 `anchorId` 与互链关系原样有效；保持 canonical `pages`（不写顶层 `components`）。

2. **AI 导入对话框接入（`AiCreateImportDialog.vue`）**：
   - 解析与校验通过后（`result.ok && result.normalized`），结果摘要区下方显示勾选框「按纸高自动拆分超页流式页（整组件拆分，不切断内部）」，默认勾选 `autoPaginateByPaper = true`。
   - 实时分页预览：用 computed 基于 `autoPaginateByPaper` 对 `result.normalized.pages` 调用分页纯函数（关闭时显示原页数），展示「预计页数：原 N 页 → 分页后 M 页」以及超大组件/保留悬浮组件提示；分页 warnings 展示在独立的提示区域（或并入警告展示区但明确标注为分页提示），**不影响 `result.ok` 与 `canSubmit` 可用状态**。
   - 统一两条落库路径（「创建新文档」`buildNewDocumentFromResult` 与「应用到当前编辑器画布」emit `applied-to-canvas`）：抽出公共 `buildFinalImportPages(normalizedPages)`，先执行自动分页（勾选时），再执行现有 `normalizePagesCitations(...)`（保证引用编号按最终页序全局计算），两条路径复用同一结果。「应用到当前编辑器画布」仍在编辑器侧作为一步撤销（不立即写 localStorage、不改审核状态）。

3. **编辑器内全文估算分页入口（`ArticleEditor.vue`）**：
   - 在现有分页辅助按钮组（「在当前组件后分页」「按纸高自动拆分本页」所在页面工具区）新增「按纸高拆分全部超页（估算）」按钮。
   - 点击后调用 `paginatePagesByPaperHeight(pages.value, { chrome: pageChrome })`：无页需要拆分时 `ElMessage.info` 提示；有拆分时先 `pushHistorySnapshot()`，整体替换 `pages` 并保持原 `activePageId`（原页 ID 均保留，若失效回退首页），提示新增页数与超大组件数量，整次操作一步可撤销。

4. **AI 提示词与文档同步**：`aiTaskPackage.ts` 多页与版式说明补充「系统导入默认开启按纸高自动拆分超页流式页（按估算高度整组件拆分并保护标题不孤立页尾），Agent 可按逻辑章节组织流式内容而不必手凑像素高度；PPT 方向仍坚持一页一观点并给非自动高度组件准确 `height`」；`AGENTS.md` 与 `readme.md` 同步分页/导入契约说明。

#### Scenario: AI 导入超长单页自动拆为多页
- **WHEN** 外部 Agent 输出 1 个 A4 flow 页、内含 25 个富文本段落导致估算高度远超纸高 1123px，用户在导入对话框保持「按纸高自动拆分」勾选并点击「创建新文档」
- **THEN** 落库文档包含多个页面，每页有一个继承纸张与主题的 flow 根容器，所有原组件与子树按原阅读顺序分布在各页中、无组件 ID 丢失或重复、无跨页 `parentId`，页眉/页脚开关与主题保持一致，预览可直接打开且无超纸高长页面（超大独占组件除外）

#### Scenario: 标题不孤立在页尾与超大组件独占幂等
- **WHEN** 某页第 8 箱边界前最后一个组件是 `sectionHeading`（其正文在下一箱），且另一页只有一个估算高 2000px 的超长表格组件（同页只有这一个流内组件）
- **THEN** 边界处 `sectionHeading` 被移到下一页开头与其正文同页；只有一个直接流式子项的超大组件页不再被拆分，多次重复执行分页页数保持不变（幂等）

#### Scenario: 关闭自动分页保持原行为与撤销
- **WHEN** 用户在导入对话框取消勾选「按纸高自动拆分」后导入长页 JSON，或点击「应用到当前编辑器画布」后在编辑器按 Ctrl+Z
- **THEN** 取消勾选时导入页数与原 JSON 完全一致；应用到画布时分页替换被压成一步撤销，执行一次撤销即可恢复应用前的全部页面

## MODIFIED Requirements

### Requirement: 图表独立「数据来源/脚注」字段（开发顺序 1）

`ChartProps` 新增可选字段 `sourceNote?: string`（数据来源与脚注说明，纯文本、支持换行）与 `sourceUrl?: string`（可选来源原文链接）。所有 10 种图表组件在底部预留独立脚注栏，与 `title`/`subtitle` 解耦，出处不再挤进副标题。

- `ChartComponent.vue`：在 `.chart-canvas` 下方渲染 `flex-shrink: 0` 的 `.chart-footer`（仅当 `sourceNote` trim 非空或 `sourceUrl` trim 非空时渲染）；左侧 `.chart-source-note` 用插值文本原样展示 `sourceNote`（`white-space: pre-line`，**不使用 `v-html`**），右侧当 `sourceUrl` 非空时渲染「原文链接 ↗」`<a :href="sourceUrl" target="_blank" rel="noopener noreferrer">`（带 `rich-text-no-drag`，阻止冒泡触发组件拖拽/选中，样式链接色与字号 11–12px 克制）。有脚注时给根加 `.has-footer` 类并适当下调 `.chart-canvas` 的 `min-height`（如 140px），保证固定 `height` 的图表底栏不溢出画布外；确认 `ResizeObserver` 监听 `chartRef` 并触发 `chartInstance.resize()`，加入底栏后 canvas 高度自适应缩小。
- `PropertyPanel.vue` 图表属性公共区（`subtitle` 下方、按 `chartType` 分支判断之前，保证 10 种图表均可见）：新增「数据来源 / 脚注」textarea（`:rows="2"`，placeholder 提示可写「数据来源：××；注：××」）与「来源链接」input。
- `articleValidation.ts`：确认 `sourceUrl` 纳入外链危险协议清理（与 `ImageProps.sourceUrl`/`QuoteCardProps.sourceUrl` 同一清理口径），`sourceNote` 作为字符串保留；`normalizeArticle` 默认合并与导入规范化后均不丢失两字段。
- `aiTaskPackage.ts` 图表统一字段串补 `sourceNote`/`sourceUrl` 并说明「出处与口径注记写 `sourceNote`，`subtitle` 只写副标题/口径时间说明」；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: 填写来源与脚注后独立于副标题展示
- **WHEN** 用户在折线图属性中填写 `subtitle` 为「2020–2026 年度口径」、`sourceNote` 为「数据来源：××研究院；注：指数为作者测算」、`sourceUrl` 为 `https://example.com/report`
- **THEN** 图表顶部副标题只显示「2020–2026 年度口径」，底部脚注栏显示两行来源/脚注文本与可点击「原文链接 ↗」（新窗口打开且带 `rel="noopener noreferrer"`），图表 canvas 不被挤压溢出固定高度

#### Scenario: 不填脚注时旧图表外观不变
- **WHEN** 打开未设置 `sourceNote`/`sourceUrl` 的旧图表
- **THEN** 不渲染脚注栏，图表布局与升级前一致

#### Scenario: 危险链接协议被清除
- **WHEN** 导入 JSON 中图表 `sourceUrl` 为 `javascript:alert(1)`
- **THEN** 导入规范化清除该危险 URL，`sourceNote` 正常保留，页面上无 `javascript:` 可点链接

---

### Requirement: 数字看板 trend 按数值自动计算同比与箭头（开发顺序 2）

`StatItem` 新增可选字段：`trendMode?: 'manual' | 'auto'`（默认 `'manual'`）、`compareValue?: number | string`（基期/上期数值，支持带千分位逗号的数字字符串）、`trendDecimals?: number`（百分比小数位，默认 `1`，合法范围 0–4）。

- 纯计算函数 `resolveStatTrend(item: StatItem): { text: string; direction: 'up' | 'down' | 'flat' } | null`（放 `src/utils/statGrid.ts`）：
  - `manual`（含未设置 `trendMode`）：`item.trend` trim 非空则返回 `{ text: item.trend, direction: item.trendDirection ?? 'flat' }`，否则返回 `null`（保持旧版「无 trend 不显示趋势行」行为）。
  - `auto`：解析 `current`（由 `value` 去逗号转数字）与 `base`（由 `compareValue` 去逗号转数字）；两者均为有限数且 `base !== 0` 时计算 `pct = ((current - base) / Math.abs(base)) * 100`：按 `trendDecimals`（四舍五入取整、clamp 0–4）格式化，四舍五入后绝对值为 0 时 `direction = 'flat'`、文本 `${val.toFixed(dec)}%`（如 `0.0%`）；`pct > 0` 时 `direction = 'up'`、文本 `+${pct.toFixed(dec)}%`；`pct < 0` 时 `direction = 'down'`、文本 `${pct.toFixed(dec)}%`（自带负号）。
  - `auto` 但 `base === 0` 或任一值非有限数字：不产出 `Infinity%`/`NaN%`，回退到 manual 规则（有手填 `trend` 显示手填，无则返回 `null`）。
- `StatGridComponent.vue`：用 computed `resolvedItems` 预解析每项趋势，模板行 `v-if` 改为解析结果非空（修复 auto 模式 `trend` 为空不显示的问题）；颜色、胶囊类与箭头（`↑`/`↓`/`→`）改为按解析出的 `direction` 渲染（复用 `--article-success` / `--article-danger` / `--article-muted` 令牌与现有 class）。
- `PropertyPanel.vue` 数字看板条目编辑：每项增加「趋势方式」下拉（手动填写 / 按基期值自动计算）；`auto` 时显示「基期/上期数值」（`compareValue`）与「趋势小数位」`el-input-number`（0–4）并给出自动计算预览文本，隐藏手填趋势文字/方向控件；`manual` 时显示原控件不变。
- `aiTaskPackage.ts` 的 `statGrid` 字段模板与说明补 `trendMode/compareValue/trendDecimals`，引导同比/环比写 `trendMode:"auto"` + `compareValue` 基期数值（基期为 0 用 `manual`）；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: 自动计算正负增长与零增长箭头
- **WHEN** 条目设为 `trendMode: 'auto'`、`value: 112.5`、`compareValue: 100`、`trendDecimals: 1` 且手填 `trend` 为空；另一条 `value: 95`、`compareValue: 100`
- **THEN** 第一条无需手填 `trend` 即显示绿色 `↑ +12.5%`；第二条显示红色 `↓ -5.0%`

#### Scenario: 基期为 0 不出现 Infinity
- **WHEN** 条目 `trendMode: 'auto'`、`value: 50`、`compareValue: 0` 且手填 `trend` 为「新增」、`trendDirection: 'up'`
- **THEN** 页面不显示 `Infinity%`，回退显示手填的 `↑ 新增`

---

### Requirement: 图表支持双 Y 轴与对数轴（开发顺序 3）

在 Cartesian 图表 `line`（折线）、`bar`（柱状）、`area`（面积）上支持左/右双 Y 轴与对数刻度（非 Cartesian 图表及 K 线/仪表盘等不使用该配置）：

- `ChartProps` 新增可选字段：`yAxisType?: 'value' | 'log'`（左/主轴刻度类型，默认 `'value'`）、`dualYAxis?: boolean`（默认 `false`）、`secondaryYAxisType?: 'value' | 'log'`（右轴刻度类型，默认 `'value'`）、`secondaryUnit?: string`（右轴单位/轴名）；`ChartSeries` 新增 `yAxisIndex?: 0 | 1`（系列绑定轴，默认 `0` 左轴，`1` 右轴）。
- `ChartComponent.vue` `buildCartesianOption` 改造：
  - 抽取数值轴构建函数：按 `axisType` 设 `type: 'value' | 'log'`（`log` 时 `logBase: 10`），主/左轴名称取 `unit || undefined`，副/右轴名称取 `secondaryUnit || undefined`；双轴时左轴与右轴 `axisLine` 淡色显示，右轴 `position: 'right'` 且 `splitLine.show = false` 避免网格线重叠，`grid.containLabel` 保持 `true` 自动容纳右侧标签宽度。
  - 当 `dualYAxis === true` 且非横向（`horizontal !== true`）时 `yAxis` 输出 `[leftAxis, rightAxis]`，系列 `yAxisIndex` 按 `item.yAxisIndex === 1 ? 1 : 0` 绑定；`stacked` 时 `stack` 名按轴区分（如 `'total-y' + yAxisIndex`），防止跨轴错误堆叠。其余情况 `yAxis` 保持单轴对象/原结构。
  - `horizontal === true` 的柱状图：`yAxisType === 'log'` 作用于数值横轴（`xAxis` 中的 value axis）；双 Y 轴在 `horizontal === true` 下不生效（回退单轴）。其他非 Cartesian 图表 option 构建函数不改。
- `PropertyPanel.vue` 图表属性（仅 `['line', 'bar', 'area'].includes(chartProps.chartType)` 显示）：增加「左轴刻度」（线性 / 对数）与「启用双 Y 轴」开关；开启双轴且非横向时显示「右轴单位/名称」(`secondaryUnit`)、「右轴刻度」(`secondaryYAxisType`)，并在每个系列编辑行显示「所属轴」下拉（左轴 / 右轴，绑定 `yAxisIndex`）；`horizontal === true` 时双轴开关禁用并提示「双 Y 轴仅支持纵向折线/柱状/面积图」，对数刻度旁提示「对数轴仅显示大于 0 的数值」。
- `articleValidation.ts`（关键防丢字段）：`normalizeComponentTree` 的图表 `series` 重建映射（现 L1344-1351 只挑 `id/name/data`）**必须保留并规范化 `yAxisIndex`**（`item.yAxisIndex === 1 ? 1 : 0`，非右轴归 0），并保证 `yAxisType`/`secondaryYAxisType`/`dualYAxis`/`secondaryUnit` 经归一化后合法保留（非 `'log'` 的 type 归 `'value'`）。`parseAndValidateImport` 增加**非阻断 warning**：绑定到对数轴的系列若含 `<= 0` 数值，按组件路径提示「对数轴包含 ≤0 数据点，对应点在图中不显示」（不禁用导入）。
- `aiTaskPackage.ts` 图表字段串与折线/柱状/面积选型说明补新字段与场景规则（量纲差异大如供给指数 11000 与注意力指数 100 用 `dualYAxis: true`、注意力系列 `yAxisIndex: 1`、`secondaryUnit` 写右轴单位；跨数量级单轴用 `yAxisType: 'log'` 且数据 >0）；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: 供给指数与注意力指数双轴同图可读
- **WHEN** 折线图开启 `dualYAxis: true`、`unit: '供给指数'`、`secondaryUnit: '注意力指数'`，系列 A `data` 约 11000 保持 `yAxisIndex: 0`，系列 B `data` 约 100 设 `yAxisIndex: 1`
- **THEN** 图表显示左、右两条数值轴（左轴标供给指数、右轴标注意力指数且右轴不重复画网格线），两个系列各自按所属轴缩放清晰起伏、均不被压平，导出 JSON 再导入后 `yAxisIndex` 不丢失

#### Scenario: 对数轴刻度与 ≤0 数据警告
- **WHEN** 折线图设 `yAxisType: 'log'`，且某系列包含 `0` 或负数，用户导入该 JSON
- **THEN** 纵轴按对数（`logBase: 10`）刻度渲染，正值点正常展示；导入报告出现非阻断警告提示对数轴存在 ≤0 数据点，用户确认后仍可正常导入

#### Scenario: 默认单轴与手动模式完全兼容
- **WHEN** 旧图表未设置任何新字段
- **THEN** 渲染单个线性数值轴，系列默认绑定左轴，样式与改造前一致

---

### Requirement: 折叠面板分组/多组与互链锚点（开发顺序 4）

折叠面板支持主题分组（单组件内多组）及三级锚点（组件根 / 分组 / 条目）互链跳转，点击目标锚点时自动展开对应折叠条目后再滚动定位。

- **数据模型（`types/article.ts`）**：
  - 新增 `AccordionGroup { id: string; title: string; anchorId?: string }`（`id` 前缀 `accgroup_UUID`）。
  - `AccordionProps` 新增 `groups?: AccordionGroup[]`、`anchorId?: string`。
  - `AccordionItem` 新增 `groupId?: string`（对应 `groups[].id`，空为未分组）、`anchorId?: string`（条目锚点，`[A-Za-z0-9_-]+`）、`relatedAnchors?: string[]`（互链目标锚点列表）。
  - 所有新增字段可选；`groups` 为空/缺省时渲染与旧版完全一致的单层列表。
- **分组与锚点 DOM（`AccordionComponent.vue`）**：
  - `groups` 非空时按 `groups` 数组顺序渲染分组区块：每个非空分组（有至少一个匹配 `groupId` 的条目）先渲染分组标题头 `.acc-group-header`（带 `:id="group.anchorId || undefined"`、`scroll-margin-top: 80px`、轨道/主题色左边条、组名），随后渲染该组 `items`（保持 `items` 原数组相对顺序）；`groupId` 为空或不匹配任何 `groups[].id` 的条目归入末尾「未分组」区（直接按原顺序渲染，不强制加分组头或可加通用「其他」头，选定一种并保持一致——定为**不额外加头，直接接在后面**）。
  - 根 `.acc-root` 渲染 `:id="component.anchorId || undefined"`（仅在 Accordion 根设置一次，不改 `ComponentRenderer` wrapper 以免产生重复 DOM `id`）；条目 `.acc-item` 渲染 `:id="item.anchorId || undefined"` 与 `scroll-margin-top: 80px`。
  - `.acc-group-header` **不加 `export-hide`**（导出/打印保留分组标题）；条目展开/收起继续沿用 `.acc-body.is-collapsed` 常驻 DOM + 导出/打印展开逻辑，不改动。
  - 互链 chips：条目正文下方当 `item.relatedAnchors?.length > 0` 时渲染 `.acc-related-links.export-hide`（交互导航按钮导出长图时不显示），每个 chip 为 `<button type="button" class="rich-text-no-drag">`，文案尽量解析目标锚点对应的标题（优先从注入的 `ARTICLE_DOCUMENT_PAGES_KEY` 查 Accordion 条目标题/分组名/`SectionHeading.title`，找不到回退锚点字符串），点击（`@click.stop` `@mousedown.stop`）调用注入的 `ARTICLE_NAVIGATOR_KEY.navigateToAnchor(target)`（未注入时回退 `document.getElementById` 滚动）。
- **统一锚点索引与跳转先展开（新建 `src/utils/anchors.ts`）**：
  - 导出常量 `ANCHOR_EXPAND_EVENT = 'nextdoc:expand-anchor'` 与 `dispatchAnchorExpand(anchorId: string)`（向 `window` 派发 `CustomEvent`，`detail: { anchorId }`）。
  - 导出 `collectDocumentAnchorMap(pages: ArticlePage[]): Map<string, { pageId: string; pageIndex: number }>`：收集 `SectionHeading.anchorId`、任意组件顶层字符串 `anchorId`（含 Accordion 根）、`EventStream.items[].anchorId`、`Accordion.groups[].anchorId`、`Accordion.items[].anchorId`（结构预留后续任务 5 扩展富文本标题 `id` 的位置）。
  - `AccordionComponent` 在 `onMounted` 监听该事件、`onBeforeUnmount` 移除：若 `event.detail.anchorId` 匹配本组件某 `item.anchorId`，则展开该条目（`allowMultiple` 为 true 时并入 `openIds`，为 false 时 `openIds = [item.id]`），并 `nextTick` 调 `measure()` 回写 `autoHeight`。
  - 跨页查找与导航接线：`ArticlePreview.vue` `findAnchorPageId`（L219）与 `ArticleEditor.vue` `findAnchorPageIndex`（L2176，同时保留其对 RichText HTML `id` 的既有匹配）接入 `collectDocumentAnchorMap`；`ArticlePreview.vue` `navigateToAnchor` 与 `ArticleEditor.vue` `navigateToAnchorImpl` 在确认目标页并 `nextTick`/双 rAF 后、执行 `querySelector`/`scrollIntoView` 前调用 `dispatchAnchorExpand(cleanId)`，再 `await nextTick()` 等待展开完成再定位滚动（预览初始 hash 定位若走独立函数也接入同一展开步骤）。
  - `editorPagination.ts` 的 `collectAllAnchorIds` 改为基于 `collectDocumentAnchorMap`（或同步纳入 Accordion 条目/分组锚点），保证编辑器重复锚点检测不漏。
- **富文本内 `<a href="#锚点">` 互链支持**：在 `ArticleEditor.vue` `handleRootCaptureClick` 与 `ArticlePreview.vue` `handlePreviewCaptureClick` 中（未命中引用/角标分支后）增加对 `target?.closest('a[href^="#"]')` 的处理：`href` 为 `#xxx`（去掉 `#` 后非空）时 `event.preventDefault(); event.stopPropagation();` 并调用各自的 `navigateToAnchorImpl` / `navigateToAnchor`（支持跨页与自动展开折叠条目；外部 `https:` 链接不拦截）。
- **`articleValidation.ts` 防字段丢失与锚点查重（易错点）**：
  - L1145 通用组件 `rawItem.anchorId` 分支已覆盖 Accordion 根 `anchorId`；仿照 L1155 EventStream 条目 `anchorId` 的 `resolveExplicitAnchor` + `anchorOverrides` 处理，对 `Accordion` 的 `rawItem.groups` 与 `rawItem.items` 内非空 `anchorId` 也执行 `resolveExplicitAnchor`（校验 `^[A-Za-z0-9_-]+$`、全篇 `usedAnchors` 唯一，非法或重复按既有规则自动去重 + warning / 非法原值按既有规则处理）并把 overrides 存到 `anchorOverrides`。
  - L1369-1379 Accordion 重建分支**先规范化 `groups` 再规范化 `items`**（L1371 目前只构造 `{id,title,content}`，会丢弃新字段！）：
    - `groups`（仅当原始 `groups` 为数组且处理后非空时写入 `merged.groups`，否则不设置/保持空数组）：每项 `id` 非空且组件内唯一（缺省补 `accgroup_${uuidv4()}`，重复重新生成并 warning）、`title` 字符串、`anchorId` 取 `anchorOverrides.get(rawGroup)`（或原合法字符串）。
    - `items` 每项构造为：`id`、`title`、`content`（保持原逻辑）+ `groupId`（仅当为非空字符串且存在于规范化后 `groups` 的 `id` 集合中时写入；若原给了非空 `groupId` 但不在 `groups` 中则丢弃并给非阻断 warning）+ `anchorId`（取 `anchorOverrides.get(rawEntry)` 或原合法非空字符串）+ `relatedAnchors`（非空字符串数组去空白去重后写入，空则不写）。
  - 导入收尾增加非阻断 warning：检查所有 `AccordionItem.relatedAnchors` 引用的锚点是否存在于全篇有效锚点集合（含 `sectionHeading`/`eventStream` 条目锚点）中，不存在则提示断链目标（不阻断导入）。
- **`PropertyPanel.vue`（L5849 折叠面板属性分组）**：
  - 新增组件「锚点 ID」(`accordionProps.anchorId`，过滤 `[^A-Za-z0-9_-]`)；
  - 新增「分组管理」子区：`groups` 列表增删改（组名 `title`、组锚点 `anchorId`、上移/下移按钮调整顺序），删除分组时把 `items` 中所有引用该 `groupId` 的条目的 `groupId` 清空（改为未分组）；
  - 条目编辑列表（现有 `v-for="(item, index) in accordionProps.items"` 处）每项新增：「所属分组」下拉（选项为「未分组」+ `groups` 的 `id`→`title`）、「条目锚点 ID」输入（过滤非法字符）、「相关互链锚点」`el-select multiple filterable allow-create`（选项为全篇现有锚点列表、排除本条自身锚点，也允许用户输入自定义锚点回车添加）。
- **`aiTaskPackage.ts` 与文档**：L254 accordion 字段模板更新为含 `groups`、`groupId`、`anchorId`（组件/分组/条目三级）、`relatedAnchors` 及互链规则（FAQ 可按主题用 `groups` 分组，或拆成多个带不同 `anchorId` 的 Accordion 组件；用 `relatedAnchors` 或富文本 `<a href="#锚点">` 互链，点击自动展开目标条目并滚动；分组头在导出/打印中保留）；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: FAQ 分组渲染与删除分组回退未分组
- **WHEN** 用户为折叠面板添加「产品」「售后」两个分组并把 4 个问答分别归入两组，随后在属性面板删除「售后」分组
- **THEN** 渲染时先显示「产品」分组头再列其问答，依次显示「售后」分组头与问答；删除「售后」分组后原售后问答不丢失，`groupId` 被清空并作为未分组条目继续显示在末尾

#### Scenario: 跨页点击互链自动展开目标折叠项
- **WHEN** 条目 A 的 `relatedAnchors` 指向位于另一页另一个折叠面板内的条目 B 的 `anchorId`（B 默认收起，`allowMultiple: false`），用户在预览页点击该「相关问答」chip 或正文中指向该锚点的 `<a href="#...">` 链接
- **THEN** 预览先切换到目标页（PPT 模式也切幻灯片页），条目 B 自动展开（单开模式下其余项收起），随后页面平滑滚动到条目 B 位置且高度测量回写正常、导出长图时不显示这些互链 chips

#### Scenario: 导入保留 Accordion 新字段并去重锚点
- **WHEN** 导入包含合法 `groups`、`groupId`、`anchorId`、`relatedAnchors` 以及两个相同 `item.anchorId` 的 Accordion JSON
- **THEN** 规范化后 `groups` 与各 item 的 `groupId`/`anchorId`/`relatedAnchors` 均完整保留，重复 `anchorId` 按全局锚点规则自动去重并给出 warning，不发生字段被静默清空的问题

---

### Requirement: 目录与大纲收录富文本标题/加粗小标题（开发顺序 5）

目录组件 `Toc` 与预览左侧「目录结构预览」`OutlineTree` 除收录 `SectionHeading`（H2/H3）外，还能按真实文档阅读顺序收录 `RichText` 内的 `<h2>`、`<h3>` 以及**显式标记**的加粗小标题段落，支持点击跨页定位与当前阅读位置高亮；普通未标记的 `<strong>` 加粗句不自动进目录，避免目录污染。

- **统一大纲条目类型与收集（`src/utils/layout.ts`）**：
  - 新增导出接口 `OutlineHeadingItem { id: string; title: string; level: 2 | 3; anchorId: string; source: 'sectionHeading' | 'richText' }`（包含 `TocComponent.vue` 与 `OutlineTree.vue` 模板所用的 `id/title/level/anchorId` 四个字段）。
  - 新增 `collectOutlineHeadings(allComponents: ComponentProps[], maxLevel: 2 | 3 = 3, includeRichTextHeadings = true): OutlineHeadingItem[]`：复用与 `collectSectionHeadings` 完全一致的遍历顺序（顶层非 flow 按 `y, x`、flow 按数组顺序、递归进入合法 `parentId` 容器子项），使 `SectionHeading` 与 `RichText` 内部小标题在同一组件流位置上**正确交错排列**（不会把富文本小标题全部堆到本页 SectionHeading 前面或后面）。
    - `SectionHeading`：按原 `level`（默认 2）`<= maxLevel` 规则收录，`id = heading.id`，`title`、`anchorId` 原值，`source: 'sectionHeading'`。
    - `RichText`（当 `includeRichTextHeadings` 为 true）：用 `DOMParser`（无 DOM 环境回退正则解析）解析 `content`，按文档顺序匹配 `h2`、`h3`、`[data-toc-level]`（跳过已被祖先匹配块包含的嵌套元素）：`data-toc-level="2"` → level 2、`data-toc-level="3"` → level 3（优先于标签名），否则 `h2` → 2、`h3` → 3；跳过纯文本为空的块；`title` 取 `textContent` trim 并压缩连续空白。
    - 富文本块锚点 `anchorId`：块已有非空 `id` 属性则取之；否则用确定性规则 `rt-${comp.id.replace(/[^A-Za-z0-9_-]/g, '').slice(-10)}-h${ordinalInRichText}`（`ordinalInRichText` 为该富文本内第几个被匹配的标题块，从 1 开始；纯函数无随机，同一 HTML 多次计算结果一致）。`id`（Vue key）取 `${comp.id}:${anchorId}`。
  - 新增 `ensureRichTextHeadingAnchorIds(html: string, componentId: string): string`：解析 HTML，对上述会被 `collectOutlineHeadings` 收集但缺少非空 `id` 的元素写入同一确定性 `anchorId` 作为 `id` 属性，返回序列化 HTML（无缺失时返回原字符串或等价 HTML；无 `DOMParser` 环境原样返回）。
  - 保留原 `collectSectionHeadings` 不破坏签名；`articleContext.ts` 的 `collectDocumentHeadings` 更新为逐页调用 `collectOutlineHeadings`（新增可选参数 `includeRichTextHeadings = true`）返回 `OutlineHeadingItem[]`（`TocComponent` 按页拼接时保证页序优先）。
- **持久化与导入写回 `id`、DOMPurify 与锚点冲突**：
  - `editorPagination.ts` `buildNormalizedPagesForSave` 中对每个 `RichText.content` 在 `normalizeCitationHtml` 之后继续执行 `ensureRichTextHeadingAnchorIds(richText.content, richText.id)`（若任务 8 已完成，注意保留 `normalizeNoteHtml` 链式调用，三条规范化互不干扰）。
  - `articleValidation.ts`：`DOMPURIFY_CONFIG.ADD_ATTR` 显式加入 `'id'`、`'data-toc-level'`；RichText 分支在 `sanitizeRichTextHtml` 之后执行 `ensureRichTextHeadingAnchorIds(cleaned.html, finalId)` 写回 `merged.content`；导入收尾把各 RichText HTML 中已存在的 `id` 纳入锚点冲突检查：若某 HTML 块 `id` 与 `usedAnchors` 中已注册的其他组件/条目锚点相同，则重命名该 HTML 块 `id` 为唯一值（追加 `-2`/`-3` 后缀）并写回该 RichText HTML，同时给非阻断 warning（避免 `querySelector('#id')` 命中错误位置）。
- **`anchors.ts` 锚点地图扩展**：`collectDocumentAnchorMap`（任务 4 新建）扩展纳入各 RichText 内经上述规则计算出的标题/小标题 `anchorId`（含显式 `id` 与自动兜底 id），使 `ArticlePreview.vue` `findAnchorPageId` 与 `ArticleEditor.vue` `findAnchorPageIndex` 能定位富文本内小标题所在页，PPT 分页模式点击跨页富文本小标题目录项时**先切到目标页再滚动**（修复原 `findAnchorPageId` 只查 `item.anchorId` 导致富文本锚点跨页找不到 owner 的缺陷）。任务 4 未先行实施时本任务自建 `anchors.ts` 等价能力。
- **消费方更新**：
  - `TocProps`（`types/article.ts`）新增 `includeRichTextHeadings?: boolean`（默认 `true`，显式行为增强：升级后目录默认开始收录富文本 H2/H3/标记小标题；设为 `false` 可恢复只显示 SectionHeading）。
  - `TocComponent.vue` `headings`：当存在注入 `ARTICLE_DOCUMENT_PAGES_KEY` 时逐页调用 `collectOutlineHeadings(page.components, maxLevel, includeRichTextHeadings)` 后按页序拼接（`maxLevel` 仍支持 2/3 过滤，`level === 3` 的项加 `.is-sub` 缩进样式——原模板已按 `heading.level === 3` 加 `is-sub`）；无注入时回退 `collectOutlineHeadings(props.allComponents ?? [], maxLevel, includeRichTextHeadings)`。点击跳转沿用 `navHost.navigateToAnchor(heading.anchorId)` 与本地 `#anchorId` 回退（DOM `id` 已由保存/导入/工具栏保证存在）。
  - `OutlineTree.vue` `groups`（L28-32）：改为对每页调用 `collectOutlineHeadings(page.components ?? [], 3, true)`，保留 `level === 2 || level === 3` 过滤与现有模板（`id/title/level/anchorId` 字段天然匹配）。检查 `OutlineTree` 与 `TocComponent` 中对 `level` 数字类型的判断（原 `SectionHeading.level` 为 number，新类型同为 number）。
  - `ArticlePreview.vue` 滚动高亮追踪：检查其 `activeAnchorId` 滚动同步逻辑（当前目录/大纲高亮追踪函数），若只收集 `.section-heading` 或只遍历组件 `SectionHeading` 的 `anchorId`，改为遍历当前可见页内 `collectOutlineHeadings` 的所有 `anchorId` 查询对应 DOM 计算最近可见标题，保证富文本小标题在目录与大纲中高亮不跳动丢失。
  - `PropertyPanel.vue` 目录属性分组：新增「收录富文本 H2/H3 与小标题」开关（`tocProps.includeRichTextHeadings !== false`，写入 boolean）。
- **富文本工具栏（`RichTextComponent.vue`）**：
  - 新增块级格式按钮组（在工具栏合适位置，带 `rich-text-no-drag`、`export-hide`）：「正文」（`p`）、`H2`、`H3` 按钮。点击时若 `props.readonly` 直接返回；先 `saveSelection`/`restoreSelection`（参照现有加粗/对齐命令），执行 `document.execCommand('styleWithCSS', false, 'false')` 与 `document.execCommand('formatBlock', false, tag)`（tag 为 `'p' | 'h2' | 'h3'`），随后在 `editor` 上执行一次 `ensureRichTextHeadingAnchorIds(editor.innerHTML, props.component.id)` 把结果回写编辑器 DOM 并调用组件现有的正文变更同步/测高函数（与加粗按钮相同路径，触发 `update` 回写）。
  - 新增「小标题」按钮（title 提示「设为加粗小标题并收录进目录（3 级），再次点击取消」）：用 `richText.ts` 现有 `getIntersectingBlocks` 找到选区所在块元素，若该块有 `data-toc-level="3"` 则移除 `data-toc-level` 并移除内联 `fontWeight`（`el.style.removeProperty('font-weight')`），否则写入 `data-toc-level="3"` 与 `el.style.fontWeight = '600'`，然后同样确保 `id`、同步正文 HTML、触发测高与 `update`。
- **AI 任务包与文档**：`aiTaskPackage.ts` 的 `richText` 说明（L234）与 `toc` 说明（L243）更新：`toc` 默认汇总 `sectionHeading`（H2/H3）以及富文本内 `<h2>`、`<h3>` 和 `<p data-toc-level="3" style="font-weight:600">小标题</p>`，可用 `includeRichTextHeadings:false` 关闭富文本收录；正文里的小标题可直接写 `<h3>` 或带 `data-toc-level` 的加粗段落，不必全部改用 `sectionHeading` 组件，未加 `data-toc-level` 的普通 `<strong>` 段落不进目录；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: 富文本 H3 与加粗小标题按流序进入目录与大纲
- **WHEN** 一篇文章 flow 根容器内依次有 `SectionHeading(H2, 第一章)`、`RichText("<h3>1.1 背景</h3><p><strong>普通加粗句</strong></p><p data-toc-level='3'>核心要点</p>")`、`SectionHeading(H2, 第二章)`，未手动给 h3/p 写 id
- **THEN** `Toc` 与预览 `OutlineTree` 依次显示「第一章」→「1.1 背景」（3 级缩进）→「核心要点」（3 级缩进）→「第二章」；不含「普通加粗句」；保存后 `RichText.content` 中 h3 与 data-toc-level 段落自动带上唯一 `id` 属性

#### Scenario: 跨页点击富文本小标题在 PPT 分页模式先切页再定位
- **WHEN** 预览处于 PPT 分页模式（`viewMode === 'slide'`）当前在第 1 页，点击左侧大纲中位于第 3 页 RichText 内的「1.1 背景」
- **THEN** 预览先切换到第 3 页幻灯片（同步 `activePageId` 与 URL `?page=`），再滚动定位到该 h3 元素，且大纲/目录高亮该项

#### Scenario: 关闭富文本收录开关恢复只显示章节组件
- **WHEN** 用户在 `Toc` 属性中关闭「收录富文本 H2/H3 与小标题」（`includeRichTextHeadings: false`）
- **THEN** 该 `Toc` 组件只显示 `SectionHeading` 条目，预览左侧大纲不受影响仍完整显示大纲结构

---

### Requirement: 表格单元格合并（开发顺序 6）

表格支持纵向 `rowspan` 与横向 `colspan` 合并，并提供贴合「同一分区多行首列合并」场景的一键同列相邻相同值合并；合并为**非破坏性**操作（被覆盖格原数据保留在 `cells` 数组原索引位置，取消合并可恢复）。

- **数据模型（`types/article.ts`）**：`TableCell` 新增可选 `rowspan?: number`、`colspan?: number`（默认 1；正整数）。保持 `row.cells` 为数组且长度对齐 `columns.length` 的既有契约不变。
- **跨度纯函数工具 `src/utils/tableSpan.ts`**（无 DOM 依赖、纯函数不改入参）：
  - `getTableSpanMatrix(rows: TableRow[], columnCount: number)` 与 `getVisibleTableRowCells(rows, rowIndex, columnCount)`（或一次构建二维 `2D` 矩阵供组件 computed 使用）：返回每个非覆盖格（anchor）的 `{ cell, rowIndex, columnIndex, rowspan, colspan }` 列表。
    - 占位算法：行优先遍历 `(r, c)`；若 `(r, c)` 已被前面 anchor 覆盖则跳过（该格不生成 `<td>`）；否则读取该 `cell` 的 `rowspan/colspan` 并规范为正整数 `rs`（上限 `rowCount - r`）、`cs`（上限 `columnCount - c`）；若矩形与其他已占用槽重叠，先收缩 `cs` 至不重叠最大宽度（≥1），仍冲突再收缩 `rs`（≥1，绝不吞掉自身格）。
  - 合并操作纯函数：
    - `mergeTableCellDirection(rows, columnCount, rowIndex, colIndex, dir: 'down' | 'right'): { rows: TableRow[]; changed: boolean }`：先把 `(rowIndex, colIndex)` 归位到其所属 anchor（若本身被覆盖则找其 anchor 坐标）；尝试把 `rowspan` +1（`down`）或 `colspan` +1（`right`）：扩展前检查新增整行段（宽为当前有效 `colspan`）或新增整列段（高为当前有效 `rowspan`）是否全部落在表格边界内且未被**其他**独立合并矩形占据（未被占用或被本 anchor 已覆盖的格子视为可扩展）；满足则写入新 `rowspan/colspan` 并返回 `changed: true`，否则保持原样返回 `changed: false`（不与其他合并产生部分重叠）。**只写主格 `rowspan/colspan`，不修改任何 `TableCell` 的 `title/subtitle/note/...` 内容**。
    - `unmergeTableCell(rows, rowIndex, colIndex): TableRow[]`：把指定位置所属 anchor 的 `rowspan/colspan` 重置为 1（或删除可选字段），被释放的覆盖格以各自原 `TableCell` 内容自动恢复显示。
    - `mergeAdjacentSameColumnValues(rows, columnIndex): TableRow[]`：针对指定列一键合并相邻相同文本：先计算当前占位矩阵跳过被其他横向合并覆盖或自身 `colspan > 1` 的格子，把该列其余可处理单元格的 `rowspan` 归 1（不影响其他列已有的纵向合并矩形坐标，最后统一经跨度矩阵校验不重叠）；随后按行序扫描连续 `cell.title.trim()` **非空且完全相等**的相邻段（段长 ≥2 且段内各格均未被跨行跨列占用），把段首格 `rowspan` 设为段长度，后续格保留原 `TableCell` 数据不动。
  - 行列增删跨度调整纯函数：`reconcileTableSpansAfterRowRemove(rows, oldRowCount, removedRowIndex, removedOriginalCells)` / `reconcileTableSpansAfterColumnRemove(...)` 及插入版本（或统一提供 `adjustSpansForRowsChange`/`adjustSpansForColumnsChange`）：基于增删前已解算出的每个 anchor 覆盖矩形，把删除行/列后存活的主格矩形映射到新坐标（收缩被删部分；若主格本身所在行/列被删，把剩余覆盖矩形起点顺移到最近的存活被覆盖格并把对应 `rowspan` 减 1），插入行/列落在合并矩形内部时把 `rowspan`/`colspan` 加 1 覆盖新行/列；最后把重放后的合法 `rowspan/colspan` 写回新 `row.cells` 对应索引的 `TableCell`（清理非 anchor 残留跨度），确保任何情况下都无部分重叠与越界。
- **表格渲染与交互（`TableComponent.vue`）**：
  - `<tbody>` 外层 `<tr v-for="(row, rowIndex) in component.rows" :key="row.id">` 保持不变；内层改为遍历该行的可见 anchor 列表（如 `visibleCellsByRow[rowIndex]`）：`<template v-for="vc in visibleCellsByRow[rowIndex]" :key="vc.cell.id"><td :rowspan="vc.rowspan > 1 ? vc.rowspan : undefined" :colspan="vc.colspan > 1 ? vc.colspan : undefined" ...>`（包回单个 `<td>` 或直接用计算好的可见 cell 数组对象携带 `columnIndex`）。
  - 模板内原 `cell` 引用改为 `vc.cell`，原 `columnIndex` 改为 `vc.columnIndex`，`component.columns[columnIndex]` 改为 `component.columns[vc.columnIndex]`；`isCellSelected(rowIndex, vc.columnIndex)` 高亮自然覆盖整个合并 `<td>` 区域；内联输入/编辑回调传 `vc.columnIndex` 与 `rowIndex`（或 anchor 原索引）写回主格 `TableCell`，保证内联编辑主格文本、备注、来源等全部正常。
  - 组件内 `addRow`/`removeRow`/`addColumn`/`removeColumn`（L257-323）在修改 `rows`/`columns` 数组后调用 `tableSpan.ts` 的行列跨度调整函数，维持 `cells.length === columns.length` 与跨度合法；`addRow` 新增空白格补默认 `rowspan/colspan` 缺省（不写或 1）。
- **`PropertyPanel.vue` 表格属性（L762-811 函数与 L3900-4050 模板区）**：
  - `addTableColumn`/`removeTableColumn`（L778-800）与行增删（若有面板入口）同步调用行列跨度调整函数；修改 `row.cells` 长度的地方保持与 `columns.length` 对齐。
  - 在「选中单元格」编辑区新增「单元格合并」小节：说明小字「合并保留主格内容，被合并格原文字保留，取消合并可恢复」，提供按钮：「向下合并 1 行」「向右合并 1 列」（`tableSelection?.kind === 'cell'` 时可用，未选中单元格时禁用并提示先点击表格单元格）、「取消合并」，以及「第 N 列相邻相同文本自动合并」按钮（N 为当前选中单元格列序号 `columnIndex + 1`，未选中时默认 1；点击对第 N 列调用 `mergeAdjacentSameColumnValues`）。所有操作走 `commit(draft => ...)` 修改 `rows` 并回写（接入现有 600ms 同源合并撤销）。当合并扩展返回 `changed: false` 时可用 `ElMessage.info` 提示「已达表格边界或相邻存在其他合并区域，无法继续扩展」。
  - `ResizeObserver` 已有自动高度回写机制：合并/取消后行高变化自动触发 `autoHeight` 更新（确认合并后触发测量）。
- **`articleValidation.ts`**：新增 `type === ComponentType.Table` 规范化分支：若 `columns` 为数组且 `rows` 为数组，规范化每行 `cells` 使长度等于 `columns.length`（缺位补默认单元格 `{ id: cell_${uuidv4()}, title: '', subtitle: '', iconUrl: '', titleColor: '', subtitleColor: '' }`，多余截断——补齐或截断时给非阻断 warning 提示行列数已对齐），保留每个单元格原有字段，规范 `rowspan`/`colspan`（仅当有限数字且 `>=1` 时取整保留，否则删除或置 1）；渲染层跨度矩阵保证重叠/越界安全裁剪（导入可附非阻断 warning 提示存在越界跨度已自动收敛，或交由渲染收敛即可——选**导入收敛非阻断 warning 仅在补齐/截断 cells 时给出**，普通 rowspan 不刷警告噪音）。
- **AI 任务包与文档**：`aiTaskPackage.ts` L293 `4. table` 模板的 `cell` 字段补 `rowspan`、`colspan` 说明：「默认 1，可不写；首列分区纵向合并只需给该分区首行首格写 `"rowspan": 3`，被覆盖行同列位置仍在 `cells` 原索引保留一个单元格对象（其文字原样保留，系统渲染自动跳过且支持取消合并恢复）；横向合并写 `"colspan": 2`；`row.cells` 数量仍必须等于 `columns.length`」；`buildArticleJsonSchema()` 中 `rows` 的 description 补充 `rowspan`/`colspan` 口径；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步（说明 `TableSelection` 仍为编辑器交互态不随文保存）。

#### Scenario: 一键合并首列相同分区名并可恢复
- **WHEN** 一张 4 列 6 行表格第 1 列前三行 `title` 均为「政策制度」、后三行均为「技术研发」，用户选中第 1 列某格后点击「第 1 列相邻相同文本自动合并」
- **THEN** 表格渲染时第 1 列只显示两个纵向 `<td>`（`rowspan=3`）分别跨三行显示「政策制度」「技术研发」，其余 3 列正常逐行对齐渲染；点击任一合并格再点「取消合并」后，6 行各自原单元格文字完整恢复显示

#### Scenario: 非破坏合并与相邻冲突保护
- **WHEN** 用户先合并 (0,1)–(1,1) 两格，再尝试把另一个相邻合并块强行横向扩展到与之部分重叠的位置，或合并主格后又编辑该合并主格文本
- **THEN** 会与其他独立合并部分重叠的扩展被拒绝并保持原跨度（`changed: false`），不会出现两个 `<td>` 重叠渲染或 HTML 表格错位；编辑主格文本只更新主格 `title`；取消合并后原被覆盖格内容重新显示

#### Scenario: 删除合并区域内行/列后跨度安全收敛
- **WHEN** 某格 `rowspan=3` 跨第 1–3 行，用户删除了第 1 行或删除合并区域内的中间行，再导出 JSON 并重新导入
- **THEN** 剩余行表格无空洞/错位、无 `rowspan` 越界或重叠，列数与每行 `cells` 数一致，再导入 0 阻断错误且合并结构合理保留

---

### Requirement: 时间线双轨/多轨并列编年（开发顺序 7）

时间线支持配置多个命名轨道（如「制度线」「技术线」）实现并列多轨编年；未配置多轨（0 或 1 条轨道）时 100% 保持原单轨时间线的全部方向、交替、`timePosition` 与卡片模式表现。

- **数据模型（`types/article.ts`）**：
  - 新增 `TimelineTrack { id: string; name: string; color?: string }`（`id` 格式 `track_UUID`）。
  - `TimelineProps` 新增可选 `tracks?: TimelineTrack[]`（默认空数组 `[]`）。
  - `TimelineNode` 新增可选 `trackId?: string`（对应 `tracks[].id`）。
- **分组排序纯函数（`src/utils/timeline.ts`）**：
  - 新增 `normalizeTimelineTracks(tracks?: TimelineTrack[]): TimelineTrack[]`（过滤非法项、按 `id` 去重保留首个）。
  - 新增 `groupTimelineNodesByTrack(nodes: TimelineNode[], tracks: TimelineTrack[], order: 'asc' | 'desc'): { track: TimelineTrack; nodes: TimelineNode[] }[]`：按 `tracks` 顺序返回每条轨道及其节点（复用现有 `sortTimelineNodes` 在每条轨道内按 `sortOrder` 排序，不改原数组）；节点 `trackId` 为空或不在 `tracks` 的 `id` 集合中时**归入第 1 条轨道**（保证不丢任何节点）。
- **渲染重构（`TimelineComponent.vue` + 内部子组件 `TimelineLane.vue`，子组件不注册 `ComponentType`、不计入组件总数）**：
  - 把现 `TimelineComponent.vue` 的单轴 + 节点循环模板与对应 scoped CSS 原样抽取到 `TimelineLane.vue`（props：`nodes`、`component`（`TimelineProps` 样式配置来源）、`allComponents?`（供 `getSourceNumberMap` 信源编号）、`localSortOrder` 或直接接收已排序 `nodes` 保持现有 `sortedNodes` 排序口径、`laneMode?: boolean` 默认 `false`、`laneTrackColor?: string`）。事件如 `toggleDetail`/`toggleSortOrder` 或内部状态按需留在 lane 内（`expandedIds` 详情展开态放 lane 内独立管理即可，`sourceId` 信源角标点击仍冒泡到根 DOM 捕获监听 `.rich-text-cite` 跳转）。
  - **外层 `TimelineComponent` 保留组件级头部与工具**：`headerTitle`、`headerSubtitle`、`showSortToggle` 正倒序切换按钮（`localSortOrder`）只在外层渲染一次；传给各 lane 的节点列表统一按 `localSortOrder` 排好序（lane 内不再各自重复切换排序按钮，单轨时 `showSortToggle` 仍正常切换 `localSortOrder` 驱动节点重排）。
  - **单轨路径（`lanes.length < 2`）**：外层直接渲染一个 `<TimelineLane>` 且 `laneMode = false`，传入原 `sortedNodes` 与原 `component` 配置——所有 `orientation`（含 horizontal）、`alternate`、`position`、`timePosition`、`cardMode`、`nodeShape`、`detail`、`status` 表现与升级前完全一致（实施时需核对原根 class 与 scoped CSS 选择器层级，确保 DOM class 层级不变导致样式零漂移）。
  - **多轨路径（`lanes.length >= 2`）**：
    - 每条轨道渲染一个带顶部轨道标识头（轨道色圆点/色条 + `track.name`）的独立泳道卡片容器。
    - 布局容器 `.tl-tracks-grid` 用组件实测内容宽（复用/新增 `ResizeObserver` 测 `rootRef.clientWidth`，避免视口媒体查询）：当 `contentWidth >= 640` 时采用 `display: grid; grid-template-columns: repeat(lanes.length, minmax(0, 1fr)); column-gap: 18px` 左右并列多泳道；当 `contentWidth < 640`（窄屏/移动端/被放入半宽分栏内）自动改为 `display: flex; flex-direction: column; row-gap: 22px` 按轨道顺序纵向堆叠，每条泳道仍带轨道名标题头以便区分归属（若 `orientation === 'horizontal'` 且开启多轨，也采用纵向堆叠各泳道，泳道内部保持垂直轴以避免窄泳道横向滚动混乱——在属性面板注明「多轨模式各泳道内部采用纵向时间轴」）。
    - 泳道内部传 `laneMode = true` 与 `laneTrackColor = track.color`：`TimelineLane` 在 `laneMode` 下**强制垂直方向、轴线在泳道左侧、所有节点卡片统一排在轴线右侧**（忽略节点 `position` 的 left/right 交错与 `alternate` 交错，避免半宽泳道内卡片跨到相邻泳道），轴线默认色与圆点默认色用 `laneTrackColor`（节点自身 `nodeColor` 覆盖仍优先）、标题 logo/卡片样式/`cardMode`/`status`/`detail`/`sourceId` 角标均照常工作；非多轨节点也可在卡片右上角或徽标处保持原有 `badge` 显示。
    - 外层 `rootRef` 的 ResizeObserver 继续测量整个组件根高度 `emit('autoHeight', height)`（多泳道 grid/flex 自然撑高），`height = 0` 自适应正常，导出长图与打印无需折叠特殊处理（`detail` 沿用既有导出展开机制）。
- **`PropertyPanel.vue` 时间线属性**：
  - 在「时间线属性」内增加「轨道分组（多轨编年）」子分组：说明「配置 2 条及以上轨道后启用并列多轨编年（制度线 / 技术线等）」，轨道列表支持添加（`{ id: 'track_' + uuidv4(), name: '轨道 N', color: '' }`）、编辑名称与颜色、上移/下移排序、删除（删除某轨道时把 `nodes` 中 `trackId === 被删轨道.id` 的节点 `trackId` 改为剩余首轨的 `id`；若删空则全部 `trackId` 清空）。
  - 节点编辑列表中当 `tracks` 存在时显示「所属轨道」下拉（选项为 `tracks` 的 `id`→`name`，另提供默认首轨提示；值写 `node.trackId`），多轨模式下隐藏/禁用容易误导的节点「左右位置」与「交替」控件（或显示小提示「多轨泳道内统一左轴右卡」）。
- **`articleValidation.ts`**：Timeline 无字段裁剪分支（`tracks` 与 `node.trackId` 走默认合并保留）；补充轻量 `type === ComponentType.Timeline` 处理：`tracks` 若为数组则过滤非对象项、确保每项 `id`/`name` 为字符串且组件内 `id` 唯一（重复 `id` 重新生成 `track_${uuidv4()}` 并给非阻断 warning），`color` 字符串可选；`node.trackId` 原样保留（渲染自动兜底归首轨），不新增阻断错误。
- **AI 任务包与文档**：`aiTaskPackage.ts` L240 Timeline 说明加入 `tracks` 字段与节点 `trackId`（给出「制度线 / 技术线」双轨示例片段与规则：`tracks.length >= 2` 时并列多轨编年、每轨内部按时间排序、多轨泳道内部纵向左轴右卡、窄屏自动纵向堆叠、未配 `trackId` 归首轨；单轨时间线不传 `tracks` 或只传 1 条）；`AGENTS.md` 与 `.trae/documents/component-guide.md` 同步。

#### Scenario: 制度线 / 技术线双轨并列且各自时间排序
- **WHEN** 时间线配置 `tracks` 为「制度线」（色 #b45309）与「技术线」（色 #2f6bff）两条轨道，交错写入 6 个不同 `trackId` 与不同时间的节点
- **THEN** 桌面宽度下渲染左右两条并列泳道，左/上依次显示「制度线」标题头与只属于制度线的按时间升序节点、「技术线」同理；两轨轴线/圆点分别呈现各自轨道色，节点信源 `sourceId` 编号角标可点击跳转对应 SourceList

#### Scenario: 单轨旧数据与异常 trackId 兼容
- **WHEN** 打开未配置 `tracks` 的旧时间线（设了 `orientation: 'horizontal'`、`alternate: true`、`timePosition: 'opposite-side'`），或在双轨中给某节点写一个已删除的 `trackId`
- **THEN** 旧时间线单轨布局、水平交替与对侧时间位置与改造前一致；双轨中非法 `trackId` 节点自动归入第 1 条轨道展示而不丢失

#### Scenario: 窄屏双轨自动纵向堆叠不横向溢出
- **WHEN** 移动端（宽 370px）或半宽横向流分栏内渲染双轨时间线
- **THEN** 两条泳道按轨道顺序纵向堆叠显示，每条泳道顶部保留轨道名标题，内部为左轴右卡垂直时间线，页面无横向溢出，导出长图完整呈现两轨全部节点

---

### Requirement: 对照板放宽列数与富文本/内嵌图表单元格（开发顺序 9）

对照板解除「最多 4 列」限制并支持单元格富文本 HTML 与单元格内嵌图表，覆盖「多时代/多方案 × 多指标」矩阵与指标卡内嵌小图表场景；旧有 2–4 列、`title`/`subtitle`/`logos` 数据渲染行为保持兼容。

- **列数上限与多列防挤压**：
  - `types/article.ts` 导出常量 `MAX_COMPARISON_COLUMNS = 8`；`ComparisonBoardProps` 新增可选 `columnMinWidth?: number`（单列最小宽度 px，0/未设为自动）。
  - 列数规则：UI 手动添加最少保留 2 列、最多 8 列；JSON 导入时不因列数 >8 报错或截断（保留全部列，可在 `columns.length > 8` 时给非阻断提示或以横向滚动展示），保证「导出 v2 JSON 原样再导入 0 错误」。
  - `PropertyPanel.vue`：`addComparisonColumn`（L1889 `board.columns.length >= 4`）改为 `>= MAX_COMPARISON_COLUMNS`，L4471 标题改为 `对照列（{{ ... }} / 2–8 列）`，L4472 添加按钮禁用条件改为 `>= MAX_COMPARISON_COLUMNS`；对照板全局样式区新增「单列最小宽度(px)」`el-input-number`（min 0、max 400、0 为自动）并说明超过 4 列自动启用横向滚动。增删列继续同步所有分区所有行 `row.cells[col.id]` 并清理失效 `highlightColumnId`（遵守 AGENTS P1 规则 19）。
  - `ComparisonBoardComponent.vue`：
    - 空态文案（L319）改为 `请添加对照列（支持 2–8 列）与对照内容`。
    - 新增 computed `needsHorizontalScroll`：当 `!isStacked && (columns.length > 4 || (component.columnMinWidth ?? 0) > 0 || mobileLayout.value === 'scroll')` 为 true；给 `.cb-body-scroll` 绑定 class（如 `.is-scroll` 扩展或新增 `.is-wide-scroll`）使其 `overflow-x: auto`。
    - 扩展 `scrollInnerStyle`（现 L50-55 仅在 `isScroll` 时给 `minWidth`）：在 `isScroll || needsHorizontalScroll` 时给 `.cb-body-inner` 设置 `minWidth`（px），计算规则为各列 `Math.max(minColPx, Math.min(400, colWidthWeight * 90))` 之和（`minColPx = columnMinWidth > 0 ? columnMinWidth : 150`），列宽比例仍由原 `gridStyle`（`minmax(0, weight fr)`）分配。这样 ≤4 列普通布局完全不变，5–8 列在容器宽度不足时平滑横向滚动而不把字挤成竖条。
    - 窄屏 `isStacked`（内容宽 <640 且 `mobileLayout !== 'scroll'`）优先级保持最高，堆叠卡片正常显示全部列。
- **单元格数据模型（`ComparisonCellData`）**：
  - 新增可选 `richText?: string`（富文本 HTML，非空时替代 `title`/`subtitle` 纯文本块渲染；`logos` 若有仍显示在底部）。
  - 新增可选 `embeds?: ComponentProps[]`（单元格内嵌组件数组，**白名单仅限 10 种图表类型**：`lineChart`、`barChart`、`areaChart`、`candlestickChart`、`treemapChart`、`pieChart`、`radarChart`、`gaugeChart`、`matrixChart`、`pictorialBarChart`；每项 `parentId` 必须为空/删除、不用 `richTextLayout`、不参与 `data-embed-id` 锚点占位，直接按 `embeds` 数组顺序在单元格富文本/文本下方纵向块级渲染）。
  - `embeds` 内组件 `id` 必须与全篇所有组件（含 `RichText.embeds`）**全局唯一**；白名单常量 `COMPARISON_CELL_EMBEDDABLE_TYPES` 在 `types/article.ts` 或 `richText.ts` 同级合适位置导出（导出常量数组 + `isComparisonCellEmbeddableType(type)` 辅助函数），与 `EMBEDDABLE_RICH_TEXT_TYPES` 相互独立（`EMBEDDABLE_RICH_TEXT_TYPES` 本身不变，不要把图表加进富文本嵌入白名单）。
- **单元格渲染与内嵌图表选中编辑（新建内部组件 `ComparisonCellBody.vue`）**：
  - `ComparisonCellBody.vue` 为普通展示/交互子组件（**不加入 `ComponentType`**），props：`cell: ComparisonCellData`、`selectedId?: string`、`readonly?: boolean`；emits：`select: [id: string]`。
  - 渲染规则：
    - `cell.richText?.trim()` 非空时渲染 `<div class="cb-cell-richtext" v-html="...">`（HTML 在进入组件前/导入时已经 `sanitizeRichTextHtml` 清洗；属性面板修改 `richText` 提交前也调用 `sanitizeRichTextHtml` 清洗——在 `PropertyPanel` setter 或 commit 时清洗即可保证落盘干净），内部 `<p>` margin 紧凑、`<ul>/<ol>` 正常缩进、`<a>` 可点击（在单元格点击链接时 `@click` 冒泡拦截避免触发选中拖拽，链接带 `target="_blank" rel="noopener noreferrer"`）；`richText` 为空时照旧渲染 `.cb-cell-title`（`cell.title`）与 `.cb-cell-subtitle`（`cell.subtitle`）；`logos` 按原逻辑渲染。
    - 下方 `v-if="cell.embeds?.length"` 渲染 `.cb-cell-embeds`（flex 纵向、gap 10px）：对每个 `embed`（过滤非图表白名单类型）渲染 `.cb-cell-embed-item`（非只读时点击 `@click.stop` `emit('select', embed.id)` 选中它，边框高亮条件 `selectedId === embed.id`，hover 显示细虚线提示可编辑属性；只读预览不显示选中框/交互提示）：
      - **直接渲染 `<ChartComponent :component="embed as ChartProps" :readonly="true" />`**（或用与 `ComponentRenderer` 一致的 `readonly` 策略——在单元格内嵌块统一给图表传 `:readonly="true"` 使图表渲染稳定不响应拖拽外壳，工具提示 ECharts tooltip 在 ChartComponent 内部 `.is-readonly` 下可正常使用），外层容器 `width: 100%`，给内嵌块明确高度或让 ChartComponent 按 `embed.height`（默认 240px）撑开（ChartComponent 根 `.chart-component` 是 `height: 100%`，因此 `.cb-cell-embed-item` 必须显式给高度如 `:style="{ height: Math.max(160, embed.height || 240) + 'px' }"`，确保图表不塌缩！）。
      - **不要**在单元格内套 `ComponentRenderer` 来渲染内嵌图表（避免其 `onDragStart`/`@mousedown.stop`、resize 手柄与 `parentId` 布局假设干扰表格网格）。
  - 接入 `ComparisonBoardComponent.vue` 与 `ComponentRenderer.vue`：
    - 把 `ComparisonBoardComponent.vue` 两处单元格内容模板——常规行 `.cb-cell`（L298-307）与窄屏堆叠 `.cb-cell-stacked`（L273-282）——统一替换为 `<ComparisonCellBody>`，保证 grid、`stack`、scroll 及所有 `columnHeaderPlacement` 模式下富文本与内嵌图表一致呈现。
    - `ComparisonBoardComponent` 新增可选 props `selectedId?: string`、`readonly?: boolean`（原已有 `readonly`）并透传给 `ComparisonCellBody`，新增 emit `select: [id: string]` 向上转发内嵌块的 `select`；`ComponentRenderer.vue` 在 `<ComparisonBoardComponent>` 标签（L780 附近）补传 `:selected-id="selectedId"` 并绑定 `@select="forwardSelect"`（`forwardSelect` 已存在则复用，没有则添加向编辑器 emit `'select'` 的小函数）。
    - `ComparisonBoardComponent` 根 ResizeObserver 已测总高并 `emit('autoHeight')`，内嵌图表增减或单元格富文本变化撑高时自动回写自适应高度（确认 `autoHeight` 在 cell 内容更新后及时触发）。
- **编辑器深查找/替换/删除与克隆重映射/查重（关键链路）**：
  - `ArticleEditor.vue` 的 `findComponentDeep`（L397）、`replaceComponentDeep`（L416）、`removeEmbedComponentDeep`（L433）扩展支持遍历 `ComparisonBoard`：对每个 `comparisonBoard.sections` → `rows` → `row.cells` 的 `Object.values(cells)` 中的 `cell.embeds` 数组执行同样递归查找/替换/移除。
  - 核实编辑器删除与选中流程：
    - `selectedComponent` computed 基于 `findComponentDeep` 查找 `selectedId`，扩展后点击单元格内嵌图表块 → `selectedId` 变为该图表 `id` → `PropertyPanel` 收到该图表组件并显示「图表属性」分组（此时 `PropertyPanel` 同时承担原对照板编辑的让位是既有单选行为；对照板 `PropertyPanel` 单元格列表另提供「移除内嵌图表」按钮作为明确入口）。
    - 检查 `handleDeleteComponent`（编辑器删除按钮/Del 键）：若组件在 `page.components` 顶层/后代按 `parentId` 删除逻辑找不到（不在 `page.components` 扁平数组中，因为它是嵌在 `cell.embeds` 里的纯 JSON 子对象），则调用扩展后的 `removeEmbedComponentDeep` 从 `cell.embeds` 中移除（并在方法内兼容非 RichText 分支不报错），压一步撤销。注意：因为 `ComparisonBoard` 在 `page.components` 中而 `cell.embeds` 不在，需确认 `handleDeleteComponent` 的分支判断（`RichText.embeds` 是怎么被识别走 `removeEmbedComponentDeep` 的，让 cell embeds 走相同分支）。
    - `cross-page` 移动/复制（`moveComponentSubtreeToPage`/`copyComponentSubtreeToPage`）：`cell.embeds` 随宿主 `ComparisonBoard` 对象一起移动，不需要改 `parentId`（本就没有 `parentId`）；编辑器跨页移动按钮的禁用条件「非根、非富文本内嵌」对选中的 cell embed 是否会误判为可跨页移动？检查选中非顶层组件的跨页移动按钮显示条件——若选中的是 cell embed（`parentId` 为空但在 `cell.embeds` 中），需避免它出现在「移动到页面」里（移动它必须走 `ComparisonBoard` 宿主整体移动）：在跨页移动候选判断里排除「非 `page.components` 直属/嵌套成员（即位于 RichText.embeds 或 cell.embeds 内）」的组件（原逻辑已排除 RichText embeds，把 cell embeds 一并排除即可）。
  - `articlePages.ts` 克隆 ID 重映射（AGENTS 规则 23）：
    - `collectComponentAndEmbedIds` 与 `remapSingleComponentTree`（或 `remapRichTextEmbedIds` 调用链，以实际源码函数名为准）扩展处理 `ComparisonBoard` 的 `cell.embeds`：为每个 cell embed 生成新 ID、登记进 `idMap` 并改写 `cell.embeds` 数组中对象的 `id`（并递归处理 embed 自身可能的子树——图表无 embeds，只需确保清掉 `parentId`）。由于 cell embeds 不在任何 HTML 中占位，无需改 `data-embed-id`，但必须保证 `clonePageWithNewIds`（复制页面）、`copyComponentSubtreeToPage`（复制对照板组件）后新副本中所有 cell embeds ID 与原文档其他组件不重复，且 `remapClonedComponents` 同时收集到它们以防止同一批克隆内部 ID 映射冲突。
  - `articleValidation.ts`：
    - 全局组件 ID 查重（收集 `page.components` 与 RichText `embeds` 所有组件 `id` 的集合处）：扩展收集所有 `ComparisonBoard` cell `embeds` 的组件 `id` 到同一集合查重，重复报阻断 error（路径精确到 `pages[i].components[j].sections[k].rows[m].cells[colId].embeds[n].id`）；同时 cell `embeds` 的组件规范化复用/调用现有组件规范化函数（清空 `parentId`、走图表 `CHART_KIND_BY_TYPE`/`series` 规范化——注意复用逻辑时若 `normalizeComponentTree(rawEmbed, true)` 第二参表示 `isEmbed` 且对 RichText embeds 有特殊白名单报错，需为 cell embeds 走参数化白名单校验或单独循环调 `normalizeComponentTree` 后检查图表类型白名单，给非图表项阻断 error「对照板单元格 embeds 仅支持图表组件」或按 RichText embeds 非白名单一致的错误级别处理，并在 spec 中定死：**非图表白名单项报阻断 error**）。
    - 新增/完善 `ComparisonBoard` 规范化分支：遍历 `sections[].rows[].cells` 各值（非对象补 `{ title: '' }`），`title`/`subtitle` 确保字符串，`richText` 若为字符串且非空则调用 `sanitizeRichTextHtml` 清洗并计入 `sanitizedRichTextCount`（自动生成清洗处数警告），空则删除该可选键；`embeds` 为数组时按上述规范化并保留，空数组可保留或删除均可（保持再导入幂等）。`row.cells` 的 key 与 `columns` 对应关系沿用原样（允许 `cells` 缺某列 key，组件 `getCell` 已兜底 `{ title: '' }`）。

- **`PropertyPanel.vue` 对照板属性（L1930-2083 函数与 L4471+ 模板区）**：
  - 保持原 `title`/`subtitle`/`logos` 输入不变（当该格 `richText` 非空时给提示「已启用富文本，优先显示富文本内容」）。
  - 每个单元格编辑块新增「单元格富文本（可选）」：
    - `el-input type="textarea" :rows="3"` 绑定编辑草稿文本（失焦/按钮提交或 `commit` 时经 `sanitizeRichTextHtml` 清洗后写 `cell.richText`；用本地 `ref` 暂存避免每次按键清洗打断光标——简单实现：`el-input` 用 `:model-value="cell.richText || ''"` + `@change`（失焦/回车变更）提交清洗后文本，既入撤销历史又不跳光标）；
    - 选区快捷按钮 4 个小按钮（「加粗」「斜体」「列表项」「清除标签」）：对 textarea 当前 selection 包裹/去除对应标签后更新并提交；下方提供一个可折叠/小字实时预览框（`v-html="sanitizeRichTextHtml(cell.richText).html"`，样式与单元格一致）方便手动编辑确认效果。
  - 每个单元格编辑块新增「内嵌图表」子区：图表类型下拉（10 种图表中文名 + type）+「添加内嵌图表」按钮（往 `cell.embeds` push 一个新 `createDefaultPropsForComponentType(type, `${type}_${uuidv4()}`)`，`height` 设为 240、`title` 默认空或列名，清空 `parentId`），已添加列表每项显示图表类型/标题与「移除」按钮（splice 该 index），并附提示「点击画布中对应内嵌图表可直接在右侧编辑其完整图表属性」。
- **AI 任务包与文档**：
  - `aiTaskPackage.ts`：L239 与 L294 `comparisonBoard` 字段模板由「2 到 4 列」改为「2 到 8 列（UI 上限 8，超过 4 列自动横向滚动防挤压）」，cell 结构说明加 `richText`（可选安全富文本 HTML，非空优先显示，支持 `p/strong/em/u/br/ul/ol/li/a/img` 等）与 `embeds`（可选单元格内嵌图表数组，仅允许 10 种图表组件完整对象，`id` 全篇唯一、`height` 建议 220–260、不设 `parentId`、不重复放进 `page.components`，渲染在该格文本下方），并强调 `row.cells` 仍是**以 `column.id` 为 key 的对象（Record）而非数组**（防止 AI 把 table 的数组习惯带过来）；`buildArticleJsonSchema()` 中 `embeds` 的 `description` 更新为同时说明 RichText.embeds（混排白名单 + `data-embed-id` 锚点）与 comparisonBoard 单元格 embeds（图表白名单、无锚点、直接在单元格内渲染），`columns` description 写 `2–8 列对照列`。
  - `AGENTS.md`（对照板模型 `columns[]` 2–4 列改为 2–8 列口径、ComparisonCellData 新字段、第 7 节规则 19/23 补 cell `richText`/`embeds` 及克隆 ID 重映射/全局查重约定、PropertyPanel 对照板说明）与 `.trae/documents/component-guide.md` 对照板章节同步。

#### Scenario: 6 列对照矩阵不被压缩且窄屏堆叠正常
- **WHEN** 用户在对照板添加 6 个「时代/方案」列并填写多行指标，在 PC 容器宽 900px 下查看
- **THEN** 属性面板可成功加到第 5、6 列（第 9 列按钮禁用）；画布按最小列宽展开并在内部横向滚动显示完整 6 列，每列文字不挤成单字竖排；在 370px 移动端默认 `stack` 模式下 6 列依次纵向堆叠为卡片且完整展示每格富文本与内嵌图表

#### Scenario: 单元格富文本与内嵌图表选中编辑、复制与再导入
- **WHEN** 用户在某单元格设置 `richText` 为带加粗和列表的 HTML，并通过单元格编辑区添加一个 `lineChart` 到 `cell.embeds`，然后在画布点击该内嵌图表并在右侧面板修改其系列数值，随后「复制当前页」并导出 JSON 再导入
- **THEN** 单元格按富文本渲染加粗/列表（XSS 标签与属性被清洗）并在下方显示该折线图；点击内嵌图表后右侧显示图表属性面板，修改系列数值实时反映到该单元格图表且可撤销；复制页面后新页所有内嵌图表拥有全新且不冲突的组件 ID（页面 ID 也唯一），导出的 v2 JSON 原样再导入 0 阻断错误

#### Scenario: 非图表嵌入或重复 ID 被导入校验拦截
- **WHEN** 导入 JSON 中对照板 `cell.embeds` 混入一个 `table` 类型组件，或某内嵌图表 `id` 与另一页 `RichText` 组件 `id` 重复
- **THEN** 导入校验报告带精确路径的阻断 error（非图表类型 / 组件 ID 重复），禁用「创建新文档/应用」保存按钮且不写入 localStorage

#### Scenario: 旧 2–4 列纯文本对照板无回归
- **WHEN** 打开内置预置或既有文档中未设置 `richText`、`embeds` 的 2–4 列对照板
- **THEN** 列宽按原 `weight fr` 分配、无额外横向滚动容器撑开，`title`/`subtitle`/`logos`、分区丝带、`highlightColumnId` 高亮与行级 `source` 显示与改造前完全一致
