# AGENTS.md — 下一代文档创作系统(NextDocCreator)
本文件供 AI 智能体在开发新功能前快速理解项目结构、职责边界与既有约定，避免重复探索与破坏性改动。
本项目的核心是开发一套文档创作系统，将互联网信息组件化，把信息分类、整理，让每一种信息都能适配到最佳的展示方式，提升用户阅读信息的友好度、好感度。
因此在创建文档/文章的实战中，遇到当前版本的组件提供的功能细节不满足要求(或者有bug)，请及时记录好待改进的清单，最后反馈给本项目开发团队。
最后请记得：为了高质量创作文档、文章，创作内容的整体思路按照官方媒体(专业机构)每次对重大事件的调查报告这种级别的叙事逻辑进行创作,请务必确保内容的真实性、准确性，完整性、闭环性，输出结果需要经得起核查，

---

## 1. 项目概述

将互联网信息组件化，开发一套前端文档创作系统(NextDocCreator)：用户通过拖拽组件完成文档/文章排版，文档以「组件化 JSON」格式保存，支持二次编辑与预览导出长图。
展示形式面向两类叙事：**编年体**（时间线驱动）与**纪传体**（人物/事件关系驱动）。
为了内容呈现美观、简洁、主线内容清晰，在内容创作时，建议参考以下策略：
1、轻量化呈现用户要求，文档/文章段落层次结构尽可能控制在3级以内呈现，最多不要超过4级。  
2、文档标题、副标题、卡片、人物档案等需要强调的内容，字体、字号、行间距等都要比正文内容大，以突出重点。
3、每个段落、文档块中的正文内容字体：微软雅黑、字号:16px,行间距：1.6 倍，对于辅助性的内容则可以自行调整字体大小、行间距等，以小于正文内容的字体大小进行辅助展示。
4、每种组件都是为了呈现特定形式的内容开发的，因此不同内容的展现，请选择最合适的组件进行承载。  
5、整篇文档/文章保持主线清晰，前后逻辑严谨、连贯，并不是每篇文档/文章都使用的组件越多越好，这样会导致信息不够聚焦，请收敛边界、轻量化创作、精品化创作。
6、文档/文章在创作时，如果用户没有特别要求，在保持内容不丢失核心信息前提下，压缩文字在全文的占比，优先使用更加具有引引力的图标、图形、数字卡片等更具有视觉吸引力的元素代替纯文本。
7、文档/文章的排版根据内容设计统一的主题色调，尽可能为每篇文章做最有个性的排版设计，避免与已有文档/文章的排版设计重复(尽可能少重复排版样式)，以提升用户的视觉体验。


- 当前版本：V1.0 三页骨架 + 第二阶段多页扩展（无登录，仍为 3 个路由页面：列表 / 编排器 / 预览；已扩展为 `schemaVersion: 2` 的 canonical `pages` 多页文档 + 本地审核工作流 `draft → pending_review → published` + 外部 Agent JSON 导入闭环）
- 组件规模：**51 种组件**（基础/内容组件 27 种 + 图表组件 13 种 + 关系图组件 11 种；旧文档曾写 46 = 26+10+10，漏计代码中已存在的 `chatDialog` 与 `mapRelationGraph`，本次新增 3 种图表时一并校正口径），支持显式 `parentId` 嵌套归属、容器 `flow` 流式 / `absolute` 绝对定位双布局、富文本内嵌组件混排与自适应高度
- 数据存储：仍为浏览器 `localStorage`（键：`next_event_show_articles`），读写统一经 `normalizeArticle` 归一化为 canonical v2（`pages` 为唯一组件数据源）
- 需求文档：[readme.md](readme.md)
- **组件功能介绍文档（51 种组件功能、目录、属性代码位置）**：[component-guide.md](.trae/documents/component-guide.md)
- 预置文章：`src/utils/storage.ts` `BUILTIN_PRESET_ARTICLES` 共 4 篇（首次加载按 `next_event_show_builtin_seeded_ids` 种子表自动注入、不重复注入已删除项）：`yuHaoDreameArticle.json`（flow v2 流式长文 + sectionHeading/toc/profileCard/sourceList + 金墨纸色主题）、`dreameJdArticle.json`（absolute 海报并回填 `parentId`）、`ascend950DtCompareArticle.json`（flow v2 对比长文）、`visibleWealthAiEraArticle.json`（flow v2 财富专题长文），四篇均 `status: "published"`、`schemaVersion: 2`
- 开发规格与任务记录：
  - `.trae/specs/next-event-show-v1/`（[spec.md](.trae/specs/next-event-show-v1/spec.md)、[tasks.md](.trae/specs/next-event-show-v1/tasks.md)、[checklist.md](.trae/specs/next-event-show-v1/checklist.md)）
  - `.trae/specs/add-relation-graph-components/`（[spec.md](.trae/specs/add-relation-graph-components/spec.md)、[tasks.md](.trae/specs/add-relation-graph-components/tasks.md)、[checklist.md](.trae/specs/add-relation-graph-components/checklist.md)）
  - `.trae/specs/build-multipage-and-ai-publishing/`（[spec.md](.trae/specs/build-multipage-and-ai-publishing/spec.md)、[tasks.md](.trae/specs/build-multipage-and-ai-publishing/tasks.md)、[checklist.md](.trae/specs/build-multipage-and-ai-publishing/checklist.md)：多页面编辑器、AI 创作审核闭环与 Word/PPT 双模式展示）
  - `.trae/documents/`（[table-component-plan.md](.trae/documents/table-component-plan.md)、[rich-text-component-plan.md](.trae/documents/rich-text-component-plan.md)、[nextdoccreator-component-dependency-plan.md](.trae/documents/nextdoccreator-component-dependency-plan.md)：轻量级组件与第三方依赖规划清单）

## 2. 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 / 语言 | Vue 3（`<script setup>`）+ TypeScript |
| UI 库 | Element Plus + `@element-plus/icons-vue` |
| 构建 | Vite 8 |
| 路由 | Vue Router 4（`createWebHistory`） |
| 关系图 | `@relation-graph/vue@3.1.2`（配套 `src/types/relationGraphLib.d.ts` 类型声明） |
| 图表 | `echarts@6`（按需引入核心模块 + 13 种图表：前 10 种 `ChartProps` 图表经 `ChartComponent` 异步加载；`quadrantBubbleChart` / `ganttChart` / `sankeyChart` 经独立外壳 + 共享 `EChartCanvas` 异步加载） |
| 代码高亮 | `highlight.js`（按需注册常用语言，`CodeBlockComponent` 异步加载） |
| 二维码 | `qrcode` |
| 长图导出 | `html2canvas` |
| 唯一 ID | `uuid`（v4） |
| HTML 安全清洗 | `dompurify`（AI / 外部 JSON 导入时清洗富文本 HTML） |

## 3. 常用命令

```bash
npm run dev                  # 启动开发服务器（http://localhost:5173）
npm run build                # 类型检查（vue-tsc -b）+ 生产构建
npm run preview              # 预览构建产物
npx vue-tsc -b --force       # 仅执行类型检查（改动后建议先跑）
```

## 4. 目录结构总览

```
next-event-show/                # 项目仓库目录（系统对外名称：下一代文档创作系统(NextDocCreator)）
├── index.html                  # 入口 HTML
├── package.json                # 依赖与脚本
├── vite.config.ts              # Vite 配置（仅 vue 插件）
├── tsconfig.json               # TS 工程引用入口
├── tsconfig.app.json           # src 编译配置（严格约束见第 7 节，含 relation-graph 类型映射）
├── tsconfig.node.json          # vite.config.ts 编译配置
├── readme.md                   # 需求文档（唯一需求来源）
├── AGENTS.md                   # 本文件
├── public/
│   ├── favicon.svg
│   ├── icons.svg
│   └── component-previews/     # 组件库大图标预览图（29 个 svg，与 COMPONENT_PREVIEW_MAP 对应）
├── src/
│   ├── main.ts                 # 应用入口：挂载 ElementPlus + Router，引入全局样式与 relation-graph 样式
│   ├── App.vue                 # 根组件（仅 <router-view />）
│   ├── style.css               # 全局样式（含 #app 布局）
│   ├── router/index.ts         # 路由表
│   ├── types/
│   │   ├── article.ts          # ★ 全部组件/文章类型定义 + 默认属性工厂
│   │   └── relationGraphLib.d.ts # ★ @relation-graph/vue 精简类型声明（tsconfig paths 指向此处）
│   ├── config/
│   │   └── componentPreviews.ts # 组件类型 → 预览图路径映射
│   ├── utils/
│   │   ├── storage.ts          # ★ localStorage CRUD
│   │   ├── localMedia.ts       # ★ 本地图片压缩转 DataURL、小视频读取、demo-img 本地素材库扫描
│   │   ├── layout.ts           # ★ 显式 parentId 父子判定、流式判定、标题收集、落点命中、自动高度扩展
│   │   ├── citations.ts        # ★ 引用编号/断链同步、引用宿主 CitationHost、滚动高亮跳转
│   │   ├── noteBadges.ts       # ★ 推断/未核实说明角标同步、NoteHost、normalizeNoteHtml/syncNoteDom
│   │   ├── anchors.ts          # ★ 全篇锚点地图 collectDocumentAnchorMap、折叠展开事件 dispatchAnchorExpand
│   │   ├── timeline.ts         # 时间线节点排序
│   │   ├── richText.ts         # ★ 富文本选区、内联样式、段落对齐、嵌入锚点工具
│   │   ├── relationGraph.ts    # ★ 关系图数据适配、树索引、示例数据工厂、树形布局
│   │   ├── relationLayouts.ts  # ★ 家族谱系图 / 人物分组档案图 / 思维导图 / 事件观点关系图专用布局算法
│   │   ├── articlePages.ts     # ★ 纸张预设尺寸、页面创建、跨页扁平列表、克隆 ID 重映射与页面预览尺寸
│   │   ├── articleValidation.ts # ★ normalizeArticle v2 归一化、导入严格校验、DOMPurify 清洗与入库构建
│   │   ├── articleContext.ts   # ★ 跨页共享注入 Key（全篇组件/页面列表/跨页导航器）与全篇标题收集
│   │   ├── articleWorkflow.ts  # ★ 本地审核状态元信息与 buildStatusTransition 纯函数状态流转
│   │   ├── aiTaskPackage.ts    # ★ AI 创作需求单类型、Agent 提示词、JSON Schema 与示例模板生成
│   │   ├── editorPagination.ts # ★ 全页保存规整、纸高分页拆分辅助与跨页组件移动/复制
│   │   ├── paperPagination.ts  # ★ 无 DOM 纯数据纸高估算与自动分页 paginatePagesByPaperHeight
│   │   ├── tableSpan.ts        # ★ 表格非破坏合并跨度矩阵、方向合并/取消/相邻同值合并与行列增删跨度修正
│   │   ├── articleCover.ts     # 列表封面主图候选提取与安全清洗、竖屏画幅与瀑布流分页/分栏纯函数
│   │   ├── chartCommon.ts      # 三种结构化图表共享工具（数字/布尔归一化、HTML 转义、危险 URL 清洗、调色板与可读文字色）
│   │   ├── quadrantBubbleOption.ts # 象限气泡图纯函数：双模式归一化、尺寸映射/图例、domain 与 ECharts option 构建
│   │   ├── ganttOption.ts      # 甘特图纯函数：日期解析（含当天语义）、双模式归一化、子行分配、依赖箭头几何与 option 构建
│   │   ├── sankeyOption.ts     # 桑基图纯函数：DAG 建模（去环/合并/过滤）、双模式归一化、中转流量差额与非阻断提示
│   │   └── fileDownload.ts     # 文本 / JSON 文件下载（提示词、Schema、示例模板、文章 JSON 备份）
│   ├── views/                  # ★ 3 个路由页面（承载多页文档与本地审核流）
│   │   ├── ArticleList.vue
│   │   ├── ArticleEditor.vue
│   │   └── ArticlePreview.vue
│   ├── components/
│   │   ├── bases/              # ★ 外壳渲染器 + 属性面板 + 基础业务组件
│   │   │   ├── ComponentRenderer.vue
│   │   │   ├── PropertyPanel.vue
│   │   │   ├── ContainerComponent.vue
│   │   │   ├── TextComponent.vue
│   │   │   ├── ImageComponent.vue
│   │   │   ├── VideoComponent.vue
│   │   │   ├── TimelineComponent.vue
│   │   │   ├── ConnectionLineComponent.vue
│   │   │   ├── QRCodeComponent.vue
│   │   │   ├── IconAggregationComponent.vue
│   │   │   ├── RichTextComponent.vue
│   │   │   ├── TableComponent.vue
│   │   │   ├── EventStreamComponent.vue      # 事件流/信息流聚合
│   │   │   ├── ComparisonBoardComponent.vue  # 对照板/对比表（2–8 列，单元格富文本与内嵌图表）
│   │   │   ├── ComparisonCellBody.vue        # 内部单元格渲染子组件（不进 ComponentType，不计入组件总数）
│   │   │   ├── SocialPostCardComponent.vue   # 社媒帖子卡片
│   │   │   ├── ProfileCardComponent.vue      # 主体档案卡（人物/机构/产品）
│   │   │   ├── SectionHeadingComponent.vue   # 章节标题（含锚点）
│   │   │   ├── TocComponent.vue              # 目录 / 阅读进度
│   │   │   ├── SourceListComponent.vue       # 信源/参考文献列表（紧凑聚合）
│   │   │   ├── NoteListComponent.vue         # 推断/未核实说明列表（全局 n 编号 + 正文定位 + 关联信源角标）
│   │   │   ├── StatGridComponent.vue         # 数字看板（P1 新增）
│   │   │   ├── QuoteCardComponent.vue        # 引文卡片（P1 新增，支持富文本嵌入混排）
│   │   │   ├── EChartCanvas.vue              # 新 3 种图表共享 ECharts 画布封装（Canvas + devicePixelRatio:2 + ResizeObserver）
│   │   │   ├── QuadrantBubbleChartComponent.vue # 象限气泡图外壳（独立 QuadrantBubbleChartProps）
│   │   │   ├── GanttChartComponent.vue       # 甘特/依赖泳道路线图外壳（独立 GanttChartProps，custom series 绘制依赖箭头）
│   │   │   ├── SankeyChartComponent.vue      # 桑基流向图外壳（独立 SankeyChartProps + 底部非阻断差额条）
│   │   │   ├── MediaUrlPicker.vue            # 图片/媒体 URL + 本地文件 + 素材库选择器
│   │   │   └── HelloWorld.vue  # ⚠ Vite 模板遗留，未被任何文件引用
│   │   ├── editor/             # 编辑器工作区子组件（非业务组件库）
│   │   │   ├── PageTabStrip.vue # 画布顶部贴边紧凑数字页签条（1..N + 新增 + 页面菜单）
│   │   │   ├── QuadrantBubbleChartFields.vue # 象限气泡受控字段子面板（emit patch）
│   │   │   ├── GanttChartFields.vue        # 甘特泳道/任务/依赖受控字段子面板（emit patch）
│   │   │   └── SankeyChartFields.vue       # 桑基节点/连线受控字段子面板（emit patch）
│   │   ├── preview/            # 预览工作台子组件（非业务组件库）
│   │   │   ├── PageSheet.vue   # 单页纸张框（页眉/页脚/页码 + readonly 页面渲染）
│   │   │   ├── PageThumbnail.vue # 全页惰性缩略图卡片（按纸张比例 scale 缩小）
│   │   │   └── OutlineTree.vue # 按页分组的 H2/H3 目录结构树
│   │   ├── dialogs/            # 业务对话框（非业务组件库）
│   │   │   ├── AiCreateImportDialog.vue # AI 创作需求单 / 任务包生成与 JSON 导入校验对话框
│   │   │   └── PageSettingsDialog.vue   # 页面纸张 / 方向 / 主题与页眉页脚设置对话框
│   │   └── relations/          # ★ 关系图类组件（唯一存放目录）
│   │       ├── RelationGraphCanvas.vue   # relation-graph 运行时封装
│   │       ├── RelationLayoutCanvas.vue  # 自定义布局画布（SVG 连线 + 节点视图）
│   │       ├── RelationNodeView.vue      # 关系图节点通用渲染（7 种形态）
│   │       ├── relationGraphOptions.ts   # relation-graph 连线配置转换工具
│   │       ├── PersonRelationGraph.vue
│   │       ├── PersonMultiRelation.vue
│   │       ├── OrgRelationGraph.vue
│   │       ├── HorizontalHierarchy.vue
│   │       ├── TreeRelation.vue
│   │       ├── HandDrawnRelationGraph.vue
│   │       ├── FamilyTree.vue
│   │       ├── ProfileGroupGraph.vue
│   │       ├── MindMap.vue
│   │       └── EventOpinionGraph.vue     # 事件观点关系图
│   ├── data/
│   │   └── presetArticles/     # ★ 内置预置文章 JSON（4 篇：yuHaoDreame/ascend950DtCompare/visibleWealthAiEra 为 flow v2；dreameJd 为 absolute 海报）
│   └── assets/
│       ├── demo-img/           # 本地演示图片素材库（MediaUrlPicker 通过 import.meta.glob 自动收集）
│       ├── demo-imgs/          # 开发阶段验证样品效果素材目录
│       └── ...                 # 其余为 Vite 模板遗留图片（未被引用）
├── 事件展示形式/               # 效果参考图（关系图 / 时间线），非代码
├── 文章内容编排器页面参考效果图/ # 编排器页面参考图，非代码
└── .trae/                      # 规格、任务、验收清单、组件方案文档
```

## 5. 各目录职责与核心文件

### 5.1 `src/types/` — 类型与默认值（唯一数据契约）

**[article.ts](src/types/article.ts)**：全项目唯一的数据结构定义处，改动组件属性必须先改这里。

