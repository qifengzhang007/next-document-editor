# AGENTS.md — 下一代文章展示系统（next-event-show）

本文件供 AI 智能体在开发新功能前快速理解项目结构、职责边界与既有约定，避免重复探索与破坏性改动。

---

## 1. 项目概述

组件化的前端文章编排系统：用户通过拖拽组件完成文章排版，文章以「组件化 JSON」格式保存，支持二次编辑与预览导出长图。
展示形式面向两类叙事：**编年体**（时间线驱动）与**纪传体**（人物/事件关系驱动）。

- 当前版本：V1.0（无登录，仅 3 个页面）
- 组件规模：23 种组件（基础组件 13 种 + 关系图组件 10 种），支持容器嵌套渲染、富文本内嵌组件混排与自适应高度
- 数据存储：浏览器 `localStorage`（键：`next_event_show_articles`）
- 需求文档：[readme.md](readme.md)
- **组件功能介绍文档（23 种组件功能、目录、属性代码位置）**：[component-guide.md](.trae/documents/component-guide.md)
- 开发规格与任务记录：
  - `.trae/specs/next-event-show-v1/`（[spec.md](.trae/specs/next-event-show-v1/spec.md)、[tasks.md](.trae/specs/next-event-show-v1/tasks.md)、[checklist.md](.trae/specs/next-event-show-v1/checklist.md)）
  - `.trae/specs/add-relation-graph-components/`（[spec.md](.trae/specs/add-relation-graph-components/spec.md)、[tasks.md](.trae/specs/add-relation-graph-components/tasks.md)、[checklist.md](.trae/specs/add-relation-graph-components/checklist.md)）
  - `.trae/documents/`（[table-component-plan.md](.trae/documents/table-component-plan.md)、[rich-text-component-plan.md](.trae/documents/rich-text-component-plan.md)）

## 2. 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 / 语言 | Vue 3（`<script setup>`）+ TypeScript |
| UI 库 | Element Plus + `@element-plus/icons-vue` |
| 构建 | Vite 8 |
| 路由 | Vue Router 4（`createWebHistory`） |
| 关系图 | `@relation-graph/vue@3.1.2`（配套 `src/types/relationGraphLib.d.ts` 类型声明） |
| 二维码 | `qrcode` |
| 长图导出 | `html2canvas` |
| 唯一 ID | `uuid`（v4） |

## 3. 常用命令

```bash
npm run dev                  # 启动开发服务器（http://localhost:5173）
npm run build                # 类型检查（vue-tsc -b）+ 生产构建
npm run preview              # 预览构建产物
npx vue-tsc -b --force       # 仅执行类型检查（改动后建议先跑）
```

## 4. 目录结构总览

```
next-event-show/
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
│   └── component-previews/     # 组件库大图标预览图（23 个 svg，与 COMPONENT_PREVIEW_MAP 对应）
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
│   │   ├── layout.ts           # ★ 容器包含关系、父子判定、顶层/直接子组件、自动高度扩展
│   │   ├── timeline.ts         # 时间线节点排序
│   │   ├── richText.ts         # ★ 富文本选区、内联样式、段落对齐、嵌入锚点工具
│   │   ├── relationGraph.ts    # ★ 关系图数据适配、树索引、示例数据工厂、树形布局
│   │   └── relationLayouts.ts  # ★ 家族谱系图 / 人物分组档案图 / 思维导图 / 事件观点关系图专用布局算法
│   ├── views/                  # ★ 3 个页面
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
│   │   │   ├── ComparisonBoardComponent.vue  # 对照板/对比表
│   │   │   ├── SocialPostCardComponent.vue   # 社媒帖子卡片
│   │   │   └── HelloWorld.vue  # ⚠ Vite 模板遗留，未被任何文件引用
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
│   └── assets/
    ├── demo-img/            # 本地演示图片素材库（MediaUrlPicker 通过 import.meta.glob 自动收集）
    └── ...                  # 其余为 Vite 模板遗留图片（未被引用）
│           ├──demo-imgs/       # 开发阶段验证样品效果时，将图片等资源存储在该目录，可以直接被组件引用
├── 事件展示形式/               # 效果参考图（关系图 / 时间线），非代码
├── 文章内容编排器页面参考效果图/ # 编排器页面参考图，非代码
└── .trae/                      # 规格、任务、验收清单、组件方案文档
```

## 5. 各目录职责与核心文件

### 5.1 `src/types/` — 类型与默认值（唯一数据契约）

**[article.ts](src/types/article.ts)**：全项目唯一的数据结构定义处，改动组件属性必须先改这里。

