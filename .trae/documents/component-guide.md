# 组件功能介绍（Component Guide）

> 本文件按「基础组件 / 关系图」分类介绍项目已集成的 23 种组件，并给出每类组件的功能说明、源码目录与全部属性的代码位置，供 AI 与开发者快速定位。
>
> 所有组件属性均以 `src/types/article.ts` 为唯一数据契约；右侧属性编辑面板位于 `src/components/bases/PropertyPanel.vue`；外壳交互与渲染分发位于 `src/components/bases/ComponentRenderer.vue`。

## 0. 公共代码位置（所有组件共用）

| 内容 | 代码位置 |
| --- | --- |
| 组件类型枚举 `ComponentType`（23 种） | [src/types/article.ts#L24-L50](../../src/types/article.ts#L24-L50) |
| 公共属性 `BaseComponentProps`（id/type/name/x/y/width/height/zIndex/margin/padding/border/backgroundColor/content/richTextLayout） | [src/types/article.ts#L68-L85](../../src/types/article.ts#L68-L85) |
| 组件属性联合类型 `ComponentProps` | [src/types/article.ts#L653-L676](../../src/types/article.ts#L653-L676) |
| 外壳渲染与交互 `ComponentRenderer.vue` | [src/components/bases/ComponentRenderer.vue](../../src/components/bases/ComponentRenderer.vue) |
| 属性面板 `PropertyPanel.vue`（手风琴分组） | [src/components/bases/PropertyPanel.vue](../../src/components/bases/PropertyPanel.vue) |
| 公共属性分组：基础属性 / 间距属性 / 边框属性 | [PropertyPanel.vue#L1389-L1534](../../src/components/bases/PropertyPanel.vue#L1389-L1534) |
| 富文本嵌入混排属性（仅嵌入富文本的组件显示） | [PropertyPanel.vue#L1539-L1576](../../src/components/bases/PropertyPanel.vue#L1539-L1576) |
| 布局/父子判定工具 `layout.ts` | [src/utils/layout.ts](../../src/utils/layout.ts) |
| 自动高度布局口径（`AUTO_HEIGHT_COMPONENT_TYPES` / `getComponentLayoutHeight`） | [layout.ts#L5-L35](../../src/utils/layout.ts#L5-L35) |
| 组件库入口与默认属性工厂注册 | [ArticleEditor.vue#L153-L218](../../src/views/ArticleEditor.vue#L153-L218) |
| 组件库预览图映射 | [src/config/componentPreviews.ts](../../src/config/componentPreviews.ts) |

---

## 一、基础组件（13 种）

### 1、页面容器组件（Container）

- **基本功能**：作为文章页面的画布容器与布局载体，支持 PC / 移动端终端配置、宽高与最小高度、背景颜色/背景图片及缩放模式；组件内部可递归嵌套渲染直接子组件（`<slot />`），并支持子组件溢出时自动扩展高度（底部保留 50px）。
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

- **基本功能**：提供所见即所得的富文本正文编辑（`contenteditable`），顶部工具栏支持字体、字号、文本颜色、背景色、段落行间距、加粗、删除线、清除格式与左/中/右/两端对齐；支持从左侧组件库直接拖入图片、视频、时间线、连接线、二维码、图标聚合等组件作为**嵌入组件**与正文混排，可设置「自动避让 / 文本环绕」、环绕方向与水平对齐；支持测量正文高度并回写 `autoHeight`，只读态禁用编辑与拖拽。
- **所在目录**：[src/components/bases/RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L238-L242](../../src/types/article.ts#L238-L242)；混排配置 `RichTextEmbedLayout` 在 [L61-L65](../../src/types/article.ts#L61-L65)
  - 默认属性：[createDefaultRichTextProps #L838-L846](../../src/types/article.ts#L838-L846)
  - 属性面板：无独立富文本分组，仅公共属性（基础/间距/边框）+ 嵌入组件被选中时显示[混排属性 #L1539-L1576](../../src/components/bases/PropertyPanel.vue#L1539-L1576)；正文样式通过组件内工具栏编辑
  - 渲染与工具栏：[RichTextComponent.vue](../../src/components/bases/RichTextComponent.vue)
  - 富文本工具函数：[src/utils/richText.ts](../../src/utils/richText.ts)；可嵌入白名单 `EMBEDDABLE_RICH_TEXT_TYPES` 在 [richText.ts#L5-L12](../../src/utils/richText.ts#L5-L12)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L156](../../src/views/ArticleEditor.vue#L156) / [L203](../../src/views/ArticleEditor.vue#L203)

### 4、表格组件（Table）

- **基本功能**：展示多列多行数据表格，支持表头高度/背景色/文字色、正文行高/文字色/副标题颜色、单元格主副标题颜色覆盖；编辑态支持表头与单元格内联输入、单元格图片/图标 URL 浮层设置、右侧添加列 / 底部添加行以及删除选中列/行；点击表头或单元格会向属性面板上报选中态以编辑该单元格颜色；支持测量表格高度并回写 `autoHeight`。
- **所在目录**：[src/components/bases/TableComponent.vue](../../src/components/bases/TableComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L244-L277](../../src/types/article.ts#L244-L277)（`TableCell` / `TableColumn` / `TableRow` / `TableProps`）；选中态 `TableSelection` 在 [L282-L285](../../src/types/article.ts#L282-L285)；行高默认值 L279
  - 默认属性：[createDefaultTableProps #L1080-L1102](../../src/types/article.ts#L1080-L1102)
  - 属性面板：[表格属性 #L2268-L2344](../../src/components/bases/PropertyPanel.vue#L2268-L2344)
  - 渲染组件：[TableComponent.vue](../../src/components/bases/TableComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L157](../../src/views/ArticleEditor.vue#L157) / [L204](../../src/views/ArticleEditor.vue#L204)

### 5、图片组件（Image）

- **基本功能**：展示图片，支持图片 URL、百分比圆角（0-100，50 即为圆形）与展示方式（完整显示 / 裁剪填充 / 拉伸填充 / 原始尺寸 / 缩小适应）；未设置 URL 时显示占位块。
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

- **基本功能**：以时间轴展示节点列表，节点包含时间、标题、描述与标题 logo（logo 展示在标题前方，可设置宽高与百分比圆角）；支持按时间升序/降序排序（属性面板保持原始添加顺序）、垂直/水平排列、每个节点独立设置位置（垂直：左侧/右侧，水平：上方/下方）、`alternate` 左右/上下交替布局与内容对齐（居左/居中/居右），时间固定显示在图标正下方 5px 并可附带徽标；节点形状支持圆形、空心圆、时钟、雨滴、菱形、方形、箭头，并可配置节点颜色/大小/间距与连接线颜色/宽度；新增节点配图（`mediaUrl`，位置支持上/下/左/右，可配宽高与圆角）、内容卡片样式（`cardMode`：plain/card，可配背景色/边框色/圆角/内边距）以及节点级时间/标题/描述颜色覆盖。
- **所在目录**：[src/components/bases/TimelineComponent.vue](../../src/components/bases/TimelineComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L152-L193](../../src/types/article.ts#L152-L193)（`TimelineNode` L152-L174、`TimelineProps` L176-L193）；logo 与配图默认值常量 L128-L149（`DEFAULT_TIMELINE_MEDIA_*`、`TimelineMediaPosition`、`TimelineCardMode`）
  - 默认属性：[createDefaultTimelineProps #L781-L801](../../src/types/article.ts#L781-L801)
  - 属性面板：[时间线属性 #L1749-L2044](../../src/components/bases/PropertyPanel.vue#L1749-L2044)
  - 排序工具：[src/utils/timeline.ts](../../src/utils/timeline.ts)
  - 渲染组件：[TimelineComponent.vue](../../src/components/bases/TimelineComponent.vue)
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

- **基本功能**：根据链接地址生成二维码，支持尺寸、二维码颜色、背景色与百分比圆角；链接或样式变化时自动重新生成，未填写地址时显示占位块。
- **所在目录**：[src/components/bases/QRCodeComponent.vue](../../src/components/bases/QRCodeComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L205-L212](../../src/types/article.ts#L205-L212)
  - 默认属性：[createDefaultQRCodeProps #L816-L826](../../src/types/article.ts#L816-L826)
  - 属性面板：[二维码属性 #L2101-L2137](../../src/components/bases/PropertyPanel.vue#L2101-L2137)
  - 渲染组件：[QRCodeComponent.vue#L19-L62](../../src/components/bases/QRCodeComponent.vue#L19-L62)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L162](../../src/views/ArticleEditor.vue#L162) / [L201](../../src/views/ArticleEditor.vue#L201)

### 10、图标聚合组件（IconAggregation）

- **基本功能**：将多个圆形图标按重叠比例从左到右层叠展示，支持图标列表增删与上移/下移、重叠比例与图标大小；图标项可配置名称、图标 URL、跳转链接、背景色与文字颜色，无图标 URL 时显示带背景色/文字色的首字占位圆。支持角标文字/数字、角标颜色与五种角标位置（右上/左上/右下/左下/正下方）、悬停提示 `hoverText`；配置 `link` 的图标点击时在新窗口打开（仅配置链接时阻止拖拽/选中事件冒泡，无链接不影响组件拖拽与选中）。
- **所在目录**：[src/components/bases/IconAggregationComponent.vue](../../src/components/bases/IconAggregationComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L214-L236](../../src/types/article.ts#L214-L236)（`IconBadgePosition` L214、`IconItem` L217-L229、`IconAggregationProps` L231-L236）
  - 默认属性：[createDefaultIconAggregationProps #L828-L836](../../src/types/article.ts#L828-L836)
  - 属性面板：[图标聚合属性 #L2142-L2263](../../src/components/bases/PropertyPanel.vue#L2142-L2263)
  - 渲染组件：[IconAggregationComponent.vue](../../src/components/bases/IconAggregationComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L163](../../src/views/ArticleEditor.vue#L163) / [L202](../../src/views/ArticleEditor.vue#L202)

### 11、事件流组件（EventStream）

- **基本功能**：以聚合信息流展示事件条目，顶部支持分类筛选 Tab（含各分类数量统计）、时间正/倒序提示、当前分类切换；条目包含时间、标题、描述、徽标（如「新」）、配图与引用来源卡片（来源头像/名称/正文）；支持配置节点圆点颜色、时间轴连线颜色、时间/标题/描述文字颜色与来源卡片背景色；测量实际高度并回写 `autoHeight`。
- **所在目录**：[src/components/bases/EventStreamComponent.vue](../../src/components/bases/EventStreamComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L287-L329](../../src/types/article.ts#L287-L329)（`EventStreamCategory` / `EventStreamItem` / `EventStreamProps`）
  - 默认属性：[createDefaultEventStreamProps #L1104-L1235](../../src/types/article.ts#L1104-L1235)（内置示例分类与事件）
  - 属性面板：[事件流属性 #L2346-L2566](../../src/components/bases/PropertyPanel.vue#L2346-L2566)（展示配置、分类列表、事件列表）
  - 渲染组件：[EventStreamComponent.vue](../../src/components/bases/EventStreamComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L164](../../src/views/ArticleEditor.vue#L164) / [L214](../../src/views/ArticleEditor.vue#L214)

### 12、对照板组件（ComparisonBoard）

- **基本功能**：以左右对照表呈现同一主题下两列内容的用词/描述差异，支持顶部主副标题、左右列标题与日期、左右列头色/单元格底色/文字颜色、分区丝带标题、每行左右主副文本与媒体标识列表、底部署名与说明；测量实际高度并回写 `autoHeight`。
- **所在目录**：[src/components/bases/ComparisonBoardComponent.vue](../../src/components/bases/ComparisonBoardComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L331-L367](../../src/types/article.ts#L331-L367)（`ComparisonRow` / `ComparisonSection` / `ComparisonBoardProps`）
  - 默认属性：[createDefaultComparisonBoardProps #L1237-L1296](../../src/types/article.ts#L1237-L1296)
  - 属性面板：[对照板属性 #L2568-L2762](../../src/components/bases/PropertyPanel.vue#L2568-L2762)（标题配置、对照列配置、对照分区）
  - 渲染组件：[ComparisonBoardComponent.vue](../../src/components/bases/ComparisonBoardComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L165](../../src/views/ArticleEditor.vue#L165) / [L215](../../src/views/ArticleEditor.vue#L215)

### 13、社媒帖子卡片组件（SocialPostCard）

- **基本功能**：模拟社交媒体帖子卡片，支持浅色/深色主题、平台名称、强调色、作者名称/账号/头像/认证标识、发布时间与来源标识、正文内容（复用基础 `content`）、图片网格（最多展示 9 张，按数量自动 1/2/3 列）、视频封面、互动数据行（转发/评论/点赞/浏览）与底部备注；测量实际高度并回写 `autoHeight`。
- **所在目录**：[src/components/bases/SocialPostCardComponent.vue](../../src/components/bases/SocialPostCardComponent.vue)
- **查看全部属性的代码位置**：
  - 类型定义：[src/types/article.ts#L369-L394](../../src/types/article.ts#L369-L394)（`SocialPostMetrics` / `SocialPostCardProps`）
  - 默认属性：[createDefaultSocialPostCardProps #L1298-L1325](../../src/types/article.ts#L1298-L1325)
  - 属性面板：[帖子卡片属性 #L2764-L2927](../../src/components/bases/PropertyPanel.vue#L2764-L2927)（外观配置、作者信息、内容配置、互动数据）
  - 渲染组件：[SocialPostCardComponent.vue](../../src/components/bases/SocialPostCardComponent.vue)
  - 组件库入口 / 工厂：[ArticleEditor.vue#L166](../../src/views/ArticleEditor.vue#L166) / [L216](../../src/views/ArticleEditor.vue#L216)

---

## 二、关系图组件（10 种）

> 关系图组件统一位于 `src/components/relations/`，共用关系图数据结构（`RelationGraphNode` / `RelationGraphLine` / `RelationGraphGroup` / `RelationGraphBaseProps`，见 [src/types/article.ts#L396-L469](../../src/types/article.ts#L396-L469)）与公共属性面板「关系图属性」（[PropertyPanel.vue#L2929-L4164](../../src/components/bases/PropertyPanel.vue#L2929-L4164)）。  
> 公共节点/连线/分组编辑区：[PropertyPanel.vue#L2932-L3394](../../src/components/bases/PropertyPanel.vue#L2932-L3394)；恢复示例数据位于 [PropertyPanel.vue#L1015](../../src/components/bases/PropertyPanel.vue#L1015)。  
> 通用运行时与节点渲染：[RelationGraphCanvas.vue](../../src/components/relations/RelationGraphCanvas.vue)、[RelationLayoutCanvas.vue](../../src/components/relations/RelationLayoutCanvas.vue)、[RelationNodeView.vue](../../src/components/relations/RelationNodeView.vue)、[relationGraphOptions.ts](../../src/components/relations/relationGraphOptions.ts)。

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