| 导出项 | 说明 |
| --- | --- |
| `ComponentType` | 组件类型「常量对象 + 同名联合类型」（**禁止 `enum`**，见第 7 节）。共 51 个值：基础与内容组件 27 个（`container` / `text` / `richText` / `chatDialog` / `table` / `image` / `video` / `timeline` / `connectionLine` / `qrcode` / `iconAggregation` / `eventStream` / `comparisonBoard` / `socialPostCard` / `profileCard` / `sectionHeading` / `toc` / `sourceList` / `noteList` / `statGrid` / `quoteCard` / `codeBlock` / `callout` / `accordion` / `imageGallery` / `audio` / `cover`）+ 图表组件 13 个（`lineChart`/`barChart`/`areaChart`/`candlestickChart`/`treemapChart`/`pieChart`/`radarChart`/`gaugeChart`/`matrixChart`/`pictorialBarChart` + `quadrantBubbleChart`/`ganttChart`/`sankeyChart`）+ 关系图组件 11 个（`personRelationGraph`…`eventOpinionGraph` 10 种 + `mapRelationGraph`，完整取值以 `src/types/article.ts` 为准） |
| `BoxSpacing` | 四方向数值（margin / padding 共用） |
| `RichTextEmbedLayout` | 富文本内嵌入组件的混排配置：`wrapMode`(avoid/around)、`floatSide`(left/right)、`blockAlign`(left/center/right) |
| `BaseComponentProps` | 所有组件共有属性：`id`、`type`、`name`、`x`、`y`、`width`、`height`（0 表示自适应）、`zIndex`、`margin`、`padding`、`borderColor`、`borderWidth`、`borderStyle`、`backgroundColor`、`content`、`richTextLayout?`（仅作为富文本嵌入组件时存在）、`boxBorderRadius?`（外壳圆角 px）、`boxShadow?`（外壳阴影）、`parentId?`（显式父容器 ID）、`flowPlacement?`（flow / absolute，流内父容器下默认 flow）、`flowFullBleed?`（通栏抵消容器左右内边距）、`flowSticky?` / `flowStickyTop?`（吸顶定位） |
| `ContainerBackgroundImageMode` | 容器背景图缩放模式：`normal` / `tile` / `stretch` / `cover` / `contain` |
| `ContainerProps` | 页面容器：`terminal`、`pcRatio`、`minWidth`、`minHeight`、`autoHeight?`、`backgroundImage?`、`backgroundImageMode?`、`layoutMode`（`'flow' | 'absolute'`，默认 `'flow'`）、`flowDirection?`（vertical/horizontal）、`flowGap?`（默认 24）、`flowStackOnNarrow?`（横向流内容宽 <640px 自动纵向堆叠）、`theme?`（`ContainerThemeTokens`：ink/paper/accent/muted/line/success/warning/danger，渲染为 `--article-*` CSS 变量） |
| `ContainerThemeTokens` / `DEFAULT_CONTAINER_THEME` | 主题令牌接口与默认值：`ink` / `paper` / `accent` / `muted` / `line` / `success` / `warning` / `danger` 8 个颜色字段 |
| `ProfileFieldItem` / `ProfileCardProps` | 主体档案卡：`avatar`（空则显示 name 首字大写占位）、`name`、`latinName?`、`title`、`subtitle?`、`fields`（`{ id, label, value, icon? }[]`）、`tags?`、`accentColor`（留空跟随 `--article-accent`）、`theme`（`'light' | 'dark' | 'paper'`）、`layout`（`'horizontal' | 'vertical' | 'compact'`，窄屏横向自动转纵向）、`sourceNote?`、`fieldColumns?`（`'auto' | 2 | 3`）、`autoHeight?` |
| `SectionHeadingProps` | 章节标题：`index?`（序号徽标）、`title`、`englishLabel?`、`intro?`（导语）、`level`（2/3，对应 h2/h3）、`anchorId`（渲染为容器 `id`）、`divider?`（强调色分隔线，默认 true）、`accentColor?`、`autoHeight?` |
| `TocProps` | 目录：`title?`、`maxLevel?`（2 仅 H2 / 3 含 H3，默认 3）、`includeRichTextHeadings?`（默认 true，收录 RichText 内 h2/h3 与带 `data-toc-level="2|3"` 的加粗小标题，按真实流序与 SectionHeading 交错；false 只收 SectionHeading）、`showProgress?`（阅读进度条）、`sticky?`（卡片吸顶）、`accentColor?`、`autoHeight?` |
| `AccordionGroup` / `AccordionItem` / `AccordionProps` | 折叠面板三级锚点与分组：`AccordionGroup { id(accgroup_UUID), title, anchorId? }`；`AccordionProps` 增加 `groups?`（非空按组序渲染非空组头 `.acc-group-header`，空/缺省保持旧单层 DOM）、`anchorId?`（只在 `.acc-root` 渲染一次）；`AccordionItem` 增加 `groupId?`（空/失效排末尾未分组不加头）、`anchorId?`（渲染在 `.acc-item`）、`relatedAnchors?`（条目下方互链 chips `.acc-related-links.export-hide`，点击跨页跳转并先展开目标折叠项）；跳转派发 `nextdoc:expand-anchor` 事件，统一锚点地图在 `src/utils/anchors.ts` |
| `SourceType` / `VerificationStatus` / `SourceItem` / `SourceListProps` | 信源列表：类型 `'media' | 'official' | 'registry' | 'financial' | 'other'`，可信度 `'confirmed' | 'reported' | 'disputed' | 'unverified'`；条目 `id/title/publisher/date?/url?/type/verificationStatus/note?`；组件配置 `title?`、`items`、`showType?`、`showPublisher?`、`showVerificationStatus?`、`showNumber?`（默认 true）、标题图标 `titleIcon?/titleIconWidth?/titleIconHeight?/titleIconBorderRadius?`（默认 20×20、圆角 0%）、列表项图标 `listIcon?/listIconWidth?/listIconHeight?/listIconBorderRadius?`（默认 16×16、圆角 0%，显示在每条信源前）、标题样式 `titleFontFamily?/titleFontSize?/titleColor?`（默认字号 14，颜色留空跟随 `--article-ink`）、列表样式 `listFontFamily?/listFontSize?/listColor?`（默认字号 13，颜色作用于条目文字含链接）、`accentColor?`（兼容旧数据，仅用于定位按钮等）、`autoHeight?` |
| `NoteItem` / `NoteListProps` | 推断/未核实说明列表：`NoteItem { id: string(note_UUID，全篇唯一); kind: 'inference' \| 'unverified'; label?: string; content: string; sourceId?: string }`；组件配置 `title?`（默认「推断与未核实说明」）、`items: NoteItem[]`、`showSource?`（默认 true，显示关联信源小角标）、`showBodyLocate?`（默认 true，「正文定位」按钮带 `.export-hide`）、`accentColor?`、`autoHeight?`；已加入 `AUTO_HEIGHT_COMPONENT_TYPES`、不入 `EMBEDDABLE_RICH_TEXT_TYPES`；正文角标为 `<sup class="rich-text-note" data-note-id="..." contenteditable="false">`（不用 `rich-text-cite` 类） |
| `TextProps` | 文本：`fontFamily`、`fontSize`、`color`、`backgroundColor`、`bold`、`lineHeight`、`textAlign`、`fontWeight?`、`letterSpacing?`（换行符按 pre-line 渲染） |
| `ImageProps` | 图片：`src`、`borderRadius`（**百分比 0-100**，50 即圆形）、`objectFit`；P2-1 新增 `caption?` 图注、`credit?` 版权、`sourceUrl?` 来源链接、`captionAlign?`('left'|'center'|'right'，默认 center)（三者任一非空才渲染底部 `.image-caption-bar`，纯图时占满原盒） |
| `VideoProps` | 视频：`videoUrl`、`coverImage`、`autoplay`、`controls` |
| `TimelineNode` / `TimelineProps` | 时间线节点（`id`/`time`/`title`/`description`/`imageUrl` 标题 logo/`imageWidth?`/`imageHeight?`/`imageBorderRadius?` 百分比/`position?` 节点位置：垂直 left/right（默认 right）、水平 top/bottom（默认 bottom）/`contentAlign?` 内容对齐 left/center/right（默认 left）/`badge?` 节点徽标/`badgeColor?`/`timeColor?`/`titleColor?`/`descriptionColor?`/`mediaUrl?` 节点配图/`mediaWidth?`/`mediaHeight?`/`mediaPosition?` top/bottom/left/right/`mediaBorderRadius?`）与组件配置（`nodes`、`nodeShape`：circle/hollowCircle/clock/raindrop/diamond/square/arrow、`nodeColor`、`nodeSize`、`nodeGap`、`lineColor`、`lineWidth`、`sortOrder?` asc/desc、`orientation?` vertical/horizontal、`alternate?` 左右/上下交替、`cardMode?` plain/card、`cardBackgroundColor?`/`cardBorderColor?`/`cardBorderRadius?`/`cardPadding?`/`cardBorderWidth?`/`cardVariant?`/`cardTextColor?`、`autoHeight?`（支持自适应高度并加入自动高度列表）、`timePosition?`(axis-below/beside-dot/content-top/opposite-side)、`lineStyle?`(solid/dashed)、`continuousLine?`、`showConnectorTick?`/`connectorTickLength?`、`headerTitle?`/`headerSubtitle?`/`showSortToggle?`、`titleFontSize?`/`titleFontWeight?`/`descFontSize?`）及 P1-4 新增 `showStatusLabel?`（默认 true）、`expandable?`（默认 true）；节点另有 `sortTime?`、节点级卡片/圆点色覆盖及 P1-4 新增 `sourceId?`（关联信源 ID，标题旁显示 `[n]`/`[!]` 来源角标，复用根捕获点击跳转）、`status?: 'confirmed' | 'rumor' | 'unverified'`（非 confirmed 显示虚线边框与状态标签）、`detail?`（折叠详情，DOM 常驻供导出展开）；预设工具在 `src/utils/timeline.ts` 的 `applyTimelineScenePreset`；多轨增强新增 `TimelineTrack { id: string(track_UUID); name: string; color?: string }`、`TimelineProps.tracks?: TimelineTrack[]`（默认 `[]`，≥2 条启用多轨，0/1 条 100% 保持原单轨 DOM/行为）与 `TimelineNode.trackId?`（空/无效归首轨不丢节点），工具 `normalizeTimelineTracks` / `groupTimelineNodesByTrack` 在 `timeline.ts`；内部泳道子组件 `TimelineLane.vue`（不进 `ComponentType`、不计组件总数，`laneMode=true` 强制垂直左轴右卡、忽略 alternate/position 交错、轴线圆点默认取轨道色而节点 `nodeColor` 优先），外层 `TimelineComponent` 保留唯一头部与共享 `localSortOrder` 切换、按实测 `contentWidth >= 640` 且非 horizontal 用 grid 并列否则纵向堆叠各泳道，ResizeObserver 回写整体 `autoHeight` |
| `ConnectionLineProps` | 连接线（SVG 实现，线粗与盒宽解耦）：`color`、`lineWidth?`（线粗；未设置时旧数据 `width<=12` 兼容为线粗）、`lineShape?`(straight/elbow/bracket/curve)、`lineDashed?`、`label?`/`labelColor?`/`labelBgColor?`/`labelRotate?`、`startArrow`、`endArrow`、`arrowStyle`(solid/hollow/triangle/dot)、`direction`(horizontal/vertical) |
| `QRCodeProps` | 二维码：`url`、`size`、`color`、`bgColor`、`borderRadius?`（百分比 0-100）；P2-3 新增 `caption?`（底部说明）、`logo?`（中心 Logo URL，叠加于二维码中央白底圆角框，失败隐藏）、`downloadable?`（是否显示「下载二维码」按钮，默认 false，按钮带 `.export-hide` 不导出） |
| `IconBadgePosition` / `IconItem` / `IconAggregationProps` | 角标位置 `top-right` / `top-left` / `bottom-right` / `bottom-left` / `bottom`；图标项（`id`/`src`/`link`/`name`/`bgColor`/`textColor`/`badge?`/`badgeColor?`/`badgePosition?`/`hoverText?`）与聚合配置（`icons`（工厂默认 `[]`）、`overlapRatio`、`iconSize`）；P2-2 新增 `shape?`('circle'|'rounded'|'rect'，默认 circle)、`showLabel?`（名称常显，默认 false；开启时改非重叠流式排布并把 `height`/`autoHeight` 置 0 自适应高度）、`labelPosition?`('bottom'|'right'，默认 bottom)、`autoHeight?` |
| `RichTextProps` | 富文本：`content`（HTML 字符串）、`embeds`（嵌入的非文本组件数组，每项带 `richTextLayout`）、`autoHeight?` |
| `TableCell` / `TableColumn` / `TableRow` / `TableProps` | 表格（P1-3 增强）：单元格（`id`/`title`/`subtitle`/`iconUrl`/`titleColor`/`subtitleColor` + `note?` 备注/`source?` 来源/`sourceUrl?` 来源链接 + `rowspan?`/`colspan?` 非破坏合并正整数跨度，默认 1，被覆盖格原文字保留在 `cells` 原索引位置不删除、取消合并即恢复；跨度计算/方向合并/相邻同值合并/行列增删修正纯函数统一在 `src/utils/tableSpan.ts`），列（`id`/`title` + `width?` 列宽权重/`align?`(left/center/right)/`type?`(text/number)/`decimals?` 小数位/`thousandSeparator?` 千分位），行（`id`/`cells`）；组件配置含 `columns`/`rows`/`headerHeight`/`bodyRowHeight`/`headerBgColor`/`headerTextColor`/`textColor`/`subtitleColor`/`autoHeight?` + `zebra?` 斑马纹/`density?`(compact/normal/loose)/`maxBodyHeight?` 表体最大高（默认 0）/`stickyHeader?` 表头吸顶（仅 `maxBodyHeight>0` 生效）/`showCellNote?`/`showCellSource?` |
| `TableSelection` | 编辑器内表格选中态（不随文章保存）：`{ kind:'header', columnIndex }` 或 `{ kind:'cell', rowIndex, columnIndex }` |
| `EventStreamCategory` / `EventStreamItem` / `EventStreamProps` | 事件流（P1-5 增强）：分类（`id`/`name`）、条目（原字段 + `detail?` 折叠详情/`sourceUrl?` 来源可点链接/`anchorId?` 条目锚点 ID）；组件配置（原配置与 `accentColor?` Tab 强调色 + `expandable?` 允许详情展开（默认 true）/`syncCategoryQuery?` 分类状态同步 URL query `?es_<id>=<categoryId>`（默认 true，预览挂载恢复）） |
| `ComparisonColumn` / `ComparisonCellData` / `ComparisonRow` / `ComparisonSection` / `ComparisonBoardProps` / `MAX_COMPARISON_COLUMNS` / `COMPARISON_CELL_EMBEDDABLE_TYPES` | 对照板（`columns[]` 键控模型，禁止再用 `leftTitle`/`rightTitle` 旧字段）：编辑器 2–8 列（`MAX_COMPARISON_COLUMNS = 8`，最少 2 列保护；导入 >8 列不截断不报错），`columnMinWidth?: number`（单列最小宽 px，0 自动默认 150，最大 400）；`needsHorizontalScroll = !isStacked && (columns.length > 4 \|\| columnMinWidth > 0 \|\| mobileLayout === 'scroll')`，需要横滚时 `.cb-body-scroll` 内部 `overflow-x:auto` 且 `scrollInnerStyle.minWidth` 取各列 `max(minColPx, min(400, weight*90))` 之和；≤4 列未设 `columnMinWidth` 保持原样，`isStacked` 窄屏纵向堆叠优先。`columns: ComparisonColumn[]`（`id/title/date?/width?/color/bgColor/textColor`）；行 `ComparisonRow`（`id`、`cells: Record<columnId, ComparisonCellData>`（非数组！）、`source?`、`highlightColumnId?`）；`ComparisonCellData` 在原 `title/subtitle?/logos?` 上新增 `richText?: string`（经 `sanitizeRichTextHtml` 清洗，trim 非空时优先于 title/subtitle 渲染，logos 仍显示，链接由 `ComparisonCellBody` 规范 target/rel，点击/鼠标按下阻止冒泡）与 `embeds?: ComponentProps[]`（**仅 `COMPARISON_CELL_EMBEDDABLE_TYPES` 10 种图表类型**，独立于 `EMBEDDABLE_RICH_TEXT_TYPES`；`parentId` 清空、不用 `data-embed-id` 锚点、ID 全篇唯一、不重复放进 `page.components`，按数组顺序在文本下方用 `.cb-cell-embed-item` 显式高度 `max(160, embed.height \|\| 240)px` 直接渲染 `<ChartComponent :readonly="true">`，不套 `ComponentRenderer` 拖拽外壳，非 readonly 点击 emit `select(embed.id)` 并显示选中描边）；常规 `.cb-cell` 与窄屏 `.cb-cell-stacked` 统一使用内部子组件 `ComparisonCellBody.vue`（不进 `ComponentType`），`ComparisonBoardComponent` 新增 `selectedId?` 与 `emit select` 透传给 `ComponentRenderer` 的 `forwardSelect`；组件配置含 `title`/`subtitle`/`columns`/`sections`/`columnMinWidth?`/`accentColor?`/`mobileLayout?`/`footerName?`/`footerNote?`/`autoHeight?`/`columnHeaderPlacement?`/`titleColor?`/`rowBorderRadius?` |
| `StatItem` / `StatGridProps` | 数字看板（P1 新增）：条目 `id/value`(数字或数字字符串可格式化，非数字原样)`/unit?`（与数字基线对齐）`/prefix?`（如 ¥）`/label/note?/trend?/trendDirection?`(up 绿 `--article-success`/down 红 `--article-danger`/flat 灰)`/trendMode?`(`manual` 默认 | `auto` 按基期自动算同比)`/compareValue?`(基期数值，支持带逗号字符串，为 0/无效回退 manual)`/trendDecimals?`(0–4 默认 1)`/color?`；纯函数 `resolveStatTrend(item)` 在 `src/utils/statGrid.ts`；组件配置 `title?`、`items`、`columns?: number | 'auto'`（auto 按实测宽 4/3/2/1 响应）、`variant?: 'plain'|'card'|'dark'`、`numberFont?: 'sans'|'serif'|'mono'`、`decimals?: number | null`、`thousandSeparator?: boolean`、`accentColor?`、`align?: 'left'|'center'|'right'`、`autoHeight?` |
| `QuoteCardProps` | 引文卡片（P1 新增，已入富文本白名单）：`quote`（超长自动降字号）、`author?`、`role?`、`source?`、`sourceUrl?`（有值时来源可点击新窗口打开）、`avatar?`（空回退首字占位）、`theme: 'dark'|'light'|'paper'`、`size: 'sm'|'md'|'lg'`、`accentColor?`、`showAuthor?`、`showSource?`、`showQuoteMark?`、`autoHeight?` |
| `CHART_PROPS_COMPONENT_TYPES` / `CHART_COMPONENT_TYPES` | `CHART_PROPS_COMPONENT_TYPES` 为前 10 种 `ChartProps` 图表列表（`ComponentRenderer` 与 `PropertyPanel` 的旧 `图表属性`/`ChartComponent` 分支、`articleValidation.CHART_KIND_BY_TYPE` 与对照板 `COMPARISON_CELL_EMBEDDABLE_TYPES` 均只看这 10 种，或各自独立白名单）；`CHART_COMPONENT_TYPES` = 前 10 种 + `QuadrantBubbleChart`/`GanttChart`/`SankeyChart` 共 13 种（用于编辑器图表库统计/纸高兜底等全图表集合场景）。**切勿用 13 项列表去判断旧 `ChartProps` 表单或嵌入白名单** |
| `ChartProps` / `ChartSeries` | 前 10 种 `ChartProps` 图表公共属性：`chartType`、`title?`、`subtitle?`（副标题/口径时间说明）、`sourceNote?`（数据来源/脚注纯文本，支持换行，底部 `.chart-footer` 独立展示）、`sourceUrl?`（可选原文链接，底部「原文链接 ↗」，危险协议导入清除）、`yAxisType?`(`'value'|'log'` 默认 value，横向柱状作用于数值横轴)、`dualYAxis?`（仅纵向 line/bar/area 生效，横向回退单轴）、`secondaryYAxisType?`、`secondaryUnit?`（右轴单位）、`categories`、`yCategories`、`series`（`id/name/data/yAxisIndex?` 0 左轴 1 右轴，dualYAxis 与 stacked 同开按轴分组 stack），`ohlc`、`unit?`、`showLegend?`、`showLabel?`、`showGrid?`、`showTooltip?`、`smooth?`、`horizontal?`、`stacked?`、`donut?`、`gaugeMin?/gaugeMax?`、`pictorialSymbol?/pictorialSymbolSize?`、`treemapShowBreadcrumb?`、`colorPalette?`、`accentColor?` |
| `SocialPostMetrics` / `SocialPostCardProps` | 社媒帖子卡片：互动数据（`reposts`/`comments`/`likes`/`views`）；组件配置（`platformLabel`/`theme` light\|dark/`accentColor`/`authorName`/`authorHandle`/`authorAvatar`/`verified`/`publishedAt`/`sourceLabel`/`content`（复用基础属性）/`images`/`videoCover`/`metrics`/`showMetrics`/`footerNote`/`autoHeight?`/`variant?: 'post'|'quote'`）；P2-4 `variant` 默认 `'post'`，设为 `'quote'` 引文变体时隐藏平台角标、媒体图片/视频封面与互动数据行，正文加粗强调并带主题色左竖条，只突出金句正文与作者署名 |
| `RelationNodeShape` | 关系图节点形态：`auto` / `circle` / `photoRect` / `textCircle` / `rect` / `card` / `pill` / `plain` |
| `RelationLineShape` / `RelationLineKind` | 连线形状 `straight` / `curve` / `orthogonal`；连线业务类型 `default` / `parent` / `spouse` |
| `RelationGraphNode` | 关系图节点：`id`、`text`、`color`、`borderColor`、`icon`、`description`、`subtitle?`、`tags?`、`badge?`、`badgeColor?`、`fontColor?`、`shape?`、`level`、`groupId`、`width?`、`height?`、`x?`、`y?`、`fixed?`、`data?` |
| `RelationGraphLine` | 关系图连线：`id`、`from`、`to`、`text`、`color`、`fontColor`、`width?`、`dashed?`、`startArrow?`、`endArrow?`、`shape?`、`kind?`、`data?` |
| `RelationGraphGroup` | 关系图分组：`id`、`title`、`rootNodeId`、`color` |
| `RelationGraphBaseProps` | 关系图公共配置：`defaultNodeShape?`、`lineStartArrow?`、`lineEndArrow?`、`lineDashed?`、`layoutMode?`(auto/fixed)、`fitToBox?`，以及 P1-8 新增 `showControls?`（编辑态默认显示缩放控件，只读态默认隐藏，显式 true 才显示）、`maxFitScale?`（自适应缩放上限倍数，默认 1 只缩不放，调大可放大提升可读性）、`clickZoom?`（只读态右上角「⛶ 大图」弹窗按钮，默认 true） |
| `PersonRelationGraphProps` / `PersonMultiRelationProps` | 人物关系图（`lineShape`/`junctionPoint`/`labelOnPath`/`multiLineDistance`/`lineColor`/`lineFontColor`/`lineWidth`）；人物多重关系（`lineShape`/`labelOnPath`/`multiLineDistance`/`horizontalGap`/`verticalGap`/连线样式） |
| `OrgRelationGraphProps` | 企业组织关系：`expandLevel`、`showMiniView`、`lineShape`、`levelColors`、`cardWidth`、`horizontalGap`、`verticalGap` 等 |
| `HorizontalHierarchyProps` | 水平层次关系：`lineOffset`、`lineRadius`、`horizontalGap`、`verticalGap`、`nodeWidth`、`nodeHeight`、`showFolderIcon` 等 |
| `TreeRelationProps` | 树形关系：`groups`、`groupGap`、`horizontalGap`、`verticalGap`、`nodeWidth`、`nodeHeight`、`lineRadius` 等 |
| `HandDrawnRelationGraphProps` | 手绘风格关系图：`enableHandDrawn`、`borderStyle`(rough/pencil/thick)、`texture`(paper/diagonal/grid/dots)、`labelOnPath`、`nodeWidth`、`nodeHeight`、`levelGap` 等 |
| `FamilyTreeProps` | 家族谱系图：`nodeWidth`、`nodeHeight`、`horizontalGap`、`verticalGap`、`spouseGap`、`showLineLabels` 等 |
| `ProfileGroupGraphProps` | 人物分组档案图：`groups`、`nodeWidth`、`nodeHeight`、`groupGap`、`verticalGap` 等 |
| `MindMapProps` | 思维导图：`rootId`、`direction`(both/right/left)、`nodeWidth`、`nodeHeight`、`levelGap`、`branchGap`、`showSectionFrame` 等 |
| `EventOpinionGraphProps` | 事件观点关系图（继承 `RelationGraphBaseProps`）：`nodes`、`lines`、`rootId` 中心事件节点、`nodeWidth`/`nodeHeight` 观点卡片默认尺寸、`centerWidth`/`centerHeight` 中心卡片默认尺寸、`radiusGap` 列间距、`lineColor`、`lineFontColor`、`lineWidth` |
| `QuadrantPoint` / `QuadrantLabels` / `QuadrantBubbleChartProps` | 象限气泡 / 连续散点图（独立 Props，不走 `ChartProps`）：`points: QuadrantPoint[]`（`{ id:point_UUID（组件内唯一）, name, x, y, size?, group?, color?, note? }`）、`xName/yName/sizeName`、`xMin/xMax/yMin/yMax`（`number|null`，null 自动推算）、`thresholdX/thresholdY`（默认 5）、`quadrantLabels`（`topLeft/topRight/bottomLeft/bottomRight`）、`showQuadrantLabels/showLabel/showLegend/sizeLegend`、`title/subtitle/sourceNote/sourceUrl/accentColor`；固定高度默认 400（不入 `AUTO_HEIGHT_COMPONENT_TYPES`，height 严禁 0），点标签 `labelLayout:{moveOverlap:'shiftY',hideOverlap:true}`，HTML tooltip 全字段转义，canvas 文字不传 CSS `var()`；工厂 `createDefaultQuadrantBubbleChartProps` |
| `GanttLane` / `GanttTask` / `GanttChartProps` | 甘特 / 依赖泳道路线图（独立 Props）：`lanes: GanttLane[]`（`{ id:lane_UUID, name, color? }`，至少 1 条）、`tasks: GanttTask[]`（`{ id:task_UUID, laneId, name, startTime, endTime, owner?, progress?(0-100), dependencies?:string[]（前置任务 task.id）, color? }`）、`startTime?/endTime?`（视图窗口字符串，空自动推算）、`showProgress/showOwner/showDependencies`、`title/subtitle/sourceNote/sourceUrl/accentColor`；日期为真实字符串 `YYYY-MM-DD`（兼容 ISO datetime，校验真实日历日，拒绝 `2026-02-30`），纯日期 `endTime` **含当天**（次日 0 点 UTC 排他边界）；同泳道重叠任务贪心分子行；依赖箭头用 custom series `gantt-deps` 绘制在柱条下层、随画布常驻，**html2canvas 长图导出同样包含**；负间隔/跨行反向依赖画虚线警示箭头；固定高度默认 460；工厂 `createDefaultGanttChartProps` |
| `SankeyNode` / `SankeyLink` / `SankeyChartProps` | 桑基 / 价值流资金流宽度图（独立 Props）：`nodes: SankeyNode[]`（`{ id:node_UUID（组件内唯一）, name, color? }`）、`links: SankeyLink[]`（`{ source, target, value, label? }`，**无 id**，`source/target` 指向 `nodes[].id`，`value>0` 有限数，同一 `(source,target)` 合并求和，拓扑保持 DAG 去环）、`unit?`、`nodeWidth`（8–40，默认 18）、`nodePadding`（4–40，默认 12，**映射 ECharts `nodeGap`**）、`showBalanceHint`（底部 `.skc-balance` 常驻 DOM 显示中转节点 `inCount>0 && outCount>0` 的流入−流出差额：损耗/未分配与外部补充，纯源头/终点不计，**非阻断**）；固定高度默认 400；工厂 `createDefaultSankeyChartProps` |
| `RelationGraphComponentProps` | 11 种关系图组件属性的联合类型（含 `MapRelationGraphProps`） |
| `RELATION_GRAPH_TYPES` | 关系图组件类型列表（共 11 项；前 10 种共用「关系图属性」节点/连线表单，`mapRelationGraph` 走独立「地图属性」分组） |
| `ComponentProps` | 51 种组件属性的联合类型 |
| `Article` | canonical v2 文章：`id`、`title`、`creator`、`createdAt`、`updatedAt`（ISO 字符串）、`schemaVersion: 2`（`CURRENT_ARTICLE_SCHEMA_VERSION = 2`）、`pages: ArticlePage[]`（唯一组件数据源）、`status: ArticleStatus`（缺省迁移为 `'draft'`）、`reviewComment: string`（默认 `''`）、`submittedAt?` / `reviewedAt?` / `publishedAt?`、`origin?: 'manual' \| 'ai'`、`pageChrome?: ArticlePageChrome`。旧顶层 `components?` / `containerConfig?` **仅作旧数据/导入兼容输入，新保存不双写**（`normalizeArticle` 会剥离不输出）；`normalizeArticle` 自动把无合法 `pages` 的旧单页 `components` 包装为 1 页并推断纸张预设（深拷贝返回，不修改模块级预置 JSON 原对象；`schemaVersion` 高于 2 时抛错），`saveArticle` 统一经 `normalizeArticle` 写 canonical v2 |
| `ArticlePage` | 单页结构：`id`（`page_UUID`）、`title`（页标题；留空时目录回退本页首个章节标题，仍无则「未命名页面」）、`paperPreset: PagePaperPreset`、`orientation: PageOrientation`、`containerConfig: ContainerProps`（同步为该页顶层根容器深拷贝）、`components: ComponentProps[]`（本页扁平存放的全部组件，含根容器与页内 `parentId` 后代） |
| `PagePaperPreset`（常量对象 + 联合类型） | 纸张预设 key 与精确像素尺寸：`a4` = 794×1123、`letter` = 816×1056、`slide16x9` = 1280×720、`slide4x3` = 1024×768、`mobile` = 370×844（`terminal='mobile'`）、`custom` = 自定义宽高 clamp（宽 320–2000 px、最小高 300–3000 px，默认 1000×700）。尺寸表 `PAGE_PAPER_PRESETS` 与 `resolvePaperDimensions` 在 `src/utils/articlePages.ts`；预设根容器默认 `layoutMode:'flow'`（`flowGap` 20–24，Word 预设左右/上下 padding 56px），仍可切 `absolute` |
| `PageOrientation` | 页面方向 `'portrait' \| 'landscape'`：仅 `a4` / `letter` 在 `landscape` 时交换宽高（A4 横向 1123×794、Letter 横向 1056×816），其余预设固定尺寸不受方向影响 |
| `ArticleStatus`（常量对象 + 联合类型） | 本地审核发布状态：`'draft'`（草稿）/ `'pending_review'`（待审核）/ `'published'`（已发布）；旧数据缺省迁移为 `'draft'`，四篇内置预置文章均显式标为 `'published'` |
| `ArticlePageChrome` | 文档级页眉/页脚/页码配置（挂在 `Article.pageChrome`）：`showHeader`、`headerText`（留空用文档标题）、`showFooter`、`showPageNumber`（页码格式 `第 X / Y 页`）；默认常量 `DEFAULT_ARTICLE_PAGE_CHROME`（`showHeader:false`、`headerText:''`、`showFooter:true`、`showPageNumber:true`）。开启页眉/页脚时页面设置自动保证根容器 `padding.top` / `padding.bottom` ≥ 48px |
| `ArticleListItem` | 列表页摘要（不含组件详情）：`id`、`title`、`creator`、`createdAt`、`updatedAt`、`status`、`pageCount`、`source?`（`'manual' \| 'ai'`，由 `origin` 映射）、`reviewComment?` |
| `createDefault*Props(id)` | 51 个默认属性工厂函数（`createDefaultContainerProps`、`createDefaultRichTextProps`、`createDefaultTableProps`、`createDefaultEventStreamProps`、`createDefaultComparisonBoardProps`、`createDefaultSocialPostCardProps`、`createDefaultStatGridProps`、`createDefaultQuoteCardProps` 等），**新增组件类型必须同步新增工厂**；事件流/对照板/社媒卡片/关系图工厂会填充内置示例数据 |
| 常量 | `DEFAULT_CONTAINER_THEME`、`DEFAULT_TIMELINE_LOGO_WIDTH/HEIGHT/BORDER_RADIUS`、`DEFAULT_TIMELINE_MEDIA_WIDTH/HEIGHT/BORDER_RADIUS`、`DEFAULT_TABLE_BODY_ROW_HEIGHT`、`DEFAULT_ORG_LEVEL_COLORS`、`CURRENT_ARTICLE_SCHEMA_VERSION`（=2）、`DEFAULT_ARTICLE_PAGE_CHROME`、`PagePaperPreset` / `ArticleStatus` 常量对象 |