| 导出项 | 说明 |
| --- | --- |
| `ComponentType` | 组件类型「常量对象 + 同名联合类型」（**禁止 `enum`**，见第 7 节）。共 23 个值：`container` / `text` / `image` / `video` / `timeline` / `connectionLine` / `qrcode` / `iconAggregation` / `richText` / `table` / `eventStream` / `comparisonBoard` / `socialPostCard` / `personRelationGraph` / `personMultiRelation` / `orgRelationGraph` / `horizontalHierarchy` / `treeRelation` / `handDrawnRelationGraph` / `familyTree` / `profileGroupGraph` / `mindMap` / `eventOpinionGraph` |
| `BoxSpacing` | 四方向数值（margin / padding 共用） |
| `RichTextEmbedLayout` | 富文本内嵌入组件的混排配置：`wrapMode`(avoid/around)、`floatSide`(left/right)、`blockAlign`(left/center/right) |
| `BaseComponentProps` | 所有组件共有属性：`id`、`type`、`name`、`x`、`y`、`width`、`height`（0 表示自适应）、`zIndex`、`margin`、`padding`、`borderColor`、`borderWidth`、`borderStyle`、`backgroundColor`、`content`、`richTextLayout?`（仅作为富文本嵌入组件时存在）、`boxBorderRadius?`（外壳圆角 px）、`boxShadow?`（外壳阴影） |
| `ContainerBackgroundImageMode` | 容器背景图缩放模式：`normal` / `tile` / `stretch` / `cover` / `contain` |
| `ContainerProps` | 页面容器：`terminal`(pc/mobile)、`pcRatio`(16:9/16:10/custom)、`minWidth`、`minHeight`、`autoHeight?`（height=0 时自动扩展后的高度）、`backgroundImage?`、`backgroundImageMode?` |
| `TextProps` | 文本：`fontFamily`、`fontSize`、`color`、`backgroundColor`、`bold`、`lineHeight`、`textAlign`、`fontWeight?`、`letterSpacing?`（换行符按 pre-line 渲染） |
| `ImageProps` | 图片：`src`、`borderRadius`（**百分比 0-100**，50 即圆形）、`objectFit` |
| `VideoProps` | 视频：`videoUrl`、`coverImage`、`autoplay`、`controls` |
| `TimelineNode` / `TimelineProps` | 时间线节点（`id`/`time`/`title`/`description`/`imageUrl` 标题 logo/`imageWidth?`/`imageHeight?`/`imageBorderRadius?` 百分比/`position?` 节点位置：垂直 left/right（默认 right）、水平 top/bottom（默认 bottom）/`contentAlign?` 内容对齐 left/center/right（默认 left）/`badge?` 节点徽标/`badgeColor?`/`timeColor?`/`titleColor?`/`descriptionColor?`/`mediaUrl?` 节点配图/`mediaWidth?`/`mediaHeight?`/`mediaPosition?` top/bottom/left/right/`mediaBorderRadius?`）与组件配置（`nodes`、`nodeShape`：circle/hollowCircle/clock/raindrop/diamond/square/arrow、`nodeColor`、`nodeSize`、`nodeGap`、`lineColor`、`lineWidth`、`sortOrder?` asc/desc、`orientation?` vertical/horizontal、`alternate?` 左右/上下交替、`cardMode?` plain/card、`cardBackgroundColor?`/`cardBorderColor?`/`cardBorderRadius?`/`cardPadding?`/`cardBorderWidth?`/`cardVariant?`/`cardTextColor?`、`autoHeight?`（支持自适应高度并加入自动高度列表）、`timePosition?`(axis-below/beside-dot/content-top/opposite-side)、`lineStyle?`(solid/dashed)、`continuousLine?`、`showConnectorTick?`/`connectorTickLength?`、`headerTitle?`/`headerSubtitle?`/`showSortToggle?`、`titleFontSize?`/`titleFontWeight?`/`descFontSize?`）；节点另有 `sortTime?` 与节点级卡片/圆点色覆盖；预设工具在 `src/utils/timeline.ts` 的 `applyTimelineScenePreset` |
| `ConnectionLineProps` | 连接线（SVG 实现，线粗与盒宽解耦）：`color`、`lineWidth?`（线粗；未设置时旧数据 `width<=12` 兼容为线粗）、`lineShape?`(straight/elbow/bracket/curve)、`lineDashed?`、`label?`/`labelColor?`/`labelBgColor?`/`labelRotate?`、`startArrow`、`endArrow`、`arrowStyle`(solid/hollow/triangle/dot)、`direction`(horizontal/vertical) |
| `QRCodeProps` | 二维码：`url`、`size`、`color`、`bgColor`、`borderRadius?`（百分比 0-100） |
| `IconBadgePosition` / `IconItem` / `IconAggregationProps` | 角标位置 `top-right` / `top-left` / `bottom-right` / `bottom-left` / `bottom`；图标项（`id`/`src`/`link`/`name`/`bgColor`/`textColor`/`badge?`/`badgeColor?`/`badgePosition?`/`hoverText?`）与聚合配置（`icons`、`overlapRatio`、`iconSize`） |
| `RichTextProps` | 富文本：`content`（HTML 字符串）、`embeds`（嵌入的非文本组件数组，每项带 `richTextLayout`）、`autoHeight?` |
| `TableCell` / `TableColumn` / `TableRow` / `TableProps` | 表格：单元格（`id`/`title`/`subtitle`/`iconUrl`/`titleColor`/`subtitleColor`）、列（`id`/`title`）、行（`id`/`cells`）；组件配置含 `columns`、`rows`、`headerHeight`、`bodyRowHeight`、`headerBgColor`、`headerTextColor`、`textColor`、`subtitleColor`、`autoHeight?` |
| `TableSelection` | 编辑器内表格选中态（不随文章保存）：`{ kind:'header', columnIndex }` 或 `{ kind:'cell', rowIndex, columnIndex }` |
| `EventStreamCategory` / `EventStreamItem` / `EventStreamProps` | 事件流：分类（`id`/`name`）、条目（`id`/`time`/`title`/`description?`/`categoryId?`/`badge?`/`badgeColor?`/`imageUrl?`/`imageWidth?`/`imageHeight?`/`timeColor?`/`titleColor?`/`descriptionColor?`/`sourceName?`/`sourceAvatar?`/`sourceText?`）；组件配置（`items`/`categories`/`activeCategoryId`/`sortOrder`/`showCategories`/`showTimelineLine`/`showSortHint`/`nodeColor`/`lineColor`/`timeColor`/`titleColor`/`descriptionColor`/`cardBackgroundColor`/`autoHeight?`） |
| `ComparisonRow` / `ComparisonSection` / `ComparisonBoardProps` | 对照板：行（`id`/`leftTitle`/`leftSubtitle?`/`leftLogos?`/`rightTitle`/`rightSubtitle?`/`rightLogos?`）、分区（`id`/`title`/`rows`）；组件配置（`title`/`subtitle`/`leftTitle`/`rightTitle`/`leftDate?`/`rightDate?`/`leftColor`/`rightColor`/`leftBgColor`/`rightBgColor`/`leftTextColor`/`rightTextColor`/`sections`/`footerName?`/`footerNote?`/`autoHeight?`） |
| `SocialPostMetrics` / `SocialPostCardProps` | 社媒帖子卡片：互动数据（`reposts`/`comments`/`likes`/`views`）；组件配置（`platformLabel`/`theme` light\|dark/`accentColor`/`authorName`/`authorHandle`/`authorAvatar`/`verified`/`publishedAt`/`sourceLabel`/`content`（复用基础属性）/`images`/`videoCover`/`metrics`/`showMetrics`/`footerNote`/`autoHeight?`） |
| `RelationNodeShape` | 关系图节点形态：`auto` / `circle` / `photoRect` / `textCircle` / `rect` / `card` / `pill` / `plain` |
| `RelationLineShape` / `RelationLineKind` | 连线形状 `straight` / `curve` / `orthogonal`；连线业务类型 `default` / `parent` / `spouse` |
| `RelationGraphNode` | 关系图节点：`id`、`text`、`color`、`borderColor`、`icon`、`description`、`subtitle?`、`tags?`、`badge?`、`badgeColor?`、`fontColor?`、`shape?`、`level`、`groupId`、`width?`、`height?`、`x?`、`y?`、`fixed?`、`data?` |
| `RelationGraphLine` | 关系图连线：`id`、`from`、`to`、`text`、`color`、`fontColor`、`width?`、`dashed?`、`startArrow?`、`endArrow?`、`shape?`、`kind?`、`data?` |
| `RelationGraphGroup` | 关系图分组：`id`、`title`、`rootNodeId`、`color` |
| `RelationGraphBaseProps` | 关系图公共配置：`defaultNodeShape?`、`lineStartArrow?`、`lineEndArrow?`、`lineDashed?`、`layoutMode?`(auto/fixed)、`fitToBox?` |
| `PersonRelationGraphProps` / `PersonMultiRelationProps` | 人物关系图（`lineShape`/`junctionPoint`/`labelOnPath`/`multiLineDistance`/`lineColor`/`lineFontColor`/`lineWidth`）；人物多重关系（`lineShape`/`labelOnPath`/`multiLineDistance`/`horizontalGap`/`verticalGap`/连线样式） |
| `OrgRelationGraphProps` | 企业组织关系：`expandLevel`、`showMiniView`、`lineShape`、`levelColors`、`cardWidth`、`horizontalGap`、`verticalGap` 等 |
| `HorizontalHierarchyProps` | 水平层次关系：`lineOffset`、`lineRadius`、`horizontalGap`、`verticalGap`、`nodeWidth`、`nodeHeight`、`showFolderIcon` 等 |
| `TreeRelationProps` | 树形关系：`groups`、`groupGap`、`horizontalGap`、`verticalGap`、`nodeWidth`、`nodeHeight`、`lineRadius` 等 |
| `HandDrawnRelationGraphProps` | 手绘风格关系图：`enableHandDrawn`、`borderStyle`(rough/pencil/thick)、`texture`(paper/diagonal/grid/dots)、`labelOnPath`、`nodeWidth`、`nodeHeight`、`levelGap` 等 |
| `FamilyTreeProps` | 家族谱系图：`nodeWidth`、`nodeHeight`、`horizontalGap`、`verticalGap`、`spouseGap`、`showLineLabels` 等 |
| `ProfileGroupGraphProps` | 人物分组档案图：`groups`、`nodeWidth`、`nodeHeight`、`groupGap`、`verticalGap` 等 |
| `MindMapProps` | 思维导图：`rootId`、`direction`(both/right/left)、`nodeWidth`、`nodeHeight`、`levelGap`、`branchGap`、`showSectionFrame` 等 |
| `EventOpinionGraphProps` | 事件观点关系图（继承 `RelationGraphBaseProps`）：`nodes`、`lines`、`rootId` 中心事件节点、`nodeWidth`/`nodeHeight` 观点卡片默认尺寸、`centerWidth`/`centerHeight` 中心卡片默认尺寸、`radiusGap` 列间距、`lineColor`、`lineFontColor`、`lineWidth` |
| `RelationGraphComponentProps` | 10 种关系图组件属性的联合类型 |
| `RELATION_GRAPH_TYPES` | 关系图组件类型列表（用于属性面板统一识别，共 10 项） |
| `ComponentProps` | 23 种组件属性的联合类型 |
| `Article` | 文章：`id`、`title`、`creator`、`createdAt`、`updatedAt`、`containerConfig`、`components` |
| `ArticleListItem` | 列表页摘要（不含组件详情） |
| `createDefault*Props(id)` | 23 个默认属性工厂函数（`createDefaultContainerProps`、`createDefaultRichTextProps`、`createDefaultTableProps`、`createDefaultEventStreamProps`、`createDefaultComparisonBoardProps`、`createDefaultSocialPostCardProps`、`createDefaultEventOpinionGraphProps` 等），**新增组件类型必须同步新增工厂**；事件流/对照板/社媒卡片/关系图工厂会填充内置示例数据 |
| 常量 | `DEFAULT_TIMELINE_LOGO_WIDTH/HEIGHT/BORDER_RADIUS`、`DEFAULT_TIMELINE_MEDIA_WIDTH/HEIGHT/BORDER_RADIUS`、`DEFAULT_TABLE_BODY_ROW_HEIGHT`、`DEFAULT_ORG_LEVEL_COLORS` |

