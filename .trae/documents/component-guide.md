# 组件功能介绍（Component Guide）

> 本文件按「基础与内容组件 / 图表组件 / 关系图组件」分类介绍项目已集成的 **51 种组件**（基础与内容组件 27 种 + 图表组件 13 种 + 关系图组件 11 种），并给出每类组件的功能说明、源码目录与全部属性的代码位置，供 AI 与开发者快速定位。
>
> 口径说明：旧版本文档曾记为 46 种（26+10+10），漏计了代码库中已存在的 `chatDialog`（聊天对话）与 `mapRelationGraph`（地图组件）；本次新增 3 种结构化图表（`quadrantBubbleChart` / `ganttChart` / `sankeyChart`）时一并补齐这两节并校正为 51 = 27 + 13 + 11。
>
> 所有组件属性均以 `src/types/article.ts` 为唯一数据契约；右侧属性编辑面板位于 `src/components/bases/PropertyPanel.vue`；外壳交互与渲染分发位于 `src/components/bases/ComponentRenderer.vue`。

## 0. 公共代码位置（所有组件共用）

| 内容 | 代码位置 |
| --- | --- |
| 组件类型常量 `ComponentType`（51 种） | [src/types/article.ts](../../src/types/article.ts) |
| 公共属性 `BaseComponentProps`（含 `parentId`、`flowPlacement`、`flowFullBleed`、`flowSticky`/`flowStickyTop`） | [src/types/article.ts](../../src/types/article.ts) |
| 组件属性联合类型 `ComponentProps` | [src/types/article.ts](../../src/types/article.ts) |
| 外壳渲染、流式/绝对定位分发 `ComponentRenderer.vue` | [src/components/bases/ComponentRenderer.vue](../../src/components/bases/ComponentRenderer.vue) |
| 属性面板 `PropertyPanel.vue`（手风琴分组） | [src/components/bases/PropertyPanel.vue](../../src/components/bases/PropertyPanel.vue) |
| 公共属性分组：基础属性（含流内顺序/局部悬浮/通栏/吸顶） / 间距属性 / 边框属性 | [PropertyPanel.vue](../../src/components/bases/PropertyPanel.vue) |
| 显式 `parentId` 父子归属、流式重排辅助、标题收集 `layout.ts` | [src/utils/layout.ts](../../src/utils/layout.ts) |
| 引用编号与断链同步、引用宿主 `citations.ts` | [src/utils/citations.ts](../../src/utils/citations.ts) |
| 推断/未核实说明角标编号、同步与宿主 `noteBadges.ts` | [src/utils/noteBadges.ts](../../src/utils/noteBadges.ts) |
| 自动高度布局口径（`AUTO_HEIGHT_COMPONENT_TYPES` / `getComponentLayoutHeight`） | [src/utils/layout.ts](../../src/utils/layout.ts) |
| 组件库入口与默认属性工厂注册 | [ArticleEditor.vue](../../src/views/ArticleEditor.vue) |
| 组件库预览图映射 | [src/config/componentPreviews.ts](../../src/config/componentPreviews.ts) |

---

## 一、基础与内容组件（27 种）

### 1、页面容器组件（Container）