**[relationGraphLib.d.ts](src/types/relationGraphLib.d.ts)**：`@relation-graph/vue@3.1.2` 的类型补丁。该包同时发布 `types.ts` 与 `types.d.ts`，在 `erasableSyntaxOnly` / `verbatimModuleSyntax` 下会误解析源码，故 `tsconfig.app.json` 通过 `paths` 将 `@relation-graph/vue` 指向此精简声明文件；运行时仍使用真实依赖包，**不要删除该映射**。

### 5.2 `src/utils/` — 数据、布局与图形工具

**[storage.ts](src/utils/storage.ts)**：localStorage（键 `next_event_show_articles`）读写封装，全部同步 API。读取与保存统一经 `normalizeArticle` 归一化为 canonical v2；配额超限时抛出专用 `StorageQuotaError`（message 为「本地存储空间不足…」），供编辑器保存、AI 导入与状态流转统一捕获并提供「导出当前 JSON 备份」。

| 函数 | 功能 |
| --- | --- |
| `getAllArticles()` | 读取全部文章并经 `normalizeArticle` 归一化为 canonical v2（JSON 解析失败返回空数组）；首次调用会将 `src/data/presetArticles/` 内置预置文章放到列表首位，并用 `next_event_show_builtin_seeded_ids` 记录已注入 ID（编辑保存不覆盖、用户删除后不重复注入） |
| `getArticleList()` | 映射为列表摘要 `ArticleListItem[]`（含 `status`、`pageCount`、`source`、`reviewComment`），默认按 `updatedAt` 倒序排列 |
| `getArticleById(id)` | 按 ID 取单篇文章（canonical v2 归一化结果） |
| `saveArticle(article)` | 新增或覆盖保存：先 `normalizeArticle` 归一化为 canonical v2（只写 `pages` 等 v2 字段，不双写顶层 `components`/`containerConfig`）再持久化；配额超限抛 `StorageQuotaError` |
| `deleteArticle(id)` | 删除文章 |
| `generateArticleId()` | `uuid v4` 生成文章 ID |

**[layout.ts](src/utils/layout.ts)**：布局与父子关系的统一口径（编辑器、渲染器、预览页共用）。

| 函数 | 功能 |
| --- | --- |
| `AUTO_HEIGHT_COMPONENT_TYPES` | 统一维护的自动高度组件类型列表（richText/table/eventStream/comparisonBoard/socialPostCard/timeline/profileCard/sectionHeading/toc/sourceList/statGrid/quoteCard/iconAggregation/codeBlock/callout/accordion/imageGallery/audio/noteList），同时导出 `isAutoHeightComponentType(type)`（iconAggregation 仅在 `showLabel=true` 且 `height=0` 时自适应） |
| `isFlowContainer` / `isFlowPlacedChild` | 判断容器是否 flow 布局、子组件是否以流内方式排列在 flow 父容器中 |
| `isContainerAutoHeight` / `getContainerEffectiveHeight` / `getComponentLayoutHeight` / `normalizeContainerHeight` | 高度口径：flow 容器高度恒随文档流（`height=0`）；absolute 容器沿用溢出扩展与最小高度规整 |
| `findContainerParent(component, all)` | 查找父容器：**仅看显式 `parentId`**，并校验存在性、类型为 Container、无自引用/循环引用 |
| `getTopLevelComponents(all)` | 无有效 `parentId` 的顶层组件 |
| `getDirectContainerChildren(container, all)` | 父级 `parentId` 为当前容器的直接子组件，按 `components` 数组原始顺序返回（即 flow 渲染顺序） |
| `getContainedComponents(component, all)` | 容器全部 `parentId` 后代组件 |
| `findContainerAtPoint(point, all, { excludeIds?, rootElement? })` | 交互落点命中：优先按 DOM 实测 rect 找鼠标点所在的最内层（面积最小）容器，排除被拖组件及其后代 |
| `collectSectionHeadings(all, maxLevel)` | 按单页组件集合的文档流阅读顺序递归收集章节标题（顶层/absolute 容器按 `y,x` 排序，flow 容器按数组顺序），供页内目录使用；多页全篇大纲请逐页收集或用 `articleContext.ts` 的 `collectDocumentHeadings(pages, maxLevel)` |
| `ARTICLE_ROOT_KEY` | 注入编辑器/预览根 DOM 引用的 InjectionKey（目录与引用跳转在根容器内查询） |
| `computeAutoHeightUpdates(components, baseline?)` | 仅对 absolute 容器计算溢出底部扩展高度（跳过 flow 容器） |

**[citations.ts](src/utils/citations.ts)**：引用与信源联动工具。

- `CitationHost` / `CITATION_HOST_KEY`：编辑器 `provide` 的引用宿主。多页下 `getSources()` 跨全部页搜索信源；`ensureSource(draft)` 优先追加到全篇第一个 `sourceList.items`，无 SourceList 时在当前激活页 flow 根容器末尾创建并提示所在页。
- `collectArticleSources` / `getSourceNumberMap`：按传入组件数组顺序收集全部 SourceList 条目并按 `id` 去重生成 1..N 全局编号。多页文章必须传 `flattenPageComponents(pages)` 拼接的全篇扁平列表，保证信源编号跨页连续唯一。
- `normalizeCitationHtml`（离屏同步 HTML 字符串，保存时调用）与 `syncCitationDom`（同步已渲染 DOM，不触发 input）：有效引用写 `[n]`，断链写 `[!]` 加 `is-dangling`。
- `scrollAndFlash(target)`：平滑滚动 + 1.5 秒高亮类 `cite-flash-highlight`（样式定义在 `src/style.css`）。

**[noteBadges.ts](src/utils/noteBadges.ts)**：推断/未核实说明角标联动工具（严格独立于 `citations.ts`，**绝不加 `rich-text-cite` 类**，选择器统一 `sup[data-note-id], .rich-text-note[data-note-id]`）：

- `NoteHost` / `NOTE_HOST_KEY`：编辑器 `provide` 的说明宿主（`getNotes()` 全篇收集、`ensureNote(draft)` 先 `pushHistorySnapshot()` 压撤销再优先追加到全篇首个 `noteList.items`，无 NoteList 时在当前激活页 flow 根末尾创建 `noteList` 并返回新 id）。
- `collectArticleNotes(components)` / `getNoteNumberMap(notes)` / `getNoteShortLabel(item)`：按组件顺序收集全篇 NoteList 条目并按 id 去重、生成 1..N 全局编号；短标签取 `label.trim()` 或按 kind 回退「推断」/「未核实」。多页场景传 `flattenPageComponents(pages)`。
- `createNoteSupElement(noteId, notes)` / `normalizeNoteHtml(html, notes)`（支持无 DOM 的 Node 正则回退）/ `syncNoteDom(root, notes)`：有效角标写 `[${label || 推断/未核实} ${n}]` 与 `is-inference`/`is-unverified` 类，断链写 `[!]` 加 `is-dangling`；全局样式在 `src/style.css`（药丸上标样式，吃 `--article-accent`/`--article-warning`/`--article-danger`，不加 `export-hide`，导出/打印可见，闪烁复用 `.cite-flash-highlight`）。
- 保存规范化链（`buildNormalizedPagesForSave`）顺序：`normalizeCitationHtml` → `normalizeNoteHtml` → `ensureRichTextHeadingAnchorIds`；导入 `parseAndValidateImport` 同样在清洗后同步说明编号并给断链/失效 sourceId 非阻断 warning。

**[timeline.ts](src/utils/timeline.ts)**：`sortTimelineNodes(nodes, order)` 按时间字符串排序（`localeCompare` numeric，空时间排最后），返回新数组。

- **[anchors.ts](src/utils/anchors.ts)**：`ANCHOR_EXPAND_EVENT`（`'nextdoc:expand-anchor'`）、`dispatchAnchorExpand(anchorId)`（向 window 派发展开事件，折叠面板监听后按 `allowMultiple` 展开匹配 `item.anchorId` 并测高）、`collectDocumentAnchorMap(pages)`（锚点 → `{ pageId, pageIndex }` 索引，覆盖 SectionHeading、组件顶层 `anchorId`、EventStream 条目锚点、Accordion 根/组/条目三级锚点、RichText 标题与 HTML `id`）。
- **目录/锚点工具（`layout.ts`）**：`OutlineHeadingItem { id, title, level: 2|3, anchorId, source: 'sectionHeading'|'richText' }`；`collectOutlineHeadings(all, maxLevel=3, includeRichTextHeadings=true)` 按 `collectSectionHeadings` 相同流序交错收集 SectionHeading 与 RichText 内 `h2/h3/[data-toc-level]`（跳过嵌套重复与空文本；无 `id` 用确定性 `rt-${componentId尾缀10位}-h${序号}`）；`ensureRichTextHeadingAnchorIds(html, componentId)` 把缺失 `id` 写入 HTML（保存 `buildNormalizedPagesForSave` 与导入规范化均调用）；`ensureRichTextHeadingDomIds(root, componentId)` 原地补 DOM `id` 不破坏光标。
- **[statGrid.ts](src/utils/statGrid.ts)**：`resolveStatTrend(item)` 解析数字看板 manual/auto 趋势（auto 公式 `(current-base)/|base|*100`，小数位 `trendDecimals` 0–4 默认 1，四舍五入为 0 输出 `0.0%`/flat，基期为 0 或非有限数回退手填 trend）。

**[richText.ts](src/utils/richText.ts)**：富文本编辑器与混排工具。

- 常量/白名单：`EMBEDDABLE_RICH_TEXT_TYPES`（当前代码共 10 种：image/video/timeline/connectionLine/qrcode/iconAggregation/quoteCard/callout/accordion/audio；不含 noteList/sourceList/table/statGrid/图表/关系图）、`isEmbeddableComponentType()`、`DEFAULT_RICH_TEXT_EMBED_LAYOUT`、`getRichTextEmbedLayout()`、`RICH_TEXT_ANCHOR_CLASS`。
- 锚点：`createRichTextAnchor(embedId)`、`findClosestAnchor(node)`、`applyRichTextAnchorStyle(anchor, embed, measuredHeight?)`。
- 选区：`saveSelection(editor)`、`restoreSelection(range)`、`isRangeWithinEditor(editor, range)`。
- 排版命令：`applyInlineTextStyle()`（字体/字号/颜色/背景/加粗/删除线）、`applyBlockAlignment()`（left/center/right/justify）、`clearFormattingInRange()`、`applyBlockLineHeight()`。

**[relationGraph.ts](src/utils/relationGraph.ts)**：关系图公共数据与布局工具。

- 标识与节点：`createRelationId('node' | 'line' | 'group')`、`getRelationNodeInitial()`、`resolveRelationNodeWidth/Height()`、`resolveRelationNodeShape()`、`normalizeRelationGraphNode/Line/Data()`、`withColorAlpha()`。
- 树结构：`buildRelationTreeIndex()`（父子/层级/根节点索引）、`collectCollapsedDescendantIds()`、`flattenRelationTree()`、`computeTreeRelationLayout()`（树形关系专用布局）。
- 示例数据工厂：10 个 `create*Sample()`（人物关系图、人物多重关系、企业组织关系、水平层次关系、树形关系、手绘风格、家族谱系、人物分组档案、思维导图、事件观点关系图），供默认属性工厂与「恢复示例数据」使用。

**[relationLayouts.ts](src/utils/relationLayouts.ts)**：自定义布局算法，输出 `RelationLayoutResult`（节点盒子、SVG 连线路径、分组面板、分区框、整体宽高）。

| 函数 | 用途 |
| --- | --- |
| `computeFamilyTreeLayout()` | 家族谱系图：代际垂直分层、配偶并排、子女汇流总线 |
| `computeProfileGroupLayout()` | 人物分组档案图：主人物档案卡 + 分组面板 + 档案卡列表 |
| `computeMindMapLayout()` | 思维导图：根节点、左右分支、层级/分支间距、分区虚线框 |
| `computeEventOpinionLayout()` | 事件观点关系图：中心事件卡片居中 + 观点卡片左右分列 + 卡片边缘到边缘的带标签箭头连线 |

**第二阶段新增工具**（多页模型、导入校验、跨页上下文、审核流、AI 任务包与编辑器分页辅助）：