**[relationGraphLib.d.ts](src/types/relationGraphLib.d.ts)**：`@relation-graph/vue@3.1.2` 的类型补丁。该包同时发布 `types.ts` 与 `types.d.ts`，在 `erasableSyntaxOnly` / `verbatimModuleSyntax` 下会误解析源码，故 `tsconfig.app.json` 通过 `paths` 将 `@relation-graph/vue` 指向此精简声明文件；运行时仍使用真实依赖包，**不要删除该映射**。

### 5.2 `src/utils/` — 数据、布局与图形工具

**[storage.ts](src/utils/storage.ts)**：localStorage 读写封装，全部同步 API。

| 函数 | 功能 |
| --- | --- |
| `getAllArticles()` | 读取全部文章（JSON 解析失败返回空数组）；首次调用会将 `src/data/presetArticles/` 内置预置文章放到列表首位，并用 `next_event_show_builtin_seeded_ids` 记录已注入 ID（编辑保存不覆盖、用户删除后不重复注入） |
| `getArticleList()` | 映射为列表摘要 `ArticleListItem[]` |
| `getArticleById(id)` | 按 ID 取单篇文章 |
| `saveArticle(article)` | 新增或覆盖保存 |
| `deleteArticle(id)` | 删除文章 |
| `generateArticleId()` | `uuid v4` 生成文章 ID |