- **基本功能**：作为文章页面的画布容器与布局载体，支持 `layoutMode`（`flow` 流式长文 / `absolute` 绝对定位海报，默认 `flow`）、横向/纵向流方向（`flowDirection`）、流间距（`flowGap`）、横向流窄屏（内容宽 <640px）自动纵向堆叠（`flowStackOnNarrow`）、8 个主题令牌 `theme`（ink/paper/accent/muted/line/success/warning/danger，通过 CSS 变量 `--article-*` 级联）。子组件统一按显式 `parentId` 归属并嵌套渲染（`<slot />`）；absolute 模式保留溢出扩展，flow 模式按文档流自然撑高（横向流内子项 flex 均分宽度，子项 `flowFullBleed` 通栏可抵消左右内边距至容器内边缘，`flowSticky` 吸顶保留占位）。
  - 布局/主题属性位置：[ContainerProps / ContainerThemeTokens #L105-L146](../../src/types/article.ts#L105-L146)、[createDefaultContainerProps](../../src/types/article.ts)（`layoutMode:'flow'`）
  - 属性面板：`容器属性`（布局模式切换互转、流方向/间距/窄屏堆叠、快捷插入章节标题/横向分栏行、主题配色预设与 8 个取色器）
- **所在目录**：[src/components/bases/ContainerComponent.vue](../../src/components/bases/ContainerComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L88-L100](../../src/types/article.ts#L88-L100)（背景模式 `ContainerBackgroundImageMode` 在 L88）
  - 默认属性：[createDefaultContainerProps #L730-L744](../../src/types/article.ts#L730-L744)
  - 属性面板：[容器属性 #L1581-L1613](../../src/components/bases/PropertyPanel.vue#L1581-L1613)；最小高度、背景图片、缩放模式位于[基础属性 #L1389-L1471](../../src/components/bases/PropertyPanel.vue#L1389-L1471)
  - 嵌套渲染与背景图样式：[ComponentRenderer.vue#L135-L195](../../src/components/bases/ComponentRenderer.vue#L135-L195)、[递归渲染 #L405-L433](../../src/components/bases/ComponentRenderer.vue#L405-L433)
  - 自动高度扩展：[layout.ts#L192-L219](../../src/utils/layout.ts#L192-L219)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L154](../../src/views/ArticleEditor.vue#L154) / [L195](../../src/views/ArticleEditor.vue#L195)

### 2、文本组件（Text）

- **基本功能**：展示纯文本内容，支持字体、字号、文字颜色、背景色、加粗、行高与左/中/右对齐；未填写内容时显示占位文案「请输入文本内容」。
- **所在目录**：[src/components/bases/TextComponent.vue](../../src/components/bases/TextComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L102-L111](../../src/types/article.ts#L102-L111)
  - 默认属性：[createDefaultTextProps #L746-L758](../../src/types/article.ts#L746-L758)
  - 属性面板：[文本属性 #L1618-L1678](../../src/components/bases/PropertyPanel.vue#L1618-L1678)
  - 渲染组件：[TextComponent.vue#L10-L27](../../src/components/bases/TextComponent.vue#L10-L27)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L155](../../src/views/ArticleEditor.vue#L155) / [L196](../../src/views/ArticleEditor.vue#L196)

### 3、富文本组件（RichText）

- **基本功能**：提供所见即所得的富文本正文编辑（`contenteditable`），顶部**浮层工具栏**（绝对定位于组件上方 `top:-40px`，不占正文高度、不遮挡正文首行；选中组件或 `:focus-within` 时显示，控件单行不换行可横向滚动）支持字体、字号、文本颜色、背景色、段落行间距、加粗、删除线、清除格式与左/中/右/两端对齐，、「引用 [n]」插入信源上标按钮与「标注」插入推断/未核实说明角标按钮（插入 `<sup class="rich-text-note" data-note-id="..." contenteditable="false">`，复用 `rich-text-no-drag export-hide` 与 `savedRange` 选区恢复，弹窗支持选已有说明或新建落库 `noteList`，未注入 `NOTE_HOST_KEY` 时禁用新建），以及「正文 / H2 / H3」块格式按钮（`formatBlock` 为 `p`/`h2`/`h3`）与「小标题」切换按钮（对选区所在块切换 `data-toc-level="3"` 与 `font-weight:600`，收录进 3 级目录/大纲，再点取消；工具栏全部带 `rich-text-no-drag` 与 `export-hide`）；支持从左侧组件库直接拖入图片、视频、时间线、连接线、二维码、图标聚合、引文卡片（P1 新增白名单）等组件作为**嵌入组件**与正文混排；高度统一测量正文容器 `bodyRef.getBoundingClientRect().height`（编辑态与只读态同一口径，嵌入浮层不参与测量），固定高 `is-fixed-height` 仅在 `!readonly && height>0` 生效，只读态禁用编辑与拖拽。
- **所在目录**：[src/components/bases/RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L238-L242](../../src/types/article.ts#L238-L242)；混排配置 `RichTextEmbedLayout` 在 [L61-L65](../../src/types/article.ts#L61-L65)
  - 默认属性：[createDefaultRichTextProps #L838-L846](../../src/types/article.ts#L838-L846)
  - 属性面板：无独立富文本分组，仅公共属性（基础/间距/边框）+ 嵌入组件被选中时显示[混排属性 #L1539-L1576](../../src/components/bases/PropertyPanel.vue#L1539-L1576)；正文样式通过组件内工具栏编辑
  - 渲染与工具栏：[RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)
  - 富文本工具函数：[src/utils/richText.ts](../../src/utils/richText.ts)；可嵌入白名单 `EMBEDDABLE_RICH_TEXT_TYPES` 在 [richText.ts#L5-L12](../../src/utils/richText.ts#L5-L12)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L156](../../src/views/ArticleEditor.vue#L156) / [L203](../../src/views/ArticleEditor.vue#L203)

### 4、表格组件（Table）

- **基本功能**：展示多列多行数据表格（P1 增强后支持财务/参数表）。在原有内联编辑、图标浮层与颜色覆盖基础上新增：**列宽权重 `col.width`**（`<colgroup>` 百分比分配）、**列对齐 `col.align`**（数字列默认右对齐）、**数字格式化 `col.type='number'` + `decimals` 小数位 + `thousandSeparator` 千分位**（只读显示格式化值，编辑态 input 保留原值）、**斑马纹 `zebra`**、**密度 `density`**（compact/normal/loose 缩放行高与内边距）、**单元格备注 `note` 与来源 `source`/`sourceUrl`**（有 URL 时来源可点击新窗口打开；编辑态选中单元格内可直接输入或在面板编辑，组件级 `showCellNote`/`showCellSource` 开关）、**表体最大高 `maxBodyHeight` + 表头吸顶 `stickyHeader`**（吸顶仅在 `maxBodyHeight>0` 时生效）、**窄屏横向滚动**（表格设最小内容宽，在 `.table-scroll-box` 内部横滚而不撑破外层页面）。测量高度回写 `autoHeight`。**单元格合并**：`TableCell` 支持可选 `rowspan`/`colspan`（正整数，默认 1），按跨度矩阵行优先放置、越界裁剪、重叠先缩 `colspan` 再缩 `rowspan` 且 ≥1 不吞自身格；合并为非破坏性——被覆盖格保留在 `row.cells` 原索引位置（`cells.length === columns.length`），「取消合并」后原文字完整恢复；提供「向下/向右合并 1 行/列」（遇边界或其他独立合并块冲突安全拒绝）与「第 N 列相邻相同文本自动合并」；表格内与面板两处行列增删均调用 `adjustSpansFor*` 修正跨度。`TableSelection` 仍为编辑器交互态不随文保存。导入规范化对齐 `cells` 长度并规范 `rowspan/colspan`。
- **所在目录**：[src/components/bases/TableComponent.vue](../../src/components/bases/TableComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`TableCell` / `TableColumn` / `TableRow` / `TableProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultTableProps`（内置数值列示例，同文件搜索）
  - 属性面板：`表格属性`（全局样式/列设置列表（增删列同步行 cells 并修正跨度）/新增行、删除选中行/「单元格合并」小节（向下合并 1 行、向右合并 1 列、取消合并、第 N 列相邻相同文本自动合并，全部走 `commit` 入撤销历史，边界或相邻合并冲突拒绝并 `ElMessage.info` 提示）/选中单元格备注与来源）与选中单元格编辑态输入框；合并工具函数位于 `src/utils/tableSpan.ts`（纯函数无 DOM，含跨度矩阵、非破坏合并恢复、行列增删跨度迁移修正）
  - 渲染组件：[TableComponent.vue](../../src/components/bases/TableComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue](../../src/views/ArticleEditor.vue)

### 5、图片组件（Image）

- **基本功能**：展示图片，支持图片 URL、百分比圆角（0-100，50 即为圆形）与展示方式（完整显示 / 裁剪填充 / 拉伸填充 / 原始尺寸 / 缩小适应）；未设置 URL 时显示占位块。**P2-1 增强**：新增图注 `caption`、版权信息 `credit`、来源链接 `sourceUrl` 与图注对齐 `captionAlign`（left/center/right，默认 center）；`caption`/`credit`/`sourceUrl` 任一非空时在图片下方显示图注栏（含「原文链接 ↗」可点击来源链接），图片在剩余区域自适应缩放；全部为空时不渲染图注栏，纯图片占满原尺寸盒。
- **所在目录**：[src/components/bases/ImageComponent.vue](../../src/components/bases/ImageComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L113-L118](../../src/types/article.ts#L113-L118)
  - 默认属性：[createDefaultImageProps #L760-L768](../../src/types/article.ts#L760-L768)
  - 属性面板：[图片属性 #L1683-L1712](../../src/components/bases/PropertyPanel.vue#L1683-L1712)
  - 渲染组件：[ImageComponent.vue#L10-L32](../../src/components/bases/ImageComponent.vue#L10-L32)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L158](../../src/views/ArticleEditor.vue#L158) / [L197](../../src/views/ArticleEditor.vue#L197)

### 6、视频组件（Video）

- **基本功能**：播放视频，支持视频地址、封面图、自动播放与是否显示控制条；未设置视频地址时显示占位块。
- **所在目录**：[src/components/bases/VideoComponent.vue](../../src/components/bases/VideoComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L120-L125](../../src/types/article.ts#L120-L125)
  - 默认属性：[createDefaultVideoProps #L770-L779](../../src/types/article.ts#L770-L779)
  - 属性面板：[视频属性 #L1717-L1744](../../src/components/bases/PropertyPanel.vue#L1717-L1744)
  - 渲染组件：[VideoComponent.vue#L10-L33](../../src/components/bases/VideoComponent.vue#L10-L33)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L159](../../src/views/ArticleEditor.vue#L159) / [L198](../../src/views/ArticleEditor.vue#L198)

### 7、时间线组件（Timeline）

- **基本功能**：以时间轴展示节点列表，节点包含时间、标题、描述与标题 logo（logo 展示在标题前方，可设置宽高与百分比圆角）；支持按时间升序/降序排序（属性面板保持原始添加顺序）、垂直/水平排列、每个节点独立设置位置（垂直：左侧/右侧，水平：上方/下方）、`alternate` 左右/上下交替布局与内容对齐（居左/居中/居右），时间固定显示在图标正下方 5px 并可附带徽标；节点形状支持圆形、空心圆、时钟、雨滴、菱形、方形、箭头，并可配置节点颜色/大小/间距与连接线颜色/宽度；新增节点配图（`mediaUrl`，位置支持上/下/左/右，可配宽高与圆角）、内容卡片样式（`cardMode`：plain/card，可配背景色/边框色/圆角/内边距）以及节点级时间/标题/描述颜色覆盖。**P1-4 节点级增强**：节点关联信源 `sourceId`（标题旁渲染 `span.rich-text-cite[data-cite-id]` 编号 `[n]`，断链 `[!]` 标红，点击平滑跳转并闪烁对应信源条目）、可信状态 `status`（`confirmed`/`rumor`/`unverified`，非确定态卡片显示虚线边框，标签文案「已确认/传闻/待核实」，组件级 `showStatusLabel` 可关）、节点折叠详情 `detail`（`expandable !== false` 时显示「详情/收起详情」按钮，详情 DOM 常驻并在导出/打印时强制展开）。接收 `allComponents` 计算信源全局编号。**多轨并列编年增强**：`TimelineProps.tracks?: TimelineTrack[]`（`{ id: 'track_UUID', name, color? }`）配置 ≥2 条时启用多轨泳道：`TimelineNode.trackId` 指向轨道 id（空或失效自动归入第 1 轨不丢节点），外层 `TimelineComponent` 只渲染一次 `headerTitle/headerSubtitle/showSortToggle` 并共享 `localSortOrder` 对全部泳道同步正倒序；实测内容宽 `>=640` 且未配置 `horizontal` 时以 grid 并列各泳道（`repeat(N, minmax(0,1fr))`），`<640` 或 horizontal 配置时纵向堆叠各泳道并保留轨道色点与轨道名头。每个泳道内部由内部子组件 `TimelineLane.vue`（不进 `ComponentType`、不计入组件类型总数）渲染，多轨 `laneMode=true` 强制垂直方向、忽略 `alternate` 与节点 `position` 交错，统一左轴右卡，轴线与圆点默认取轨道 `color`（节点自身 `nodeColor` 覆盖优先）；未配置 `tracks` 或仅 1 条轨道时 `lanes.length < 2` 走 `laneMode=false` 的单个 `TimelineLane`，DOM 层级（`.timeline-root > header + .timeline-component`）与样式和旧版一致。
- **所在目录**：[src/components/bases/TimelineComponent.vue](../../src/components/bases/TimelineComponent.vue)（内部泳道 [TimelineLane.vue](../../src/components/bases/TimelineLane.vue)）
- **查看全部属性的代码位置**：
  - 类型定义：`TimelineTrack` / `TimelineNode` / `TimelineProps` / `TimelineNodeStatus`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultTimelineProps`（含 `tracks: []`）
  - 属性面板：`时间线属性`（轨道分组增删改/排序/删除重归首轨 + 节点所属轨道下拉（多轨时隐藏节点位置与交替）+ 显示状态标签/允许展开详情开关 + 每节点可信状态下拉/来源信源下拉/折叠详情文本域）
  - 排序与轨道分组工具：`sortTimelineNodes` / `normalizeTimelineTracks` / `groupTimelineNodesByTrack` 在 [src/utils/timeline.ts](../../src/utils/timeline.ts)
  - 渲染组件：[TimelineComponent.vue](../../src/components/bases/TimelineComponent.vue) + [TimelineLane.vue](../../src/components/bases/TimelineLane.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L160](../../src/views/ArticleEditor.vue#L160) / [L199](../../src/views/ArticleEditor.vue#L199)

### 8、连接线组件（ConnectionLine）

- **基本功能**：绘制水平或垂直方向的连接线，支持线条颜色、粗细、起始/结束箭头以及箭头样式（实心 / 空心 / 三角形）。
- **所在目录**：[src/components/bases/ConnectionLineComponent.vue](../../src/components/bases/ConnectionLineComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L195-L203](../../src/types/article.ts#L195-L203)
  - 默认属性：[createDefaultConnectionLineProps #L803-L814](../../src/types/article.ts#L803-L814)
  - 属性面板：[连接线属性 #L2049-L2096](../../src/components/bases/PropertyPanel.vue#L2049-L2096)
  - 渲染组件：[ConnectionLineComponent.vue#L10-L42](../../src/components/bases/ConnectionLineComponent.vue#L10-L42)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L161](../../src/views/ArticleEditor.vue#L161) / [L200](../../src/views/ArticleEditor.vue#L200)

### 9、二维码组件（QRCode）

- **基本功能**：根据链接地址生成二维码，支持尺寸、二维码颜色、背景色与百分比圆角；链接或样式变化时自动重新生成，未填写地址时显示占位块。**P2-3 增强**：新增底部说明 `caption`、中心 Logo `logo`（叠加在二维码正中央白底圆角框内，图片加载失败自动隐藏，支持 `MediaUrlPicker` 本地素材/上传）、下载按钮开关 `downloadable`（默认 false，开启后二维码下方显示「下载二维码」按钮，点击导出 `qrcode.png`；按钮带 `.export-hide` 在导出长图与打印时自动排除）。
- **所在目录**：[src/components/bases/QRCodeComponent.vue](../../src/components/bases/QRCodeComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L205-L212](../../src/types/article.ts#L205-L212)
  - 默认属性：[createDefaultQRCodeProps #L816-L826](../../src/types/article.ts#L816-L826)
  - 属性面板：[二维码属性 #L2101-L2137](../../src/components/bases/PropertyPanel.vue#L2101-L2137)
  - 渲染组件：[QRCodeComponent.vue#L19-L62](../../src/components/bases/QRCodeComponent.vue#L19-L62)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L162](../../src/views/ArticleEditor.vue#L162) / [L201](../../src/views/ArticleEditor.vue#L201)

### 10、图标聚合组件（IconAggregation）

- **基本功能**：展示图标组合，支持图标列表增删与上移/下移、重叠比例与图标大小（**默认工厂初始 `icons` 为空数组，需先点击「添加图标」或手动配置 `icons` 才会显示图标**）；图标项可配置名称 `name`、图标 URL、跳转链接、背景色与文字颜色，无图标 URL 时显示带背景色/文字色的占位图标。支持角标文字/数字、角标颜色与五种角标位置（右上/左上/右下/左下/正下方）、悬停提示 `hoverText`；配置 `link` 的图标点击时在新窗口打开（仅配置链接时阻止拖拽/选中事件冒泡，无链接不影响组件拖拽与选中）。**P2-2 增强**：新增 `shape` 图标形状（circle 圆形 50% / rounded 圆角方形 / rect 方形）、`showLabel` 名称常显开关（默认 false；开启时切换为非重叠 flex-wrap 排布并自动把 `height` 置 0 自适应高度，显示图标 `name` 标签）、`labelPosition` 名称位置（bottom 图标下方 / right 图标右侧，仅 `showLabel=true` 时显示）；`showLabel=false` 时保持原有层叠展示。
- **所在目录**：[src/components/bases/IconAggregationComponent.vue](../../src/components/bases/IconAggregationComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L214-L236](../../src/types/article.ts#L214-L236)（`IconBadgePosition` L214、`IconItem` L217-L229、`IconAggregationProps` L231-L236）
  - 默认属性：[createDefaultIconAggregationProps #L828-L836](../../src/types/article.ts#L828-L836)
  - 属性面板：[图标聚合属性 #L2142-L2263](../../src/components/bases/PropertyPanel.vue#L2142-L2263)
  - 渲染组件：[IconAggregationComponent.vue](../../src/components/bases/IconAggregationComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L163](../../src/views/ArticleEditor.vue#L163) / [L202](../../src/views/ArticleEditor.vue#L202)

### 11、事件流组件（EventStream）

- **基本功能**：以聚合信息流展示事件条目，顶部支持分类筛选 Tab（含数量统计）、时间正/倒序、强调色 `accentColor`（经 `--es-accent` 控制 Tab 激活色/下划线与排序提示，留空跟随主题 `--article-accent`）；条目包含时间/标题/描述/徽标/配图与来源卡片。**P1-5 增强**：条目 `detail` 可折叠详情（`expandable !== false` 时显示展开/收起按钮，详情 DOM 常驻供导出展开）、`sourceUrl`（配置后来源卡片整体变为新窗口可点击 `<a>` 并附外链符）、`anchorId`（条目根 `id` 支持深链锚点，并显示 `#` 复制/定位锚点按钮）；分类筛选支持 **URL query 同步**（`syncCategoryQuery !== false` 时点击 Tab 用 `history.replaceState` 写入 `?es_<componentId>=<categoryId>`，首次挂载从 URL query 恢复有效分类）。
- **所在目录**：[src/components/bases/EventStreamComponent.vue](../../src/components/bases/EventStreamComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`EventStreamCategory` / `EventStreamItem` / `EventStreamProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultEventStreamProps`
  - 属性面板：`事件流属性`（允许详情展开/同步分类URL开关 + 条目来源链接/展开详情/条目锚点ID）
  - 渲染组件：[EventStreamComponent.vue](../../src/components/bases/EventStreamComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L164](../../src/views/ArticleEditor.vue#L164) / [L214](../../src/views/ArticleEditor.vue#L214)

### 12、对照板组件（ComparisonBoard）

- **基本功能（`columns[]` 键控模型，2–8 列 + 单元格富文本/内嵌图表，不做旧 left/right 兼容镜像）**：支持 **2–8 个对照列** `columns`（面板最多加到 `MAX_COMPARISON_COLUMNS = 8` 列、最少 2 列保护；导入列数 >8 不报错不截断原样横滚；每列含 `title/date/width 列宽权重/color 列头底色/bgColor 单元格底色/textColor 字色`，列头文字色按列头底色亮度自动取深/浅），列头网格与每行 `row.cells[col.id]`（**`cells` 是 `Record<columnId, ComparisonCellData>` 对象而非数组**）使用相同 `gridTemplateColumns` 对齐。**列宽与横滚**：`needsHorizontalScroll = !isStacked && (columns.length > 4 || (columnMinWidth ?? 0) > 0 || mobileLayout === 'scroll')`；需要横滚时 `.cb-body-scroll` 内部 `overflow-x: auto` 且 `scrollInnerStyle.minWidth` 为各列 `max(minColPx, min(400, weight*90))` 之和（`minColPx` 默认 150 或 `columnMinWidth`），`gridStyle` 权重分配不变；≤4 列未设 `columnMinWidth` 时 `scrollInnerStyle` 与原窄屏规则 100% 不变，`isStacked` 窄屏堆叠优先（内容宽 <640 且 `mobileLayout !== 'scroll'` 时默认 `'stack'` 纵向堆叠全部列卡片）。**单元格内容（统一内部子组件 `ComparisonCellBody.vue`，常规 `.cb-cell` 与堆叠 `.cb-cell-stacked` 共用）**：`cell.richText?.trim()` 非空时 `v-html` 渲染已清洗富文本（`strong`/`em`/`ul`/`li`/`a` 等，链接规范 `target`/`rel` 且点击/mousedown 阻止冒泡；`#hash` 内链仍走跨页锚点捕获跳转），为空时渲染原 `title`/`subtitle`；`logos` 图片或文字标签照旧显示；下方按 `cell.embeds` 顺序渲染内嵌图表——仅允许 `COMPARISON_CELL_EMBEDDABLE_TYPES` 10 种图表类型（不污染 `EMBEDDABLE_RICH_TEXT_TYPES`），显式高度 `max(160, embed.height || 240)px` 的 `.cb-cell-embed-item` 内直接渲染 `<ChartComponent :component="embed" :readonly="true" />`（**不套 `ComponentRenderer` 外壳拖拽/手柄**，`parentId` 为空、不使用 `data-embed-id`、ID 全篇唯一、不重复放进 `page.components`）；非只读时点击内嵌图表 emit `select(embed.id)` 并经 `ComponentRenderer.forwardSelect` 选中该图表在右侧编辑完整属性（选中描边只读态不显示，支持 Delete 删除、属性修改与撤销，不进跨页移动/复制——跨页操作宿主对照板整体即可；`findComponentDeep`/`replaceComponentDeep`/`removeEmbedComponentDeep` 均已递归支持 `cell.embeds`，克隆 `remapClonedComponents`/`clonePageWithNewIds`/`copyComponentSubtreeToPage` 自动为所有 cell embeds 分配新 ID 并清 `parentId`）。**差异高亮** `row.highlightColumnId`（列 ID 或 `'all'`）、**行级来源** `row.source`、分区丝带 `section.color > component.accentColor > var(--article-accent)`、`columnHeaderPlacement` 照旧；ResizeObserver 测总高回写 `autoHeight`。导入校验：cell `embeds` 非 10 种图表给「对照板单元格 embeds 仅支持 10 种图表组件」阻断 error，全局 `seenComponentIds` 覆盖所有 cell `embeds` ID（重复阻断 error，路径精确到 `...cells[colId].embeds[n].id`）；cell `richText` 非空经 `sanitizeRichTextHtml` 清洗并累计清洗警告、为空删键保持幂等。
- **所在目录**：[src/components/bases/ComparisonBoardComponent.vue](../../src/components/bases/ComparisonBoardComponent.vue) 与内部子组件 [src/components/bases/ComparisonCellBody.vue](../../src/components/bases/ComparisonCellBody.vue)（不计入业务组件总数）
- **查看全部属性的代码位置**：
  - 类型定义：`ComparisonColumn` / `ComparisonCellData` / `ComparisonRow` / `ComparisonSection` / `ComparisonBoardProps` / `MAX_COMPARISON_COLUMNS` / `COMPARISON_CELL_EMBEDDABLE_TYPES` / `isComparisonCellEmbeddableType`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultComparisonBoardProps`；内嵌图表由面板 `createDefaultPropsForComponentType` 创建并设 `height:240`、清 `parentId`
  - 属性面板：`对照板属性`（全局样式含「单列最小宽度(px)」0–400、对照列 2–8 列增删改、分区与行内按列编辑：主/副文本、`单元格富文本` textarea（`@change` 失焦清洗提交）+ 选区快捷「加粗/斜体/列表/清除标签」+ 清洗预览、`内嵌图表` 10 种图表下拉添加/列表移除/差异高亮/行级来源）
  - 渲染组件：[ComparisonBoardComponent.vue](../../src/components/bases/ComparisonBoardComponent.vue)（`selectedId`/`select` 透传）+ [ComparisonCellBody.vue](../../src/components/bases/ComparisonCellBody.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L165](../../src/views/ArticleEditor.vue#L165) / [L215](../../src/views/ArticleEditor.vue#L215)

### 13、社媒帖子卡片组件（SocialPostCard）

- **基本功能**：模拟社交媒体帖子卡片，支持浅色/深色主题、平台名称、强调色、作者名称/账号/头像/认证标识、发布时间与来源标识、正文内容（复用基础 `content`）、图片网格（最多展示 9 张，按数量自动 1/2/3 列）、视频封面、互动数据行（转发/评论/点赞/浏览）与底部备注；测量实际高度并回写 `autoHeight`。**P2-4 增强**：新增卡片变体 `variant?: 'post' | 'quote'`（默认 `'post'` 完整帖子）；设为 `'quote'` 引文变体时自动隐藏平台角标栏、媒体图片网格/视频封面与互动数据行，正文加粗并加左侧主题色竖条突出金句内容，仅保留作者署名信息（作者名称/账号/认证/时间）与正文。
- **所在目录**：[src/components/bases/SocialPostCardComponent.vue](../../src/components/bases/SocialPostCardComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L369-L394](../../src/types/article.ts#L369-L394)（`SocialPostMetrics` / `SocialPostCardProps`）
  - 默认属性：[createDefaultSocialPostCardProps #L1298-L1325](../../src/types/article.ts#L1298-L1325)
  - 属性面板：[帖子卡片属性 #L2764-L2927](../../src/components/bases/PropertyPanel.vue#L2764-L2927)（外观配置、作者信息、内容配置、互动数据）
  - 渲染组件：[SocialPostCardComponent.vue](../../src/components/bases/SocialPostCardComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L166](../../src/views/ArticleEditor.vue#L166) / [L216](../../src/views/ArticleEditor.vue#L216)

### 14、主体档案卡组件（ProfileCard）

- **基本功能**：通用人物/机构/产品档案卡。支持头像（或名称首字占位，英文首字母大写）、名称、拉丁别名、身份副标、一句话简介、字段列表（`fields`：label/value/icon，自动按宽度 ≥860px 3 列、≥560px 2 列、窄屏 1 列排布，也可固定 2/3 列）、标签 `tags`（`withColorAlpha` 浅底 + 强调色描边）、来源备注；3 种卡片主题（light/dark/paper）与 3 种布局（horizontal/vertical/compact，窄屏横向自动转纵向）。强调色优先 `accentColor`，留空跟随 `--article-accent`。通过 ResizeObserver 测量高度回写 `autoHeight`。
- **所在目录**：[src/components/bases/ProfileCardComponent.vue](../../src/components/bases/ProfileCardComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`ProfileCardProps` / `ProfileFieldItem`（[src/types/article.ts#L482-L506](../../src/types/article.ts#L482-L506)）
  - 默认属性：`createDefaultProfileCardProps`（[src/types/article.ts#L1605](../../src/types/article.ts#L1605)）
  - 属性面板：`档案卡属性`（[PropertyPanel.vue#L4066-L4186](../../src/components/bases/PropertyPanel.vue#L4066-L4186)）
  - 渲染组件：[ProfileCardComponent.vue](../../src/components/bases/ProfileCardComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L190](../../src/views/ArticleEditor.vue#L190) / `componentFactories`

### 15、章节标题组件（SectionHeading）

- **基本功能**：文档流章节标题块，包含序号徽标（`index`）、英文小标（`englishLabel`）、H2/H3 标题（`level`）、导语（`intro`）与可选强调色分隔线（`divider`）；容器根 `id = anchorId`（属性面板过滤非法字符）并设 `scroll-margin-top`，供目录锚点跳转与 hash 定位。强调色留空跟随 `--article-accent`。测量高度回写 `autoHeight`。
- **所在目录**：[src/components/bases/SectionHeadingComponent.vue](../../src/components/bases/SectionHeadingComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`SectionHeadingProps`（[src/types/article.ts#L508-L519](../../src/types/article.ts#L508-L519)）
  - 默认属性：`createDefaultSectionHeadingProps`（[src/types/article.ts#L1635](../../src/types/article.ts#L1635)）
  - 属性面板：`章节标题属性`（[PropertyPanel.vue#L4188-L4248](../../src/components/bases/PropertyPanel.vue#L4188-L4248)）
  - 渲染组件：[SectionHeadingComponent.vue](../../src/components/bases/SectionHeadingComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L191](../../src/views/ArticleEditor.vue#L191) / `componentFactories`

### 16、目录组件（Toc）

- **基本功能**：从全文章按真实阅读流序自动收集大纲标题生成目录（`collectDocumentHeadings` / `collectOutlineHeadings`：默认同时交错收录 `sectionHeading` H2/H3 与 `RichText` 内 `<h2>`/`<h3>`/带 `data-toc-level="2"|"3"` 的标记小标题；未加 `data-toc-level` 的普通 `<strong>` 段落、空文本与 `<h4>`–`<h6>` 不自动收录）。支持 `includeRichTextHeadings: false` 关闭富文本条目（恢复只显示 `sectionHeading`，不影响预览左侧大纲）、`maxLevel`（2/3）、阅读进度条（`showProgress`，基于根容器 rect 计算并随滚动更新）与当前阅读节高亮（rAF 节流 + 捕获阶段 window scroll 监听）；点击目录项平滑滚动到锚点并 `history.replaceState` 写入 hash。可选 `sticky` 吸顶。预览首屏带 `#hash` 访问时自动定位。
- **所在目录**：[src/components/bases/TocComponent.vue](../../src/components/bases/TocComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`TocProps`（[src/types/article.ts#L521-L530](../../src/types/article.ts#L521-L530)）
  - 默认属性：`createDefaultTocProps`（[src/types/article.ts#L1651](../../src/types/article.ts#L1651)）
  - 属性面板：`目录属性`（[PropertyPanel.vue#L4250-L4289](../../src/components/bases/PropertyPanel.vue#L4250-L4289)）
  - 渲染组件：[TocComponent.vue](../../src/components/bases/TocComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L192](../../src/views/ArticleEditor.vue#L192) / `componentFactories`

### 17、信源列表组件（SourceList）

- **基本功能**：集中管理文章引用与参考文献。`items`（`id/title/publisher/date/url/type/verificationStatus/note`）支持增删改与上下排序；URL 以新标签页打开，展示类型徽标（媒体报道/官方发布/工商登记/财经披露/其他）与可信度状态徽标（已核实绿/已报道主题色/有争议琥珀/未核实虚线灰，分别吃 `--article-success`/`--article-accent`/`--article-warning`/`--article-muted`），关闭 `showType`/`showPublisher`/`showVerificationStatus` 后即普通参考链接列表。标题支持前置图标（`titleIcon` 及 `titleIconWidth`/`titleIconHeight`/`titleIconBorderRadius`）和独立字体/字号/颜色（`titleFontFamily`/`titleFontSize`/`titleColor`）；每条信源支持前置图标（`listIcon` 及 `listIconWidth`/`listIconHeight`/`listIconBorderRadius`）、序号显隐 `showNumber`（默认 true）与独立字体/字号/颜色（`listFontFamily`/`listFontSize`/`listColor`，颜色覆盖带链接条目的默认强调色）。编号按全文章所有 SourceList 在数组顺序中的位置跨组件全局编号（`getSourceNumberMap`）；每条带「正文定位」按钮（`.export-hide`），点击跳到正文第一个对应引用上标并高亮闪烁。富文本工具栏「引用 [n]」按钮可弹窗选择已有信源或新建信源（无 SourceList 时自动在主 flow 容器末尾或顶层创建并追加到第一个 SourceList），插入 `<sup class="rich-text-cite" data-cite-id="...">` 上标；点击上标平滑跳转并闪烁信源条目，删除信源或断链时上标同步标红为 `[!]` 并在保存时规整写入 `content`。
- **所在目录**：[src/components/bases/SourceListComponent.vue](../../src/components/bases/SourceListComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`SourceListProps` / `SourceItem` / `SourceType` / `VerificationStatus`（[src/types/article.ts#L531-L556](../../src/types/article.ts#L531-L556)）
  - 默认属性：`createDefaultSourceListProps`（[src/types/article.ts#L1664](../../src/types/article.ts#L1664)）
  - 属性面板：`信源列表属性`（[PropertyPanel.vue#L4291-L4375](../../src/components/bases/PropertyPanel.vue#L4291-L4375)）
  - 引用工具函数与宿主接口：[src/utils/citations.ts](../../src/utils/citations.ts)、富文本插入弹窗 [RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)
  - 渲染组件：[SourceListComponent.vue](../../src/components/bases/SourceListComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue](../../src/views/ArticleEditor.vue) / `componentFactories`

### 18、数字看板组件（StatGrid）（P1-1 新增）

- **基本功能**：展示关键数字指标阵列（替代手写 HTML 数字 grid 富文本）。条目 `items: StatItem[]` 支持数值 `value`（数字或纯数字字符串自动千分位 `thousandSeparator` 与小数位 `decimals` 格式化，非数字文本原样显示）、前缀 `prefix`（如 ¥）、单位 `unit`（与数字 `inline-flex` **基线对齐**，单位字号约为数字的 0.42 倍）、指标名称 `label`、趋势方式 `trendMode`（`manual` 默认手填 `trend` 与方向 `trendDirection`；`auto` 按 `value` 与基期 `compareValue`（支持千分位逗号）自动计算 `(current-base)/|base|*100%`，小数位 `trendDecimals` 默认 1、范围 0–4，四舍五入后为 0 显示灰色 `0.0%`，基期为 0 或非数字回退手填趋势），方向色 up 绿 `--article-success` / down 红 `--article-danger` / flat 灰 `--article-muted` 胶囊；纯函数 `resolveStatTrend` 位于 `src/utils/statGrid.ts`；另有备注 `note`、数字颜色 `color` 覆盖。支持列数 `columns`（`'auto'` 按实测宽度 4/3/2/1 响应，或固定 2/3/4 且同样受窄屏宽度封顶）、3 种变体 `variant`（`plain` 简洁细线 / `card` 浅底卡片 / `dark` 深底高对比）、数字字体风格 `numberFont`（sans/serif/mono）与对齐 `align`。强调色 `accentColor` 留空跟随主题 `--article-accent`；ResizeObserver 测量高度回写 `autoHeight`（`height:0` 自适应）。仅作顶层/流内组件使用（未加入富文本嵌入白名单）。
- **所在目录**：[src/components/bases/StatGridComponent.vue](../../src/components/bases/StatGridComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`StatItem` / `StatGridProps`（[src/types/article.ts](../../src/types/article.ts)，搜索 `StatGridProps`）
  - 默认属性：`createDefaultStatGridProps`（4 个内置示例指标）
  - 属性面板：`数字看板属性`（标题/变体/列数/数字字体/对齐/小数位/千分位/强调色 + 指标增删改）
  - 渲染组件：[StatGridComponent.vue](../../src/components/bases/StatGridComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue](../../src/views/ArticleEditor.vue)（`数字看板` / `componentFactories`）

### 19、引文卡片组件（QuoteCard）（P1-2 新增，已进富文本混排白名单）

- **基本功能**：展示金句/采访引文卡（替代手写深色引用卡）。包含引文正文 `quote`（保留换行，**超长自动降字号**：>220 字减 2px、>360 字再减 2px，下限 14px，行高随档位）、作者 `author`、职务/头衔 `role`、来源 `source` 与来源链接 `sourceUrl`（配置后来源以新窗口链接渲染，阻止拖拽冒泡）、头像 `avatar`（空或加载失败回退 accent 底 author 首字圆头像）。支持 3 主题 `theme`（`light` 浅色 / `dark` 深色 / `paper` 纸色）、3 字号档位 `size`（sm/md/lg → 16/20/24px）、装饰大引号开关 `showQuoteMark`、作者与来源独立显隐 `showAuthor`/`showSource`。强调色 `accentColor` 留空跟随 `--article-accent`。ResizeObserver 测量高度回写 `autoHeight`；已加入 `EMBEDDABLE_RICH_TEXT_TYPES`（支持从组件库拖入富文本作为嵌入组件混排），也可放入横向 flow 子容器实现双栏并排。
- **所在目录**：[src/components/bases/QuoteCardComponent.vue](../../src/components/bases/QuoteCardComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`QuoteCardProps`（[src/types/article.ts](../../src/types/article.ts)，搜索 `QuoteCardProps`）
  - 默认属性：`createDefaultQuoteCardProps`
  - 属性面板：`引文卡属性`（引文/作者/职务/头像 `MediaUrlPicker`/来源/来源链接/主题/字号/三个显隐开关/强调色）
  - 富文本嵌入三处接入：`src/utils/richText.ts`（白名单）、[RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)（`createEmbedComponent` 宽度 460 + 浮层 `<QuoteCardComponent>` 分支与 `@autoHeight` 回写锚点高度）
  - 渲染组件：[QuoteCardComponent.vue](../../src/components/bases/QuoteCardComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue](../../src/views/ArticleEditor.vue)（`引文卡片` / `componentFactories`）

---

### 20、代码块组件（CodeBlock）（P0 新增）

- **基本功能**：展示技术文档、配置片段、接口示例；使用 `highlight.js` 按需注册常用语言（plaintext/javascript/typescript/json/html/css/bash/python/sql/java/go/rust/yaml/markdown）进行语法高亮；支持标题、语言标识、行号、自动换行、深色/浅色主题、字号、复制代码按钮（`.export-hide`）；自动高度。
- **所在目录**：[src/components/bases/CodeBlockComponent.vue](../../src/components/bases/CodeBlockComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `代码块属性` 分组（`codeBlockComponent`）。

### 21、提示标注卡组件（Callout）（P0 新增）

- **基本功能**：提示、建议、注意、警告、结论等强调信息；纯 CSS 卡片，支持 `variant`（info/tip/warning/danger/success）、标题、正文换行、图标开关、强调色覆盖；自动高度，可嵌入富文本混排白名单。
- **所在目录**：[src/components/bases/CalloutComponent.vue](../../src/components/bases/CalloutComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `提示标注卡属性` 分组（`calloutComponent`）。

### 22、折叠面板组件（Accordion）（P0 新增）

- **基本功能**：常见问题、补充说明、长详情收纳；支持条目增删改、默认展开首项、允许多项展开、`card/plain/separator` 样式、强调色；内容 DOM 常驻并沿用 `.is-collapsed` + `.export-hide` 约定，导出长图/打印自动展开全部条目；自动高度。**分组与三级锚点互链增强**：可选 `groups`（`{id: 'accgroup_UUID', title, anchorId?}[]`）非空时按组序渲染非空组头 `.acc-group-header`（组头不加 `export-hide`，导出/打印保留），`groupId` 空或失效条目按原序排在末尾不加额外分组头；`groups` 空/缺省保持旧单层 DOM。三级锚点：根 `.acc-root` `id=anchorId`（只设一次）、`.acc-group-header` 组锚点、`.acc-item` 条目锚点（均 `scroll-margin-top:80px`）；条目下方 `relatedAnchors` 渲染互链 chips（`.acc-related-links.export-hide`，按钮 `rich-text-no-drag`），点击经 `ARTICLE_NAVIGATOR_KEY.navigateToAnchor` 跨页跳转；富文本 `<a href="#锚点">` 也被根捕获拦截走统一 `navigateToAnchor`，先切目标页 → 派发 `ANCHOR_EXPAND_EVENT` 自动展开目标条目（单开时收起其他项）→ 测高并滚动定位。导入校验保留 `groups/groupId/anchorId/relatedAnchors` 并去重锚点、警告断链。
- **所在目录**：[src/components/bases/AccordionComponent.vue](../../src/components/bases/AccordionComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `折叠面板属性` 分组（`accordionComponent`）。

### 23、图片画廊组件（ImageGallery）（P0 新增）

- **基本功能**：多图现场、产品图集、证据截图组；支持图片增删、图注/版权/来源链接、列数（auto/2/3/4）、间距、图片比例（auto/1:1/4:3/3:4/16:9）、圆角、图注显示与对齐；自动高度。
- **所在目录**：[src/components/bases/ImageGalleryComponent.vue](../../src/components/bases/ImageGalleryComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `图片画廊属性` 分组（`imageGalleryComponent`）。

### 24、音频组件（Audio）（P0 新增）

- **基本功能**：采访录音、播客片段、现场声音；支持网络音频 URL 或本地音频（≤2.5MB DataURL）、标题、讲述人/来源、封面图、说明文字、控制条/自动播放/循环播放；原生 `<audio>` 在导出/打印时隐藏（`.export-hide`），保留封面与文字说明；自动高度，可嵌入富文本混排白名单。
- **所在目录**：[src/components/bases/AudioComponent.vue](../../src/components/bases/AudioComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `音频属性` 分组（`audioComponent`）。

### 25、封面头图组件（Cover）（P0 新增）

- **基本功能**：文档首页、专题头图、演示封面；支持眉题/主标题/副标题/元信息、背景图片、`image/gradient/minimal` 三种样式、遮罩透明度、左右/居中对齐、强调色；固定高度（默认 360）；默认内边距四方向均为 4px；背景图缩放方式 `backgroundImageMode`（`cover` 等比铺满默认 / `tile` 自适应自动平铺 / `original` 原尺寸），另支持 `backgroundImageWidth`/`backgroundImageHeight` 自定义宽高（px，>0 时优先于缩放方式，单边设置时另一边等比自适应）。
- **所在目录**：[src/components/bases/CoverComponent.vue](../../src/components/bases/CoverComponent.vue)
- **属性面板**：`PropertyPanel.vue` 的 `封面头图属性` 分组（`coverComponent`）。

### 26、推断/未核实说明组件（NoteList）

- **基本功能**：集中管理文章的「推断」与「未核实」说明条目，与 `sourceList` 信源列表互补：信源说明「信息来自哪里」，NoteList 说明「结论是如何推断的 / 哪里尚未核实」。字段 `title`（默认「推断与未核实说明」）、`items: NoteItem[]`（`id` 为 `note_UUID` 全篇唯一、`kind: 'inference' | 'unverified'`、`label?` 自定义角标短标签、`content` 说明正文、`sourceId?` 可选关联信源 ID）、`showSource`（默认 true，显示关联信源 `[信源 m]` 可点击角标并跳转到对应 SourceList 信源）、`showBodyLocate`（默认 true，显示「正文定位」按钮，按钮带 `.export-hide rich-text-no-drag` 导出/打印隐藏）、`accentColor?`（默认跟随主题强调色）与 `autoHeight?`（ResizeObserver 测高）。每条根元素带 `:data-note-item-id="item.id"` 并显示全局编号 `n`（按全篇所有 NoteList 出现顺序 1..N 编号）与类型徽标。
- **行内角标双向互跳**：富文本工具栏「标注」按钮弹窗支持选择已有 `NoteItem` 或新建说明（新建经编辑器 `NOTE_HOST_KEY` 的 `noteHost.ensureNote` 落库——优先追加到全篇第一个 `noteList.items`，无 NoteList 时在当前激活页 flow 根末尾创建列表，压入一步撤销历史），插入 `<sup class="rich-text-note" data-note-id="..." contenteditable="false">`（**不使用 `rich-text-cite` 类**，两者互不冲突）。有效角标实时显示 `[推断 n]` / `[未核实 n]` / `[自定义label n]` 并带 `is-inference` / `is-unverified` 类，断链显示红色 `[!]` 与 `is-dangling`；点击角标经根捕获委托（顺序：`data-cite-id` → `data-note-id` → `a[href^="#"]`）调用 `navigateToNote` 跨页定位到 `[data-note-item-id]` 并闪烁；点击「正文定位」经 `navigateToNoteReference` 回到正文首个 `.rich-text-note[data-note-id]` 并闪烁。角标与说明正文在导出长图与打印中均可见。
- **所在目录**：[src/components/bases/NoteListComponent.vue](../../src/components/bases/NoteListComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`NoteItem` / `NoteListProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultNoteListProps`（`src/types/article.ts`）
  - 角标同步/宿主工具：[src/utils/noteBadges.ts](../../src/utils/noteBadges.ts)（`NOTE_HOST_KEY`、`collectArticleNotes`、`getNoteNumberMap`、`getNoteShortLabel`、`createNoteSupElement`、`normalizeNoteHtml`、`syncNoteDom`；全局样式 `sup/.rich-text-note` 在 `src/style.css`）
  - 属性面板：`推断/未核实说明属性` 分组（标题、`showSource`/`showBodyLocate` 开关、强调色、条目 `kind`/`label`/`content`/`sourceId` 增删改与上下移动，均走 `commit`）
  - 导入校验：`NoteItem.id` 缺失自动补 `note_UUID` 并 warning、跨 NoteList 重复报阻断 error；正文 `data-note-id` 断链与 `NoteItem.sourceId` 失效信源为非阻断 warning；保存前 `buildNormalizedPagesForSave` 链式执行 `normalizeCitationHtml` → `normalizeNoteHtml` → `ensureRichTextHeadingAnchorIds`
  - 组件库入口 / 工厂：`ArticleEditor.vue` `componentLibrary`（27 项）/ `componentFactories`（51 种）

### 27、聊天对话组件（ChatDialog）

- **基本功能**：还原访谈问答、群聊/IM 讨论、AI 助手对话实录等过程性材料。支持标题/副标题与窗口头部（`showHeader`/`title`/`subtitle`）、头像（`showAvatar`/`avatarWidth`/`avatarHeight`/`avatarRadius`）、发送人名与时间戳开关、底部输入栏装饰（`showInputBar`/`inputPlaceholder`）、三种主题 `theme`（`light`/`wechat`/`dark`）、自身/对方气泡色与聊天底色、圆角/最大气泡宽/字号/消息间距与底部说明 `footerNote`。消息 `messages: ChatDialogMessage[]` 支持 `role`（`user` 右侧、`assistant` 左侧、`system` 居中提示）、`type`（`text`/`image`/`voice`/`file`）、`content`、`senderName`、`avatar`、`time` 及图片/语音/文件附加字段。自动高度（在 `AUTO_HEIGHT_COMPONENT_TYPES` 中，`height:0`），不进富文本嵌入白名单。
- **所在目录**：[src/components/bases/ChatDialogComponent.vue](../../src/components/bases/ChatDialogComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：`ChatDialogProps` / `ChatDialogMessage` / `ChatDialogTheme` / `ChatDialogRole` / `ChatDialogMessageType`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultChatDialogProps`（`src/types/article.ts`）
  - 属性面板：`聊天对话属性` 分组（`name="chatDialog"`，`PropertyPanel.vue`）
  - 组件库入口 / 工厂：`ArticleEditor.vue` `componentLibrary`（27 项）/ `componentFactories`（51 种）

## 二、图表组件（13 种）

> **图表库共 13 种，分两类实现**：
> - **第 1–10 种（`CHART_PROPS_COMPONENT_TYPES`）**：统一由 [ChartComponent.vue](../../src/components/bases/ChartComponent.vue) 渲染，基于 `echarts@6` 按需注册图表与组件（Canvas 渲染、关闭动画以保证导出稳定），组件在 `ComponentRenderer.vue` 中异步加载；公共类型为 `ChartProps`（[src/types/article.ts](../../src/types/article.ts)），属性面板为 `图表属性` 分组。固定高度（默认 360，建议 320–420）。同时**只有这 10 种**可进入对照板 `cell.embeds`（`COMPARISON_CELL_EMBEDDABLE_TYPES`）。
> - **第 11–13 种（本次新增）**：各自独立的 Props 接口（不用 `chartType`/`categories`/`series`）与业务外壳，共享 [EChartCanvas.vue](../../src/components/bases/EChartCanvas.vue) 画布封装（按需注册 `ScatterChart`/`CustomChart`/`SankeyChart`、Canvas 渲染、`devicePixelRatio:2` 保证长图清晰、`notMerge:true`、`ResizeObserver` 自适应），`ComponentRenderer.vue` 中异步分发；属性面板分别为 `象限气泡属性`/`甘特路线属性`/`桑基流向属性`（公共字段 + 受控子面板 `src/components/editor/*Fields.vue`，`emit('patch')` 走统一 `commit`）。固定像素高度（默认 400/460/400），**均不加入 `AUTO_HEIGHT_COMPONENT_TYPES`**，也不进 `RichText.embeds`（白名单仍为 10 种）或对照板 `cell.embeds`（仍为 10 种）。`CHART_COMPONENT_TYPES`（13 项）仅用于图表库总数与纸高兜底估算等全量场景。
>
> 下表前 10 行对应 `ChartProps` 图表，后 3 行对应独立 Props 图表（字段详情见后文第 11–13 节）。

| 组件 | type | 说明与关键字段 |
| --- | --- | --- |
| 折线图 | `lineChart` | `categories` 类目 + 多 `series` 数值；`smooth` 平滑曲线、`showLabel` 数据标签、`showGrid` 网格线、`showLegend` 图例；支持 `dualYAxis` 双 Y 轴与 `yAxisType:'log'` 对数轴 |
| 柱状图 | `barChart` | 多系列类目对比；`horizontal` 横向柱状（横向时双轴禁用回退单轴，`yAxisType:'log'` 作用于数值横轴 `xAxis`）、`stacked` 堆叠（双轴时按 `yAxisIndex` 分轴堆叠） |
| 面积图 | `areaChart` | 折线 + 面积填充；`smooth`、`stacked`（双轴分轴堆叠）、`showLabel`；支持双 Y 轴与对数轴 |
| K线图 | `candlestickChart` | `categories` 日期 + `ohlc` 数组（每项 `[开盘, 收盘, 最低, 最高]`） |
| 矩形面积图 | `treemapChart` | 矩形树图；`categories` 条目名 + `series[0].data` 数值；`treemapShowBreadcrumb` 面包屑 |
| 饼状图 | `pieChart` | `categories` 条目名 + `series[0].data` 数值；`donut` 环形、`showLabel` 百分比标签 |
| 雷达图 | `radarChart` | `categories` 维度 + 多 `series` 数值；`showGrid` 分区底色、`showLegend` |
| 仪表盘 | `gaugeChart` | `categories[0]` 指标名 + `series[0].data[0]` 当前值；`gaugeMin`/`gaugeMax`/`unit` |
| 矩阵坐标图 | `matrixChart` | `categories` X 类目 + `yCategories` Y 类目 + `series[0].data` 行优先数值；矩阵单元格热力着色与数值标签 |
| 象形柱图 | `pictorialBarChart` | `categories` + `series[0].data`；`pictorialSymbol`（roundRect/circle/rect/triangle/diamond/pin）、`pictorialSymbolSize` |
| 象限气泡图 | `quadrantBubbleChart` | `points[]`（`id/name/x/y/size/group/color/note`）、`thresholdX/Y`、`quadrantLabels`、轴范围与名称、尺寸图例；连续四象限定位 |
| 甘特路线图 | `ganttChart` | `lanes[]` + `tasks[]`（`laneId/startTime/endTime/progress/owner/dependencies[]`）、视图窗口 `startTime/endTime`；跨泳道依赖箭头随长图导出 |
| 桑基流向图 | `sankeyChart` | `nodes[]` + `links[]`（`source/target/value/label`）、`unit`、`nodeWidth`、`nodePadding`（nodeGap）、`showBalanceHint`；底部非阻断流量差额提示 |

> 通用字段：`title`、`subtitle`（只写副标题/口径时间说明）、`sourceNote`（可选数据来源/脚注纯文本，支持换行，底部 `.chart-footer` 独立展示，不导出隐藏）、`sourceUrl`（可选来源原文链接，底部显示「原文链接 ↗」，新窗口打开且带 `rel="noopener noreferrer"`；导入时危险协议会被清除）、`unit`、`showLegend`、`showLabel`、`showGrid`、`showTooltip`、`colorPalette`（逗号分隔色值）、`accentColor`。图表渲染组件为固定高度，不加入 `AUTO_HEIGHT_COMPONENT_TYPES`；有脚注时 canvas `min-height` 降为 140px 并通过 ResizeObserver 自适应 resize。纵向折线/柱状/面积额外支持 `yAxisType`（`'value'` 线性 / `'log'` 对数，`logBase:10`）、`dualYAxis`、`secondaryYAxisType`、`secondaryUnit` 及 `series[].yAxisIndex`（0 左轴默认 / 1 右轴；右轴 `splitLine.show:false` 不重复画网格）；对数轴仅显示 `>0` 数值，导入含 `<=0` 数据时对数轴系列产生非阻断 warning；导入规范化保留并规范化 `yAxisIndex/yAxisType/secondaryYAxisType/dualYAxis/secondaryUnit`。

### 11、象限气泡图（QuadrantBubbleChart，本次新增）

- **基本功能**：连续二维四象限定位（典型如 `X=实施难度`、`Y=业务价值`、气泡大小=投入/市场空间），弥补 `matrixChart` 只能填固定格子的不足。按 `group`（空归「默认组」）拆分 scatter series 并配色板/图例；`markArea` 四象限浅色底 + `markLine` 虚线阈值（**只挂首 series**，空 `points` 也保留分割线，不重复画线）；点名称标签开启 `labelLayout:{ moveOverlap:'shiftY', hideOverlap:true }` 自动避让；尺寸按 `size` 线性映射气泡直径（14–48px，缺省/`<=0` 用 18px，全部相等取中值 31px）并在底部 `.qbc-size-legend` 画尺寸圆点图例。HTML tooltip 展示点名称、分组、坐标、规模与 `note` 说明（**全字段经 HTML 转义**）；canvas 标签不做 HTML 转义且不传 CSS `var()`（文字色按卡片 `backgroundColor` 亮度与强调色计算实体色）。
- **所在目录**：[src/components/bases/QuadrantBubbleChartComponent.vue](../../src/components/bases/QuadrantBubbleChartComponent.vue)（画布：[EChartCanvas.vue](../../src/components/bases/EChartCanvas.vue)）
- **纯函数模块**：[src/utils/quadrantBubbleOption.ts](../../src/utils/quadrantBubbleOption.ts)（`buildQuadrantBubbleOption` / `normalizeQuadrantBubblePropsLossless` / `normalizeQuadrantBubblePropsForImport` / `mapQuadrantDiameter` / `computeQuadrantSizeLegend` / `resolveQuadrantDomain`）与 [src/utils/chartCommon.ts](../../src/utils/chartCommon.ts)
- **查看全部属性的代码位置**：
  - 类型定义：`QuadrantPoint` / `QuadrantLabels` / `QuadrantBubbleChartProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultQuadrantBubbleChartProps`（默认 `height:400`、`width:640`、padding 12、圆角 12，6 个示例点，阈值 5/5）
  - 属性面板：`象限气泡属性` 分组（`name="quadrantBubbleChart"`）+ 受控子面板 [QuadrantBubbleChartFields.vue](../../src/components/editor/QuadrantBubbleChartFields.vue)（`src/components/editor/`）

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `title` / `subtitle` / `sourceNote` / `sourceUrl` / `accentColor` | `string?` | 标题、副标题（建议写分析模型口径）、来源脚注、原文链接（危险协议清除）、强调色（留空跟随 `--article-accent`） |
| `points` | `QuadrantPoint[]` | `{ id: 'point_UUID'（组件内唯一）, name: string, x: number, y: number, size?: number, group?: string, color?: string, note?: string }` |
| `xName` / `yName` / `sizeName` | `string?` | 轴名称与气泡规模图例名（默认 `实施难度`/`业务价值`/`投入规模`） |
| `xMin` / `xMax` / `yMin` / `yMax` | `number \| null?`（默认 null） | 坐标轴手动上下限，null/空自动按数据留 12% 余量推算（`min >= max` 自动回退并给面板提示） |
| `thresholdX` / `thresholdY` | `number`（默认 5） | 象限分割线阈值；超出当前坐标域时内收至边缘 3% 内侧显示并提示 |
| `quadrantLabels` | `QuadrantLabels?` | `{ topLeft, topRight, bottomLeft, bottomRight }`（低X高Y / 高X高Y / 低X低Y / 高X低Y） |
| `showQuadrantLabels` / `showLabel` / `showLegend` / `sizeLegend` | `boolean?`（默认 true） | 象限名称、点标签、分组图例（仅多分组显示）、底部尺寸图例开关 |

JSON 片段示例（仅业务字段，实际需补 BaseComponentProps 或经导入补齐）：

```json
{
  "type": "quadrantBubbleChart", "height": 400,
  "title": "行业优先级与投入组合", "subtitle": "四维等权评分模型（示例）",
  "points": [
    { "id": "point_a1", "name": "智能客服知识库", "x": 2.8, "y": 8.6, "size": 68, "group": "近期优先", "note": "数据基础成熟，ROI 快" },
    { "id": "point_b2", "name": "全流程无人仓改造", "x": 8.4, "y": 8.8, "size": 85, "group": "中期攻坚" }
  ],
  "xName": "实施难度", "yName": "业务价值", "sizeName": "投入规模",
  "xMin": 0, "xMax": 10, "yMin": 0, "yMax": 10, "thresholdX": 5, "thresholdY": 5,
  "quadrantLabels": { "topLeft": "优先落地", "topRight": "重点攻坚", "bottomLeft": "审慎观察", "bottomRight": "暂缓投入" }
}
```

- **导入校验分级**：`points[].id` 非空且组件内重复 → 阻断 `error`（保留首个）；缺 id 自动补 `point_` UUID 给 warning；x/y 非有限数剔除该点给 warning；多余自定义字段剥离。本地读存 lossless 归一化保留草稿编辑态。

### 12、甘特 / 依赖泳道路线图（GanttChart，本次新增）

- **基本功能**：真实日期横轴上的多泳道任务甘特图，展示任务持续时长、负责人、完成进度覆盖条与跨泳道前置依赖箭头（如「建评测完成后才能小灰度」）。任务条与依赖箭头均用 **ECharts custom series** 在画布内绘制：依赖层 `gantt-deps`（`z:2, silent:true`）在柱条层 `gantt-bars`（`z:3`）**下层**，因此导出 html2canvas 长图/打印天然包含箭头，不依赖运行时 DOM 覆盖层。同泳道时间重叠任务自动贪心分配子行（`laneSubRowCounts`）；依赖正向间距充足画正交实线箭头，时间倒挂/间距过窄画上方绕行虚线警示箭头但不隐藏。所有 option `animation:false`。
- **所在目录**：[src/components/bases/GanttChartComponent.vue](../../src/components/bases/GanttChartComponent.vue)（画布：[EChartCanvas.vue](../../src/components/bases/EChartCanvas.vue)）
- **纯函数模块**：[src/utils/ganttOption.ts](../../src/utils/ganttOption.ts)（`parseGanttDate` / `computeGanttModel` / `computeGanttArrowShapes` / `estimateRecommendedGanttHeight` / `collectGanttDependencyIssues` / `buildGanttOption` 及双模式归一化）
- **查看全部属性的代码位置**：
  - 类型定义：`GanttLane` / `GanttTask` / `GanttChartProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultGanttChartProps`（默认 `height:460`，3 条泳道 `数据与评测/模型与工程/灰度与运营`，8 个任务 `2027-01-04`～`2027-04-03`，含跨泳道依赖）
  - 属性面板：`甘特路线属性` 分组（`name="ganttChart"`）+ 受控子面板 [GanttChartFields.vue](../../src/components/editor/GanttChartFields.vue)（`src/components/editor/`）

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `title` / `subtitle` / `sourceNote` / `sourceUrl` / `accentColor` | `string?` | 标题、副标题、来源脚注、原文链接、强调色 |
| `startTime` / `endTime` | `string?`（默认 `""`） | 视图窗口起点/终点字符串；留空按任务最早最晚日期 ±3% 余量自动推算；`endTime` 纯日期同样含当天 |
| `lanes` | `GanttLane[]`（至少 1 条） | `{ id: 'lane_UUID'（组件内唯一）, name: string, color?: string }`；`lane.color` 为该泳道任务默认色 |
| `tasks` | `GanttTask[]` | `{ id: 'task_UUID'（组件内唯一）, laneId, name, startTime, endTime, owner?, progress?, dependencies?, color? }`；`progress` 0–100；`dependencies` 为前置任务 **`task.id` 数组**（不是名称） |
| `showProgress` / `showOwner` / `showDependencies` | `boolean?`（默认 true） | 进度深色覆盖、条内负责人文字（`barH>=13 && barW>=36` 才画防溢出）、依赖箭头显隐 |

日期与依赖关键规则：
1. `startTime`/`endTime` 支持 `YYYY-MM-DD` 或带时间 ISO（如 `2027-01-15T08:00:00+08:00`）；经 `Date.UTC` 回算校验真实日历日（`2026-02-30`、非闰年 `2026-02-29` 一律判无效）。
2. **纯日期 `endTime` 含当天**：内部转换为次日 00:00 UTC 排他上界，因此 `2027-01-04` 至 `2027-01-04` 正好画 24 小时；带具体时刻/时区的 `endTime` 按精确时间戳解析。
3. 草稿友好：本地编辑保存时非法日期原文保留、任务不删除（面板显示琥珀色非阻断提示）；画布 `computeGanttModel` 仅跳过暂不合法的条目；严格 JSON 导入时非法/倒置任务剔除并给 warning，同时自动从其余任务 `dependencies` 清理被剔除任务 id；`laneId` 失效归首条泳道（warning），空 `lanes` 补默认泳道（warning），`lanes`/`tasks` 非空 id 重复报阻断 `error`；循环依赖只给 warning 并画警示箭头，不做阻断。
4. 面板「推荐高度」按泳道数与各泳道子行数估算（`estimateRecommendedGanttHeight`），高度偏小时只提示用户手动调大，**绝不自动改组件 height**；依赖箭头画在 canvas 内，任务数组顺序不影响依赖查找（`byTaskId` Map 预建）。

```json
{
  "type": "ganttChart", "height": 460,
  "title": "90 天推进路线图", "startTime": "", "endTime": "",
  "lanes": [
    { "id": "lane_1", "name": "数据与评测", "color": "#2f6bff" },
    { "id": "lane_2", "name": "灰度与运营", "color": "#fa8c16" }
  ],
  "tasks": [
    { "id": "task_eval", "laneId": "lane_1", "name": "基线评测与口径验收", "startTime": "2027-01-21", "endTime": "2027-02-03", "owner": "周远", "progress": 70 },
    { "id": "task_gray", "laneId": "lane_2", "name": "5% 小流量灰度验证", "startTime": "2027-03-05", "endTime": "2027-03-17", "owner": "赵宁", "progress": 0, "dependencies": ["task_eval"] }
  ],
  "showProgress": true, "showOwner": true, "showDependencies": true
}
```

### 13、桑基流向图（SankeyChart，本次新增）

- **基本功能**：展示人力、预算、订单或数据流从多部门分散流转、汇聚为少数闭环的宽度流向图。内部先经 `buildSankeyModel` 建模成**严格有向无环图（DAG）**：过滤未知端点/自环/`value<=0`/非数值连线，合并同一 `(source,target)`（value 求和、label 取首个非空），按插入顺序增量 BFS 拒绝会成环的回边；用 Kahn 最长路径计算 `depth` 与分层，节点标签对末端/最深层节点放左侧防右侧裁切。节点 `nodeWidth` 为矩形宽 px，`nodePadding` **直接映射 ECharts `nodeGap`**（同层节点间距）。节点 tooltip 展示名称、流入合计/流出合计（用 `nodeStats.inSum/outSum`，不用 `params.value` 最大值），连线 tooltip 展示起终点名称、`label` 与数值（含单位，均 HTML 转义）。
- **底部非阻断损耗/差额提示**：`showBalanceHint !== false` 时底部常驻 DOM `.skc-balance`（最多 2 行 40px，hover `title` 看完整列表；导出长图与预览一致显示）汇总**中转节点**（既有流入又有流出，`inCount>0 && outCount>0`）的 `流入 − 流出`：正数提示「损耗/未分配 X 单位」，负数提示「外部补充 X 单位」；纯源头（只有流出）与纯终点（只有流入）**不计差额**；全部闭合时显示闭合说明文案。本地编辑与严格导入均不因此阻断。
- **所在目录**：[src/components/bases/SankeyChartComponent.vue](../../src/components/bases/SankeyChartComponent.vue)（画布：[EChartCanvas.vue](../../src/components/bases/EChartCanvas.vue)）
- **纯函数模块**：[src/utils/sankeyOption.ts](../../src/utils/sankeyOption.ts)（`buildSankeyModel` / `computeSankeyBalance` / `formatSankeyBalanceSummary` / `collectSankeyRenderWarnings` / `buildSankeyOption` 及双模式归一化）
- **查看全部属性的代码位置**：
  - 类型定义：`SankeyNode` / `SankeyLink` / `SankeyChartProps`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultSankeyChartProps`（默认 `height:400`、`unit:'人'`，6 节点 5 连线，示例含流入 100、流出 98 的 `共享人力池` 中转节点以演示差额 2 提示）
  - 属性面板：`桑基流向属性` 分组（`name="sankeyChart"`）+ 受控子面板 [SankeyChartFields.vue](../../src/components/editor/SankeyChartFields.vue)（`src/components/editor/`）

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `title` / `subtitle` / `sourceNote` / `sourceUrl` / `accentColor` | `string?` | 标题、副标题、来源脚注、原文链接、强调色 |
| `unit` | `string?`（默认 `人`） | 流量数值单位（如 `万元`、`人·天`） |
| `nodes` | `SankeyNode[]` | `{ id: 'node_UUID'（组件内唯一）, name: string, color?: string }` |
| `links` | `SankeyLink[]` | `{ source: string, target: string, value: number, label?: string }`（**不设 id**；`source`/`target` 为 `nodes[].id`；`value` 须有限且 `>0` 才绘制；同 `(source,target)` 不重复写） |
| `nodeWidth` | `number`（默认 18，8–40） | 节点矩形宽度 px |
| `nodePadding` | `number`（默认 12，4–40） | 同层节点间距 px，映射 ECharts `nodeGap` |
| `showBalanceHint` | `boolean?`（默认 true） | 底部非阻断中转差额提示条开关 |

导入规则：`nodes` 非空重复 id 报阻断 `error`；节点缺 id 补 `node_UUID`（warning）；非法/自环/`value<=0`/未知端点连线与成环回边被剔除并给聚合非阻断 warning（保留不阻断的其余合法流），同一 `(source,target)` 重复自动合并求和（warning 计数），清洗后二次导入幂等 0 警告。本地草稿归一化保留 `value<=0` 连线草稿不删（画布渲染时经模型过滤并在面板提示）。子项 id（`node_UUID`）为组件内唯一，跨页移动/复制整个组件后内部 `source`/`target` 引用自洽。

```json
{
  "type": "sankeyChart", "height": 400, "unit": "人",
  "title": "组织重构前后人力流向",
  "nodes": [
    { "id": "node_a", "name": "传统业务线" },
    { "id": "node_b", "name": "共享人力池" },
    { "id": "node_c", "name": "AI 原生闭环" }
  ],
  "links": [
    { "source": "node_a", "target": "node_b", "value": 100 },
    { "source": "node_b", "target": "node_c", "value": 80, "label": "汇入 AI 团队" }
  ],
  "nodeWidth": 18, "nodePadding": 12, "showBalanceHint": true
}
```

（上例 `共享人力池` 流入 100、流出 80，底部非阻断提示损耗/未分配 20 人；本图不进 `RichText.embeds` 与对照板 `cell.embeds`。）

## 三、关系图组件（11 种）

> 前 10 种通用关系图统一位于 `src/components/relations/`，共用关系图数据结构（`RelationGraphNode` / `RelationGraphLine` / `RelationGraphGroup` / `RelationGraphBaseProps`，见 [src/types/article.ts#L396-L469](../../src/types/article.ts#L396-L469)）与公共属性面板「关系图属性」（[PropertyPanel.vue](../../src/components/bases/PropertyPanel.vue)）。第 11 种 `mapRelationGraph`（地图组件）虽同在 `src/components/relations/` 且列入 `RELATION_GRAPH_TYPES`（11 项），但采用独立 `MapRelationGraphProps`（`anchors`/`cards`/`lines` 中 `anchorId→cardId`），在 `PropertyPanel.vue` 中走独立「地图属性」分组，不显示通用节点/连线表单。  
> 公共节点/连线/分组编辑区：[PropertyPanel.vue#L2932-L3394](../../src/components/bases/PropertyPanel.vue#L2932-L3394)；恢复示例数据位于 [PropertyPanel.vue#L1015](../../src/components/bases/PropertyPanel.vue#L1015)。  
> 通用运行时与节点渲染：[RelationGraphCanvas.vue](../../src/components/relations/RelationGraphCanvas.vue)、[RelationLayoutCanvas.vue](../../src/components/relations/RelationLayoutCanvas.vue)、[RelationNodeView.vue](../../src/components/relations/RelationNodeView.vue)、[relationGraphOptions.ts](../../src/components/relations/relationGraphOptions.ts)。
>
> **P1-8 关系图可读性与只读交互（前 10 种通用关系图统一支持）**：`showControls`（缩放控件显隐——编辑态默认显示、只读态默认隐藏，属性面板开启后只读也显示）；`maxFitScale`（自适应缩放上限倍数，默认 `1` 只缩不放，调大如 1.5–1.8 可在小画布放大提高字号可读性；`RelationGraphCanvas` 在 fitView 后基于 `canvasZoom`/`setZoom` 二次放大，`RelationLayoutCanvas` 在 `baseScale` 上限中应用）；`clickZoom`（只读态右上角「⛶ 大图」入口按钮，`.export-hide` 不随长图导出，点击弹出大尺寸 `el-dialog` 渲染放大后的组件深拷贝副本并强制开启缩放控件，`ComponentRenderer.vue` 统一实现覆盖全部 11 种关系图（按 `RELATION_GRAPH_TYPES` 判定））；画布根带 `role="application"`、`aria-label` 与 `tabindex="0"` 支持键盘（方向键平移、`+/-` 缩放、`0` 重置/适配），节点视图带 `aria-label`。

### 1、人物关系图（PersonRelationGraph）

- **基本功能**：以力导向（force）或固定坐标（fixed）布局展示人物关系网络，支持圆形头像等节点形态、节点描述/标签/徽标、重复连线及间距、连线形状（曲线/实线/正交折线）、曲线连接点（边界/上下左右/左右/上下）、标签沿路径显示、起止箭头与虚线，并支持在属性面板编辑节点/连线/恢复示例数据。
- **所在目录**：[src/components/relations/PersonRelationGraph.vue](../../src/components/relations/PersonRelationGraph.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L472-L483](../../src/types/article.ts#L472-L483)
  - 默认属性：[createDefaultPersonRelationGraphProps #L848-L869](../../src/types/article.ts#L848-L869)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3395-L3462](../../src/components/bases/PropertyPanel.vue#L3395-L3462)）
  - 渲染组件：[PersonRelationGraph.vue](../../src/components/relations/PersonRelationGraph.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L171](../../src/views/ArticleEditor.vue#L171) / [L205](../../src/views/ArticleEditor.vue#L205)

### 2、人物多重关系（PersonMultiRelation）

- **基本功能**：以树形（tree）或固定坐标布局展示人物间的多重关系，重点支持同一对人物之间的多条平行连线、重复连线间距、水平/垂直节点间距、连线形状、标签沿路径显示及节点/连线样式编辑。
- **所在目录**：[src/components/relations/PersonMultiRelation.vue](../../src/components/relations/PersonMultiRelation.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L485-L497](../../src/types/article.ts#L485-L497)
  - 默认属性：[createDefaultPersonMultiRelationProps #L871-L893](../../src/types/article.ts#L871-L893)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3463-L3534](../../src/components/bases/PropertyPanel.vue#L3463-L3534)）
  - 渲染组件：[PersonMultiRelation.vue](../../src/components/relations/PersonMultiRelation.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L172](../../src/views/ArticleEditor.vue#L172) / [L206](../../src/views/ArticleEditor.vue#L206)

### 3、企业组织关系（OrgRelationGraph）

- **基本功能**：以树形结构展示企业组织层级，支持展开层级（1-4 层）、缩略图（MiniView）、各层级配色、卡片宽度、水平/垂直节点间距、连线形状/颜色/粗细，以及节点展开/收起交互。
- **所在目录**：[src/components/relations/OrgRelationGraph.vue](../../src/components/relations/OrgRelationGraph.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L499-L512](../../src/types/article.ts#L499-L512)；默认层级配色常量 [L636](../../src/types/article.ts#L636)
  - 默认属性：[createDefaultOrgRelationGraphProps #L895-L918](../../src/types/article.ts#L895-L918)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3535-L3619](../../src/components/bases/PropertyPanel.vue#L3535-L3619)）
  - 渲染组件：[OrgRelationGraph.vue](../../src/components/relations/OrgRelationGraph.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L173](../../src/views/ArticleEditor.vue#L173) / [L207](../../src/views/ArticleEditor.vue#L207)

### 4、水平层次关系（HorizontalHierarchy）

- **基本功能**：以水平 folder 层次布局展示目录/层级关系，支持正交折线、连线起始偏移、连线圆角、水平/垂直节点间距、节点宽高、文件夹图标开关，以及节点展开/收起与自动适配视图。
- **所在目录**：[src/components/relations/HorizontalHierarchy.vue](../../src/components/relations/HorizontalHierarchy.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L514-L527](../../src/types/article.ts#L514-L527)
  - 默认属性：[createDefaultHorizontalHierarchyProps #L920-L943](../../src/types/article.ts#L920-L943)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3620-L3697](../../src/components/bases/PropertyPanel.vue#L3620-L3697)）
  - 渲染组件：[HorizontalHierarchy.vue](../../src/components/relations/HorizontalHierarchy.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L174](../../src/views/ArticleEditor.vue#L174) / [L208](../../src/views/ArticleEditor.vue#L208)

### 5、树形关系（TreeRelation）

- **基本功能**：按分组展示树形层级关系，支持分组标题节点、分组根节点与分组颜色、分组间距、组内水平/垂直间距、节点宽高、连线颜色/粗细/圆角；支持运行时节点折叠（不随文章保存），由 `computeTreeRelationLayout` 计算坐标后以固定布局渲染。
- **所在目录**：[src/components/relations/TreeRelation.vue](../../src/components/relations/TreeRelation.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L529-L542](../../src/types/article.ts#L529-L542)；分组类型 `RelationGraphGroup` 在 [L454-L460](../../src/types/article.ts#L454-L460)
  - 默认属性：[createDefaultTreeRelationProps #L945-L968](../../src/types/article.ts#L945-L968)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394、分组列表 [L3336-L3394](../../src/components/bases/PropertyPanel.vue#L3336-L3394)、专属样式配置 [L3698-L3769](../../src/components/bases/PropertyPanel.vue#L3698-L3769)）
  - 布局算法：[relationGraph.ts#L651](../../src/utils/relationGraph.ts#L651)（`computeTreeRelationLayout`）
  - 渲染组件：[TreeRelation.vue](../../src/components/relations/TreeRelation.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L175](../../src/views/ArticleEditor.vue#L175) / [L209](../../src/views/ArticleEditor.vue#L209)

### 6、手绘风格关系图（HandDrawnRelationGraph）

- **基本功能**：以分层居中布局展示关系图，可开关手绘风格，支持手绘边框样式（粗犷手绘 / 铅笔素描 / 粗线马克笔）、背景纹理（纸张 / 斜线 / 网格 / 点状）、标签沿路径显示、默认节点宽高、层级间距、连线颜色/标签颜色/粗细，以及节点描述/标签/徽标/头像展示。
- **所在目录**：[src/components/relations/HandDrawnRelationGraph.vue](../../src/components/relations/HandDrawnRelationGraph.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L544-L564](../../src/types/article.ts#L544-L564)（`HandDrawnBorderStyle` L544、`HandDrawnTexture` L547、`HandDrawnRelationGraphProps` L550-L564）
  - 默认属性：[createDefaultHandDrawnRelationGraphProps #L970-L994](../../src/types/article.ts#L970-L994)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3770-L3861](../../src/components/bases/PropertyPanel.vue#L3770-L3861)）
  - 渲染组件：[HandDrawnRelationGraph.vue](../../src/components/relations/HandDrawnRelationGraph.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L176](../../src/views/ArticleEditor.vue#L176) / [L210](../../src/views/ArticleEditor.vue#L210)

### 7、家族谱系图（FamilyTree）

- **基本功能**：以代际垂直分层展示家族谱系，支持配偶并排、子女汇流总线、亲子/配偶连线关系类型、关系标签显示、默认节点宽高、同辈间距、代际间距、配偶间距、连线颜色/粗细及自适应缩放，由 `computeFamilyTreeLayout` 计算布局后经 `RelationLayoutCanvas` 绘制。
- **所在目录**：[src/components/relations/FamilyTree.vue](../../src/components/relations/FamilyTree.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L566-L578](../../src/types/article.ts#L566-L578)；连线类型 `RelationLineKind` 在 [L410](../../src/types/article.ts#L410)
  - 默认属性：[createDefaultFamilyTreeProps #L996-L1018](../../src/types/article.ts#L996-L1018)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3862-L3933](../../src/components/bases/PropertyPanel.vue#L3862-L3933)）
  - 布局算法：[relationLayouts.ts#L123](../../src/utils/relationLayouts.ts#L123)（`computeFamilyTreeLayout`）
  - 渲染组件：[FamilyTree.vue](../../src/components/relations/FamilyTree.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L177](../../src/views/ArticleEditor.vue#L177) / [L211](../../src/views/ArticleEditor.vue#L211)

### 8、人物分组档案图（ProfileGroupGraph）

- **基本功能**：展示主人物档案卡 + 多个分组档案卡列表（如家人/搭档/元老），支持分组增删与标题/颜色配置、节点所属分组、默认卡片宽高、分组间距、组内卡片间距、连线颜色/粗细及自适应缩放，由 `computeProfileGroupLayout` 计算布局后经 `RelationLayoutCanvas` 绘制。
- **所在目录**：[src/components/relations/ProfileGroupGraph.vue](../../src/components/relations/ProfileGroupGraph.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L580-L591](../../src/types/article.ts#L580-L591)
  - 默认属性：[createDefaultProfileGroupGraphProps #L1020-L1041](../../src/types/article.ts#L1020-L1041)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394、分组列表 [L3336-L3394](../../src/components/bases/PropertyPanel.vue#L3336-L3394)、专属样式配置 [L3934-L3990](../../src/components/bases/PropertyPanel.vue#L3934-L3990)）
  - 布局算法：[relationLayouts.ts#L555](../../src/utils/relationLayouts.ts#L555)（`computeProfileGroupLayout`）
  - 渲染组件：[ProfileGroupGraph.vue](../../src/components/relations/ProfileGroupGraph.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L178](../../src/views/ArticleEditor.vue#L178) / [L212](../../src/views/ArticleEditor.vue#L212)

### 9、思维导图（MindMap）

- **基本功能**：以思维导图形式展示知识卡片，支持根节点指定（留空自动识别）、分支方向（左右两侧 / 仅右侧 / 仅左侧）、默认节点宽高、层级间距、分支间距、连线颜色/粗细、分区虚线框开关、起止箭头与虚线，由 `computeMindMapLayout` 计算布局后经 `RelationLayoutCanvas` 绘制。
- **所在目录**：[src/components/relations/MindMap.vue](../../src/components/relations/MindMap.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L593-L606](../../src/types/article.ts#L593-L606)
  - 默认属性：[createDefaultMindMapProps #L1043-L1078](../../src/types/article.ts#L1043-L1078)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L3991-L4077](../../src/components/bases/PropertyPanel.vue#L3991-L4077)）
  - 布局算法：[relationLayouts.ts#L749](../../src/utils/relationLayouts.ts#L749)（`computeMindMapLayout`）
  - 渲染组件：[MindMap.vue](../../src/components/relations/MindMap.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L179](../../src/views/ArticleEditor.vue#L179) / [L213](../../src/views/ArticleEditor.vue#L213)

### 10、事件观点关系图（EventOpinionGraph）

- **基本功能**：以中心事件卡片 + 周边观点/评论卡片展示事件观点关系，支持指定中心事件节点（`rootId`，留空自动取第一个节点）、观点卡片默认宽高（`nodeWidth`/`nodeHeight`）、中心卡片默认宽高（`centerWidth`/`centerHeight`）、列间距（`radiusGap`）、连线颜色/标签颜色/粗细；由 `computeEventOpinionLayout` 计算布局（中心卡片居中、观点卡片左右分列），连线从卡片边缘指向卡片边缘并支持箭头与关系标签，经 `RelationLayoutCanvas` + `RelationNodeView` 绘制；节点/连线编辑复用属性面板「关系图属性」，并支持恢复示例数据与自适应缩放。
- **所在目录**：[src/components/relations/EventOpinionGraph.vue](../../src/components/relations/EventOpinionGraph.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L608-L620](../../src/types/article.ts#L608-L620)（`EventOpinionGraphProps`）
  - 默认属性：[createDefaultEventOpinionGraphProps #L1327-L1349](../../src/types/article.ts#L1327-L1349)；示例数据工厂 [relationGraph.ts#L1256](../../src/utils/relationGraph.ts#L1256)
  - 属性面板：[关系图属性 #L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)（公共区 L2932-L3394，专属样式配置 [L4078-L4163](../../src/components/bases/PropertyPanel.vue#L4078-L4163)）
  - 布局算法：[relationLayouts.ts#L1146](../../src/utils/relationLayouts.ts#L1146)（`computeEventOpinionLayout`）
  - 渲染组件：[EventOpinionGraph.vue](../../src/components/relations/EventOpinionGraph.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L180](../../src/views/ArticleEditor.vue#L180) / [L217](../../src/views/ArticleEditor.vue#L217)

### 11、地图关系图（MapRelationGraph）

- **基本功能**：在地图底图上按画布像素坐标标注地区/点位锚点（`anchors`），摆放图文信息卡（`cards`），并用连线连接「锚点 → 信息卡」（`lines[].anchorId` → `lines[].cardId`）。与第 1–10 种通用关系图的 `nodes`/`lines(from,to)` 模型不同。支持 `mapSource`（`builtin-china` 内置中国地图 / `custom` 自定义底图 `mapImage`）、`mapWidth`/`mapHeight`、连线默认形状/颜色/粗细、锚点默认大小/颜色与标签显隐。
- **所在目录**：[src/components/relations/MapRelationGraph.vue](../../src/components/relations/MapRelationGraph.vue)（渲染画布：[MapRelationCanvas.vue](../../src/components/relations/MapRelationCanvas.vue)，数据工具：[src/utils/mapRelationGraph.ts](../../src/utils/mapRelationGraph.ts)）
- **查看全部属性的代码位置**：
  - 类型定义：`MapRelationGraphProps` / `MapRegionAnchor` / `MapInfoCard` / `MapCardTextBlock` / `MapConnectionLine` / `MapSourceType`（[src/types/article.ts](../../src/types/article.ts)）
  - 默认属性：`createDefaultMapRelationGraphProps`（`src/types/article.ts`）
  - 属性面板：`地图属性` 分组（`name` 对应地图专属分组，`PropertyPanel.vue`）
  - 组件库入口 / 工厂：`ArticleEditor.vue` `relationGraphLibrary`（11 项，label「地图组件」）/ `componentFactories`（51 种）

## 四、编辑器辅助能力（P0 增强 + P2）

- **P0 编辑器增强**：
  - 列表页支持标题/创建者关键词搜索（与状态筛选组合、自动重置页码）；
  - 左侧组件库支持当前分类关键词搜索过滤，新增「图表库」分类；
  - 富文本工具栏新增斜体、下划线、无序/有序列表、插入链接；
  - 编辑器快捷键：`Delete/Backspace` 删除选中组件、`Ctrl/Cmd+C` 复制组件、`Ctrl/Cmd+V` 粘贴组件、`Ctrl/Cmd+S` 保存、`Ctrl/Cmd+P` 打开预览；输入框/文本域/富文本编辑区聚焦时不拦截原生快捷键。
  - 分页辅助三入口（均只整组件迁移直接流内子项及 `parentId` 子树，不切断组件内部，局部悬浮项留原页，一步撤销）：「在当前组件后分页」（`paginateAfterComponent`）、「按纸高自动拆分本页」（DOM 实测 `splitPageByMeasuredGroups`）、新增「按纸高拆分全部超页（估算）」（纯数据 `paginatePagesByPaperHeight(pages, { chrome })`，无需拆分 `ElMessage.info` 提示，有拆分先 `pushHistorySnapshot` 再整体替换 `pages`，保持原有效 `activePageId` 并提示新增页数/超大组件数）。
  - AI 导入默认按纸高自动分页：`src/utils/paperPagination.ts` 纯函数无 DOM（Node 可直接运行），按纸张 `minHeight`（方向交换、`custom` 取根 `minHeight`）扣除 `max(padding, 页眉/页脚 48px)` 预留得到可用纸高；自动高度组件按内容折行/条目公式估算（多轨时间线取最大泳道高、横向 flow 取最大子项高、对照板含 cell `richText`/`embeds`），贪心整箱装箱带孤行 `sectionHeading` 保护、超大组件独占一页 warning，第 1 箱保留原 `page.id` 与标题、后续新页紧跟原页标题加「（续）」，原业务组件 ID/`data-cite-id`/`data-note-id`/`anchorId` 全部不变且严格幂等。`AiCreateImportDialog` 默认勾选该选项并实时预览「原 N 页 → 分页后 M 页」与 oversized/keptAbsolute/独立分页提示（不影响 `canSubmit`），「创建新文档」与「应用到当前编辑器画布」统一经 `buildFinalImportPages`（先分页再 `normalizePagesCitations` 规范化引用与说明角标编号）。AI 提示词已说明此约定：Word 按逻辑章节流式组织不必手凑像素高，PPT 仍一页一观点给准固定 `height`。


- **撤销 / 重做（Undo/Redo，P2-5）**：
  - 编辑器右上角提供撤销（`↶`）与重做（`↷`）图标按钮（无可撤销/重做步骤时禁用）。
  - 快捷键：`Ctrl/Cmd + Z` 撤销，`Ctrl/Cmd + Shift + Z` 或 `Ctrl/Cmd + Y` 重做；光标位于输入框、文本域或富文本可编辑区（`contenteditable`）内时不拦截，保留浏览器原生文本撤销。
  - 覆盖范围：拖入新组件、拖拽移动、缩放手柄（一次拖拽/缩放会话合并为一步）、删除组件（含容器及后代）、流内子项重排、容器布局模式互转、快捷插入、属性面板与内联编辑（同源 600ms 内连续修改自动合并为一步）；上限 50 步，自动高度回写不产生历史记录。
- **自动保存（P2-6 用户定制）**：
  - 位置：文档编辑器右上角「预览」按钮左侧。
  - 控件：勾选框「自动保存」+ 间隔设置「每 `[10]` 秒」+ 开启状态提示（如「已存 14:30:05」）。
  - 规则：**默认不勾选**（每次进入编辑器都重置为不勾选，不记住上次的勾选状态）；**默认间隔 10 秒**（可在 5–3600 秒之间调整）；**只有勾选时才自动保存**——定时静默把当前文章（含标题与组件内容）直接保存到文章库（刷新或点击预览即可看到最新数据），取消勾选或离开编辑器立即停止定时器；文章标题为空时自动保存不会写入并提示「标题为空未保存」。
- **按计划延后的 P2 项（未开发，非遗漏）**：多选、对齐与等距分布（P2-5 延后观察池）、多版本快照历史与差异对比（P2-6 延后观察池）。