| 文件 | 核心导出与职责 |
| --- | --- |
| **[articlePages.ts](src/utils/articlePages.ts)** | 纸张与多页基础工具：`PAGE_PAPER_PRESETS` / `PAGE_PAPER_PRESET_OPTIONS`（精确像素预设表）、`resolvePaperDimensions(preset, orientation, custom)`（A4/Letter 横向交换宽高，`custom` 宽 clamp 320–2000、最小高 clamp 300–3000）；`createRootContainerForPaper` / `createArticlePage`（按预设创建默认 flow 根容器与页面，可继承源页纸张/方向/主题）；`inferPagePaperPreset`（旧单页推断纸张：mobile 容器→`mobile`，宽屏 absolute 海报→`custom` 保留原宽高不强制改 16:9）；`flattenPageComponents(pages)`（按页序拼接全篇扁平组件列表）；`getPagePreviewWidth` / `getPageContentMinHeight`（单页预览宽高口径：mobile 收敛 320–370px，flow 页 `minHeight` 取纸高且随内容加高不截断，absolute 页取 `max(纸面 minHeight, 根容器有效高, 顶层最低点 + 底部留白)`）；`remapRichTextEmbedIds` / `remapClonedComponents` / `clonePageWithNewIds`（克隆子树/整页时重映射组件与 embed ID、同步 `data-embed-id`、保留 `data-cite-id`）；`getComponentSubtreeIds` / `collectComponentSubtree` / `createDefaultPropsForComponentType` |
| **[articleValidation.ts](src/utils/articleValidation.ts)** | v2 归一化与导入安全边界：`SUPPORTED_ARTICLE_SCHEMA_VERSION`（=2）；`normalizeArticle(raw)`（读路径/保存归一化：旧单页包装为 1 页并推断纸张、补齐页与 `pageChrome` 默认值、剥离顶层旧 `components`/`containerConfig`、`schemaVersion>2` 抛错、不改入参原对象）；`parseAndValidateImport(input)`（严格校验 + DOMPurify 清洗，返回 `ImportValidationResult`：`{ ok, errors, warnings, normalized, summary }`，`ImportIssue` 含 `path`/`message`/`severity`，`summary` 含标题/页数/组件数/各类型统计/信源数/警告与错误数）；`sanitizeRichTextHtml(html)`（允许排版标签/内联样式/`class`/`data-cite-id`/`data-embed-id`/`contenteditable="false"`，禁 `script`/`style`/`iframe`/`object`/`embed`/`link`/`meta`/`form`、`on*` 属性与 `javascript:` URL，外链 `target="_blank"` 补 `rel="noopener noreferrer"`，并剔除媒体/外链字段 `javascript:`、`vbscript:` 等危险协议） |
| **[articleContext.ts](src/utils/articleContext.ts)** | 跨页共享注入上下文与全篇大纲：`ARTICLE_DOCUMENT_COMPONENTS_KEY`（`ComputedRef<ComponentProps[]>` 全篇扁平组件）、`ARTICLE_DOCUMENT_PAGES_KEY`（`ComputedRef<ArticlePage[]>` 全篇页面）、`ARTICLE_NAVIGATOR_KEY`（`ArticleNavigationHost`：`navigateToPage` / `navigateToAnchor` / `navigateToSource` / `navigateToCitation` / `navigateToNote?` / `navigateToNoteReference?`）、`collectDocumentHeadings(pages, maxLevel)`（逐页按顺序收集 `{ heading, pageId, pageIndex }`）。三者未注入时组件回退到原页内逻辑 |
| **[articleWorkflow.ts](src/utils/articleWorkflow.ts)** | 审核状态流转纯函数：`ARTICLE_STATUS_META` / `getArticleStatusMeta(status)`（草稿/待审核/已发布文案与 tag 颜色）、`buildStatusTransition(article, action, reviewComment?)`（`action` 为 `'submit' \| 'publish' \| 'reject' \| 'withdraw-review' \| 'unpublish'`；深拷贝入参返回新对象并更新 `updatedAt`，不直接写存储；不合法流转或空驳回意见抛错，持久化由调用方 `saveArticle` 完成） |
| **[aiTaskPackage.ts](src/utils/aiTaskPackage.ts)** | 外部 Agent 协同任务包：`AiCreationBrief` / `DEFAULT_AI_CREATION_BRIEF`（需求单字段）、`buildAiAgentPrompt(brief)`（完整 Agent 提示词：51 种组件 27+13+11，含 `chatDialog`/`mapRelationGraph` 与 3 种新图表独立 Props 模板、日期含当天/依赖 `task.id`/桑基 DAG 与非阻断损耗规则、`noteList` 与 `<sup class="rich-text-note" data-note-id>` 双向互跳规则、对照板 2–8 列与 cell `richText`/`embeds`（仍仅 10 种旧图表）模板、导入端默认按纸高自动分页约定）、`buildArticleJsonSchema()`（v2 JSON Schema，含 `points/links/lanes/tasks` 数组描述，不加全局 required）、`buildExampleArticleJson(brief?)`（2 页最小合法示例模板 `Article`） |
| **[chartCommon.ts](src/utils/chartCommon.ts)** | 3 种结构化图表共享纯工具：`ChartImportIssue`（`severity:'error'|'warning'`）、`ChartRenderEnv`（`width/accent/ink/muted/line/labelBg` 实体色，不传 CSS var 进 canvas）、`DEFAULT_CHART_PALETTE`、`toFiniteNumber`/`toNullableFiniteNumber`/`toBool`/`toText`/`toTrimmedText`、`clamp`、`escapeHtml`/`escapeTooltipText`（HTML tooltip 转义，`escapeTooltipText` 额外把 `\n` 转 `<br/>`）、`formatNumber`、`isDangerousChartUrl`/`sanitizeChartSourceUrl`（拦 `javascript:`/`vbscript:`/`data:text/html`）、`createChartItemId(prefix)`（`${prefix}${uuidv4()}`）、`buildPalette(accent)`、`isDarkBackgroundColor`（卡片背景亮度判定）、`getReadableTextColor`、`COMMON_TOOLTIP_STYLE` |
| **[quadrantBubbleOption.ts](src/utils/quadrantBubbleOption.ts)** | 象限气泡纯函数（仅 type import `EChartsCoreOption`，可在 Node 无 DOM 运行）：`QUADRANT_BUBBLE_PROP_KEYS`、`normalizeQuadrantBubblePropsLossless`（本地读存，保留草稿）/`normalizeQuadrantBubblePropsForImport`（严格导入，返回 `{ value, issues }`：非有限 x/y 丢点 warning、非空重复 id 报 `error` 保留首个、缺 id 补 `point_UUID` warning、二次幂等）、`mapQuadrantDiameter`（14–48px，缺失/<=0 默认 18）、`computeQuadrantSizeLegend`、`resolveQuadrantDomain`、`buildQuadrantBubbleOption`（按 group 分 series，markArea 四象限底色 + markLine 虚线仅挂首 series 防重复，空 points 仍保留分割线；阈值内收至范围 3% 内侧；`<480px` 紧凑轴标签） |
| **[ganttOption.ts](src/utils/ganttOption.ts)** | 甘特纯函数：`GANTT_PROP_KEYS`、`parseGanttDate(value, isEnd)`（`Date.UTC` 回算校验真实日历日；纯日期 end 为次日 00:00 UTC；带时区经 `Date.parse`）、`normalizeGanttPropsLossless`（草稿非法日期字符串原样保留不丢任务）/`normalizeGanttPropsForImport`（剔除非法/倒置任务并清理其被引用 dependencies、空 lanes 补默认泳道、非法 laneId 归首泳道、重复 lane/task id 报 error、循环依赖只给 warning 不删、幂等）、`computeGanttModel`（泳道内按 start 贪心分子行、±3% 时间余量与视图窗口）、`estimateRecommendedGanttHeight`、`computeGanttArrowShapes`（`dx>=28` 正向正交实线箭头，否则上绕虚线警示箭头）、`collectGanttDependencyIssues`、`buildGanttOption`（两个 custom series：`gantt-deps` z=2 `silent:true` 先画依赖、`gantt-bars` z=3 后画任务条与进度覆盖；单一根 tooltip 按 `seriesIndex===1` 输出任务完整信息含前置任务名并 HTML 转义） |
| **[sankeyOption.ts](src/utils/sankeyOption.ts)** | 桑基纯函数：`SANKEY_PROP_KEYS`、`buildSankeyModel`（节点去重保首、过滤无效端点/自环/`value<=0`、合并同 `(source,target)`、增量 BFS 拒加成环回边保证严格 DAG、Kahn 最长路径分层与入/出合计统计）、`computeSankeyBalance`（仅统计 `inCount>0 && outCount>0` 中转节点差额，`loss`/`supplement`）、`formatSankeyBalanceSummary`、`normalizeSankeyPropsLossless`（本地草稿保留 `value=0` 连线）/`normalizeSankeyPropsForImport`（用模型清洗后 links 覆盖并给聚合 warning，重复 node id 报 error，幂等）、`collectSankeyRenderWarnings`、`buildSankeyOption`（`nodeGap:nodePadding`、`nodeWidth`、`draggable:false`、节点标签按末端/右侧规则给 `left` 防裁切、tooltip 用 `nodeStats` 的 inSum/outSum 而非 `params.value`） |
| **[editorPagination.ts](src/utils/editorPagination.ts)** | 编辑器全页保存与分页/跨页纯函数：`buildNormalizedPagesForSave(pages)`（深拷贝全部页、规整容器高度、按 `flattenPageComponents` 全局顺序对所有 RichText 链式执行 `normalizeCitationHtml` → `normalizeNoteHtml` → `ensureRichTextHeadingAnchorIds`、同步各页 `containerConfig` 为根容器深拷贝，返回 canonical `pages`）；`getPageRootContainer` / `getDirectFlowChildren` / `getLocalAbsoluteChildren` / `resolveDirectFlowTarget`（均无 DOM 副作用可安全纯数据调用）；`paginateAfterComponent`（在当前组件后分页，局部悬浮项留原页）；`splitPageByMeasuredGroups`（按 DOM 实测位置把直接流内子项整组拆到多页，不拆组件内部）；`moveComponentSubtreeToPage` / `copyComponentSubtreeToPage`（跨页移动/复制子树）；`estimatePageOverflowCount`、`supportsLandscapeOrientation`、`collectAllAnchorIds`、`clonePageChrome` |
| **[paperPagination.ts](src/utils/paperPagination.ts)** | 无 DOM 依赖纯数据自动分页（可在 Node 直接测试）：`estimateComponentFlowHeight(comp, contentWidth, allPageComponents)` 按 CJK≈1 / ASCII≈0.55 折行与条目公式估算高度（非自动高度取固定 `height` 或类型兜底——图表 360/图片 320/视频 360/封面 340/关系图 520；`comparisonBoard` 含 cell `richText`/`embeds` 高、`table` 含跨度与行高取大、`timeline` 单轨求和而 ≥2 轨取最大泳道高、横向 flow 子容器取最大子项高、纵向 flow 递归求和加 `flowGap` 与 padding、`noteList` 按条数与说明行数估高）；`paginatePagesByPaperHeight(pages, { chrome })`（深拷贝不改入参）：仅拆纵向 flow 根容器页，`usableHeight = max(100, 纸高 minHeight - topReserve - bottomReserve)`（`topReserve=max(root.padding.top, showHeader?48:0)`、bottom 同理，`custom` 用根 `minHeight`）；流内直接子项 <2 或估算总高 ≤ 可用高跳过（严格幂等）；贪心整箱装箱 + 孤行 `sectionHeading` 保护 + 超大单组件独占一页计数 warning；局部悬浮直接子项与游离项留原第 1 页计 `keptAbsoluteCount`；第 1 箱保留原 `page.id` 与原标题，后续箱 `createArticlePage` 新建唯一 `page.id` 与新根容器 ID 紧跟原页插入（标题加「（续）」，继承纸张/方向/主题/根配置，`containerConfig` 同步），迁移整棵 `parentId` 子树仅改外层流内根项 `parentId` 为新根 ID（垂直 margin 0、自动高度 `height=0`），**不改任何原业务组件 ID/`data-cite-id`/`data-note-id`/`anchorId`**；返回 `{ pages, originalPageCount, pageCount, splitSourcePages, oversizedCount, keptAbsoluteCount, warnings }` |
| **[tableSpan.ts](src/utils/tableSpan.ts)** | 表格非破坏合并纯函数：`getTableSpanMatrix` / `getVisibleTableRowCells` / `mergeTableCellDirection` / `unmergeTableCell` / `mergeAdjacentSameColumnValues` / `normalizeTableSpans` / `adjustSpansForRowInsert` / `adjustSpansForRowRemove` / `adjustSpansForColumnInsert` / `adjustSpansForColumnRemove`（被覆盖格原文字保留在 `row.cells` 原索引位置，`cells.length === columns.length`） |
| **[fileDownload.ts](src/utils/fileDownload.ts)** | 浏览器端下载辅助：`downloadTextFile`、`downloadJsonFile`（用于 Agent 提示词 `.txt`、`.schema.json`、示例模板与文章「导出 JSON」备份） |
| **[articleCover.ts](src/utils/articleCover.ts)** | 列表封面主图与瀑布流纯函数（无 DOM 依赖）：`MAX_PAGE_SIZE`（=50）、`COVER_ASPECT_WEIGHTS`、`sanitizeCoverImageUrl`（封面图 URL 安全清洗）、`resolveCoverImageCandidates`（候选提取、去重截断）、`resolveCoverAspectRatio`（按文档 ID 确定性哈希生成竖屏为主宽高比）、`resolveListColumnCount`（按容器宽度推导 2–6 列基准列数）、`resolveCompactMasonryLayout`（按基准列宽的 0.8 倍即缩小 20% 计算封面卡片目标卡宽与可容纳渲染列数）、`resolveEffectivePageSize`（≤50 且按列数对齐的每页容量）、`distributeArticlesToColumns`（按 `index % colCount` 取模分栏） |

### 5.3 `src/router/` — 路由

**[index.ts](src/router/index.ts)**：4 条路由，全部懒加载。

| 路径 | name | 组件 |
| --- | --- | --- |
| `/` | `article-list` | `ArticleList.vue` |
| `/editor` | `article-create` | `ArticleEditor.vue`（新建文章） |
| `/editor/:id` | `article-edit` | `ArticleEditor.vue`（编辑文章） |
| `/preview/:id` | `article-preview` | `ArticlePreview.vue` |

### 5.4 `src/views/` — 页面

**[ArticleList.vue](src/views/ArticleList.vue)** — 文章列表页（封面卡片瀑布流 + 状态筛选 + AI 入口）
- **瀑布流布局与分页**：封面卡片瀑布流替代旧 `el-table` 表格；卡片宽度按原 `resolveListColumnCount` 基准列宽（2–6 列）的 0.8 倍（缩小 20%）计算（`resolveCompactMasonryLayout`），经 `ResizeObserver` 同步固定列宽与可容纳渲染列数（`.masonry-column` `flex: 0 0 auto` 不拉伸且左对齐排列，空列不渲染，卡宽 <160px 时启用 `masonry-grid--compact` 紧凑样式），`distributeArticlesToColumns` 按 `index % colCount` 分栏为 `.masonry-column`。每页硬上限 `MAX_PAGE_SIZE = 50`，实际每页容量 `effectivePageSize = resolveEffectivePageSize(colCount)` 为 `floor(50 / colCount) * colCount`：非末页各列张数相等满列，最后一页不足时从左到右自然排列、不插假占位卡片。底部保留 `el-pagination`（`layout="total, prev, pager, next"`、`:page-size="effectivePageSize"`），筛选/关键词变化重置第 1 页，数据量或列容量变化自动收敛页码；`formatTime()` 格式化为 `YYYY-MM-DD HH:mm`
- **封面卡片「上图下文」与封面来源**：上方 `.doc-card-media` 为干净封面主图区（不叠加文档大标题），画幅由 `resolveCoverAspectRatio(article.id)` 按 `COVER_ASPECT_WEIGHTS` 确定性哈希生成（90% 竖屏 `2:3`/`3:4`/`4:5`/`5:7`/`9:16` + 10% `1:1`，同文档比例稳定）；下方 `.doc-card-body` 依次为 2 行截断独立标题、元信息（非空创建者、`pageCount` 页数、更新时间，默认按 `updatedAt` 倒序、新导入/新送审自动靠前）与底部操作栏。封面候选由 `src/utils/articleCover.ts` 从页面已有的 `fullArticles`（`getAllArticles()`）按 id 映射提取（不修改 `ArticleListItem` 与 `storage.ts`）：优先独立封面 `Article.cover`，再按 `article.pages` 前 5 页顺序提取，桶顺序为 `Cover.backgroundImage` → 面积降序 `Image.src` → 画廊 `ImageGallery.items` → `Video.coverImage` → 非 `quote` 社媒卡媒体（`videoCover`/`images`）→ `Audio.cover` → 顶层容器 `backgroundImage`；经 `sanitizeCoverImageUrl` 安全清洗、`Set` 去重后取前 8 个候选。`<img>` 加载失败自动顺延下一候选，无图或全部失败时显示同画幅标题海报兜底（不在列表页挂载 `ComponentRenderer` 渲染整页）
- **右上角入口、筛选与搜索**：右上角保留 `+` 手动新建（`handleCreate()` → `/editor`）与醒目的「AI 创作 / 导入」按钮（打开 `AiCreateImportDialog`，`handleImported` 导入成功后刷新列表、切回 `all` 并回第 1 页）；顶部保留状态筛选标签（全部 / 待审核 / 草稿 / 已发布，数量徽标基于全量列表）与关键词搜索（匹配标题或创建者）
- **预览与底部操作栏**：点击封面图片区域或标题调用 `handlePreview(id)`（`window.open('/preview/:id', '_blank')` 新标签页打开预览，点击事件只绑在封面媒体区与标题上，不绑外层卡片容器，操作按钮额外 `.stop`）。底栏左侧保留状态徽标、AI 文档（`source === 'ai'`）轻量「AI」标记与驳回意见 `Warning` 图标 `el-tooltip`（查看 `reviewComment`）；右侧常驻原「编辑」图标按钮（`handleEdit(id)` 通过 `window.open('/editor/:id', '_blank')` 新标签页打开编排器，不替换当前列表页地址）、独立「删除」图标按钮（直接沿用原 `handleDelete(row)`，`ElMessageBox.confirm` 二次确认后删除并刷新）以及精简「更多」下拉：按当前状态显示提交审核 / 通过并发布 / 驳回为草稿（`ElMessageBox.prompt` 必填非空意见）/ 撤回送审 / 撤回发布（二次确认），以及「导出 JSON」（已移除下拉内重复的「删除」项）。状态流转仍经 `buildStatusTransition` 计算后 `saveArticle` 持久化；遇 `StorageQuotaError` 明确提示「本地存储空间不足」并提供「导出 JSON 备份」按钮
- **空态**：`filteredArticles` 为空时不渲染瀑布流与分页，用原 `el-empty` 提示（全库为空提供「去 AI 创作」打开 `AiCreateImportDialog`；当前筛选/搜索无结果提供「查看全部」，同时重置 `filterStatus = 'all'` 与清空 `keyword`）

**[ArticleEditor.vue](src/views/ArticleEditor.vue)** — ★ 文章内容编辑/编排页面（核心，三栏布局 + 可拖拽分割线 + 多页页签工作区）
- 顶部栏：品牌 Logo（点击返回列表）、标题输入、状态标签与主状态按钮（按状态提供提交审核 / 通过并发布 / 撤回送审 / 撤回发布等入口，草稿显示上次 `reviewComment`）、AI 创作/导入与导出 JSON 菜单、预览 / 保存按钮；已发布文档显示轻提示「本地模式不做发布快照，继续编辑保存会直接更新预览内容；如需重新走审核请先撤回发布」
- 多页主状态：响应式 `pages = ref<ArticlePage[]>` 与 `activePageId = ref<string>`；`components` 与 `containerConfig` 为 computed 读写代理当前激活页（`activePage.components` / `activePage.containerConfig`），使既有拖拽、流内重排、富文本嵌入、自动高度与 `PropertyPanel` 继续在页内工作；同时维护全篇 `documentComponents` / `documentPages` 并 `provide` `ARTICLE_DOCUMENT_COMPONENTS_KEY` / `ARTICLE_DOCUMENT_PAGES_KEY` / `ARTICLE_NAVIGATOR_KEY`
- `.canvas-area` 顶部贴边紧凑页签条 `PageTabStrip`：位于全局顶栏下方、标尺上方，顶部外边距为 0；显示数字小页签 `1..N` 与紧随其后的 `+` 小图标，过多时横向滚动不换行，悬停提示 `第 N 页 · 页面标题`；`+` 在当前页之后插入继承当前页纸张/方向/主题的 flow 根容器新页并立即切换；下拉/右键菜单支持重命名页标题、复制当前页（深拷贝并全量重映射组件/embed ID）、左移/右移、页面设置、删除（仅 1 页禁用，删除后切相邻页）；切换页本身不压撤销历史，切页时清理选中态、表格选中态、临时参考线与拖拽残留类，滚回画布顶部并刷新标尺
- 跨页 `CitationHost` 与引用跳转：`getSources` 跨全部页搜索信源，`ensureSource` 优先追加全篇第一个 `SourceList`（无则在当前激活页 flow 根容器末尾创建并提示所在页）；点击引用上标若目标信源在另一页，先切 `activePageId` 再在 `nextTick` 执行 `scrollAndFlash`
- 页设置与页眉页脚：`PageSettingsDialog` 支持修改当前页标题、纸张预设、A4/Letter 方向、`custom` 宽高、将纸张规格应用到全部页、将当前页主题应用到全部页，以及文档级 `pageChrome`（页眉开关/文字，留空用文档标题；页脚开关；页码开关）；开启页眉/页脚自动保证根容器 `padding.top`/`padding.bottom` ≥ 48px；新尺寸会使 absolute 组件越界时先提示越界组件数量再确认应用
- 流式纸高参考线与分页辅助：当前纸张 `minHeight` 处显示仅编辑态可见的纸高虚线参考线（不导出、不打印）及页高提示（flow 超高提示「超出纸面约 X px，预览将加高本页」；absolute 越界提示组件数但不静默改坐标）；提供三个分页入口：「在当前组件后分页」（`paginateAfterComponent`：目标直接流内子项之后的直接流内子项及后代迁入紧随的新页，`parentId` 改新根 ID，局部 `flowPlacement='absolute'` 悬浮项留原页并说明）、「按纸高自动拆分本页」（原 DOM 实测入口 `splitPageByMeasuredGroups` 保持不变）与新增「按纸高拆分全部超页（估算）」（调纯数据 `paginatePagesByPaperHeight(pages.value, { chrome: pageChrome.value })` 拆分全篇超纸高纵向流式页；无需拆分时 `ElMessage.info` 提示，有拆分时先 `pushHistorySnapshot()` 再整体替换 `pages.value`、保持有效原 `activePageId`（失效回退首页）并 `performPageSwitch(..., { force: true })` 同步画布，提示新增页数与超大组件数，整次一步撤销；原业务组件 ID 不变）
- 右侧页面工具跨页移动/复制：非根容器且非富文本内嵌的选中组件，在右侧「跨页移动 / 复制」区可移动到 / 复制到目标页（下拉排除当前页；根容器与嵌入组件禁用并说明原因）；`moveComponentSubtreeToPage` 保留子树 ID，迁入目标 flow 根容器时写 `parentId`、垂直 margin 归零、自动高度 `height=0` 并追加到目标页末尾（目标 absolute 放安全位置），完成后切到目标页并选中被移动项；`copyComponentSubtreeToPage` 深拷贝并重映射所有组件/embed ID 与 `data-embed-id`、保留 `data-cite-id`；均一步可撤销
- AI 导入 / 导出 JSON 与配额备份：编辑器菜单「AI 创作 / 导入 JSON」打开 `AiCreateImportDialog`（默认勾选「按纸高自动拆分超页流式页」，实时显示原 N 页 → 分页后 M 页与 oversized/keptAbsolute 预览及独立分页 warnings 提示区，不影响 `canSubmit`），两条路径（「创建新文档」与「应用到当前编辑器画布」）统一经 `buildFinalImportPages`（先按开关调 `paginatePagesByPaperHeight` 分页，再执行全局信源/说明编号规范化）生成最终 pages；「应用到当前编辑器画布」确认后替换当前 `title` 与分页后的 `pages`，保留当前 `id`/`creator`/`createdAt`/`status`，压入一步撤销，**不立即写 localStorage**，提示检查后手动保存/送审；「导出 JSON」导出实时整理后的 canonical v2 `Article`；手动保存/导入/状态流转捕获 `StorageQuotaError` 时统一提示「本地存储空间不足」并提供「导出当前 JSON 备份」按钮
- 左侧组件库分类：`componentCategories` = 基础组件 / 图表库 / 关系图 / 扩展组件（扩展组件当前为占位空状态），支持关键词搜索过滤当前分类组件
  - `componentLibrary`（27 项）：页面容器、文本、富文本、聊天对话（chatDialog）、表格、图片、视频、时间线、连接线、二维码、图标聚合、事件流、对照板、社媒帖子卡片、主体档案卡、章节标题、目录、信源列表、推断/未核实说明（noteList）、数字看板、引文卡片、代码块、提示标注卡、折叠面板、图片画廊、音频、封面头图
  - `chartLibrary`（13 项，图表库）：折线图、柱状图、面积图、K线图、矩形面积图、饼状图、雷达图、仪表盘、矩阵坐标图、象形柱图、象限气泡图（quadrantBubbleChart）、甘特路线图（ganttChart）、桑基流向图（sankeyChart）（ECharts 按需渲染，全部图表组件固定像素 height）
  - `relationGraphLibrary`（11 项）：人物关系图、人物多重关系、企业组织关系、水平层次关系、树形关系、手绘风格关系图、家族谱系图、人物分组档案、思维导图、事件观点关系图、地图组件（mapRelationGraph）
  - 组件卡片展示 `COMPONENT_PREVIEW_MAP[type]` 预览图，加载失败回退内置图标
- `componentFactories`：51 种类型 → 默认属性工厂的完整映射
- 画布：
  - 顶部/左侧标尺（`horizontalTicks` / `verticalTicks`，每 10px 小刻度、每 50px 数字），可拖出水平/垂直参考线
  - 参考线 `guides`：从标尺拖入画布创建，可选中、拖动、`Del/Backspace` 删除；仅编辑态存在，不随文章保存
  - 左右面板宽度可拖拽调整（`startResizePanel`，有最小/最大宽度约束）
  - 新建文章 `onMounted` 自动放置一个铺满画布的**流式根容器**（`layoutMode:'flow'`、`flowDirection:'vertical'`、`flowGap:24`、`height:0`）