**[layout.ts](src/utils/layout.ts)**：布局与父子关系的统一口径（编辑器、渲染器、预览页共用）。

| 函数 | 功能 |
| --- | --- |
| `isContainerAutoHeight(container)` | 容器 `height <= 0` 即为自动高度模式 |
| `getContainerEffectiveHeight(container)` | 容器有效高度：固定高度取 `max(height, minHeight)`；自动高度取 `max(minHeight, autoHeight)` |
| `getComponentLayoutHeight(component)` | 布局计算高度：容器按有效高度；`AUTO_HEIGHT_COMPONENT_TYPES`（富文本/表格/事件流/对照板/社媒帖子卡片/时间线）`height=0` 时用 `autoHeight`；其余 `height=0` 估算为 100 |
| `normalizeContainerHeight(component)` | 容器固定高度小于最小高度时强制提升到最小高度 |
| `containerContains(container, component)` | 容器包含判定：横向完全包含 + 组件顶部不低于容器顶部；自动高度容器纵向向下不设限，固定高度容器要求顶部在范围内 |
| `findParentComponent(component, all)` | 查找父组件：容器按 `containerContains`，非容器按「四角完全包含」；多个候选取**面积最小**者（自动高度容器视为无限高） |
| `findContainerParent(component, all)` | 查找最近的页面容器父级（用于嵌套渲染） |
| `getTopLevelComponents(all)` | 不在任何页面容器内的顶层组件 |
| `getDirectContainerChildren(container, all)` | 容器的直接子组件（父级为当前容器） |
| `getContainedComponents(component, all)` | 组件包含的全部后代（拖拽同步移动、删除确认） |
| `computeAutoHeightUpdates(components, baseline?)` | 直接子组件溢出容器底部时计算需扩展的高度（子组件最低点 + 底部保留 50px）；支持传入交互开始时的基线高度避免重复累加 |

**[timeline.ts](src/utils/timeline.ts)**：`sortTimelineNodes(nodes, order)` 按时间字符串排序（`localeCompare` numeric，空时间排最后），返回新数组。

**[richText.ts](src/utils/richText.ts)**：富文本编辑器与混排工具。

- 常量/白名单：`EMBEDDABLE_RICH_TEXT_TYPES`（image/video/timeline/connectionLine/qrcode/iconAggregation）、`isEmbeddableComponentType()`、`DEFAULT_RICH_TEXT_EMBED_LAYOUT`、`getRichTextEmbedLayout()`、`RICH_TEXT_ANCHOR_CLASS`。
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

### 5.3 `src/router/` — 路由

**[index.ts](src/router/index.ts)**：4 条路由，全部懒加载。

| 路径 | name | 组件 |
| --- | --- | --- |
| `/` | `article-list` | `ArticleList.vue` |
| `/editor` | `article-create` | `ArticleEditor.vue`（新建文章） |
| `/editor/:id` | `article-edit` | `ArticleEditor.vue`（编辑文章） |
| `/preview/:id` | `article-preview` | `ArticlePreview.vue` |

### 5.4 `src/views/` — 页面

**[ArticleList.vue](src/views/ArticleList.vue)** — 文章列表页
- `PAGE_SIZE = 20` 前台分页（`pagedArticles` 计算属性 + `el-pagination`）
- `formatTime()` 格式化为 `YYYY-MM-DD HH:mm`
- `handleCreate()` → `/editor`；`handleEdit(id)` → `/editor/:id`；`handlePreview(id)` → `window.open('/preview/:id', '_blank')`
- 空列表用 `el-empty` 提示

**[ArticleEditor.vue](src/views/ArticleEditor.vue)** — ★ 文章内容编辑/编排页面（核心，三栏布局 + 可拖拽分割线）
- 顶部栏：品牌 Logo（点击返回列表）、标题输入、预览 / 保存按钮
- 左侧组件库分类：`componentCategories` = 基础组件 / 关系图 / 扩展组件（扩展组件当前为占位空状态）
  - `componentLibrary`（13 项）：页面容器、文本、富文本、表格、图片、视频、时间线、连接线、二维码、图标聚合、事件流、对照板、社媒帖子卡片
  - `relationGraphLibrary`（10 项）：人物关系图、人物多重关系、企业组织关系、水平层次关系、树形关系、手绘风格关系图、家族谱系图、人物分组档案、思维导图、事件观点关系图
  - 组件卡片展示 `COMPONENT_PREVIEW_MAP[type]` 预览图，加载失败回退内置图标
- `componentFactories`：23 种类型 → 默认属性工厂的完整映射
- 画布：
  - 顶部/左侧标尺（`horizontalTicks` / `verticalTicks`，每 10px 小刻度、每 50px 数字），可拖出水平/垂直参考线
  - 参考线 `guides`：从标尺拖入画布创建，可选中、拖动、`Del/Backspace` 删除；仅编辑态存在，不随文章保存
  - 左右面板宽度可拖拽调整（`startResizePanel`，有最小/最大宽度约束）
  - 新建文章 `onMounted` 自动放置一个铺满画布的页面容器
- 组件操作：
  - `onDragStart` / `onDrop` → HTML5 拖拽；按鼠标释放坐标定位（组件中心对准鼠标，减去工具栏高度），z-index = 父组件 zIndex + 1（无父则为 1）
  - `findComponentDeep` / `replaceComponentDeep` / `removeEmbedComponentDeep`：支持在顶层组件与富文本 `embeds` 中递归查找、替换、删除（删除嵌入组件时同步移除正文锚点）
  - 拖拽由编辑器统一监听 `mousemove/mouseup`（`handleDragStart/Move/End`），组件跨容器切换渲染归属时拖拽不中断；拖拽父组件时通过 `moveBatch` 同步移动全部被包含子组件
  - `handleResizeComponent` / `handleComponentUpdate` / `handleAutoHeight`（按 `AUTO_HEIGHT_TYPES` 回写富文本/表格/事件流/对照板/社媒帖子卡片的 `autoHeight`）
  - 容器自动高度：`captureContainerBaseline` + `applyAutoHeightExpansions`，在拖拽/缩放/属性更新/保存时按 `computeAutoHeightUpdates` 逐级扩展容器高度（`height>0` 写 `height`，否则写 `autoHeight`）
  - 表格选中：`tableSelection` 由编辑器统一维护，`handleTableSelectTarget` 选中表头/单元格，`normalizeTableSelection` 在行列变化后校正索引
- `handleSave()` → 标题必填校验，保存前规整容器高度并扩展自动高度，保存后**仅提示成功/失败，不跳转**
- `handlePreview()` → 未保存时提示「请先保存文章」，否则新窗口打开预览
- 布局要点：`.canvas` 为 `position: relative`，是绝对定位组件的定位上下文；画布内只渲染 `topLevelComponents`，容器子组件由 `ComponentRenderer` 递归嵌套渲染

**[ArticlePreview.vue](src/views/ArticlePreview.vue)** — 预览页
- 仅渲染 `getTopLevelComponents(article.components)`，容器内部递归嵌套
- `contentMinHeight` 按顶层组件最低点（`getComponentLayoutHeight`）+ 40px 动态计算
- `articleWidth` 取顶层组件右边界最大值；`previewWidth` 在 mobile 终端下取 370px 与 `minWidth` 较大值，PC 下取文章宽度与 `minWidth` 较大值，配合 `margin: auto` 居中
- `handleExportImage()` → `html2canvas`（`scale: 2`、`useCORS`）导出 PNG
- 复用 `ComponentRenderer` 并传 `readonly`，保证预览与编排器效果一致

### 5.5 `src/components/` — 组件层

> 每个组件的功能说明、所在目录与全部属性代码位置见：[组件功能介绍文档](.trae/documents/component-guide.md)。

#### 5.5.1 `bases/` — 外壳、属性面板与基础业务组件

**[ComponentRenderer.vue](src/components/bases/ComponentRenderer.vue)** — ★ 组件外壳与交互中枢（编排器与预览共用）
- props：`component`、`selectedId?`、`readonly?`、`allComponents?`、`origin?`（父容器坐标原点，用于嵌套相对定位）、`ancestorIds?`（防循环）、`draggingId?`、`tableSelection?`
- emits：`select` / `delete` / `move` / `moveBatch` / `resize` / `update` / `selectTableTarget` / `autoHeight` / `dragStart` / `resizeStart` / `resizeEnd`
- 外壳 `position: absolute`，由 `x/y/width/height/zIndex/margin/padding/border/backgroundColor` 内联样式驱动；容器额外叠加背景图样式（`containerBackgroundStyle`，支持 normal/tile/stretch/cover/contain）
- 嵌套渲染：容器类型通过 `ContainerComponent` 的 `<slot />` 递归渲染 `getDirectContainerChildren`，传入 `containerInnerOrigin` 作为子组件坐标原点
- 交互（`readonly` 时全部禁用）：
  - `onDragStart` 仅向编辑器上报 `dragStart`，后续移动/结束由编辑器统一处理；点击删除按钮、`.rich-text-no-drag`、`.relation-no-drag` 区域不触发拖拽
  - `onResizeStart/Move/End`：右下角手柄调整尺寸，最小 20px；自适应尺寸（0）以实际渲染尺寸为起点
  - `handleClick`：选中组件
- `childComponents` 通过 `getContainedComponents` 判定；`handleDelete()` 有子组件时先 `ElMessageBox.confirm` 确认，确认后逐个 emit 删除
- 顶部工具条：浅灰组件名 + `×` 删除图标；右下角 resize 手柄
- 边框类：`has-border`（非容器，蓝色**虚线**）、`has-container-border`（容器，蓝色**实线**）、`is-selected`、`is-dragging`
- 按 `componentType` 分发渲染全部 23 种业务组件；富文本 / 表格额外接收选中态与更新事件，事件流 / 对照板 / 社媒帖子卡片通过通用 `handleInnerAutoHeight` 转发 `autoHeight`