- 组件操作：
  - `onDrop` → HTML5 拖拽入库：用 `findContainerAtPoint` 按鼠标落点命中容器并写 `parentId`；落入 flow 容器时设 `flowPlacement='flow'`、垂直 margin 归零、自动高度类 `height=0`，并按落点插入到流内对应数组槽位；未命中容器则作为顶层组件
  - `findComponentDeep` / `replaceComponentDeep` / `removeEmbedComponentDeep`：支持在顶层组件、富文本 `embeds` 与对照板 `cell.embeds` 中递归查找、替换、删除（删除富文本嵌入组件时同步移除正文锚点，删除对照板内嵌图表时仅从对应 `cell.embeds` 移除，二者均先压一步撤销历史；跨页移动/复制通过 `inCurrentPageList` 检查排除一切内嵌组件）
  - 拖拽由编辑器统一监听 `mousemove/mouseup`（`handleDragStart/Move/End`）：absolute 组件按位移自由移动并在 mouseup 按落点更新 `parentId`/`zIndex`；flow 子组件进入 `flowReorder`（transform 跟手 + 插入指示线），mouseup 一次性重排槽位；根级 flow 容器不直接拖拽
  - `handleDeleteComponent`：容器删除一次性移除自身 + `parentId` 全部后代（单次 filter），并清理选中态与同步引用编号
  - `reorderFlowChild(id, action)`：响应属性面板 `up/down/top/bottom` 重排流内顺序（仅替换同组数组槽位）
  - `convertContainerLayout(containerId, mode)`：容器在 flow 与 absolute 间互转（改数据前先测 DOM rect；转 absolute 时保留子项 `parentId` 嵌套并写回换算后的 x/y、height/autoHeight）
  - `appendFlowPreset(containerId, preset)`：容器末尾快捷插入 `sectionHeading`（自动续序号）或横向分栏行 `flowRow`
  - `handleResizeComponent` / `handleComponentUpdate` / `handleAutoHeight`：按 `AUTO_HEIGHT_COMPONENT_TYPES` 回写自动高度组件的 `autoHeight`（flow 容器也回写自身 `autoHeight`）
  - 容器自动高度：`captureContainerBaseline` + `applyAutoHeightExpansions`，仅对 absolute 容器按 `computeAutoHeightUpdates` 扩展
  - 表格选中：`tableSelection` 由编辑器统一维护，`handleTableSelectTarget` 选中表头/单元格，`normalizeTableSelection` 在行列变化后校正索引
  - 引用与说明宿主：`provide(CITATION_HOST_KEY, citationHost)`（`getSources` 跨全部页 / `ensureSource` 优先全篇首个 SourceList）与 `provide(NOTE_HOST_KEY, noteHost)`（`getNotes` 全篇收集 / `ensureNote` 先 `pushHistorySnapshot()` 再优先追加全篇首个 NoteList、无则当前页 flow 根末尾新建）；根 DOM 捕获阶段按 `data-cite-id` → `data-note-id` → `a[href^="#"]` 顺序委托点击跳转并闪烁目标（目标在另一页时先切激活页再双 rAF/下一帧滚动；兼容时间线节点 `span.timeline-source-cite.rich-text-cite` 来源角标；非 `is-dangling` 才跳），`syncAllCitations` 内同步执行 `syncCitationDom` 与 `syncNoteDom`（`scheduleCitationSync` 全覆盖）
- `handleSave()` / `buildAndPersistArticle()` → 标题必填校验，遍历全部 `pages` 调 `buildNormalizedPagesForSave(pages.value)` 规整各页容器高度、按页序拼接全篇组件计算全局 `SourceNumberMap` 并对所有 RichText（含嵌套子容器内）执行 `normalizeCitationHtml`、同步各页 `containerConfig` 为该页顶层根容器深拷贝，写 canonical `pages`（`schemaVersion: 2`）到 localStorage（新存档不再双写顶层 `components`）；手动保存**仅提示成功/失败，不跳转**（不修改 `article.creator`/`createdAt`/`status`）
- **Undo/Redo 撤销重做（P2-5，第二阶段扩展为全页快照）**：`pastSnapshots` / `futureSnapshots` 存 `JSON.stringify({ pages: pages.value, activePageId: activePageId.value })` 全页快照（覆盖页增删、重排与跨页操作，上限 50 步；恢复后若原激活页不存在则回退最近有效页，切页本身不压栈）；离散操作（拖入 `onDrop`、删除、流内重排、模式转换、快捷插入）在变更前调 `pushHistorySnapshot()`；拖拽/缩放在 `handleInteractionStart` 记录会话前快照、`handleInteractionEnd` 比对有变更才压栈；属性面板与内联编辑 `handleComponentUpdate` 走 `pushCoalescedHistory`（同源 600ms 内合并为一步）；自动高度回写不入历史。顶栏 `.undo-redo-group` 有撤销/重做按钮（`canUndo`/`canRedo` 驱动禁用），快捷键 `Ctrl/Cmd+Z` 撤销、`Ctrl/Cmd+Shift+Z` 或 `Ctrl+Y` 重做（在 input/textarea/contenteditable 内跳过，保留浏览器原生文本撤销）
- **自动保存（P2-6 用户定制）**：编辑器右上角 `.autosave-control` 提供勾选框「自动保存 每 [N] 秒」，**每次进编辑器默认 `autoSaveEnabled=false` 不勾选**、`autoSaveSeconds=10` 默认 10 秒（可调范围 5–3600）；只有勾选时才按秒数 `setInterval` 静默调用 `buildAndPersistArticle` 把**全部 `pages`** 写入 localStorage（标题为空时不写并提示，页面隐藏时跳过，不弹成功消息，**不改变审核状态**），状态区显示「已存 HH:mm:ss」；取消勾选或离开编辑器（`onBeforeUnmount`）立即停止并清理定时器，且不持久化勾选状态
- `handlePreview()` → 未保存时提示「请先保存文章」，否则新窗口打开预览
- 布局要点：`.canvas-area` 最上方紧贴 `PageTabStrip`，其下为标尺与画布；`.canvas` 为 `position: relative` 且存在流式根时带 `.has-flow-root`（`height:auto; min-height:100%`）；画布内只渲染 `topLevelComponents`，容器子组件由 `ComponentRenderer` 递归嵌套渲染

**[ArticlePreview.vue](src/views/ArticlePreview.vue)** — 预览页（Word / PPT 双模式纸张工作台 + 本地审核阅读）
- 左右两栏固定视口高工作台：顶部工具栏 + 下方左侧导航区与右侧纸张/舞台展示区各自独立滚动；采用中性灰工作区、纸张细边框柔和阴影（圆角 0–2px）与干净白栏，页面背景取该页根容器纸色（缺省 `#ffffff`），文字与主题走 `--article-*` CSS 变量，`readonly` 下无蓝色虚线框、手柄和工具条；工具控件统一带 `.export-hide` 或在打印样式隐藏
- 左侧 48px 图标轨导航：展开约 268–280px，含约 48px 竖向图标轨（带 tooltip 与 `aria-label` 的「目录结构预览」「缩略图预览」两个图标按钮）+ 内容面板；点击图标展开并切换对应面板，再次点击当前激活图标或收缩按钮可收缩为仅保留图标轨的 48px 窄栏；窄屏（≤900px）默认收起，展开时以浮层抽屉覆盖右侧内容，点击目录或缩略图跳转后自动收起
- 目录结构预览（`OutlineTree`）：不依赖正文是否放置 `Toc`，按真实结构生成——多页按页分组（显示 `第 N 页` 与页标题，空标题回退本页首个章节标题，仍无显示「未命名页面」）→ 该页 `sectionHeading` H2/H3；单页可直接在文档标题下展示 H2/H3 并保留回顶部定位项；无 H2 的页面分组节点仍可点击跳页；默认全部展开（>20 页默认展开当前页所在组并提供展开全部/收起全部），右侧滚动时同步高亮当前页/当前章节；点击经 `ARTICLE_NAVIGATOR_KEY` 在分页模式先切目标页再定位锚点
- 全页惰性缩略图（`PageThumbnail`）：严格为 `pages.length` 页逐页渲染一张卡片（页码 `1..N` + 按纸张宽高比固定的视窗），用 `ComponentRenderer readonly` 渲染真实页面并 `transform: scale(...)` 缩小（内部 `pointer-events: none`，克隆数据中关闭视频 autoplay、关系图缩放控件与吸顶，超框底部裁切渐隐）；列表独立滚轮滚动，接近可视区惰性挂载、远离卸载（外层固定尺寸不变避免跳动，首屏附近立即显示）；点击在分页模式切到该页、连续模式滚到该页顶部，均同步 `activePageId` 与高亮；当前页变化时仅在选中卡片不可见时以 `block: 'nearest'` 带入视野
- 右侧纸张渲染与 Word/PPT 双模式：每页由 `PageSheet` 承载（每页独立计算宽度与最小高：优先实际根容器宽、`mobile` 收敛 ≤370px，无根容器回退 `page.containerConfig`；flow 页 `minHeight` 取纸高且随内容自然加高不截断，absolute 页取 `max(纸面 minHeight, 根容器有效高度, 顶层最低点 + 底部留白)` 不缩水；渲染页眉/页脚与 `第 X / Y 页` 页码），内部只渲染该页 `getTopLevelComponents(page.components)` 并递归嵌套，复用 `ComponentRenderer readonly` 保证与编辑器同页效果一致。「连续阅读（Word）」按页序纵向排列全部纸张（间距约 24–32px，默认「适应宽度」，当前页随滚动追踪）；「分页演示（PPT）」每次只在舞台展示 `activePageId` 一页（默认「适应页面」居中，提供上一页/下一页、`当前页 / 总页数` 与页码跳转）
- 智能默认模式与 `?page=N`：按首页纸张预设推断默认模式——`slide16x9` / `slide4x3` 默认「分页演示（PPT）」，A4 / Letter / mobile / custom 默认「连续阅读（Word）」，用户可手动切换；URL 支持 `?page=N`（1 起始）指定初始页，点击缩略图或翻页用 `router.replace` 同步 `?page=` 不堆积历史；首屏与 hash 跳转在分页模式下先找到锚点所属页并切换后再滚动
- 缩放、键盘翻页与全屏：支持「适应宽度」「适应页面」（分页模式）与 50%–200% 缩放档位，`transform: scale` 时外层占位宽高按实测页宽高 × 缩放比同步计算；分页演示支持键盘 `ArrowLeft`/`PageUp` 上一页、`ArrowRight`/`PageDown` 下一页、`Home`/`End` 首尾页（输入框/contenteditable 聚焦或带 Ctrl/Meta/Alt 时不拦截）与全屏演示按钮（`requestFullscreen`，失败给提示并保留舞台放大视图）
- 跨页联动、只读阅读模式与审核操作条：`provide` `ARTICLE_DOCUMENT_COMPONENTS_KEY` / `ARTICLE_DOCUMENT_PAGES_KEY` / `ARTICLE_NAVIGATOR_KEY` 与 `ARTICLE_ROOT_KEY`，正文 `Toc`、`Timeline` 信源角标、`SourceList` 编号与「正文定位」、引用上标点击统一支持跨页先切目标页再滚动高亮（挂载/`nextTick` 同步引用编号与断链 `[!]`）；非已发布状态提供「只读阅读模式」（`readerOnly`）切换，隐藏审核/编辑按钮只保留浏览和导出工具；审核操作条在待审核状态清晰可见（通过并发布 / 驳回为草稿（必填意见）/ 撤回送审），并按状态提供提交审核 / 撤回发布，操作前持久化已保存内容后统一走 `buildStatusTransition` + `saveArticle`
- 打印 / 导出 PDF（多页完整输出）：无论当前处于 Word 还是 PPT 模式、激活第几页，打印前通过 `printRenderAll` 临时渲染全部未缩放页面到专用容器 `.print-all-pages`，配合 `src/style.css` `@media print` 规则每页从新纸页开始（最后一页除外）、隐藏顶栏/左侧导航/页码控件/悬浮关系图按钮/工具条、解除 overflow/sticky 并展开折叠详情；等待 `nextTick`、字体与两帧渲染完成后 `window.print()`，通过 `afterprint` 与兜底定时器恢复原预览模式和激活页
- 图片导出（当前页 / 全部长图）：导出图片设置对话框增加范围「当前页」（分页模式取激活页，连续模式取当前追踪页）和「全部页面拼接长图」（另保留 PNG/WebP 与 1x/2x/3x 倍率）；对未缩放页面 DOM 执行 `html2canvas`（沿用 CORS、`ignoreElements` 排除工具栏/缩略图/`.export-hide`、`onclone` 解除 sticky/overflow 与表格 `maxBodyHeight`、移除 `.is-collapsed`、去除高亮态，超 canvas 上限自动降倍率保护），文件名带页码或总页数标识，导出结束后恢复原预览 DOM 与状态

### 5.5 `src/components/` — 组件层

> 每个组件的功能说明、所在目录与全部属性代码位置见：[组件功能介绍文档](.trae/documents/component-guide.md)。

#### 5.5.1 `bases/` — 外壳、属性面板与基础业务组件

**[ComponentRenderer.vue](src/components/bases/ComponentRenderer.vue)** — ★ 组件外壳与交互中枢（编排器与预览共用）
- props：`component`、`selectedId?`、`readonly?`、`allComponents?`、`origin?`（父容器坐标原点，用于嵌套相对定位）、`ancestorIds?`（防循环）、`draggingId?`、`tableSelection?`、`parentLayoutMode?`（`'absolute' | 'flow'`，默认 `'absolute'`）、`parentFlowDirection?`（`'vertical' | 'horizontal'`）
- emits：`select` / `delete` / `move` / `moveBatch` / `resize` / `update` / `selectTableTarget` / `autoHeight` / `dragStart` / `resizeStart` / `resizeEnd`
- 外壳定位分支：① 顶层 flow 根容器 `position:relative` + 自然高度 + `minHeight`；② flow 子项 `position:relative`（或 `flowSticky` 时 `sticky`），纵向流 `width:px + maxWidth:100%`（`flowFullBleed` 时用 `--flow-inset-x` 抵消左右内边距），横向流 `flex: width 1 0px`（父级 `.flow-content.is-narrow-stacked` 时 CSS 强制 `width:100%` 且父容器切为 `column`）；③ flow 容器内 `flowPlacement:'absolute'` 局部悬浮按 `x/y` 绝对定位；④ 普通 absolute 按 `left = x - originX, top = y - originY` 定位。容器额外叠加背景图样式与 `theme` → `--article-*` CSS 变量
- 嵌套渲染：容器类型通过 `ContainerComponent` 的 `<slot />` 递归渲染 `getDirectContainerChildren`（flow 容器外再包一层 `.flow-content` flex 容器并监听 `ResizeObserver` 计算窄屏与实测高度）；按 `data-component-id` 标记组件、`data-container-flow="flow"` 标记流式容器
- 交互（`readonly` 时全部禁用）：
  - `onDragStart` 仅向编辑器上报 `dragStart`，后续移动/结束由编辑器统一处理；点击删除按钮、`.rich-text-no-drag`、`.relation-no-drag`、`.profile-no-drag` 区域不触发拖拽
  - `onResizeStart/Move/End`：右下角手柄调整尺寸，最小 20px；自适应尺寸（0）以实际渲染尺寸为起点
  - `handleClick`：选中组件
- `childComponents` 通过 `getContainedComponents` 判定；`handleDelete()` 有子组件时先 `ElMessageBox.confirm` 确认，确认后只 `emit('delete', id)` 一次，由编辑器批量删除全部后代
- 顶部工具条：浅灰组件名 + `×` 删除图标；右下角 resize 手柄
- 边框类：`has-border`（非容器，蓝色**虚线**）、`has-container-border`（容器，蓝色**实线**）、`is-selected`、`is-dragging`
- 按 `componentType` 分发渲染全部 51 种业务组件；富文本 / 表格额外接收选中态与更新事件，Timeline 接收 `allComponents`（算信源编号），事件流 / 对照板 / 社媒卡片 / 档案卡 / 数字看板 / 引文卡 / 图标聚合通过通用 `handleInnerAutoHeight` 转发 `autoHeight`（absolute 下 `height=0` 自动高度类型外壳 `height:auto`）；只读关系图额外提供「⛶ 大图」入口（`.export-hide relation-no-drag`，`clickZoom !== false` 时显示），点击在 `el-dialog` 中用深拷贝放大副本（`showControls: true`、`clickZoom: false`）自引用渲染 `<ComponentRenderer>` 覆盖全部 11 种关系图

**[PropertyPanel.vue](src/components/bases/PropertyPanel.vue)** — 右侧属性设置面板
- props：`component`、`tableSelection?`、`allComponents?`（用于判断父容器布局模式）；`localComponent` 为选中组件的 JSON 深拷贝副本，`commit()` 修改后 `emit('update')` 回写父组件
- emits：`update` / `reorder(id, action)` / `convertLayout(containerId, mode)` / `appendFlowPreset(containerId, preset)`（流重排、模式互转、快捷插入均由编辑器执行）
- 折叠面板为**手风琴模式**（`accordion`，同一时间只展开一个分组），默认展开 `基础属性`
- `createFieldSetter<T>()` 泛型工厂为各组件生成类型安全的字段更新函数；另有关系图公共字段、节点/连线/分组增删改、时间线节点、表格选中单元格等专用更新函数
- 折叠分组：
  - `基础属性`：名称 / X / Y（嵌入富文本或流内排列时隐藏；局部悬浮显示局部 X/Y）/ 宽 / 高（自动高度类型且 height>0 时提示可一键「恢复自适应高度」）/ 流内子组件附加项（流内顺序上移/下移/置顶/置底、流内排列 vs 局部悬浮、通栏显示、吸顶定位与偏移）/ 容器最小高度 / 层级深度 / 背景色 / 容器背景图片与缩放模式
  - `间距属性`：margin / padding 四方向
  - `边框属性`：宽度 / 样式 / 颜色
  - `混排属性`（仅富文本嵌入组件显示）：排版模式（自动避让/文本环绕）、环绕位置、水平对齐
  - `容器属性`：布局模式切换（流式长文 / 绝对定位海报，flow 容器内的子容器保持流式提示）、流方向/流间距/窄屏堆叠、快捷插入章节标题/横向分栏行、主题配色（4 套预设「经典蓝/金墨纸色/杂志墨绿/暗色」一键应用、可联动纸色到背景、8 个令牌取色器与纸色应用按钮）、终端类型 / PC 比例 / 最小宽度
  - `文本属性`：文本内容 / 字体 / 字号 / 颜色 / 背景色 / 加粗 / 行高 / 对齐
  - `图片属性`：图片 URL / 圆角(%) / 展示方式 / 图注说明 `caption` / 版权信息 `credit` / 来源链接 `sourceUrl` / 图注对齐 `captionAlign`（左/中/右）
  - `视频属性`：视频地址 / 封面图 / 自动播放 / 控制条
  - `时间线属性`：轨道分组（轨道增删、`name`/`color` 编辑、上下移动、删除时节点 `trackId` 归剩余首轨或清空，≥2 条生效）、节点增删改（时间、标题、描述、所属轨道下拉（tracks 非空时）、节点位置（多轨时隐藏）、内容对齐、标题 logo URL/宽高/圆角(%)、节点徽标/徽标色/时间色/标题色/描述色、配图 URL/位置/宽高/圆角）、可信状态 `status`（确定/传闻/待核实下拉）、关联信源 `sourceId`（从文章 SourceList 下拉选择）、折叠详情 `detail`、全局显示状态标签与允许展开详情开关、节点排序、方向、交替（多轨时隐藏并提示泳道内统一左轴右卡）、内容卡片等
  - `连接线属性`：颜色 / 粗细 / 起止箭头 / 箭头样式 / 方向
  - `二维码属性`：链接地址 / 尺寸 / 圆角(%) / 颜色 / 背景色 / 底部说明 `caption` / 中心 Logo `logo`（MediaUrlPicker）/ 下载按钮 `downloadable` 开关
  - `图标聚合属性`：图标增删 + 上移/下移（名称、URL、跳转链接、背景色、文字颜色、悬停提示、角标文字/颜色/位置）、重叠比例、图标大小 / 图标形状 `shape`（圆形/圆角方形/方形）/ 常显名称 `showLabel` 开关（开启自动 `height=0` 并显示名称位置选项）/ 名称位置 `labelPosition`（图标下方 bottom / 图标右侧 right）
  - `表格属性`：表头/正文颜色与行高、斑马纹/密度/表体最大高/表头吸顶（受最大高限制）/显示备注与来源开关、**列设置列表**（增删列同步行 cells，编辑列宽权重/对齐/数据类型/小数位/千分位）、选中单元格主副标题颜色覆盖与备注/来源文字/来源链接编辑
  - `事件流属性`：展示配置（含 Tab强调色 `accentColor`、允许详情展开、同步分类URL 开关）、分类列表增删改、事件列表增删改（原字段 + 来源链接 `sourceUrl`/展开详情 `detail`/条目锚点ID `anchorId`）
  - `对照板属性`：全局样式（标题/副标题/颜色/强调色/圆角/列头位置/窄屏布局 stack 或 scroll/`columnMinWidth` 单列最小宽度 0–400/底部说明）、**对照列管理**（**2–8 列**增删，上限 `MAX_COMPARISON_COLUMNS=8`、最少 2 列保护，自动同步各行 `cells` 键并清理失效 `highlightColumnId`；>4 列提示内部横滚）、分区与对照行（按列编辑 `title/subtitle/logos`、**`单元格富文本` textarea 失焦 `sanitizeRichTextHtml` 清洗提交 + 选区「加粗/斜体/列表/清除标签」按钮 + 预览**、**`内嵌图表` 子区 10 种图表下拉添加 `height:240` 清 `parentId` 与移除**、`highlightColumnId` 差异高亮、`source` 行级来源）
  - `帖子卡片属性`：卡片变体 `variant`（帖子完整互动 post / 引文变体金句引用 quote）、主题、平台名称、强调色、作者信息（名称/账号/头像/认证/发布时间/来源标识）、帖子内容与图片/视频封面、底部备注、互动数据开关与数值
  - `档案卡属性`：名称/别名/身份/简介、头像（`MediaUrlPicker`）、卡片主题与布局、字段列数、强调色、标签（逗号分隔）、来源备注、字段列表增删改与上下排序（label/value/icon）
  - `章节标题属性`：序号、标题、英文小标、导语、层级 H2/H3、锚点 ID（自动过滤非法字符 `[A-Za-z0-9_-]`）、分隔线、强调色
  - `目录属性`：目录标题、收录层级（仅 H2 / H2+H3）、「收录富文本 H2/H3 与小标题」开关（`includeRichTextHeadings !== false`）、阅读进度条、组件吸顶、强调色
  - `折叠面板属性`：样式/默认展开首项/允许多项/强调色、组件根锚点 `anchorId`（过滤 `[A-Za-z0-9_-]`）、分组增删改/上下移动/组名与组锚点（删除分组时清空引用该 `groupId` 的条目 `groupId`）、条目编辑（标题、内容、所属分组下拉、条目锚点、相关互链锚点多选可创建）
  - `信源列表属性`：列表标题；标题设置（字体支持预设/自定义、字号、颜色、前置图标 `MediaUrlPicker` 与宽高/圆角%）；列表样式（字体/字号/颜色作用于每条信源标题含链接、显示序号默认 true、每条信源前置图标与宽高/圆角%）；显示机构/日期、显示类型标签、显示可信度开关；条目增删改与上下排序（标题、机构、日期、URL、类型、可信度、备注）
  - `数字看板属性`：标题、视觉变体（plain/card/dark）、列数（auto 或 2/3/4）、数字字体、对齐、小数位、千分位、强调色；指标列表增删改（数值/前缀/单位/名称/趋势方式 manual/auto、auto 时基期值 compareValue + 小数位 trendDecimals + 实时预览 / manual 时趋势文字与方向/备注/数字颜色）
  - `引文卡属性`：引文正文、作者、职务、头像（`MediaUrlPicker`）、来源名称、来源链接、主题（light/dark/paper）、字号档位（sm/md/lg）、显示作者/来源/装饰引号开关、强调色
  - `象限气泡属性` / `甘特路线属性` / `桑基流向属性`（3 个独立结构化图表专属分组，公共字段 title/subtitle/sourceNote/sourceUrl/accentColor 后直接挂受控子面板 `QuadrantBubbleChartFields` / `GanttChartFields` / `SankeyChartFields`，`@patch` 统一走 `commit(d => Object.assign(d, patch))` 保留历史合并与 `parentId` 等基础字段；子项 id 只读展示，上下移动按钮排序不引拖拽库，删任务清依赖引用、删泳道把任务迁到首条剩余泳道（最后一条禁删）、删桑基节点级联删关联连线；非法草稿日期/超域阈值/环依赖/桑基差额等只给非阻断提示，绝不自动改 `height`）
  - `关系图属性`（前 10 种关系图共用，地图组件走「地图属性」）：恢复示例数据、公共样式（布局方式、默认节点形态、起止箭头、连线虚线、自适应缩放 + **只读缩放控件 `showControls`、自适应放大上限 `maxFitScale`、查看大图按钮 `clickZoom`**）、节点列表（文本、形态、副标题、宽高、X/Y、颜色、边框色、头像 URL、描述、标签、徽标、徽标色、文字色、层级、所属分组/分组 ID）、连线列表（起止节点、标签、颜色、粗细、形状、关系类型、起止箭头、虚线）、树形/人物分组的分组列表编辑，以及各关系图组件的专属样式配置（含事件观点关系图的中心事件、卡片尺寸、列间距、连线与标签颜色）