**[PropertyPanel.vue](src/components/bases/PropertyPanel.vue)** — 右侧属性设置面板
- `localComponent` 为选中组件的 JSON 深拷贝副本，`commit()` 修改后 `emit('update')` 回写父组件
- 折叠面板为**手风琴模式**（`accordion`，同一时间只展开一个分组），默认展开 `基础属性`
- `createFieldSetter<T>()` 泛型工厂为各组件生成类型安全的字段更新函数；另有关系图公共字段、节点/连线/分组增删改、时间线节点、表格选中单元格等专用更新函数
- 折叠分组：
  - `基础属性`：名称 / X / Y（嵌入富文本时隐藏）/ 宽 / 高 / 容器最小高度 / 层级深度（嵌入时隐藏）/ 背景色 / 容器背景图片与缩放模式
  - `间距属性`：margin / padding 四方向
  - `边框属性`：宽度 / 样式 / 颜色
  - `混排属性`（仅富文本嵌入组件显示）：排版模式（自动避让/文本环绕）、环绕位置、水平对齐
  - `容器属性`：终端类型 / PC 比例 / 最小宽度
  - `文本属性`：文本内容 / 字体 / 字号 / 颜色 / 背景色 / 加粗 / 行高 / 对齐
  - `图片属性`：图片 URL / 圆角(%) / 展示方式
  - `视频属性`：视频地址 / 封面图 / 自动播放 / 控制条
  - `时间线属性`：节点增删改（时间、标题、描述、节点位置、内容对齐、标题 logo URL/宽高/圆角(%)、节点徽标/徽标色/时间色/标题色/描述色、配图 URL/位置/宽高/圆角）、节点排序、节点方向、左右交替、内容卡片（模式/背景色/边框色/圆角/内边距）、节点形状（含箭头）、节点颜色/大小/间距、连接线颜色/宽度
  - `连接线属性`：颜色 / 粗细 / 起止箭头 / 箭头样式 / 方向
  - `二维码属性`：链接地址 / 尺寸 / 圆角(%) / 颜色 / 背景色
  - `图标聚合属性`：图标增删 + 上移/下移（名称、URL、跳转链接、背景色、文字颜色、悬停提示、角标文字/颜色/位置）、重叠比例、图标大小
  - `表格属性`：当前选中提示、表头高度/背景色/文字色、正文行高/文字色/副标题色、选中单元格主/副标题颜色覆盖（留空沿用全局）
  - `事件流属性`：展示配置（分类筛选/时间轴线/排序提示/排序方式/当前分类/节点色/连线色/时间色/标题色/描述色/来源卡片色）、分类列表增删改、事件列表增删改（时间/标题/描述/所属分类/徽标/徽标色/配图 URL/来源名称/头像/内容）
  - `对照板属性`：标题与副标题、左右列标题/日期/列头色/单元格底色/文字颜色、底部来源与说明、对照分区与对照行增删改（左右主副文本、左右媒体标识）
  - `帖子卡片属性`：主题、平台名称、强调色、作者信息（名称/账号/头像/认证/发布时间/来源标识）、帖子内容与图片/视频封面、底部备注、互动数据开关与数值
  - `关系图属性`（10 种关系图共用）：恢复示例数据、公共样式（布局方式、默认节点形态、起止箭头、连线虚线、自适应缩放）、节点列表（文本、形态、副标题、宽高、X/Y、颜色、边框色、头像 URL、描述、标签、徽标、徽标色、文字色、层级、所属分组/分组 ID）、连线列表（起止节点、标签、颜色、粗细、形状、关系类型、起止箭头、虚线）、树形/人物分组的分组列表编辑，以及各关系图组件的专属样式配置（含事件观点关系图的中心事件、卡片尺寸、列间距、连线与标签颜色）
- 注意：富文本组件**没有**独立的属性分组，正文与内嵌组件通过组件内工具栏编辑；嵌入组件被选中时属性面板显示其基础/混排等属性

**基础业务组件**（`bases/`，统一 props：`component` + `readonly`）

| 文件 | 核心功能 |
| --- | --- |
| [ContainerComponent.vue](src/components/bases/ContainerComponent.vue) | 页面容器：`width/height: 100%` 填充父容器，`overflow-y: auto`，暴露 `<slot />` 承载嵌套子组件 |
| [TextComponent.vue](src/components/bases/TextComponent.vue) | 文本：字体/字号/颜色/背景/加粗/行高/对齐渲染，空内容显示占位文案 |
| [ImageComponent.vue](src/components/bases/ImageComponent.vue) | 图片：`objectFit` + 百分比圆角（0-100%）；无 `src` 显示占位块 |
| [VideoComponent.vue](src/components/bases/VideoComponent.vue) | 视频：`<video>` 播放、封面图、自动播放、控制条；无地址显示占位块 |
| [TimelineComponent.vue](src/components/bases/TimelineComponent.vue) | 时间线：按 `sortOrder` 排序；支持垂直/水平方向、每个节点独立设置位置与内容对齐、`alternate` 左右/上下交替布局、时间固定在图标正下方 5px 并可附带徽标；节点形状 circle/hollowCircle/clock/raindrop/diamond/square/arrow；标题 logo 显示在标题前方（宽高 px、圆角百分比）；支持节点配图（`mediaPosition` top/bottom/left/right）、内容卡片样式（背景/边框/圆角/内边距）与节点级文字颜色覆盖 |
| [ConnectionLineComponent.vue](src/components/bases/ConnectionLineComponent.vue) | 连接线：水平/垂直方向，起止箭头三种样式（实心/空心/三角） |
| [QRCodeComponent.vue](src/components/bases/QRCodeComponent.vue) | 二维码：`qrcode.toDataURL` 生成，监听 `url/size/color/bgColor` 重新生成，支持百分比圆角 |
| [IconAggregationComponent.vue](src/components/bases/IconAggregationComponent.vue) | 图标聚合：圆形图标按 `overlapRatio` 从左到右层叠（`getIconLeft` / `getTotalWidth` 计算位置与总宽），无 `src` 时显示带 `bgColor`/`textColor` 的占位圆；支持角标（文字/颜色/五种位置）、悬停提示 `hoverText`；配置 `link` 的图标点击在新窗口打开（仅配置链接时阻止拖拽/选中冒泡） |
| [EventStreamComponent.vue](src/components/bases/EventStreamComponent.vue) | 事件流：顶部分类筛选 Tab 与数量统计、时间正/倒序提示、时间轴线与节点圆点；条目支持时间/标题/描述/徽标/配图/引用来源卡片（来源头像/名称/内容）；通过 ResizeObserver 测量高度并 `emit('autoHeight')` |
| [ComparisonBoardComponent.vue](src/components/bases/ComparisonBoardComponent.vue) | 对照板：标题/副标题、左右列头与日期、分区丝带标题、左右对照行（主副文本 + 媒体标识）、左右配色/底色/文字色、底部来源与说明；通过 ResizeObserver 测量高度并 `emit('autoHeight')` |
| [SocialPostCardComponent.vue](src/components/bases/SocialPostCardComponent.vue) | 社媒帖子卡片：浅色/深色主题、平台标识、作者头像/认证、正文（复用 `content`）、图片网格、视频封面、互动数据行（转发/评论/点赞/浏览）、底部备注；通过 ResizeObserver 测量高度并 `emit('autoHeight')` |
| [RichTextComponent.vue](src/components/bases/RichTextComponent.vue) | 富文本：`contenteditable` 正文 + 顶部工具栏（字体、字号、文本色、背景色、段落行间距、加粗、删除线、清除格式、左/中/右/两端对齐）；支持从组件库拖入白名单组件（图片/视频/时间线/连接线/二维码/图标聚合）作为嵌入组件，正文用隐藏锚点占位、浮层渲染真实组件，可选中/删除嵌入组件；监听尺寸测量 `autoHeight` 并向上通知；只读态禁用编辑与拖拽 |
| [TableComponent.vue](src/components/bases/TableComponent.vue) | 表格：编辑态单元格内联输入表头/主标题/副标题、图片 URL 浮层编辑、右侧/底部操作按钮增删行列、点击表头/单元格选中并上报 `selectTarget`、单元格颜色覆盖；只读态纯展示；监听尺寸测量 `autoHeight` |
| [HelloWorld.vue](src/components/bases/HelloWorld.vue) | ⚠ Vite 模板遗留，未被引用，不要在此基础上开发 |