- 注意：富文本组件**没有**独立的属性分组，正文与内嵌组件通过组件内工具栏编辑；嵌入组件被选中时属性面板显示其基础/混排等属性

**基础业务组件**（`bases/`，统一 props：`component` + `readonly`）

| 文件 | 核心功能 |
| --- | --- |
| [ContainerComponent.vue](src/components/bases/ContainerComponent.vue) | 页面容器：`width:100%` 填充；absolute 模式 `height:100%` + `overflow-y:auto`；flow 模式 `height:auto` + `overflow:visible`，暴露 `<slot />` 承载嵌套子组件 |
| [TextComponent.vue](src/components/bases/TextComponent.vue) | 文本：字体/字号/颜色/背景/加粗/行高/对齐渲染，空内容显示占位文案 |
| [ImageComponent.vue](src/components/bases/ImageComponent.vue) | 图片：`objectFit` + 百分比圆角（0-100%）；无 `src` 显示占位块；P2-1 根为 flex 纵向，图片 `flex:1` 自适应剩余高度（自适应容器 `min-height:140px` 防塌缩），有 caption/credit/sourceUrl 任一值时底部渲染 `.image-caption-bar`（图注换行 + 版权 + 「原文链接 ↗」`<a>` 带 `rich-text-no-drag` 与冒泡拦截、`captionAlign` 对齐） |
| [VideoComponent.vue](src/components/bases/VideoComponent.vue) | 视频：`<video>` 播放、封面图、自动播放、控制条；无地址显示占位块 |
| [TimelineComponent.vue](src/components/bases/TimelineComponent.vue) | 时间线：按 `sortOrder` 排序；支持垂直/水平方向、节点独立位置与内容对齐、`alternate` 交替、7 种节点形状、标题 logo 与节点配图、卡片样式与节点颜色覆盖；P1 新增 `sourceId` 编号角标（`span.timeline-source-cite.rich-text-cite`，点击跳转信源，props 含 `allComponents?`）、`status` 状态标签与传闻/待核实虚线卡框、`detail` 折叠详情（`.tl-detail` + `.is-collapsed` 常驻 DOM） |
| [ConnectionLineComponent.vue](src/components/bases/ConnectionLineComponent.vue) | 连接线：水平/垂直方向，起止箭头三种样式（实心/空心/三角） |
| [QRCodeComponent.vue](src/components/bases/QRCodeComponent.vue) | 二维码：`qrcode.toDataURL` 生成，监听 `url/size/color/bgColor` 重新生成，支持百分比圆角；P2-3 纵向 flex 居中自然高，支持二维码中央白底圆角 `logo` 叠加（加载失败隐藏）、底部 `caption` 说明文字、`downloadable` 时渲染「下载二维码」原生 `<a download="qrcode.png">` 按钮（`.export-hide rich-text-no-drag` 不导出、不触发拖拽） |
| [IconAggregationComponent.vue](src/components/bases/IconAggregationComponent.vue) | 图标聚合：默认 `showLabel=false` 时圆形/圆角/方形图标按 `overlapRatio` 从左到右层叠（`getIconLeft` / `getTotalWidth` 计算位置与总宽），无 `src` 时显示带 `bgColor`/`textColor` 的首字或占位图标；支持角标（文字/颜色/五种位置）、悬停提示 `hoverText`；配置 `link` 的图标点击在新窗口打开（仅配置链接时阻止拖拽/选中冒泡）；P2-2 `shape`（circle→50%、rounded→iconSize*0.22 px、rect→2px）与 `showLabel=true` 非重叠 flex-wrap 名称标签（`labelPosition` bottom 上下/right 左右，12px 标签 max-width 96px 省略号），仅 `showLabel===true` 时用 ResizeObserver 测内容高 `emit('autoHeight')` |
| [EventStreamComponent.vue](src/components/bases/EventStreamComponent.vue) | 事件流：分类 Tab 与数量统计、正倒序、时间轴与来源卡片；Tab 强调色通过 `--es-accent` 跟随 `accentColor` 或主题 `--article-accent`；P1 新增 `detail` 详情折叠（`.es-detail` 常驻 DOM + `.export-hide` 按钮）、`sourceUrl` 来源卡片 `<a>` 新窗口跳转、`anchorId` 锚点与 `#` 深链定位按钮、分类 Tab 与 URL query（`es_<componentId>`）双向同步与挂载恢复；ResizeObserver 回写 `autoHeight` |
| [ComparisonBoardComponent.vue](src/components/bases/ComparisonBoardComponent.vue) | 对照板（`columns[]` 2–8 列模型，`columnMinWidth` 0–400）：CSS grid 按列宽权重对齐列头与各行 `row.cells[col.id]`；`needsHorizontalScroll`（非堆叠且列数 >4 / 设 `columnMinWidth` / `mobileLayout==='scroll'`）时组件内部横滚并按列权重算 `minWidth`；单元格统一由内部子组件 [ComparisonCellBody.vue](src/components/bases/ComparisonCellBody.vue)（不进 `ComponentType`）渲染：清洗后的 `richText` 优先，否则 `title/subtitle`，保留 `logos`，下方按显式高度直接渲染 `cell.embeds` 白名单图表（仅 10 种图表、直接 `ChartComponent` 不套外壳、点击 emit `select(embed.id)` 经 `selectedId` 描边与编辑器选中联动）；支持 `highlightColumnId` 高亮、`row.source`、窄屏 stack 优先堆叠；ResizeObserver 回写 `autoHeight` |
| [SocialPostCardComponent.vue](src/components/bases/SocialPostCardComponent.vue) | 社媒帖子卡片：浅色/深色主题、平台标识、作者头像/认证、正文（复用 `content`）、图片网格、视频封面、互动数据行（转发/评论/点赞/浏览）、底部备注；`variant === 'quote'` 引文变体隐藏平台角标/媒体区/互动数据行，正文 `.spc-content.is-quote` 左侧主题色竖条突出金句；通过 ResizeObserver 测量高度并 `emit('autoHeight')` |
| [RichTextComponent.vue](src/components/bases/RichTextComponent.vue) | 富文本：`contenteditable` 正文 + **浮层工具栏**（绝对定位 `top:-40px` 不占高度、选中或 `:focus-within` 显示、单行横向滚动；字体/字号/颜色/背景/行距/加粗/删除线/清除格式/对齐 + 「引用 [n]」按钮弹窗选已有或新建信源并插入 `<sup class="rich-text-cite">` 上标）；支持白名单组件嵌入混排；高度统一测 `bodyRef`（编辑/只读一致，工具栏与浮层不计入），`is-fixed-height` 仅非只读且 `height>0` 生效；只读态禁用编辑与拖拽 |
| [TableComponent.vue](src/components/bases/TableComponent.vue) | 表格（P1-3 增强）：保留内联编辑、图标浮层、选中 `selectTarget` 与颜色覆盖；新增 `<colgroup>` 列宽权重、列对齐（数字默认右对齐）、数字列千分位与小数位格式化（只读格式化显示、编辑 input 显示原值）、斑马纹 `zebra`、密度 `density`、单元格备注 `note` 与来源 `source`/`sourceUrl`（选中单元格内联或面板编辑）、`maxBodyHeight>0` 时表体滚动且 `stickyHeader` 表头吸顶、窄屏 `.table-scroll-box` 内部横滚（`minWidth` 最小可读宽不撑破外层）；ResizeObserver 回写 `autoHeight` |
| [StatGridComponent.vue](src/components/bases/StatGridComponent.vue) | 数字看板（P1 新增）：`prefix + value + unit` 基线对齐（单位 0.42 倍字号）、千分位与小数位格式化（非数字原样）、趋势方向颜色胶囊（up/down/flat 吃 `--article-success/danger/muted`）；`columns` 按实测宽 4/3/2/1 响应或固定列数受窄屏封顶；3 变体（plain/card/dark）与 3 种数字字体（sans/serif/mono）；强调色跟随主题；ResizeObserver 回写 `autoHeight` |
| [QuoteCardComponent.vue](src/components/bases/QuoteCardComponent.vue) | 引文卡（P1 新增）：引文按长度 >220/>360 自动降字号、`white-space: pre-line`；3 主题（dark/light/paper）+ 3 字号档位（16/20/24px）+ accent 左竖条与装饰大引号；头像/首字圆形占位、作者职务与来源（可配 `sourceUrl` 新窗口链接）、`showAuthor`/`showSource`/`showQuoteMark` 独立开关；已入富文本嵌入白名单（浮层渲染时 `@autoHeight` 回写嵌入锚点高度）；ResizeObserver 回写 `autoHeight` |
| [ProfileCardComponent.vue](src/components/bases/ProfileCardComponent.vue) | 主体档案卡：头像（加载失败/空值回退 name 首字符大写圆形占位，英文大写）、拉丁别名、身份副标、简介、字段网格（`auto` 按卡片实测宽 ≥860px 3 列、≥560px 2 列、其余 1 列，窄屏横向布局自动转纵向堆叠）、标签胶囊（`withColorAlpha` 浅底描边）、来源备注；3 主题（light/dark/paper）3 布局（horizontal/vertical/compact）；强调色留空回退 `--article-accent`；ResizeObserver 测高回写 `autoHeight` |
| [SectionHeadingComponent.vue](src/components/bases/SectionHeadingComponent.vue) | 章节标题：序号徽标 + 英文小标（大写宽字距）+ 动态 h2/h3 + 导语 + 可选强调色分隔线；根 `<section :id="anchorId">`（`scroll-margin-top:80px`），文字色吃 `--article-ink`、导语吃 `--article-muted`、强调色吃 `accentColor` 或 `--article-accent`；ResizeObserver 测高 |
| [TocComponent.vue](src/components/bases/TocComponent.vue) | 目录：按 `collectSectionHeadings(allComponents, maxLevel)` 自动列出章节标题（2/3 级缩进）、可选进度条与吸顶；捕获阶段监听 window scroll（rAF 节流）更新当前阅读节高亮与进度；点击平滑滚动到 `#anchorId` 并 `history.replaceState` 写 hash，拖拽位移 >5px 不触发跳转（不拦截 mousedown 拖拽） |
| [AccordionComponent.vue](src/components/bases/AccordionComponent.vue) | 折叠面板：`groups` 为空时与旧单层 DOM 完全一致；非空时按组序渲染非空 `.acc-group-header`（带 `id`、`scroll-margin-top:80px`，**不加** `export-hide`）与组内条目，未分组/失效 `groupId` 接末尾不加头；根 `.acc-root` 与 `.acc-item` 各设一次对应锚点 `id`；条目下方渲染 `relatedAnchors` 互链按钮（`.acc-related-links.export-hide`，按钮带 `rich-text-no-drag`）；监听 `ANCHOR_EXPAND_EVENT` 命中条目自动展开并 `nextTick` 测高；`.acc-body.is-collapsed` 常驻 DOM 供导出/打印全展开 |
| [SourceListComponent.vue](src/components/bases/SourceListComponent.vue) | 信源列表：**紧凑聚合排版**（机构/日期/类型/可信度徽标与标题同行内联排布、条目间距 0 + 细分隔线，序号固定列宽对齐且 `showNumber !== false` 时显示）；支持标题前置图标、每条信源前置图标（各自宽高与百分比圆角）与标题/列表独立字体字号颜色（列表颜色覆盖链接默认强调色）；编号由全文章 `getSourceNumberMap` 全局生成；URL 新标签页打开（阻止拖拽冒泡）；类型与可信度徽标配色吃 `--article-accent/success/warning/muted`；「正文定位」按钮（`.export-hide`）跳到正文首个对应引用上标并 `scrollAndFlash` |
| [EChartCanvas.vue](src/components/bases/EChartCanvas.vue) | 新 3 种图表共享画布：`echarts.use` 按需注册 `ScatterChart`/`CustomChart`/`SankeyChart`、`Grid/Tooltip/Legend/MarkLine/MarkArea`、`LabelLayout`、`CanvasRenderer`；`echarts.init` 指定 `renderer:'canvas', devicePixelRatio:2` 保证 html2canvas 清晰；`notMerge:true` setOption、deep watch option nextTick 重设、ResizeObserver resize 并仅在整数尺寸变化时 emit `size-change`；编辑态 `.echart-canvas:not(.is-readonly)` `pointer-events:none` 不干扰拖拽选中，卸载 dispose |
| [QuadrantBubbleChartComponent.vue](src/components/bases/QuadrantBubbleChartComponent.vue) | 象限气泡外壳：纵向 flex（header 标题/副标题单行省略 + canvas `flex:1` + 底部 `.qbc-size-legend` 尺寸点图例（`sizeLegend!==false` 时显示，圆点视觉直径按 `item.diameter*0.56` 缩放以放进 32px 行）+ sourceNote/sourceUrl footer）；从卡片 `backgroundColor` 亮度与 `--article-accent` 计算 `ChartRenderEnv` 实体色 |
| [GanttChartComponent.vue](src/components/bases/GanttChartComponent.vue) | 甘特路线图外壳：header + `EChartCanvas`（`buildGanttOption` custom series 依赖箭头与任务条）+ sourceNote/sourceUrl footer；固定 `height:100%;min-height:0` |
| [SankeyChartComponent.vue](src/components/bases/SankeyChartComponent.vue) | 桑基流向图外壳：header + `EChartCanvas` + 底部 `.skc-balance` 中转节点差额汇总条（`showBalanceHint!==false` 时显示，最多 2 行 40px，`title` 悬停看全部，差额非零用琥珀色 `.is-imbalanced`）+ sourceNote/sourceUrl footer |
| [HelloWorld.vue](src/components/bases/HelloWorld.vue) | ⚠ Vite 模板遗留，未被引用，不要在此基础上开发 |

#### 5.5.2 `relations/` — 关系图类组件（唯一存放目录）

**通用层**

| 文件 | 核心功能 |
| --- | --- |
| [RelationGraphCanvas.vue](src/components/relations/RelationGraphCanvas.vue) | `@relation-graph/vue` 运行时封装：统一实例生命周期、options/data 快照同步、`lineStylePatch` 连线样式热更新、`fitView` 居中适配、`miniView`；`readonly` 禁用节点拖拽但保留平移/缩放；P1 新增 `showControls` 缩放控件显隐（10 个 wrapper 统一传 `readonly ? component.showControls === true : component.showControls !== false`）、`maxFitScale`（fitView 后读 `canvasZoom`/`getNodesRectBox` 计算并 `setZoom` 放大）、根节点 `role="application"`/`aria-label`/`tabindex="0"` 键盘交互（方向键平移、`+/-` 缩放、`0` 适配） |
| [RelationLayoutCanvas.vue](src/components/relations/RelationLayoutCanvas.vue) | 自定义布局画布：渲染 `RelationLayoutResult` 节点、SVG 连线、分组面板与分区框；`baseScale` 按 `fitToBox` 与组件宽高计算整体缩放（上限 `maxFitScale ?? 1`、下限 0.15）；同样支持 `showControls`、`ariaLabel`、`readonly` 与键盘方向键/`+/-`/`0` |
| [RelationNodeView.vue](src/components/relations/RelationNodeView.vue) | 关系图节点通用视图：支持 circle / photoRect / textCircle / rect / card / pill / plain 七种形态，展示头像或首字占位、标题、副标题、描述、标签、徽标，根元素带 `:aria-label` |
| [relationGraphOptions.ts](src/components/relations/relationGraphOptions.ts) | 业务连线 → relation-graph `JsonLine` 转换：`toRGLineShape()`、`buildRelationJsonLine()`（统一处理箭头、虚线、粗细、形状覆盖） |

**11 个关系图组件**（前 10 个共用 `RelationGraphNode`/`RelationGraphLine` 结构；第 11 个 `MapRelationGraph.vue` + `MapRelationCanvas.vue` 使用 `MapRelationGraphProps` 独立地图锚点/信息卡模型；props 均含 `component` + `readonly`）

| 文件 | 渲染方式与核心功能 |
| --- | --- |
| [PersonRelationGraph.vue](src/components/relations/PersonRelationGraph.vue) | `RelationGraphCanvas`；力导向（force）或固定坐标（fixed）布局；曲线连接点（boundary/ltrb/lr/tb）、标签沿路径、重复连线间距、连线样式热更新；节点使用 `RelationNodeView` |
| [PersonMultiRelation.vue](src/components/relations/PersonMultiRelation.vue) | `RelationGraphCanvas`；树形（tree）或固定坐标布局；同一对人物多条平行连线及间距控制、水平/垂直节点间距、连线形状与标签位置 |
| [OrgRelationGraph.vue](src/components/relations/OrgRelationGraph.vue) | `RelationGraphCanvas`；树形布局 + 展开层级（1-4）、缩略图（MiniView）、层级配色、卡片宽度、节点展开/收起 |
| [HorizontalHierarchy.vue](src/components/relations/HorizontalHierarchy.vue) | `RelationGraphCanvas`；folder 水平层次布局、正交折线、连线起始偏移热更新、文件夹图标、节点展开/收起 |
| [TreeRelation.vue](src/components/relations/TreeRelation.vue) | `computeTreeRelationLayout` 计算分组/树节点坐标后交由 `RelationGraphCanvas` 以 fixed 布局渲染；支持分组标题节点、运行时节点折叠（不随文章保存）、分组间距与连线圆角 |
| [HandDrawnRelationGraph.vue](src/components/relations/HandDrawnRelationGraph.vue) | `RelationGraphCanvas`；center 分层布局；可开关手绘风格（CSS/SVG 滤镜、边框样式 rough/pencil/thick、背景纹理 paper/diagonal/grid/dots）；节点展示标题/副标题/描述/标签/徽标/头像 |
| [FamilyTree.vue](src/components/relations/FamilyTree.vue) | `computeFamilyTreeLayout` + `RelationLayoutCanvas`；代际垂直分层、配偶并排、子女汇流总线、亲子/配偶连线类型与关系标签 |
| [ProfileGroupGraph.vue](src/components/relations/ProfileGroupGraph.vue) | `computeProfileGroupLayout` + `RelationLayoutCanvas`；主人物档案卡 + 分组面板（家人/搭档/元老等）+ 分组档案卡列表 |
| [MindMap.vue](src/components/relations/MindMap.vue) | `computeMindMapLayout` + `RelationLayoutCanvas`；根节点识别、左右/单侧分支方向、层级间距、分支间距、分区虚线框 |
| [EventOpinionGraph.vue](src/components/relations/EventOpinionGraph.vue) | `computeEventOpinionLayout` + `RelationLayoutCanvas`；中心事件卡片居中、观点卡片左右分列、从卡片边缘到边缘的带标签箭头连线、中心/观点卡片尺寸与列间距配置 |

#### 5.5.3 `editor/`、`preview/` 与 `dialogs/` — 第二阶段工作区与对话框子组件（非业务组件库，不计入 51 种组件）