#### 5.5.2 `relations/` — 关系图类组件（唯一存放目录）

**通用层**

| 文件 | 核心功能 |
| --- | --- |
| [RelationGraphCanvas.vue](src/components/relations/RelationGraphCanvas.vue) | `@relation-graph/vue` 运行时封装：统一实例生命周期、options/data 快照对比同步、`lineStylePatch` 连线样式热更新（不重建数据/不重置节点位置）、`fitView` 居中适配、`miniView`、空状态、ResizeObserver 清理；`readonly` 时禁用节点拖拽但保留平移/缩放/展开收起；向上抛出 `ready` / `nodeExpand` / `nodeCollapse` / `nodeDragEnd` |
| [RelationLayoutCanvas.vue](src/components/relations/RelationLayoutCanvas.vue) | 自定义布局画布：渲染 `RelationLayoutResult` 的节点、SVG 连线（含起止箭头 marker、虚线）、分组面板、分区框；按 `fitToBox` 与组件宽高计算整体缩放（最小 0.15） |
| [RelationNodeView.vue](src/components/relations/RelationNodeView.vue) | 关系图节点通用视图：支持 circle / photoRect / textCircle / rect / card / pill / plain 七种形态，展示头像或首字占位、标题、副标题、描述、标签、徽标 |
| [relationGraphOptions.ts](src/components/relations/relationGraphOptions.ts) | 业务连线 → relation-graph `JsonLine` 转换：`toRGLineShape()`、`buildRelationJsonLine()`（统一处理箭头、虚线、粗细、形状覆盖） |

**10 个关系图组件**（props：`component` + `readonly`，部分抛出 `update` 事件）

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

### 5.6 `src/config/` 与静态资源

- **[componentPreviews.ts](src/config/componentPreviews.ts)**：`COMPONENT_PREVIEW_MAP: Record<ComponentType, string>`，把 23 种组件类型映射到 `/component-previews/*.svg`；`Record<ComponentType, ...>` 会在新增类型时强制补全。预览图位于 `public/component-previews/`，可直接覆盖同名文件或修改映射路径（支持 png/jpg/webp/svg 或完整 URL）。
- **[main.ts](src/main.ts)**：创建应用，注册 Element Plus 与 Router，引入 `element-plus/dist/index.css`、`@relation-graph/vue/style.css`、`./style.css`。
- **[App.vue](src/App.vue)**：仅 `<router-view />`。
- **[style.css](src/style.css)**：全局样式与 `#app` 弹性布局。
- **`src/assets/*`**：Vite 模板遗留，未被引用，不要在此基础上开发。

## 6. 核心数据流

```
左侧组件库 dragstart(dataTransfer: componentType)
        ↓ drop（画布）
ArticleEditor.onDrop → 工厂生成组件 → 坐标定位 + zIndex 计算 → components[]
        ↓                                    ↑
ComponentRenderer（拖拽移动 / 调整尺寸 / 删除）  PropertyPanel（emit update）
  ├─ 容器：递归嵌套渲染直接子组件                ├─ 富文本内嵌组件（emit update/select/autoHeight）
  └─ 富文本/表格/事件流/对照板/社媒卡片：        ├─ 表格选中 emit selectTableTarget
     内部编辑 emit update/autoHeight             └─ 新组件/时间线/图标聚合属性编辑（emit update）
        ↓
ArticleEditor.handleSave → 规整容器高度 + 自动高度扩展 → saveArticle() → localStorage
        ↓
ArticlePreview（仅顶层组件 + readonly 递归渲染）→ html2canvas 导出长图
```

编排器与预览页**共用同一套 `ComponentRenderer` + 业务组件**，这是「预览效果与设计器一致」验收标准的实现基础；新增组件时必须同时接入 `ComponentRenderer` 的分发分支和 `PropertyPanel` 的属性分组。

## 7. 开发约定与注意事项

1. **禁止使用 `enum`**：`tsconfig.app.json` 开启 `erasableSyntaxOnly`，必须沿用「常量对象 + 同名联合类型」写法。
2. **未使用变量/参数会导致编译失败**：`noUnusedLocals`、`noUnusedParameters` 已开启，删除功能后务必清理导入与变量。
3. **组件 ID 格式**：组件 `组件类型_UUID`；子项 `node_UUID` / `icon_UUID` / `line_UUID` / `group_UUID` / `column_UUID` / `row_UUID` / `cell_UUID`，事件流 `category_UUID` / `item_UUID`，对照板 `section_UUID` / `row_UUID`（关系图统一用 `createRelationId()` 生成）。
4. **组件属性必须是纯数据**（可 JSON 序列化），`PropertyPanel`、`RichTextComponent`、`TableComponent` 均依赖 `JSON.parse(JSON.stringify())` 做深拷贝。
5. **父子关系统一口径**：所有判定集中在 `src/utils/layout.ts`，不要在页面或组件里重复实现。
   - 容器：横向完全包含 + 组件顶部不低于容器顶部；自动高度容器纵向不设限，固定高度容器要求顶部在有效高度内。
   - 非容器：四角完全包含（`height=0` 按 100 估算，父级按无限高处理）。
   - 多个候选取面积最小者；自动高度容器面积视为无限高。
   - 渲染层级：画布/预览只渲染 `getTopLevelComponents`；容器内部只渲染 `getDirectContainerChildren`，并传入 `containerInnerOrigin` 换算相对坐标。
6. **z-index 规则**：新组件 zIndex = 父组件 zIndex + 1；无父组件时为 1。
7. **拖拽与父子同步**：组件拖拽的 `mousemove/mouseup` 由 `ArticleEditor` 统一监听（`dragStart` 上报起点），保证跨容器重挂载时拖拽不中断；拖拽父组件时通过 `moveBatch` 一次性提交父 + 全部被包含子组件的新坐标，保持相对位置不变。点击 `.rich-text-no-drag`、`.relation-no-drag`、删除按钮不触发组件拖拽。
8. **自动高度**：`height=0` 表示自适应；富文本/表格/事件流/对照板/社媒帖子卡片/时间线通过 `autoHeight` 事件回写测量高度（列表统一维护在 `src/utils/layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES` 与 `ArticleEditor.vue` 的 `AUTO_HEIGHT_TYPES`，新增自动高度组件需同步更新两处）；容器在子组件溢出底部时按 `computeAutoHeightUpdates` 扩展（子组件最低点 + 50px 保留区），交互过程中使用基线高度避免重复累加。
9. **边框视觉**：非容器组件默认蓝色虚线，容器组件默认蓝色实线，仅编辑态显示，预览态（`readonly`）不显示。
10. **保存与预览**：保存只写数据 + 提示，不跳转；预览必须先保存（依赖 `articleId`）。
11. **文章标题必填**，为空时保存被拦截。
12. **关系图组件约定**：所有关系图组件与运行时封装统一放在 `src/components/relations/`，引用方必须从该目录引用；共 10 个关系图组件（`RELATION_GRAPH_TYPES`），其中家族谱系图/人物分组档案图/思维导图/事件观点关系图使用 `RelationLayoutCanvas` + `src/utils/relationLayouts.ts` 的自定义布局；`@relation-graph/vue` 的类型解析依赖 `tsconfig.app.json` 的 `paths` 映射到 `src/types/relationGraphLib.d.ts`，不要删除；`readonly` 态禁用节点拖拽但保留平移/缩放/展开收起；关系图节点/连线/分组均为纯数据。
13. **富文本嵌入白名单**：仅 `EMBEDDABLE_RICH_TEXT_TYPES`（image/video/timeline/connectionLine/qrcode/iconAggregation）可拖入富文本；正文使用 `.rich-text-embed-anchor` 锚点占位，嵌入组件数据存放在 `RichTextProps.embeds`；删除嵌入组件需同步移除正文锚点（`removeEmbedComponentDeep`）。
14. **参考线 / 表格选中态为编辑器交互态**：`guides`、`tableSelection`、树形关系折叠状态不随文章保存。
15. **图标聚合跳转**：仅配置 `link` 的图标在点击时阻止拖拽/选中冒泡并新窗口打开，无链接时保持组件可拖拽、可选中。
16. 改动后先执行 `npx vue-tsc -b --force` 做类型检查，再启动 `npm run dev` 验证。
17. **图片/图标/头像/封面/背景图/视频资源引用**：属性面板与表格图标浮层统一支持「网络 URL + 选择本地文件 + 本地素材库（`src/assets/demo-img`）」（复用 `bases/MediaUrlPicker.vue` 与 `utils/localMedia.ts`）。本地图片内嵌为 DataURL（大图自动压缩至最长边 1600px 转 WebP，SVG/GIF 原样保留），可持久化到 localStorage 且 html2canvas 导出不受跨域污染；本地视频内嵌限 2.5MB 以内并在超大时明确提示。注意多值字段（对照板媒体、多头像）按换行或全角逗号分隔，切勿用半角逗号切分 DataURL。

## 8. 新增组件的标准步骤

1. `src/types/article.ts`：
   - `ComponentType` 增加取值；
   - 定义 `XxxProps` 接口（继承 `BaseComponentProps`；关系图类继承 `RelationGraphBaseProps`）；
   - 加入 `ComponentProps` 联合类型（关系图还需加入 `RelationGraphComponentProps` 与 `RELATION_GRAPH_TYPES`）；
   - 新增 `createDefaultXxxProps(id)`（关系图需在 `src/utils/relationGraph.ts` 新增示例数据工厂并接入）。
2. 新建业务组件：
   - 基础组件放 `src/components/bases/XxxComponent.vue`，关系图组件放 `src/components/relations/Xxx.vue`；
   - props 为 `component` + `readonly`，样式用内联 + `scoped`；需要测量高度时通过 ResizeObserver 测量并 `emit('autoHeight', height)`，同时把类型加入 `src/utils/layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES` 与 `src/views/ArticleEditor.vue` 的 `AUTO_HEIGHT_TYPES`；
   - 若需支持嵌入富文本，将类型加入 `EMBEDDABLE_RICH_TEXT_TYPES`，并在 `RichTextComponent.vue` 的浮层分发与 `createEmbedComponent` 中补充。
3. `src/components/bases/ComponentRenderer.vue`：导入组件，新增 `xxxProps` 计算属性与模板分发分支；如为容器类嵌套组件，参考现有 `ContainerComponent` 递归渲染方式；自动高度组件绑定 `@autoHeight` 转发事件。
4. `src/components/bases/PropertyPanel.vue`：新增 `xxxProps` 计算属性、`setXxxField` 更新函数与 `Xxx属性` 折叠分组（列表类属性参照事件流/对照板的增删改函数）；关系图类复用 `关系图属性` 分组并按类型补充专属配置（并在 `restoreRelationGraphSample` 中接入示例数据恢复）。
5. `src/views/ArticleEditor.vue`：
   - 在 `componentLibrary`（基础组件）或 `relationGraphLibrary`（关系图）增加入口项；
   - 在 `componentFactories` 注册默认属性工厂。
6. `src/config/componentPreviews.ts`：补充 `COMPONENT_PREVIEW_MAP` 映射，并在 `public/component-previews/` 放置对应预览图（加载失败会自动回退图标）。
7. 运行 `npx vue-tsc -b --force` 类型检查，并在浏览器验证拖拽、属性编辑、嵌套/混排、预览渲染与长图导出表现一致。