| 文件 | 核心职责 |
| --- | --- |
| [QuadrantBubbleChartFields.vue](src/components/editor/QuadrantBubbleChartFields.vue) | 象限气泡受控字段子面板：props `component: QuadrantBubbleChartProps`，emit `patch: Partial<QuadrantBubbleChartProps>`（不自持深拷贝分叉状态）；坐标范围/阈值与超域提示、4 象限名称与开关、`points` 增删改/上下移动（`id` 只读展示，`createChartItemId('point_')`） |
| [GanttChartFields.vue](src/components/editor/GanttChartFields.vue) | 甘特受控字段子面板：props `component: GanttChartProps`，emit `patch`；视图窗口校验、开关、泳道增删改/上下移动（最后一条禁删，删除泳道把其任务迁到剩余首条泳道并同一 patch 提交）与任务增删改（`laneId` 下拉、`dependencies` 多选其他任务 `id`、删任务同步清理其他任务 `dependencies`、进度 0–100、行内日期错误与 `estimateRecommendedGanttHeight` 高度建议提示，不自动改 height） |
| [SankeyChartFields.vue](src/components/editor/SankeyChartFields.vue) | 桑基受控字段子面板：props `component: SankeyChartProps`，emit `patch`；`unit`/`nodeWidth`/`nodePadding`（4–40 对应 nodeGap）/`showBalanceHint`、实时差额预览与 `collectSankeyRenderWarnings` 提示、节点增删改/上下移动（删节点级联删关联 links）与连线编辑（`source`/`target` 节点下拉、`value`、说明） |
| [PageTabStrip.vue](src/components/editor/PageTabStrip.vue) | 编辑器 `.canvas-area` 顶部贴边紧凑页签条：props `pages`、`activePageId`；数字页签 `1..N` + `+` 新增 + 右端「页面设置」图标；悬停提示 `第 N 页 · 页面标题`，下拉/右键菜单（重命名/复制/左移/右移/页面设置/删除，仅 1 页禁删）；emits `select` / `add` / `rename` / `duplicate` / `move` / `remove` / `settings`，状态与历史由 `ArticleEditor` 统一处理 |
| [PageSheet.vue](src/components/preview/PageSheet.vue) | 单页纸张容器：props `page`、`allComponents`（全篇扁平组件供信源/时间线编号）、`chrome`、`pageIndex`、`totalPages`、`documentTitle`、`exportMode?`；计算该页预览宽高与纸张高度，渲染文档级页眉/页脚/`第 X / Y 页`（`pointer-events: none`，打印可见）与该页 `ComponentRenderer readonly` 递归树，向上 emit `height-change(pageId, height)` 供外层缩放占位计算 |
| [PageThumbnail.vue](src/components/preview/PageThumbnail.vue) | 单页缩略图卡片：props `page`、`pageIndex`、`totalPages?`、`active?`、`chrome?`、`thumbWidth?`（默认 192）；接近可视区才挂载内部 `ComponentRenderer readonly` 缩略树（外层固定尺寸不变），克隆页面数据关闭视频 `autoplay`、关系图 `showControls` 与吸顶，超框底部裁切；点击 emit `select(pageId)` |
| [OutlineTree.vue](src/components/preview/OutlineTree.vue) | 跨页目录结构树：props `pages`、`activePageId`、`activeAnchorId`、`documentTitle`；按页分组收集各页 `sectionHeading` H2/H3（页标题空回退首章节标题或「未命名页面」，单页扁平展示），支持分组展开/收起与 >20 页默认只展开当前组；emits `navigate-page(pageId)` / `navigate-anchor(anchorId)` |
| [AiCreateImportDialog.vue](src/components/dialogs/AiCreateImportDialog.vue) | AI 创作与导入统一对话框：第一步创作需求单（主题必填等 `AiCreationBrief` 字段）→ 本地生成并复制/下载完整 Agent 提示词（`.txt`）、JSON Schema（`.schema.json`）与最小示例 JSON；第二步粘贴 JSON 或拖入/选择 `.json` 文件 → 调 `parseAndValidateImport` 展示文档摘要（标题/页数/组件总数/类型统计/信源数/警告与错误数）与按错误/警告分组的路径化报告；有 error 禁用保存，仅警告可确认继续；`result.ok` 摘要下方默认勾选 `autoPaginateByPaper`「按纸高自动拆分超页流式页（整组件拆分，不切断内部）」，实时 computed `paginationPreview` 展示原 N 页 → 分页后 M 页、oversized/keptAbsolute 提示及独立分页 warnings 提示区（**不影响 `canSubmit`**）；公共 `buildFinalImportPages(normalizedPages)` 先按开关调 `paginatePagesByPaperHeight` 再调 `normalizePagesCitations`（含引用与 `note` 说明编号规范化），供「创建新文档」（新 ID，默认 `status:'pending_review'`、`origin:'ai'`，可选草稿，`creator` 缺省 `'AI 生成'`）与「应用到当前画布」emit 统一调用（后者保留当前 ID/创建者/时间/审核状态、压一步撤销、不立即写 localStorage） |
| [PageSettingsDialog.vue](src/components/dialogs/PageSettingsDialog.vue) | 页面设置对话框：编辑当前页标题、`paperPreset`、`orientation`（A4/Letter 方向）、`custom` 宽高（仅 custom 可编辑）、是否将纸张规格应用到全部页、是否将当前页主题应用到全部页，以及文档级 `pageChrome`（页眉开关与文字、页脚开关、页码开关）；应用前若新尺寸导致 absolute 组件越界先提示数量并确认 |

### 5.6 `src/config/` 与静态资源

- **[componentPreviews.ts](src/config/componentPreviews.ts)**：`COMPONENT_PREVIEW_MAP: Record<ComponentType, string>`，把 51 种组件类型映射到 `/component-previews/*.svg`；`Record<ComponentType, ...>` 会在新增类型时强制补全。预览图位于 `public/component-previews/`，可直接覆盖同名文件或修改映射路径（支持 png/jpg/webp/svg 或完整 URL）。
- **[main.ts](src/main.ts)**：创建应用，注册 Element Plus 与 Router，引入 `element-plus/dist/index.css`、`@relation-graph/vue/style.css`、`./style.css`。
- **[App.vue](src/App.vue)**：仅 `<router-view />`。
- **[style.css](src/style.css)**：全局样式与 `#app` 弹性布局。
- **`src/assets/*`**：Vite 模板遗留，未被引用，不要在此基础上开发。

## 6. 核心数据流

多页 canonical 主链路：编辑态 **`pages -> activePage.components -> ComponentRenderer`**；持久化与预览态 **`saveArticle -> canonical pages -> ArticlePreview`**。

```
左侧组件库 dragstart(dataTransfer: componentType)
        ↓ drop（当前激活页画布，findContainerAtPoint 在当前页 components 内命中容器）
ArticleEditor.onDrop → 工厂生成组件 → 写 parentId / zIndex / 流内槽位或坐标 → activePage.components（pages 内）
        ↓                                    ↑
pages -> activePage.components -> ComponentRenderer（当前页按 parentId 嵌套递归渲染）
                                         PropertyPanel / 右侧页面工具（update / reorder / convertLayout / 跨页移动复制）
  ├─ flow 容器：.flow-content flex 排列，重排改当前页数组顺序；absolute 容器：按 origin 定位子项
  ├─ 自动高度组件（富文本/表格/事件流/档案卡等）：测高 emit autoHeight（回写当前页，不入撤销栈）
  └─ 跨页共享数据（信源编号 / 全篇 Toc）：inject ARTICLE_DOCUMENT_COMPONENTS_KEY / ARTICLE_DOCUMENT_PAGES_KEY
        ↓
ArticleEditor.handleSave → buildNormalizedPagesForSave(pages)（各页高度 / normalizeCitationHtml 引用编号 / 各页 containerConfig 同步，不双写顶层 components）
        → saveArticle()（内部 normalizeArticle）→ 写入 localStorage 的 canonical pages（键 next_event_show_articles）
        ↓
saveArticle -> canonical pages -> ArticlePreview（normalizeArticle 读取 pages → PageSheet / PageThumbnail 按页 readonly 渲染 + ARTICLE_NAVIGATOR_KEY 跨页引用/目录跳转）
        → 打印临时全页未缩放渲染（.print-all-pages）/ html2canvas 导出当前页或全部页面拼接长图
```

编排器与预览页**共用同一套 `ComponentRenderer` + 业务组件**，这是「预览效果与设计器一致」验收标准的实现基础；新增组件时必须同时接入 `ComponentRenderer` 的分发分支和 `PropertyPanel` 的属性分组（当前业务组件总数 51 种）。页面纸张框、缩略图与目录树只是多页外层包装（`PageSheet` / `PageThumbnail` / `OutlineTree`），不替代 `ComponentRenderer` 的组件分发职责。

## 7. 开发约定与注意事项

1. **禁止使用 `enum`**：`tsconfig.app.json` 开启 `erasableSyntaxOnly`，必须沿用「常量对象 + 同名联合类型」写法。
2. **未使用变量/参数会导致编译失败**：`noUnusedLocals`、`noUnusedParameters` 已开启，删除功能后务必清理导入与变量。
3. **组件 ID 格式**：组件 `组件类型_UUID`；子项 `node_UUID` / `icon_UUID` / `line_UUID` / `group_UUID` / `column_UUID` / `row_UUID` / `cell_UUID`，事件流 `category_UUID` / `item_UUID`，对照板 `section_UUID` / `row_UUID` / 列 `col_UUID`，档案卡字段 `field_UUID`，信源条目 `source_UUID`，数字看板条目 `stat_UUID`，折叠面板分组 `accgroup_UUID`，时间线轨道 `track_UUID`（关系图统一用 `createRelationId()` 生成）。
4. **组件属性必须是纯数据**（可 JSON 序列化），`PropertyPanel`、`RichTextComponent`、`TableComponent` 均依赖 `JSON.parse(JSON.stringify())` 做深拷贝。
5. **父子关系统一口径（显式 `parentId`）**：所有判定集中在 `src/utils/layout.ts`。
   - 父级归属只认 `parentId`（非空、不等于自身、指向**同一页 `page.components` 内**存在的容器组件且不成环，**禁止跨页 `parentId`**），禁止再按 `x/y` 空间包围盒推断持久父子关系。
   - 渲染层级：画布/预览只渲染 `getTopLevelComponents`（无有效 `parentId`）；容器内部只渲染 `getDirectContainerChildren`（保持数组顺序）。顶层 flow 根容器 `position: relative` 自然流式定位并撑开 `.canvas`（`.canvas.has-flow-root`）与 `.preview-content` 高度；absolute 子组件按 `origin` 换算相对坐标；flow 容器内子组件传入 `parentLayoutMode="flow"`。
   - 空间包含只用于交互瞬间的落点命中（`findContainerAtPoint`：优先按 DOM rect 找面积最小容器，排除被拖组件及其后代）。
   - 流式顺序：`getDirectContainerChildren` 的数组顺序即 flow 渲染顺序；流内重排 / 新增只重排同组兄弟对应的数组槽位（不改动无关组件索引，不影响富文本 embeds，因为 embeds 存在各自 `RichTextProps.embeds` 中）。
6. **z-index 规则**：新组件 zIndex = 父组件 zIndex + 1；无父组件时为 1。
7. **拖拽与父子同步**：组件拖拽的 `mousemove/mouseup` 由 `ArticleEditor` 统一监听；absolute 拖拽通过 `moveBatch` 同步移动非流式后代，拖拽结束按鼠标落点 `findContainerAtPoint` 更新 `parentId` 与 `zIndex`；flow 子组件拖拽进入 `flowReorder` 会话，通过 `.canvas` 上的 CSS 变量 `--flow-drag-dx/dy` 给被拖组件加 `transform` 实时跟手（不改变文档流占位），同时绘制 `position: fixed` 插入指示线、不改兄弟位置，mouseup 一次性重排数组槽位并清理位移状态。点击 `.rich-text-no-drag`、`.relation-no-drag`、`.profile-no-drag`、删除按钮不触发组件拖拽。
8. **自动高度**：`height=0` 表示自适应；支持类型统一在 `layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES` 维护。富文本高度统一测量 `bodyRef`（编辑态与只读态一致，工具栏为不占高度的绝对定位浮层）；flow 容器宽度自适应、子项高度强制 auto（`height=0`），容器 `autoHeight` 回写实测高度；absolute 容器按 `computeAutoHeightUpdates` 扩展（使用交互基线避免重复累加），flow 容器跳过溢出扩展。容器「布局模式」切换由编辑器 `convertContainerLayout` 在改字段前测量 DOM rect 完成互转。
9. **边框视觉**：非容器组件默认蓝色虚线，容器组件默认蓝色实线，仅编辑态显示，预览态（`readonly`）不显示。
10. **保存与预览**：保存只写数据 + 提示，不跳转；预览必须先保存（依赖 `articleId`）。
11. **文章标题必填**，为空时保存被拦截。
12. **关系图组件约定**：所有关系图组件与运行时封装统一放在 `src/components/relations/`，引用方必须从该目录引用；共 10 个关系图组件（`RELATION_GRAPH_TYPES`），其中家族谱系图/人物分组档案图/思维导图/事件观点关系图使用 `RelationLayoutCanvas` + `src/utils/relationLayouts.ts` 的自定义布局；`@relation-graph/vue` 的类型解析依赖 `tsconfig.app.json` 的 `paths` 映射到 `src/types/relationGraphLib.d.ts`，不要删除；`readonly` 态禁用节点拖拽但保留平移/缩放/展开收起；关系图节点/连线/分组均为纯数据。
13. **富文本嵌入白名单**：仅 `EMBEDDABLE_RICH_TEXT_TYPES`（当前代码共 10 种：image/video/timeline/connectionLine/qrcode/iconAggregation/quoteCard/callout/accordion/audio）可拖入富文本；正文使用 `.rich-text-embed-anchor` 锚点占位，嵌入组件数据存放在 `RichTextProps.embeds`；删除嵌入组件需同步移除正文锚点（`removeEmbedComponentDeep`）。
14. **参考线 / 表格选中态为编辑器交互态**：`guides`、`tableSelection`、树形关系折叠状态不随文章保存。
15. **图标聚合跳转**：仅配置 `link` 的图标在点击时阻止拖拽/选中冒泡并新窗口打开，无链接时保持组件可拖拽、可选中。
16. 改动后先执行 `npx vue-tsc -b --force` 做类型检查，再启动 `npm run dev` 验证。
17. **图片/图标/头像/封面/背景图/视频资源引用**：属性面板与表格图标浮层统一支持「网络 URL + 选择本地文件 + 本地素材库（`src/assets/demo-img`）」（复用 `bases/MediaUrlPicker.vue` 与 `utils/localMedia.ts`）。本地图片内嵌为 DataURL（大图自动压缩至最长边 1600px 转 WebP，SVG/GIF 原样保留），可持久化到 localStorage 且 html2canvas 导出不受跨域污染；本地视频内嵌限 2.5MB 以内并在超大时明确提示。注意多值字段（对照板媒体、多头像）按换行或全角逗号分隔，切勿用半角逗号切分 DataURL。
18. **引用与主题令牌**：正文引用上标为 `<sup class="rich-text-cite" data-cite-id="...">`，编辑/预览根 DOM 采用**捕获阶段**（`@click.capture`）事件委托跳转（普通 `@click` 会被 `ComponentRenderer` 的 `@click.stop` 拦截）；删除 SourceList 条目或 SourceList 组件后 `nextTick` 统一重排编号与断链 `[!]`，保存前对所有 RichText `content` 执行 `normalizeCitationHtml`，并将每页 `page.containerConfig` 同步为该页实际根容器副本（canonical v2 不双写顶层 `containerConfig`/`components`）。主题令牌通过容器根 `--article-*` CSS 变量级联，子组件不要硬编码蓝色强调色；事件流 Tab 强调色用 `--es-accent`（`accentColor` 留空时回退 `var(--article-accent, #2f6bff)`）；关系图缩放按钮边框/悬停用 `--article-line` / `--article-accent`。长图导出 `ignoreElements` 与 `onclone` 排除工具栏/缩略图/交互按钮（`.export-hide`），并解除 sticky 与 overflow 限制。
19. **P1 模型与交互约定**：① 对照板为 `columns: ComparisonColumn[]`（编辑器 **2–8 列**，`MAX_COMPARISON_COLUMNS = 8`，导入 >8 列不截断不报错）+ `row.cells[columnId]` 键控模型（`row.cells` 是对象非数组），**不做 left/right 旧字段兼容镜像**；增删列必须同步所有分区所有行的 `row.cells` 并清理失效的 `row.highlightColumnId`；`columnMinWidth`（0–400）与 `>4` 列触发组件内部横向滚动（`needsHorizontalScroll`），窄屏 `isStacked` 优先堆叠；单元格 `richText`（`sanitizeRichTextHtml` 清洗）非空优先于 `title/subtitle` 显示，`cell.embeds` 仅允许 `COMPARISON_CELL_EMBEDDABLE_TYPES` 10 种图表（独立于 `EMBEDDABLE_RICH_TEXT_TYPES`），不设 `parentId`、不用 `data-embed-id`、ID 全篇唯一且不重复放进 `page.components`；② 富文本嵌入引文卡时，除 `EMBEDDABLE_RICH_TEXT_TYPES` 外还须同步 `RichTextComponent.vue` 的 `createEmbedComponent` 与浮层分发分支，浮层 `@autoHeight` 要回写嵌入锚点高度避免正文重叠；③ 折叠类详情（事件流 `.es-detail`、时间线 `.tl-detail`、折叠面板 `.acc-body`）使用 `.is-collapsed` 常驻 DOM + `.export-hide` 按钮，保证长图导出 `onclone` 与打印 CSS 展开完整内容而按钮不导出；④ 关系图只读态缩放控件显隐统一在 10 个 wrapper 传 `:show-controls="readonly ? component.showControls === true : component.showControls !== false"`，大图弹窗由 `ComponentRenderer` 自引用渲染 `showControls: true, clickZoom: false` 的放大副本；⑤ 移动端（`terminal === 'mobile'`）预览宽度收敛在 370px 以内，窄屏组件自适应优先依赖各自 ResizeObserver 实测内容宽而非视口媒体查询。
20. **P2 模型与编辑器约定**：① P2 仅增强图片/图标聚合/二维码/社媒卡四个存量组件（后续 P0 已新增 10 种图表组件与 6 种内容组件，再补 `chatDialog`/`mapRelationGraph` 及 3 种结构化图表后当前组件总数 51 个）；② 撤销重做记录 `{ pages, activePageId }` 全页快照（选中态、`guides`、`tableSelection` 不进历史，单纯切换激活页不压栈），自动高度回写 `handleAutoHeight` 绝不压栈以免产生冗余历史步；新增离散改数据的入口须先 `pushHistorySnapshot()`，会话型拖拽/缩放须走 `handleInteractionStart/End`；③ 自动保存是**临时编辑器开关态**，不进 `Article` 数据模型也不写 localStorage 持久化勾选状态，每次进入编辑器默认不勾选、默认 10 秒，仅勾选时定时直存正式文章（`saveArticle`）；④ P2 按计划**明确不做延后观察池项**——多选、对齐/等距分布（P2-5 只做 Undo/Redo）与多版本快照历史/差异对比（P2-6 只做自动保存）均未实现，不要误认为遗漏而补建（第二阶段的本地审核状态流同样不做发布快照隔离）。
21. **3 种结构化 ECharts 图表（`quadrantBubbleChart`/`ganttChart`/`sankeyChart`）约定**：① 各自独立 Props 接口与业务外壳，不走 `ChartProps`；`ComponentRenderer.vue` 与 `PropertyPanel.vue` 的旧图表判断必须用 `CHART_PROPS_COMPONENT_TYPES`（10 种），而 `articleValidation.ts` 的 `CHART_KIND_BY_TYPE` 与 `COMPARISON_CELL_EMBEDDABLE_TYPES` 也仍只含旧 10 种（新 3 图严禁放进 `RichText.embeds` 或对照板 `cell.embeds`）；② 固定像素高度（默认 400/460/400，width 640、padding 12、白底圆角 12），不入 `AUTO_HEIGHT_COMPONENT_TYPES`；所有 option `animation:false`，经 `EChartCanvas.vue` 用 canvas + `devicePixelRatio:2` 渲染以适配 html2canvas 导出；③ 纯函数构建模块 `src/utils/{quadrantBubbleOption,ganttOption,sankeyOption}.ts` 与 `chartCommon.ts` 只 type-import ECharts 类型，可在 Node 直接跑断言；双归一化分离：本地读存 `hydrateComponentDefaults` 走 lossless（保留草稿非法日期字符串、`value<=0` 连线等，不删草稿），导入 `normalizeComponentTree` 走 forImport（返回 `{ value, issues }`，非空子项 ID 重复报阻断 `error`，数据/拓扑/越域问题给非阻断 `warning`，清洗后二次执行幂等 0 issues，且只把 `*_PROP_KEYS` 拷到已规范化的 `merged` 上以保留 `parentId` 与间距）；④ 子项 ID 规则：`points[].id`(`point_UUID`)、`lanes[].id`(`lane_UUID`)、`tasks[].id`(`task_UUID`)、桑基 `nodes[].id`(`node_UUID`) 均为**组件内唯一**（非全篇组件 ID 维度，克隆/跨页复制组件后内部 `laneId`/`dependencies`/`source`/`target` 引用自洽，互不干扰），桑基 `links` 无 id；⑤ HTML tooltip 字符串一律经 `escapeHtml`/`escapeTooltipText` 转义（`\n` 在转义后转 `<br/>`），canvas `label.formatter` 不做 HTML 转义；canvas 内绝不传 CSS `var()`，文字/线条色按卡片 `backgroundColor` 亮度与强调色算实体色；⑥ 外部 `sourceUrl` 必须经 `sanitizeChartSourceUrl` 过滤危险协议；甘特依赖箭头常驻画布 custom series（不用 JS 算临时 DOM 线），导出长图自动包含。
21. **canonical `pages` 唯一数据源与迁移口径**：文章的规范组件数据只存放在 `pages[i].components`（每页扁平数组含根容器与页内 `parentId` 后代）。旧顶层 `Article.components` / `Article.containerConfig` 仅是可选的旧存档/导入输入字段，`normalizeArticle` 会把无合法 `pages` 的旧单页包装为 1 页（推断纸张预设、补齐 `containerConfig` 与 `pageChrome` 默认值、深拷贝返回不污染模块级预置 JSON 原对象）并剥离旧顶层字段；新保存（`buildNormalizedPagesForSave` + `saveArticle`）只写 `schemaVersion: 2` 与 `pages`，**绝不双写顶层 `components`/`containerConfig`**。读文章统一走 `getAllArticles`/`getArticleById`（内部 `normalizeArticle`），跨页 `parentId` 一律禁止。`saveArticle` 遇到 localStorage 配额超限抛 `StorageQuotaError`，调用方须给出可操作的「导出当前 JSON 备份」入口而非笼统报失败。
22. **跨页共享组件与上下文注入**：布局归属（`parentId` 父子、流式子项顺序、拖拽落点 `findContainerAtPoint`）仍**只在当前页组件集合内判定**，不要拿全篇扁平列表去算页内落点；而信源收集与编号（`collectArticleSources` / `getSourceNumberMap`）必须使用按页序拼接的 `flattenPageComponents(pages)` 全篇扁平列表，确保信源编号跨页唯一连续。跨页共享组件（`SourceListComponent`、`TimelineComponent` 的 `sourceId` 角标、`TocComponent`）与跨页跳转统一使用 `src/utils/articleContext.ts` 的注入上下文（编辑器与预览页均已 `provide`，组件未注入时回退原逻辑）：
    - `ARTICLE_DOCUMENT_COMPONENTS_KEY`：全文章扁平组件 `ComputedRef<ComponentProps[]>`（信源编号与角标共用）；
    - `ARTICLE_DOCUMENT_PAGES_KEY`：全文章页面 `ComputedRef<ArticlePage[]>`（配合 `collectDocumentHeadings(pages, maxLevel)` 逐页收集 H2/H3，避免多页根容器 `x/y` 相近导致跨页标题错序）；
    - `ARTICLE_NAVIGATOR_KEY`：跨页导航器 `ArticleNavigationHost`（`navigateToPage` / `navigateToAnchor` / `navigateToSource` / `navigateToCitation` / `navigateToNote?` / `navigateToNoteReference?`）。`TocComponent` 点击章节、`SourceListComponent`「正文定位」在预览页统一走导航器，分页演示模式先切到目标页再滚动；编辑器内点击引用上标若信源在异页，同样先切 `activePageId` 再下一帧 `scrollAndFlash`。
23. **复制与跨页复制的 ID 重映射**：复制页面（`clonePageWithNewIds`）、跨页复制组件（`copyComponentSubtreeToPage`）或任何深拷贝组件子树的逻辑，**必须重新生成所有被复制组件 ID、富文本 `embeds` 内嵌入组件 ID 与对照板所有 `cell.embeds` 内嵌图表 ID（同时清空其 `parentId`），同步把正文锚点中的 `data-embed-id` 改为新嵌入 ID，同时保留 `data-cite-id` 与 `data-note-id` 不变**（继续指向原 `SourceItem.id`）。统一复用 `articlePages.ts` 的 `remapRichTextEmbedIds` / `remapClonedComponents`，禁止只改外层组件 `id` 而漏改 `embeds` 或正文 `data-embed-id`。跨页**移动**（`moveComponentSubtreeToPage`）不重新生成 ID，只把根项 `parentId` 改到目标页合法根容器并保证整棵子树同页归属。
24. **系统统一命名**：对外展示与文档说明中的系统名称统一写作「下一代文档创作系统(NextDocCreator)」，英文标识统一为 `NextDocCreator`；Logo 统一为蓝紫渐变底白色 `N` 标识（`public/favicon.svg`、列表页与编辑器品牌区）。浏览器 `localStorage` 键（`next_event_show_articles` / `next_event_show_builtin_seeded_ids`）与仓库目录名 `next-event-show` 属于历史数据/路径标识，保持不变以免丢失已有数据。
25. **本地审核发布工作流与保存边界**：状态固定为 `draft`（草稿）→ `pending_review`（待审核）→ `published`（已发布），只能通过显式状态操作流转，统一调用 `articleWorkflow.ts` 的纯函数 `buildStatusTransition(article, action, reviewComment?)` 后由调用方 `saveArticle` 持久化（入口在列表「更多」菜单、编辑器顶栏状态区、预览页审核操作条三处一致）：

    | 当前状态 | action / 操作 | 下一状态 | 规则 |
    | --- | --- | --- | --- |
    | `draft` | `submit`（提交审核） | `pending_review` | 校验标题非空，编辑器内先保存当前内容，`submittedAt = now` |
    | `pending_review` | `publish`（通过并发布） | `published` | 只允许从待审核状态执行（草稿不可跳过送审直接发布），`reviewedAt = publishedAt = now`，清空 `reviewComment` |
    | `pending_review` | `reject`（驳回为草稿） | `draft` | **必须填写 trim 后非空的审核意见**，写入 `reviewComment` 与 `reviewedAt`；编辑器再次打开显示该意见供修改后重新送审 |
    | `pending_review` | `withdraw-review`（撤回送审） | `draft` | 无需审核意见，状态回草稿 |
    | `published` | `unpublish`（撤回发布） | `draft` | 二次确认后回草稿，清除 `publishedAt`，撤回后不再以已发布标识展示 |

    **手动保存与自动保存只保存内容与时间戳，绝不擅自改变审核状态**（只有显式状态按钮改变状态）。本地模式的发布边界：**不做发布快照隔离**、**不做公网/服务器在线托管**、不生成独立 HTML 发布包、不做多版本快照历史——同一文档后续修改内容并保存会**直接更新预览内容**（编辑器对已发布文档显示轻提示，如需重新走审核须先「撤回发布」）。非已发布文档预览页提供「只读阅读模式」便于审阅演示。

26. **主题令牌 = 8 色（必填）+ 排版令牌（可选）与 7 种视觉风格**：`ContainerThemeTokens` 在 8 个颜色键之外新增可选排版键 `fontHeading` / `fontBody`（CSS `font-family` 值）、`headingWeight`、`fontSizeH2` / `fontSizeH3` / `fontSizeBody`、`lineHeightBody`、`headingDecor`（常量对象 `ThemeHeadingDecor`：`divider` / `top-rule` / `left-bar` / `underline` / `double-rule` / `plain`）、`radius`、`cardShadow`（`ThemeCardShadow`：`none` / `soft` / `strong`）；旧数据只含 8 色仍然合法。预设与工具函数集中在 `src/utils/themePresets.ts`（`VISUAL_STYLE_PRESETS` 7 种风格：杂志编辑风 / 报刊风 / 年报风 / 学术风 / 极简风 / 手账手绘风 / 深色科技风；`mergeThemeTokens` 逐字段清洗合并；`buildThemeCssVars` 输出 `--article-*` 变量，**只输出已提供的排版键**，未提供的由组件样式 `var(--article-*, 回落值)` 保持原外观，因此组件读取令牌时必须带回落值）。章节标题装饰由 `ComponentRenderer` 在容器外壳输出 `data-theme-decor`，`SectionHeadingComponent` 的非 scoped 样式按该属性覆盖。属性面板「视觉风格」按钮整体替换 theme（`经典蓝` 与「仅换配色」预设保留已设置的排版键）。AI 需求单新增 `visualStyle`（默认 `agent-choice`），提示词第九节输出所选风格的完整 `theme` 令牌并附「章节版式节奏」规则（6 种版式型 A–F；相邻一级章节版式型不同、正文页数 ≥3 时至少 4 种，禁止连续 3 个以上无版式变化的全宽等宽组件）；导入校验对 `theme` 统一走 `mergeThemeTokens`，非法排版键丢弃。**第三步布局引擎升级（网格 / 文字多栏 / 比例占宽）与第四步版式模板库尚未实施，不要误认为已支持 `layoutMode: 'grid'` 等能力。**

### 给 AI 生成文章的建议约定（默认使用 flow 流式长文）

- **首选 `layoutMode: 'flow'`（流式长文）而非绝对定位海报**：流式下组件按 `components` 数组顺序自上而下排列，AI 不需要推算 `x/y` 和文字渲染高度，避免预估高度不准导致的文字重叠、遮挡和超宽；富文本、表格、事件流、档案卡、数字看板、引文卡、章节标题、目录、信源列表等自动高度组件设 `height: 0` 即可随内容自适应，容器高度也随文档流自然撑开；目录/锚点严格按流顺序生成，横向分栏在窄屏自动堆叠，导出长图稳定。只有短篇幅、固定版式海报（参考 `dreameJdArticle.json`）才用 `'absolute'`。
- **根容器推荐配置**：`layoutMode: 'flow'`、`flowDirection: 'vertical'`、`flowGap: 24`（间距统一由 `flowGap` 控制）、`flowStackOnNarrow: true`、`width`（如 PC 1000~1100）、`minWidth` 与 `width` 保持一致、`height: 0`，需要统一视觉风格时设置 `theme`（如金墨纸色 `accent: '#8A6A24', paper: '#F7F4ED'`）。旧单页顶层 containerConfig 已迁移为每页 `page.containerConfig`（同步该页根容器深拷贝），多页 JSON 写在每页 `containerConfig` 字段即可（或由导入规范化自动同步），无需在顶层双写 `Article.containerConfig`。
- **子组件通用约定**：
  - 子组件必须显式写 `parentId` 为所属容器 `id`（不能只靠坐标重叠推断归属）；子组件在 `components` 数组中的先后顺序就是同一容器内的流式阅读顺序；
  - 流内排列写 `flowPlacement: 'flow'`（或留空默认 flow），垂直方向 `margin` 设为 `0`（用容器 `flowGap` 控制间距），自动高度类组件写 `height: 0` 和 `autoHeight: 0`，`zIndex` 取 `父容器 zIndex + 1`；组件 `width` 建议设为容器内容宽（约等于容器宽减去左右 padding），渲染时会受 `maxWidth: 100%` 约束不溢出。
- **局部多栏并排（flow 内做双栏/多栏）**：不要在 flow 里嵌套 `layoutMode: 'absolute'` 子容器；而是在纵向 flow 中放一个子容器 `layoutMode: 'flow'`、`flowDirection: 'horizontal'`、`flowGap: 16~24`、`flowStackOnNarrow: true`（建议透明背景、无边框、`minHeight` 200 左右、`height: 0`），再把并排的卡片（如 `profileCard` 与右侧引文卡列）作为它的 `parentId` 子项放入——横向流里各子项 `width` 作为 flex 权重按比例分配宽度。个别确实需要破格悬浮的装饰才设 `flowPlacement: 'absolute'`（此时 `x/y` 为相对父容器内容盒的局部坐标）。
- **长文推荐结构**：
  - 开头：`profileCard`（主体档案）或导语 `richText` → `toc`（目录，放在开头章节标题之后或正文最前均可自动汇总）；
  - 每个章节：`sectionHeading`（`level: 2` 为主、`3` 为子节，`anchorId` 用唯一合法的 `sec-01` 等 `[A-Za-z0-9_-]` 字符串，`title` 给明确章节名）紧跟正文组件（`richText` / `table` / `timeline` / `eventStream` / `comparisonBoard` / `statGrid` / `quoteCard` / `socialPostCard` / 关系图）；其中**核心数字指标优先用 `statGrid` 数字看板**（`items` 给 `value/unit/prefix/label/trend/trendDirection`，不要在富文本里手写 HTML 数字网格）；**关键人物金句或采访原话优先用 `quoteCard` 引文卡**（或在富文本里直接嵌入该组件混排），不要手写深色引用 HTML；表格金额/数值列设置 `type:'number'`、`align:'right'`、`decimals` 与 `thousandSeparator`；时间线有信源时给节点配 `sourceId`（无需手填 `[n]` 序号）、有传闻属性配 `status:'rumor'`、补充背景放 `detail`；事件流长背景放 `detail`、来源链接放 `sourceUrl`；对照板使用 `columns`（2–8 个 `{ id, title, width, color, bgColor, textColor }`，>4 列组件内横滚）+ 每行 `cells: { [colId]: { title, subtitle?, logos?, richText?, embeds? } }` 结构（`cells` 为 Record 非数组；`richText` 非空优先显示，`embeds` 仅 10 种图表且 ID 全篇唯一、不重复放进 `page.components`，差异重点可设 `highlightColumnId` 为该列 id）；
  - 末尾：一个 `sourceList`（紧凑文献列表，URL 放 `url` 字段；`date`/`publisher` 精简以便单行展示）放在文末，若正文含推断/未核实说明角标则在旁配 1 个 `noteList`（`items` 每项 `id:"note_UUID"`、`kind:"inference"|"unverified"`、可选 `label`/`sourceId`、必填 `content`，`NoteItem.id` 全篇唯一且 `noteList` 不进 `RichText.embeds`）；正文引用写 `<sup class="rich-text-cite" data-cite-id="对应SourceItem.id" contenteditable="false">[n]</sup>`（`n` 保存时自动按 SourceList 全局顺序重排，不必手工算准），推断/未核实说明角标写 `<sup class="rich-text-note" data-note-id="对应NoteItem.id" contenteditable="false">[推断 1]</sup>`（不加 `rich-text-cite` 类，编号与文案按全篇 noteList 顺序自动同步）。
- **若选用 `absolute` 海报模式**：
  - 子组件 `x/y` 采用**相对画布内容盒的统一坐标口径**而非纯局部 `left/top`（渲染 `left ≈ child.x − (parent.x + parent.margin.left + borderWidth + padding.left)`；即 `parent` 在 `(60, 80)` 时，想要子项距容器内边缘左 40、上 120，子项 `x` 约写 `60 + 40`、`y` 约写 `80 + 120`，建议 `margin` 归零）；
  - 自动高度组件在 absolute 下 `height > 0` 会固定外壳高度并内部滚动，未固定时（`height: 0`）按 `autoHeight` 或内容自然高度渲染；非自动高度组件必须给准确 `height`；所有子组件仍要显式写 `parentId`。
- **数据与安全约束**：所有属性必须是可 JSON 序列化的纯数据（禁止函数/DOM 引用）；组件（含跨页与富文本 embeds）与条目 ID 全局唯一（`组件类型_UUID` / `field_UUID` / `source_UUID`）；引用本地图片/视频用 `MediaUrlPicker` 对应的 DataURL 规则；组件强调色尽量留空以跟随容器 `theme.accent`，保证换主题不返工。

#### 外部 Agent 生成多页 JSON 的闭环约定

多页阶段推荐外部 AI 智能体（如 TRAE）按「系统导出任务包 → 外部检索与生成 JSON → 系统严格校验与清洗入库 → 本地审核发布」闭环产出多页文章，无需也不应直接手改 localStorage：

1. **任务包生成入口与产物**：文章列表右上角「AI 创作 / 导入」或编辑器菜单「AI 创作 / 导入 JSON」打开 `src/components/dialogs/AiCreateImportDialog.vue`。在「创作需求单」填写主题/核心问题（**必填**，非空才能生成任务包）、目标读者、使用场景（事件复盘/人物专题/深度报告/产品或商业简报/课件讲解/其他）、叙事方式（编年体/纪传体/分析论证/自由结构）、版式方向（Word A4 深度文档 / PPT 16:9 精简演示 / Word 与 PPT 由 Agent 选择 / 移动端阅读）、期望页数或幻灯片数范围、单页信息密度、时间范围/地域/语言、必须覆盖的问题清单、参考链接或用户已有资料文本、信源偏好（最少信源数、优先官方与财报/权威媒体、争议与未核实信息须显著标注）后，点击「生成任务包」在本地生成（`src/utils/aiTaskPackage.ts`）：
   - **完整 Agent 提示词**：支持一键复制与下载 `.txt`（`buildAiAgentPrompt`）。要求外部 Agent 先检索与交叉核验资料、去重并按时间线/人物/主题分类，明确区分 `confirmed` / `reported` / `disputed` / `unverified`，**严禁编造事实、数字与 URL**；内嵌组件选型与版式规范（长段叙述/图文混排用 `richText`、指标数字用 `statGrid`、多维对比用 `comparisonBoard`/`table`、时间演进用 `timeline`、人物/机构档案用 `profileCard`、金句用 `quoteCard`、社媒证据用 `socialPostCard`、分类动态用 `eventStream`、概念/关系网络用 `mindMap` 或对应关系图，末尾必须有 `sourceList`，可设独立信源页）与多页约束；
   - **JSON Schema 下载**：`buildArticleJsonSchema()` 生成 `.schema.json` 文件；
   - **最小合法示例模板 JSON**：`buildExampleArticleJson` 生成含 2 个页面（演示根容器与 `sectionHeading`/`richText`/`statGrid`/`sourceList`）的合法 v2 `Article` JSON（组件 ID、页 ID、`anchorId` 均为合法示例），支持复制与下载。
   - 边界说明：系统**不做伪造的联网搜索进度**，也**不要求浏览器持有模型或搜索 API Key**；联网搜索与 JSON 生成在外部 Agent 中完成，用户把返回结果粘贴回对话框或拖入/选择 `.json` 文件导入。
2. **外部 Agent 输出格式与硬性约束**：
   - 输出 **`schemaVersion: 2` + 非空 `pages` 数组 + 非空 `title`** 的纯 JSON 对象（导入端兼容自动剥离外围 Markdown 代码围栏，即以三个反引号加 `json` 开头、三个反引号结尾的代码块）；
   - 所有页面默认统一纸张预设（`paperPreset`/`orientation`）与主题令牌；每页一个顶层 `layoutMode: 'flow'` 根 `container`，页内子组件写**同页** `parentId`、`flowPlacement: 'flow'`、垂直方向 `margin` 为 0、自动高度组件 `height: 0`；多栏用嵌套横向 flow 子容器（`flowDirection: 'horizontal'`、`flowStackOnNarrow: true`）而非绝对定位嵌套容器；Word 方向强调流式深度长文按逻辑章节分页，PPT 方向强调「一页一个核心观点、少字重图表、页数服从内容」；
   - **引用、锚点与 ID 全局约束**：所有 `RichText` HTML 中的 `data-cite-id` 必须对应某个 `SourceItem.id`（标准写法 `<sup class="rich-text-cite" data-cite-id="SourceItem.id" contenteditable="false">[n]</sup>`，`n` 保存/入库时按全篇 SourceList 顺序自动重排）；所有 `anchorId` 锚点必须**全文档唯一**且只含 `[A-Za-z0-9_-]` 字符；**所有多页组件 ID（跨全部页面，且包含 `RichTextProps.embeds` 内的嵌入组件 ID）必须全篇唯一**。
3. **导入严格校验（`parseAndValidateImport`）与 DOMPurify 安全清洗**：
   - 点击「解析与校验」后，对话框展示文档摘要（标题、页数、组件总数、各类型统计、信源条数、警告/错误数）和按严重级别分组的报告（精确到如 `pages[2].components[5].id` 的路径 + 人类可读中文说明，错误最多展示前 100 条并显示总错误数）。
   - **阻断性错误（`errors` 非空即 `ok=false`，禁用「保存导入」，不写入残缺文档）**：JSON 语法错误或内容为空、根节点非对象、`schemaVersion` 非有限数字或**超版本**（高于当前支持版本 2）、文档标题为空、`pages` 缺失（非旧版迁移）或为空数组、页 ID 为空或重复、组件 `type` 不属于 51 种合法 `ComponentType`（未知 type）、组件 ID 重复（含 embeds 内组件，全文档维度查重）、坐标/尺寸/`zIndex`/`margin`/`padding` 非有限数值、`parentId` 跨页指向另一页组件、指向不存在的组件或非容器组件、自引用/循环 `parentId`、`anchorId` 非法或全篇重复、`SourceItem.id` 或 `NoteItem.id` 为空或全文档重复、对照板 `cell.embeds` 含非 `COMPARISON_CELL_EMBEDDABLE_TYPES` 10 种图表的类型等。
   - **非阻断警告（`warnings`，用户确认后允许导入）**：已自动剥离 Markdown 代码围栏、旧版单页 `components` 自动迁移为 1 页（未传 `schemaVersion` 或 `<2`）、多根容器/散落顶层组件在规范化阶段收编到主根容器（若完全无根容器则补建默认根容器并收编顶层组件，不静默丢弃组件）、`data-cite-id` 引用不存在的信源或正文 `data-note-id` 断链（列出断链数量警告，入库后上标显示 `[!]`）、`NoteItem.sourceId` 指向失效信源、对数轴系列含 ≤0 数据点、Accordion `relatedAnchors` 断链目标、象限点缺 id 补全/非有限坐标丢点、甘特非法或起止倒置任务剔除（并清理被引用依赖）/空泳道补默认/非法 laneId 归首泳道/循环依赖提示、桑基重复 (source,target) 合并/无效 value 或自环或未知端点连线剔除/成环回边剔除与中转节点流量损耗差额提示以及下述安全清洗计数警告等（注意：3 种新图表的非空子项 id 在同一数组内重复属于**阻断性 error**，防止引用歧义）。
   - **DOMPurify 清洗与默认字段补齐**：入库前通过 `DOMPurify` 清洗所有 `RichTextProps.content`，允许正文排版标签、内联样式、`class`、`data-cite-id`、`data-note-id`、`data-embed-id`、`id`、`data-toc-level` 与 `contenteditable="false"`，禁止 `script`/`style`/`iframe`/`object`/`embed`/`link`/`meta`/`form` 以及所有 `on*` 事件属性、`javascript:` URL，外链 `<a target="_blank">` 自动补 `rel="noopener noreferrer"`；图片/二维码/视频/外链字段剔除 `javascript:`、`vbscript:` 等危险协议（保留 http/https/mailto、站内相对路径及安全的本地 DataURL 图片/视频格式），报告列出「已清洗 N 处富文本 / M 个危险链接」警告。组件可选缺省字段用对应 `createDefault*Props` 补齐（用户显式合法字段保持不变），富文本 `embeds` 内组件 `parentId` 清空并保持 `embeds` 结构，全局引用与说明编号 HTML 自动规范化。**导出的 v2 JSON 原样再导入必须为 0 错误**（导入/导出闭环，可放心用于备份与交给外部 Agent 做局部修改）。
4. **导入落库方式与初始状态**：
   - **「创建新文档」（默认，AI 导入主路径）**：分配新文章 ID，`creator` 缺省为 `'AI 生成'`（外部传入则截断至合理长度保留），**默认 `status: 'pending_review'`、`origin: 'ai'`**（目标状态也可由用户选为「草稿 `draft`」），保存到 localStorage 后按 `updatedAt` 倒序出现在列表前部并可直接打开预览审核；若遇 `StorageQuotaError` 明确提示本地存储空间不足并提供 JSON 备份下载。
   - **「应用到当前编辑器画布」（仅从编辑器内打开对话框时提供）**：校验通过并经二次确认后，用导入内容替换当前编辑器中的 `title` 与 `pages`，但**保留当前 `id`、`creator`、`createdAt` 和审核状态 `status`** 等工作流字段，压入一步撤销历史；**不立即写 localStorage**，提示用户检查后再手动点击保存或送审。

## 8. 新增组件的标准步骤

1. `src/types/article.ts`：
   - `ComponentType` 增加取值；
   - 定义 `XxxProps` 接口（继承 `BaseComponentProps`；关系图类继承 `RelationGraphBaseProps`）；
   - 加入 `ComponentProps` 联合类型（关系图还需加入 `RelationGraphComponentProps` 与 `RELATION_GRAPH_TYPES`）；
   - 新增 `createDefaultXxxProps(id)`（关系图需在 `src/utils/relationGraph.ts` 新增示例数据工厂并接入）。
2. 新建业务组件：
   - 基础组件放 `src/components/bases/XxxComponent.vue`，关系图组件放 `src/components/relations/Xxx.vue`；
   - props 为 `component` + `readonly`，样式用内联 + `scoped`；需要测量高度时通过 ResizeObserver 测量并 `emit('autoHeight', height)`，同时把类型加入 `src/utils/layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES`；
   - 若需支持嵌入富文本，将类型加入 `EMBEDDABLE_RICH_TEXT_TYPES`，并在 `RichTextComponent.vue` 的浮层分发与 `createEmbedComponent` 中补充。
3. `src/components/bases/ComponentRenderer.vue`：导入组件，新增 `xxxProps` 计算属性与模板分发分支；如为容器类嵌套组件，参考现有 `ContainerComponent` 递归渲染方式；自动高度组件绑定 `@autoHeight` 转发事件。
4. `src/components/bases/PropertyPanel.vue`：新增 `xxxProps` 计算属性、`setXxxField` 更新函数与 `Xxx属性` 折叠分组（列表类属性参照事件流/对照板的增删改函数）；关系图类复用 `关系图属性` 分组并按类型补充专属配置（并在 `restoreRelationGraphSample` 中接入示例数据恢复）。
5. `src/views/ArticleEditor.vue`：
   - 在 `componentLibrary`（基础组件）、`chartLibrary`（图表库）或 `relationGraphLibrary`（关系图）增加入口项；
   - 在 `componentFactories` 注册默认属性工厂。
6. `src/config/componentPreviews.ts`：补充 `COMPONENT_PREVIEW_MAP` 映射，并在 `public/component-previews/` 放置对应预览图（加载失败会自动回退图标）。
7. 运行 `npx vue-tsc -b --force` 类型检查，并在浏览器验证拖拽、属性编辑、嵌套/混排、预览渲染与长图导出表现一致。
