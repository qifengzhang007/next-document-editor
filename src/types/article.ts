/**
 * 文章与组件的类型定义
 */
import { v4 as uuidv4 } from 'uuid';
import {
  createEventOpinionGraphSample,
  createFamilyTreeSample,
  createHandDrawnRelationGraphSample,
  createHorizontalHierarchySample,
  createMindMapSample,
  createOrgRelationGraphSample,
  createPersonMultiRelationSample,
  createPersonRelationGraphSample,
  createProfileGroupGraphSample,
  createTreeRelationSample,
} from '../utils/relationGraph';
import { BUILTIN_CHINA_MAP, createMapRelationGraphSample } from '../utils/mapRelationGraph';

/**
 * 组件类型枚举
 * 说明：项目 tsconfig 开启了 erasableSyntaxOnly，禁止 enum 语法，
 * 因此使用「常量对象 + 同名联合类型」实现，外部用法与枚举保持一致：
 * ComponentType.Text 可作为值使用，ComponentType 可作为类型使用。
 */
export const ComponentType = {
  Container: 'container',
  Text: 'text',
  Image: 'image',
  Video: 'video',
  Timeline: 'timeline',
  ConnectionLine: 'connectionLine',
  QRCode: 'qrcode',
  IconAggregation: 'iconAggregation',
  RichText: 'richText',
  Table: 'table',
  PersonRelationGraph: 'personRelationGraph',
  PersonMultiRelation: 'personMultiRelation',
  OrgRelationGraph: 'orgRelationGraph',
  HorizontalHierarchy: 'horizontalHierarchy',
  TreeRelation: 'treeRelation',
  HandDrawnRelationGraph: 'handDrawnRelationGraph',
  FamilyTree: 'familyTree',
  ProfileGroupGraph: 'profileGroupGraph',
  MindMap: 'mindMap',
  EventStream: 'eventStream',
  ComparisonBoard: 'comparisonBoard',
  SocialPostCard: 'socialPostCard',
  ChatDialog: 'chatDialog',
  EventOpinionGraph: 'eventOpinionGraph',
  MapRelationGraph: 'mapRelationGraph',
  ProfileCard: 'profileCard',
  SectionHeading: 'sectionHeading',
  Toc: 'toc',
  SourceList: 'sourceList',
  StatGrid: 'statGrid',
  QuoteCard: 'quoteCard',
  LineChart: 'lineChart',
  BarChart: 'barChart',
  AreaChart: 'areaChart',
  CandlestickChart: 'candlestickChart',
  TreemapChart: 'treemapChart',
  PieChart: 'pieChart',
  RadarChart: 'radarChart',
  GaugeChart: 'gaugeChart',
  MatrixChart: 'matrixChart',
  PictorialBarChart: 'pictorialBarChart',
  QuadrantBubbleChart: 'quadrantBubbleChart',
  GanttChart: 'ganttChart',
  SankeyChart: 'sankeyChart',
  CodeBlock: 'codeBlock',
  Callout: 'callout',
  Accordion: 'accordion',
  ImageGallery: 'imageGallery',
  Audio: 'audio',
  Cover: 'cover',
  NoteList: 'noteList',
} as const;

export type ComponentType = (typeof ComponentType)[keyof typeof ComponentType];

/** 四方向数值（外边距、内边距） */
export interface BoxSpacing {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** 富文本内嵌入组件的混排布局配置 */
export interface RichTextEmbedLayout {
  wrapMode: 'avoid' | 'around';            // 自动避让（默认）| 文本环绕
  floatSide: 'left' | 'right';             // 环绕模式悬浮方向
  blockAlign: 'left' | 'center' | 'right'; // 避让模式整行留白内的水平对齐
}

/** 组件基础属性（所有组件共有） */
export interface BaseComponentProps {
  id: string;                    // 组件唯一ID（组件名_UUID）
  type: ComponentType;           // 组件类型
  name: string;                  // 组件显示名称
  x: number;                     // 画布中的 X 坐标 px
  y: number;                     // 画布中的 Y 坐标 px
  width: number;                 // 宽度 px
  height: number;                // 高度 px（0表示自适应）
  zIndex: number;                // 层级深度（默认 1）
  margin: BoxSpacing;            // 外边距 px
  padding: BoxSpacing;           // 内边距 px
  borderColor: string;           // 边框颜色
  borderWidth: number;           // 边框宽度 px
  borderStyle: string;           // 边框样式 solid/dashed/dotted
  backgroundColor: string;       // 背景颜色
  content: string;               // 组件填充的实际内容（通用文本内容）
  boxBorderRadius?: number;      // 外壳圆角 px（与图片/二维码百分比 borderRadius 区分）
  boxShadow?: string;            // 外壳 CSS 阴影（如 0 4px 16px rgba(0,0,0,0.08)）
  richTextLayout?: RichTextEmbedLayout; // 仅作为富文本嵌入组件时存在的混排布局配置
  parentId?: string;                    // 父级容器组件ID（显式父子归属；顶层组件不设）
  flowPlacement?: 'flow' | 'absolute';  // 流式父容器内的排列方式（默认 flow；absolute 为局部悬浮破格块）
  flowFullBleed?: boolean;              // 流内通栏：抵消所属 flow 容器左右内边距至容器内边缘
  flowSticky?: boolean;                 // 流内吸顶：保留文档流占位并 position: sticky
  flowStickyTop?: number;               // 吸顶顶部偏移 px（默认 16）
}

/** 页面容器背景图片缩放模式：正常 / 平铺 / 拉伸 / 等比填充 / 等比适应 */
export type ContainerBackgroundImageMode = 'normal' | 'tile' | 'stretch' | 'cover' | 'contain';

/** 容器布局模式：flow 流式长文（默认）/ absolute 绝对定位海报 */
export type ContainerLayoutMode = 'flow' | 'absolute';

/** 章节标题装饰样式（由主题令牌级联到 sectionHeading） */
export const ThemeHeadingDecor = {
  Divider: 'divider',       // 序号徽标 + 底部强调色分隔线（默认）
  TopRule: 'top-rule',      // 顶部细线 + 眉题小字，无底线
  LeftBar: 'left-bar',      // 标题左侧粗竖条
  Underline: 'underline',   // 标题下方短下划线
  DoubleRule: 'double-rule',// 标题上下双线（报刊风）
  Plain: 'plain',          // 仅标题
} as const;
export type ThemeHeadingDecor = (typeof ThemeHeadingDecor)[keyof typeof ThemeHeadingDecor];

/** 卡片阴影强度 */
export const ThemeCardShadow = {
  None: 'none',
  Soft: 'soft',
  Strong: 'strong',
} as const;
export type ThemeCardShadow = (typeof ThemeCardShadow)[keyof typeof ThemeCardShadow];

/** 主题排版令牌键（均可选，缺省回落到 DEFAULT_THEME_TYPOGRAPHY） */
export type ThemeTypographyKey =
  | 'fontHeading'
  | 'fontBody'
  | 'headingWeight'
  | 'fontSizeH2'
  | 'fontSizeH3'
  | 'fontSizeBody'
  | 'lineHeightBody'
  | 'headingDecor'
  | 'radius'
  | 'cardShadow';

/** 主题配色令牌键（8 色，必填） */
export type ThemeColorKey =
  | 'ink'
  | 'paper'
  | 'accent'
  | 'muted'
  | 'line'
  | 'success'
  | 'warning'
  | 'danger';

/** 文章/容器主题令牌（通过 CSS 变量沿 DOM 级联；排版令牌可选，旧数据只含 8 色） */
export interface ContainerThemeTokens {
  ink: string;
  paper: string;
  accent: string;
  muted: string;
  line: string;
  success: string;
  warning: string;
  danger: string;
  fontHeading?: string;                 // 标题字体族（CSS font-family 值）
  fontBody?: string;                   // 正文字体族（CSS font-family 值）
  headingWeight?: number;              // 标题字重 400–900
  fontSizeH2?: number;                 // 二级标题字号 px
  fontSizeH3?: number;                 // 三级标题字号 px
  fontSizeBody?: number;               // 正文字号 px
  lineHeightBody?: number;             // 正文行高（无单位倍数）
  headingDecor?: ThemeHeadingDecor;   // 章节标题装饰
  radius?: number;                     // 卡片圆角 px
  cardShadow?: ThemeCardShadow;        // 卡片阴影强度
}

/** 默认主题配色令牌 */
export const DEFAULT_CONTAINER_THEME: ContainerThemeTokens = {
  ink: '#1F2937',
  paper: '#FFFFFF',
  accent: '#2F6BFF',
  muted: '#6B7280',
  line: '#E5E7EB',
  success: '#15803D',
  warning: '#B45309',
  danger: '#DC2626',
};

/** 默认主题排版令牌（与既有组件的固定样式保持一致） */
export const DEFAULT_THEME_TYPOGRAPHY: Required<Pick<ContainerThemeTokens, ThemeTypographyKey>> = {
  fontHeading: "'Microsoft YaHei', 'PingFang SC', sans-serif",
  fontBody: "'Microsoft YaHei', 'PingFang SC', sans-serif",
  headingWeight: 800,
  fontSizeH2: 27,
  fontSizeH3: 20,
  fontSizeBody: 16,
  lineHeightBody: 1.6,
  headingDecor: ThemeHeadingDecor.Divider,
  radius: 12,
  cardShadow: ThemeCardShadow.None,
};

/** 页面容器组件 */
export interface ContainerProps extends BaseComponentProps {
  terminal: 'pc' | 'mobile';               // 终端类型
  pcRatio: '16:9' | '16:10' | 'custom';    // PC端比例
  minWidth: number;                        // 最小宽度
  minHeight: number;                       // 最小高度
  autoHeight?: number;                     // 高度不设置（height=0）时自动扩展后的高度 px
  backgroundImage?: string;                // 背景图片URL
  backgroundImageMode?: ContainerBackgroundImageMode; // 背景图片缩放模式（默认 normal）
  layoutMode: ContainerLayoutMode;         // 布局模式（默认 flow）
  flowDirection?: 'vertical' | 'horizontal'; // 流方向（默认 vertical）
  flowGap?: number;                        // 流间距 px（默认 24）
  flowStackOnNarrow?: boolean;             // 横向流在内容宽 <640px 时自动纵向堆叠（默认 true）
  theme?: ContainerThemeTokens;            // 主题令牌（CSS 变量级联）
}

/** 文本组件 */
export interface TextProps extends BaseComponentProps {
  fontFamily: string;                      // 字体
  fontSize: number;                        // 字号 px
  color: string;                           // 文本颜色
  backgroundColor: string;                 // 背景颜色（覆盖基础属性）
  bold: boolean;                           // 是否加粗
  lineHeight: number;                      // 行高
  textAlign: 'left' | 'center' | 'right';  // 对齐方式
  fontWeight?: number;                     // 字重（100-900，优先于 bold）
  letterSpacing?: number;                  // 字间距 px
}

/** 图片组件 */
export interface ImageProps extends BaseComponentProps {
  src: string;                             // 图片URL
  borderRadius: number;                    // 圆角百分比（0-100，50 即为圆形）
  objectFit: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';  // 展示方式
  caption?: string;                        // 图注说明文字（显示在图片下方）
  credit?: string;                         // 版权信息（如 摄影/图：视觉中国）
  sourceUrl?: string;                      // 来源跳转链接（配置后来源文字/图标可点击新窗口打开）
  captionAlign?: 'left' | 'center' | 'right'; // 图注对齐方式（默认 center）
}

/** 视频组件 */
export interface VideoProps extends BaseComponentProps {
  videoUrl: string;                        // 视频链接地址
  coverImage: string;                      // 封面图URL
  autoplay: boolean;                       // 是否自动播放
  controls: boolean;                       // 是否展示控制条
}

/** 时间线节点标题logo默认宽度 px */
export const DEFAULT_TIMELINE_LOGO_WIDTH = 24;

/** 时间线节点标题logo默认高度 px */
export const DEFAULT_TIMELINE_LOGO_HEIGHT = 24;

/** 时间线节点标题logo默认圆角百分比 */
export const DEFAULT_TIMELINE_LOGO_BORDER_RADIUS = 4;

/** 时间线节点配图默认宽度 px */
export const DEFAULT_TIMELINE_MEDIA_WIDTH = 160;

/** 时间线节点配图默认高度 px */
export const DEFAULT_TIMELINE_MEDIA_HEIGHT = 110;

/** 时间线节点配图默认圆角 px */
export const DEFAULT_TIMELINE_MEDIA_BORDER_RADIUS = 8;

/** 时间线节点配图位置 */
export type TimelineMediaPosition = 'top' | 'bottom' | 'left' | 'right';

/** 时间线内容卡片模式 */
export type TimelineCardMode = 'plain' | 'card';

/** 时间线节点 */
export interface TimelineNode {
  id: string;
  time: string;                  // 时间点
  title: string;                 // 节点标题
  description: string;           // 节点描述
  imageUrl: string;              // 标题logo URL（可选，展示在标题前方）
  imageWidth?: number;           // 标题logo宽度 px（未设置时使用默认值）
  imageHeight?: number;          // 标题logo高度 px（未设置时使用默认值）
  imageBorderRadius?: number;    // 标题logo圆角百分比（0-100，50 即为圆形；未设置时使用默认值）
  position?: 'left' | 'right' | 'top' | 'bottom'; // 节点位置：垂直方向 left/right（默认 right），水平方向 top/bottom（默认 bottom）
  contentAlign?: 'left' | 'center' | 'right'; // 标题与描述的内容对齐方式（默认 left）
  badge?: string;                // 节点徽标文字（如“新”）
  badgeColor?: string;           // 节点徽标背景色
  timeColor?: string;            // 节点时间文字颜色覆盖
  titleColor?: string;           // 节点标题文字颜色覆盖
  descriptionColor?: string;     // 节点描述文字颜色覆盖
  mediaUrl?: string;             // 节点配图 URL
  mediaWidth?: number;           // 节点配图宽度 px
  mediaHeight?: number;          // 节点配图高度 px
  mediaPosition?: TimelineMediaPosition; // 节点配图位置（默认 bottom）
  mediaBorderRadius?: number;    // 节点配图圆角 px
  sortTime?: string | number;    // 排序键（可选，优先于 time 参与排序，解决“今天/11分钟前”排序错误）
  cardBackgroundColor?: string;  // 节点级卡片背景色覆盖
  cardTextColor?: string;        // 节点级卡片文字主色覆盖（作用于标题）
  cardBorderColor?: string;      // 节点级卡片边框色覆盖
  cardBorderRadius?: number;     // 节点级卡片圆角 px
  cardBorderWidth?: number;      // 节点级卡片边框宽度 px
  nodeColor?: string;            // 节点级圆点/图标颜色覆盖
  sourceId?: string;             // 节点关联信源 ID（对应 SourceList.items[].id，展示编号徽标可点击跳转）
  status?: TimelineNodeStatus;   // 节点可信状态（confirmed 确定 / rumor 传闻 / unverified 待核实；非 confirmed 显示虚线卡片与状态徽标）
  detail?: string;               // 可折叠详情补充说明
  trackId?: string;              // 所属轨道 ID（对应 tracks[].id；空或失效在多轨下归入首轨不丢失）
}

/** 时间线节点可信状态 */
export type TimelineNodeStatus = 'confirmed' | 'rumor' | 'unverified';

/** 时间线轨道（多轨并列编年） */
export interface TimelineTrack {
  id: string;                    // 轨道 ID（track_UUID，组件内唯一）
  name: string;                  // 轨道名称（如 制度线 / 技术线）
  color?: string;                // 轨道强调色（留空跟随主题强调色或组件默认色）
}

/** 时间线组件 */
export interface TimelineProps extends BaseComponentProps {
  nodes: TimelineNode[];         // 时间节点列表
  tracks?: TimelineTrack[];      // 可选轨道分组（>=2 条启用并列多轨编年，0/1 条保持原单轨表现）
  nodeShape: 'circle' | 'hollowCircle' | 'clock' | 'raindrop' | 'diamond' | 'square' | 'arrow';  // 时间点形状
  nodeColor: string;             // 节点颜色
  nodeSize: number;              // 节点大小 px
  nodeGap: number;               // 节点间距 px
  lineColor: string;             // 连接线颜色
  lineWidth: number;             // 连接线宽度 px
  sortOrder?: 'asc' | 'desc';    // 节点按时间排序方式（默认 asc 升序）
  orientation?: 'vertical' | 'horizontal';  // 节点排列方向（默认 vertical 垂直）
  alternate?: boolean;           // 是否交替布局（垂直左右交替 / 水平上下交替）
  cardMode?: TimelineCardMode;   // 节点内容卡片模式（默认 plain）
  cardBackgroundColor?: string;  // 内容卡片背景色
  cardBorderColor?: string;      // 内容卡片边框色
  cardBorderRadius?: number;     // 内容卡片圆角 px
  cardPadding?: number;          // 内容卡片内边距 px
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
  timePosition?: 'axis-below' | 'beside-dot' | 'content-top' | 'opposite-side'; // 时间位置（默认 axis-below 圆点下方）
  cardBorderWidth?: number;      // 卡片边框宽度 px（默认 1，0 为无边框）
  cardTextColor?: string;        // 卡片标题默认文字色
  cardVariant?: 'card' | 'capsule'; // 卡片变体（普通卡片 / 胶囊圆角标签）
  titleFontSize?: number;        // 标题字号 px（默认 16）
  titleFontWeight?: number;      // 标题字重（默认 600）
  descFontSize?: number;         // 描述字号 px（默认 14）
  lineStyle?: 'solid' | 'dashed'; // 轴线线型（默认 solid）
  continuousLine?: boolean;      // 轴线贯穿首尾圆点外侧（适用于融资/大事记贯通轴）
  showConnectorTick?: boolean;   // 是否显示圆点指向内容的短引线
  connectorTickLength?: number;  // 短引线长度 px（默认 12）
  headerTitle?: string;          // 时间线顶部大标题（可选，如“融资历程”）
  headerSubtitle?: string;       // 时间线顶部副标题（可选）
  showSortToggle?: boolean;      // 是否显示正/倒序切换按钮（编辑与预览均可点击切换）
  showStatusLabel?: boolean;     // 是否显示节点状态标签（默认 true）
  expandable?: boolean;          // 是否允许展开/收起节点详情（默认 true）
}

/** 连接线组件 */
export interface ConnectionLineProps extends BaseComponentProps {
  color: string;                 // 连接线颜色
  width: number;                 // 兼容旧数据的线宽/盒宽（新数据线宽请使用 lineWidth）
  startArrow: boolean;           // 起始点箭头
  endArrow: boolean;             // 结束点箭头
  arrowStyle: 'solid' | 'hollow' | 'triangle' | 'dot';  // 箭头样式（实心/空心/三角/圆点）
  direction: 'horizontal' | 'vertical';         // 方向
  lineWidth?: number;            // 线条粗细 px（独立字段，与盒子宽度解耦）
  lineShape?: 'straight' | 'elbow' | 'bracket' | 'curve'; // 线型：直线/折线/括号总线/曲线
  lineDashed?: boolean;          // 是否虚线
  label?: string;                // 连线中部文字标签（如“投资”“控股”）
  labelColor?: string;           // 标签文字颜色
  labelBgColor?: string;         // 标签背景色
  labelRotate?: boolean;         // 标签是否随连线角度旋转
}

/** 二维码组件 */
export interface QRCodeProps extends BaseComponentProps {
  url: string;                   // 文本链接地址
  size: number;                  // 二维码尺寸 px
  color: string;                 // 二维码颜色
  bgColor: string;               // 二维码背景色
  borderRadius?: number;         // 圆角百分比（0-100，50 即为圆形）
  caption?: string;              // 底部说明文字（可选，居中显示在二维码下方）
  logo?: string;                 // 二维码中心 logo 图片地址（白底圆角衬底叠加，不污染 canvas）
  downloadable?: boolean;        // 是否显示「下载二维码」按钮（默认 false，导出长图/打印时自动隐藏）
}

/** 图标角标位置 */
export type IconBadgePosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'bottom';

/** 图标项 */
export interface IconItem {
  id: string;
  src: string;                   // 图标URL
  link: string;                  // 点击跳转链接
  name: string;                  // 图标名称
  bgColor: string;               // 图标背景颜色（无图标URL时的占位圆背景色）
  textColor: string;             // 图标文字颜色（无图标URL时的占位文字颜色）
  badge?: string;                // 角标文字/数字
  badgeColor?: string;           // 角标背景色
  badgePosition?: IconBadgePosition; // 角标位置（默认 top-right）
  hoverText?: string;            // 鼠标悬停提示文字
}

/** 图标聚合组件 */
export interface IconAggregationProps extends BaseComponentProps {
  icons: IconItem[];             // 图标列表
  overlapRatio: number;          // 重叠比例 0-1（默认0.5）
  iconSize: number;              // 图标大小 px
  shape?: 'circle' | 'rounded' | 'rect'; // 图标外形：circle 圆形（默认）/ rounded 圆角方形 / rect 方形直角
  showLabel?: boolean;           // 是否常显图标名称标签（默认 false，仅保留悬停提示）
  labelPosition?: 'bottom' | 'right'; // 名称标签位置：bottom 图标下方（默认）/ right 图标右侧
  autoHeight?: number;           // height=0 时测量回写的实际高度（仅在 showLabel 开启时回写）
}

/** 富文本组件 */
export interface RichTextProps extends BaseComponentProps {
  embeds: ComponentProps[];      // 嵌入的非文本组件，每项携带 richTextLayout
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
}

/** 表格正文单元格 */
export interface TableCell {
  id: string;                    // 单元格ID（cell_UUID）
  title: string;                 // 主标题
  subtitle: string;              // 副标题（默认换行浅灰显示）
  iconUrl: string;               // 图片/图标链接地址
  titleColor: string;            // 主标题颜色覆盖，空字符串沿用全局
  subtitleColor: string;         // 副标题颜色覆盖，空字符串沿用全局
  note?: string;                 // 单元格备注小字
  source?: string;               // 单元格来源文字
  sourceUrl?: string;            // 来源跳转链接（配置后来源文字可点击新窗口打开）
  rowspan?: number;              // 纵向合并行数（正整数，默认 1；被覆盖格原数据保留在 cells 原索引位置，取消合并可恢复）
  colspan?: number;              // 横向合并列数（正整数，默认 1；被覆盖格原数据保留不删除）
}

/** 表格列（表头） */
export interface TableColumn {
  id: string;                    // 列ID（column_UUID）
  title: string;                 // 表头文字（仅主标题）
  width?: number;                // 列宽权重（默认 1 均分；如 2 表示其他列 2 倍宽）
  align?: 'left' | 'center' | 'right'; // 列对齐方式（默认：数字列 right、文本列 left）
  type?: 'text' | 'number';      // 数据类型（number 时自动做数字格式化与右对齐）
  decimals?: number | null;      // 小数位数（number 类型使用；null/undefined 不强制保留位数）
  thousandSeparator?: boolean;   // 千分位分隔符（number 类型默认 true）
}

/** 表格正文行 */
export interface TableRow {
  id: string;                    // 行ID（row_UUID）
  cells: TableCell[];            // 与 columns 按索引一一对应
}

/** 表格组件 */
export interface TableProps extends BaseComponentProps {
  columns: TableColumn[];        // 列定义（表头）
  rows: TableRow[];              // 正文行
  headerHeight: number;          // 表头高度 px
  bodyRowHeight: number;         // 正文行高 px
  headerBgColor: string;         // 表头背景色
  headerTextColor: string;       // 表头文字颜色
  textColor: string;             // 正文主标题全局颜色
  subtitleColor: string;         // 正文副标题全局颜色
  autoHeight?: number;           // height=0 时测量得到的实际高度 px
  zebra?: boolean;               // 斑马纹行背景（默认 false）
  density?: 'compact' | 'normal' | 'loose'; // 表格密度（默认 normal；compact/loose 缩放行高与内边距）
  maxBodyHeight?: number;        // 表体最大高度 px（默认 0 不限制；>0 时表体纵向滚动）
  stickyHeader?: boolean;        // 表头吸顶（仅当 maxBodyHeight > 0 时生效）
  showCellNote?: boolean;        // 显示单元格备注（默认 true）
  showCellSource?: boolean;      // 显示单元格来源（默认 true）
}

/** 表格正文行高默认值 px */
export const DEFAULT_TABLE_BODY_ROW_HEIGHT = 56;

/** 表格当前选中的表头或单元格（仅编辑器交互态，不随文章保存） */
export type TableSelection =
  | { kind: 'header'; columnIndex: number }
  | { kind: 'cell'; rowIndex: number; columnIndex: number };

/** 事件流分类 */
export interface EventStreamCategory {
  id: string;                    // 分类ID（category_UUID）
  name: string;                  // 分类名称
}

/** 事件流条目 */
export interface EventStreamItem {
  id: string;                    // 条目ID（item_UUID）
  time: string;                  // 时间
  title: string;                 // 标题
  description?: string;          // 描述
  categoryId?: string;           // 所属分类ID（空字符串表示不归属具体分类）
  badge?: string;                // 徽标文字（如“新”）
  badgeColor?: string;           // 徽标背景色
  imageUrl?: string;             // 配图 URL
  imageWidth?: number;           // 配图宽度 px
  imageHeight?: number;          // 配图高度 px
  timeColor?: string;            // 时间颜色覆盖
  titleColor?: string;           // 标题颜色覆盖
  descriptionColor?: string;     // 描述颜色覆盖
  sourceName?: string;           // 引用来源名称
  sourceAvatar?: string;         // 引用来源头像 URL
  sourceText?: string;           // 引用来源正文
  sortTime?: string | number;    // 排序键（可选，优先于 time 参与排序）
  mediaPosition?: 'left' | 'bottom'; // 配图位置（默认 bottom）
  imageBorderRadius?: number;    // 配图圆角 px（默认 8）
  detail?: string;               // 可展开详情正文（折叠默认收起）
  sourceUrl?: string;            // 来源链接（来源卡片可点击在新窗口打开）
  anchorId?: string;             // 条目锚点 ID（渲染为条目根元素 id，支持深链定位）
}

/** 事件流/信息流聚合组件 */
export interface EventStreamProps extends BaseComponentProps {
  items: EventStreamItem[];      // 事件条目列表
  categories: EventStreamCategory[]; // 分类列表
  activeCategoryId: string;      // 当前选中的分类ID（空字符串表示全部）
  sortOrder: 'asc' | 'desc';     // 时间排序方式
  showCategories: boolean;       // 是否显示顶部分类筛选
  showTimelineLine: boolean;     // 是否显示时间轴连线与节点圆点
  showSortHint: boolean;         // 是否显示排序提示
  nodeColor: string;             // 时间轴节点颜色
  lineColor: string;             // 时间轴连线颜色
  timeColor: string;             // 时间文字颜色
  titleColor: string;            // 标题文字颜色
  descriptionColor: string;      // 描述文字颜色
  cardBackgroundColor: string;   // 引用来源卡片背景色
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
  badgeVariant?: 'solid' | 'outline'; // 徽标样式（实色 / 描边空心）
  badgeTextColor?: string;       // 徽标文字颜色覆盖（默认白色；描边模式默认取 badgeColor）
  tabVariant?: 'card' | 'plain'; // 顶部分类页签样式（色块卡片 / 简洁文字下划线）
  lineDashed?: boolean;         // 时间轴线是否虚线
  mediaPosition?: 'left' | 'bottom'; // 全局配图位置默认（条目可覆盖）
  accentColor?: string;         // 分类页签/排序提示强调色（留空沿用主题令牌 --article-accent）
  expandable?: boolean;         // 允许展开条目 detail 详情（默认 true）
  syncCategoryQuery?: boolean;  // 分类筛选状态同步到 URL query（默认 true，预览页生效）
}

/** 对照板列定义（编辑器 2–8 列） */
/** 对照板最大允许编辑列数（导入超过 8 列不截断不报错，>4 列内部横滚） */
export const MAX_COMPARISON_COLUMNS = 8;

/** 对照板单元格允许内嵌的 10 种图表类型白名单（独立于 RichText 嵌入白名单） */
export const COMPARISON_CELL_EMBEDDABLE_TYPES = [
  ComponentType.LineChart,
  ComponentType.BarChart,
  ComponentType.AreaChart,
  ComponentType.CandlestickChart,
  ComponentType.TreemapChart,
  ComponentType.PieChart,
  ComponentType.RadarChart,
  ComponentType.GaugeChart,
  ComponentType.MatrixChart,
  ComponentType.PictorialBarChart,
] as const;

/** 判断类型是否为对照板单元格可内嵌的图表类型 */
export function isComparisonCellEmbeddableType(value: unknown): value is ComponentType {
  return (
    typeof value === 'string' &&
    (COMPARISON_CELL_EMBEDDABLE_TYPES as readonly string[]).includes(value)
  );
}

export interface ComparisonColumn {
  id: string;                    // 列ID（col_UUID）
  title: string;                 // 列头标题
  date?: string;                 // 列头日期/说明
  width?: number;                // 列宽权重（默认 1 等分）
  color?: string;                // 列头背景色与高亮强调色
  bgColor?: string;              // 单元格背景色
  textColor?: string;            // 单元格文字颜色
}

/** 对照板单元格数据（按 column.id 键控存储在 ComparisonRow.cells 中） */
export interface ComparisonCellData {
  title: string;
  subtitle?: string;
  logos?: string[];
  /** 单元格富文本 HTML（经 sanitizeRichTextHtml 清洗）；trim 非空时优先于 title/subtitle 渲染 */
  richText?: string;
  /**
   * 单元格内嵌图表（仅 COMPARISON_CELL_EMBEDDABLE_TYPES 10 种图表类型）。
   * parentId 为空；不使用 data-embed-id 正文锚点，按数组顺序渲染在单元格文本下方；ID 全篇唯一。
   */
  embeds?: ComponentProps[];
}

/** 对照板对照行 */
export interface ComparisonRow {
  id: string;                    // 行ID（row_UUID）
  cells: Record<string, ComparisonCellData>; // 键为 column.id 的各列单元格数据
  source?: string;               // 行级来源说明（显示在行下方小字）
  highlightColumnId?: string;    // 差异高亮：列 ID 或 'all'（空表示不高亮）
}

/** 对照板分区 */
export interface ComparisonSection {
  id: string;                    // 分区ID（section_UUID）
  title: string;                 // 分区标题
  color?: string;                // 分区丝带颜色覆盖（留空沿用组件 accentColor 或主题色）
  rows: ComparisonRow[];         // 分区对照行
}

/** 对照板/对比表组件（columns[] 2–8 列模型，导入超 8 列保留原样） */
export interface ComparisonBoardProps extends BaseComponentProps {
  title: string;                 // 顶部标题
  subtitle: string;              // 顶部副标题
  columns: ComparisonColumn[];   // 2–8 列定义（编辑器上限 MAX_COMPARISON_COLUMNS=8；>4 列自动内部横滚）
  sections: ComparisonSection[]; // 对照分区列表
  columnMinWidth?: number;       // 单列最小宽度 px（0 或不设自动按 150 兜底，1–400 自定义）
  accentColor?: string;          // 分区丝带与高亮默认强调色（留空沿用 --article-accent）
  mobileLayout?: 'stack' | 'scroll'; // 窄屏布局：stack 纵向堆叠（默认）/ scroll 横向滚动
  footerName?: string;           // 底部来源/作者
  footerNote?: string;           // 底部说明
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
  columnHeaderPlacement?: 'top' | 'afterFirstSection' | 'eachSection'; // 列头位置
  titleColor?: string;           // 顶部标题颜色覆盖
  rowBorderRadius?: number;      // 对照单元格圆角 px（默认 0）
}

/** 社媒帖子互动数据 */
export interface SocialPostMetrics {
  reposts: number;               // 转发数
  comments: number;              // 评论数
  likes: number;                 // 点赞数
  views: number;                 // 浏览数
}

/** 社媒帖子卡片组件 */
export interface SocialPostCardProps extends BaseComponentProps {
  platformLabel: string;         // 平台名称（如 Twitter / 微博）
  theme: 'light' | 'dark';       // 主题
  accentColor: string;           // 强调色（认证标识/交互色）
  authorName: string;            // 作者名称
  authorHandle: string;          // 作者账号
  authorAvatar: string;          // 作者头像 URL
  verified: boolean;             // 是否认证
  publishedAt: string;           // 发布时间
  sourceLabel: string;           // 来源标识（如 iPhone 6s）
  images: string[];              // 图片列表
  videoCover: string;            // 视频封面 URL（优先于图片列表展示）
  metrics: SocialPostMetrics;    // 互动数据
  showMetrics: boolean;          // 是否显示互动数据
  variant?: 'post' | 'quote';    // 卡片变体：post 标准帖子（默认）/ quote 引文变体（隐藏平台栏/媒体区与互动数据）
  footerNote: string;            // 底部备注文字
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
}

/** 聊天对话主题 */
export type ChatDialogTheme = 'light' | 'wechat' | 'dark';

/** 聊天对话消息发送角色（user 右侧、assistant 左侧、system 居中提示） */
export type ChatDialogRole = 'user' | 'assistant' | 'system';

/** 聊天对话消息类型 */
export type ChatDialogMessageType = 'text' | 'image' | 'voice' | 'file';

/** 单条聊天消息 */
export interface ChatDialogMessage {
  id: string;
  role: ChatDialogRole;
  type: ChatDialogMessageType;
  senderName: string;
  avatar: string;
  content: string;
  time: string;
  badge?: string;
  avatarColor?: string;
  imageUrl?: string;
  imageCaption?: string;
  duration?: number;
  fileName?: string;
  fileSize?: string;
  fileUrl?: string;
  replyTo?: string;
  reaction?: string;
  side?: 'left' | 'right' | 'center';
  sender?: string;
  text?: string;
  timestamp?: string;
}

/** 兼容常见别名 */
export type ChatMessage = ChatDialogMessage;

/** 聊天对话组件 */
export interface ChatDialogProps extends BaseComponentProps {
  title: string;
  subtitle: string;
  theme: ChatDialogTheme;
  showHeader: boolean;
  showAvatar: boolean;
  avatarWidth: number;           // 消息头像宽度 px（默认 38）
  avatarHeight: number;          // 消息头像高度 px（默认 38）
  avatarRadius: number;          // 消息头像圆角度百分比 0–100（默认 25，50 为正圆/椭圆）
  showSenderName: boolean;
  showTimestamp: boolean;
  showInputBar: boolean;
  inputPlaceholder: string;
  accentColor: string;
  selfBubbleColor: string;
  otherBubbleColor: string;
  chatBackgroundColor: string;
  bubbleRadius: number;
  bubbleMaxWidth: number;
  fontSize: number;
  messageGap: number;
  footerNote: string;
  messages: ChatDialogMessage[];
  autoHeight: number;
}

/** 主体档案卡字段项 */
export interface ProfileFieldItem {
  id: string;
  label: string;
  value: string;
  icon?: string;
}

/** 通用主体档案卡（人物/机构/产品） */
export interface ProfileCardProps extends BaseComponentProps {
  avatar: string;
  name: string;
  latinName?: string;
  title: string;
  subtitle?: string;
  fields: ProfileFieldItem[];
  tags?: string[];
  accentColor: string;           // 留空时沿用 --article-accent
  theme: 'light' | 'dark' | 'paper';
  layout: 'horizontal' | 'vertical' | 'compact';
  sourceNote?: string;
  fieldColumns?: 'auto' | 2 | 3;
  autoHeight?: number;
}

/** 章节标题组件 */
export interface SectionHeadingProps extends BaseComponentProps {
  index?: string;
  title: string;
  englishLabel?: string;
  intro?: string;
  level: 2 | 3;
  anchorId: string;
  divider?: boolean;
  accentColor?: string;
  autoHeight?: number;
}

/** 目录/锚点导航组件 */
export interface TocProps extends BaseComponentProps {
  title?: string;
  maxLevel?: 2 | 3;
  includeRichTextHeadings?: boolean; // 是否同时收录富文本内 H2/H3 与 data-toc-level 标记小标题（默认 true）
  showProgress?: boolean;
  sticky?: boolean;
  accentColor?: string;
  autoHeight?: number;
}

/** 统计看板数字项 */
export interface StatItem {
  id: string;                    // 条目ID（stat_UUID）
  value: number | string;        // 数值（数字时支持千分位与小数位格式化，字符串原样展示）
  unit?: string;                 // 单位（如 亿 / % / 万转，与数字基线对齐）
  prefix?: string;               // 前缀符号（如 ¥ / +）
  label: string;                 // 指标名称
  note?: string;                 // 补充说明小字
  trend?: string;                // 趋势文字（如 +38% / 同比提升）
  trendDirection?: 'up' | 'down' | 'flat'; // 趋势方向（决定箭头与颜色：up 绿 success / down 红 danger / flat 灰 muted）
  trendMode?: 'manual' | 'auto'; // 趋势方式：manual 手填（默认，兼容旧数据）/ auto 按基期值自动计算同比
  compareValue?: number | string; // auto 模式的基期/上期数值（数字或带千分位逗号的数字字符串；为 0 或无效时回退手填 trend）
  trendDecimals?: number;        // auto 模式百分比小数位数（默认 1，范围 0–4）
  color?: string;                // 数字颜色覆盖（留空沿用强调色或文字色）
}

/** 数字看板组件 */
export interface StatGridProps extends BaseComponentProps {
  title?: string;                // 看板标题（可选）
  items: StatItem[];
  columns?: number | 'auto';     // 列数：'auto'（默认按宽度 4/3/2/1 响应）或 2/3/4
  variant?: 'plain' | 'card' | 'dark'; // 视觉变体
  numberFont?: 'sans' | 'serif' | 'mono'; // 数字字体风格
  decimals?: number | null;      // 默认小数位数（条目为数字时生效）
  thousandSeparator?: boolean;   // 默认千分位开关（默认 true）
  accentColor?: string;          // 强调色（留空沿用 --article-accent）
  align?: 'left' | 'center' | 'right'; // 对齐方式（默认 center）
  autoHeight?: number;
}

/** 引文/金句卡组件 */
export interface QuoteCardProps extends BaseComponentProps {
  quote: string;                 // 引文正文
  author?: string;               // 作者/发言人
  role?: string;                 // 作者职务/头衔
  source?: string;               // 来源名称
  sourceUrl?: string;            // 来源链接（可点击新窗口打开）
  avatar?: string;               // 作者头像（空则取 author 首字占位）
  theme: 'dark' | 'light' | 'paper'; // 主题变体
  size: 'sm' | 'md' | 'lg';      // 字号档位（超长引文会自动降字号）
  accentColor?: string;          // 强调色（留空沿用 --article-accent）
  showAuthor?: boolean;          // 显示作者信息（默认 true）
  showSource?: boolean;          // 显示来源（默认 true）
  showQuoteMark?: boolean;       // 显示装饰大引号（默认 true）
  autoHeight?: number;
}

/** 图表类型（10 种常用 ECharts 图表） */
export type ChartKind =
  | 'line'
  | 'bar'
  | 'area'
  | 'candlestick'
  | 'treemap'
  | 'pie'
  | 'radar'
  | 'gauge'
  | 'matrix'
  | 'pictorialBar';

/** 图表数据系列 */
export interface ChartSeries {
  id: string;                    // 系列ID（series_UUID）
  name: string;                  // 系列名称
  data: number[];                // 数值数组（折线/柱状/面积/饼图/矩形面积/雷达/仪表盘/矩阵/象形柱）
  yAxisIndex?: 0 | 1;            // 所属 Y 轴：0 左轴（默认）/ 1 右轴（仅 line/bar/area 开启 dualYAxis 且纵向时生效）
}

/** 图表组件公共属性（10 种图表共用，chartType 由具体组件类型决定） */
export interface ChartProps extends BaseComponentProps {
  chartType: ChartKind;
  title?: string;                // 图表标题（可选）
  subtitle?: string;             // 副标题 / 口径时间说明（可选，不用于塞出处）
  sourceNote?: string;           // 数据来源与脚注说明（纯文本，支持换行，显示在图表底部独立脚注栏）
  sourceUrl?: string;            // 可选来源原文链接（底部脚注栏「原文链接 ↗」新窗口打开）
  categories: string[];          // 类目 / 指标名称（饼图/矩形面积图用作条目名）
  yCategories: string[];         // 矩阵坐标图 Y 轴类目
  series: ChartSeries[];         // 数据系列
  ohlc: number[][];              // K 线数据 [开盘, 收盘, 最低, 最高]（与 categories 对齐）
  unit?: string;                 // 数值单位（提示框/标签展示，纵向时为左轴名称）
  yAxisType?: 'value' | 'log';   // 主/左数值轴刻度类型（默认 'value'；horizontal 柱状时作用于数值横轴 xAxis）
  dualYAxis?: boolean;           // 是否启用双 Y 轴（默认 false，仅纵向 line/bar/area 生效，横向柱状回退单轴）
  secondaryYAxisType?: 'value' | 'log'; // 右轴刻度类型（默认 'value'，仅双 Y 轴生效）
  secondaryUnit?: string;        // 右轴单位/轴名称（仅双 Y 轴生效）
  showLegend?: boolean;          // 显示图例（默认 true）
  showLabel?: boolean;           // 显示数据标签
  showGrid?: boolean;            // 显示网格线（默认 true）
  showTooltip?: boolean;         // 显示提示框（默认 true）
  smooth?: boolean;              // 折线/面积图平滑曲线
  horizontal?: boolean;          // 柱状图横向展示
  stacked?: boolean;             // 柱状/面积图堆叠
  donut?: boolean;               // 饼图环形展示
  gaugeMin?: number;             // 仪表盘最小值
  gaugeMax?: number;             // 仪表盘最大值
  pictorialSymbol?: 'circle' | 'rect' | 'roundRect' | 'triangle' | 'diamond' | 'pin';
  pictorialSymbolSize?: number;  // 象形柱图符号大小 px
  treemapShowBreadcrumb?: boolean; // 矩形面积图显示面包屑
  colorPalette?: string;         // 自定义配色（逗号分隔色值，留空使用默认主题色板）
  accentColor?: string;          // 强调色（留空沿用 --article-accent）
}

/** 象限气泡图数据点 */
export interface QuadrantPoint {
  id: string;                    // 点唯一 ID（point_UUID，组件内唯一）
  name: string;                  // 点名称
  x: number;                     // 横轴值（有限数）
  y: number;                     // 纵轴值（有限数）
  size?: number;                 // 气泡规模（正有限数映射直径；缺失/<=0 用默认直径）
  group?: string;                // 分组名称（空归默认组）
  color?: string;                // 点级颜色覆盖
  note?: string;                 // 分析说明（纯文本，tooltip 展示）
}

/** 象限名称配置 */
export interface QuadrantLabels {
  topLeft?: string;              // 低 X 高 Y
  topRight?: string;             // 高 X 高 Y
  bottomLeft?: string;           // 低 X 低 Y
  bottomRight?: string;          // 高 X 低 Y
}

/** 象限气泡 / 连续散点图组件属性 */
export interface QuadrantBubbleChartProps extends BaseComponentProps {
  title?: string;                // 图表标题（默认 '实施难度 × 业务价值象限'）
  subtitle?: string;             // 副标题 / 模型口径说明
  sourceNote?: string;           // 数据来源与脚注说明
  sourceUrl?: string;            // 来源原文链接
  accentColor?: string;          // 强调色（留空沿用 --article-accent）
  points: QuadrantPoint[];       // 散点列表
  xName?: string;                // X 轴名称（默认 '实施难度'）
  yName?: string;                // Y 轴名称（默认 '业务价值'）
  sizeName?: string;             // 气泡大小维度名称（默认 '投入规模'）
  xMin?: number | null;          // X 轴最小值（null/空 自动）
  xMax?: number | null;          // X 轴最大值（null/空 自动）
  yMin?: number | null;          // Y 轴最小值（null/空 自动）
  yMax?: number | null;          // Y 轴最大值（null/空 自动）
  thresholdX?: number;           // X 象限分割线阈值（默认 5）
  thresholdY?: number;           // Y 象限分割线阈值（默认 5）
  quadrantLabels?: QuadrantLabels; // 四个象限名称
  showQuadrantLabels?: boolean;  // 显示象限名称（默认 true）
  showLabel?: boolean;           // 显示点名称标签（默认 true）
  showLegend?: boolean;          // 显示分组图例（默认 true，仅多分组生效）
  sizeLegend?: boolean;          // 显示底部气泡大小图例（默认 true）
}

/** 甘特图泳道 */
export interface GanttLane {
  id: string;                    // 泳道唯一 ID（lane_UUID，组件内唯一）
  name: string;                  // 泳道名称
  color?: string;                // 泳道任务默认颜色
}

/** 甘特图任务 */
export interface GanttTask {
  id: string;                    // 任务唯一 ID（task_UUID，组件内唯一）
  laneId: string;                // 所属泳道 lanes[].id
  name: string;                  // 任务名称
  startTime: string;             // 开始日期 YYYY-MM-DD 或 ISO 日期时间
  endTime: string;               // 结束日期 YYYY-MM-DD（含当天）或 ISO 日期时间
  owner?: string;                // 负责人
  progress?: number;             // 完成进度 0-100
  dependencies?: string[];       // 前置任务 task.id 列表
  color?: string;                // 任务颜色覆盖
}

/** 甘特 / 依赖泳道路线图组件属性 */
export interface GanttChartProps extends BaseComponentProps {
  title?: string;                // 标题（默认 '90 天推进路线图'）
  subtitle?: string;             // 副标题 / 口径说明
  sourceNote?: string;           // 数据来源与脚注说明
  sourceUrl?: string;            // 来源原文链接
  accentColor?: string;          // 强调色
  startTime?: string;            // 视图窗口起点（空字符串自动推算）
  endTime?: string;              // 视图窗口终点（空字符串自动推算，含当天）
  lanes: GanttLane[];            // 泳道列表
  tasks: GanttTask[];            // 任务列表
  showProgress?: boolean;        // 显示任务进度覆盖（默认 true）
  showOwner?: boolean;           // 条内显示负责人（默认 true）
  showDependencies?: boolean;    // 绘制前置依赖箭头（默认 true，导出同样绘制）
}

/** 桑基图节点 */
export interface SankeyNode {
  id: string;                    // 节点唯一 ID（node_UUID，组件内唯一）
  name: string;                  // 节点名称
  color?: string;                // 节点颜色
}

/** 桑基图流量连线（不设 id；同一 (source,target) 清洗/建模时合并求和） */
export interface SankeyLink {
  source: string;                // 起点节点 nodes[].id
  target: string;                // 终点节点 nodes[].id
  value: number;                 // 流量数值（有限且 > 0 才绘制）
  label?: string;                // 连线说明（tooltip 展示）
}

/** 桑基 / 价值流资金流宽度图组件属性 */
export interface SankeyChartProps extends BaseComponentProps {
  title?: string;                // 标题（默认 '价值流与资金流'）
  subtitle?: string;             // 副标题 / 口径说明
  sourceNote?: string;           // 数据来源与脚注说明
  sourceUrl?: string;            // 来源原文链接
  accentColor?: string;          // 强调色
  unit?: string;                 // 流量单位（如 万元、人·天）
  nodes: SankeyNode[];           // 节点列表
  links: SankeyLink[];           // 流量连线列表（拓扑保持 DAG）
  nodeWidth?: number;            // 节点矩形宽度 px（默认 18，范围 8~40）
  nodePadding?: number;          // 同层节点间距 px（默认 12，映射 ECharts nodeGap，范围 4~40）
  showBalanceHint?: boolean;     // 底部非阻断显示中转节点流量差额提示（默认 true）
}

/** 代码块组件 */
export interface CodeBlockProps extends BaseComponentProps {
  code: string;                  // 代码文本
  language: string;              // 语言标识（highlight.js）
  title?: string;                // 代码块标题（可选）
  showLineNumbers?: boolean;     // 显示行号（默认 true）
  wrapLines?: boolean;           // 自动换行（默认 false）
  theme?: 'dark' | 'light';      // 主题（默认 dark）
  fontSize?: number;             // 字号 px（默认 13）
  autoHeight?: number;
}

/** 提示 / 标注卡组件 */
export interface CalloutProps extends BaseComponentProps {
  variant: 'info' | 'tip' | 'warning' | 'danger' | 'success';
  title?: string;                // 标题（可选）
  content: string;               // 正文（支持换行）
  showIcon?: boolean;            // 显示类型图标（默认 true）
  accentColor?: string;          // 强调色覆盖（留空按类型取色）
  autoHeight?: number;
}

/** 折叠面板分组 */
export interface AccordionGroup {
  id: string;                    // 分组ID（accgroup_UUID，组件内唯一）
  title: string;                 // 分组标题（导出/打印中可见）
  anchorId?: string;             // 分组锚点 ID（^[A-Za-z0-9_-]+$）
}

/** 折叠面板条目 */
export interface AccordionItem {
  id: string;                    // 条目ID（acc_UUID）
  title: string;                 // 条目标题
  content: string;               // 条目内容（支持换行）
  groupId?: string;              // 所属分组 id（空或失效归入末尾未分组区）
  anchorId?: string;             // 条目锚点 ID（命中跳转自动展开）
  relatedAnchors?: string[];     // 相关互链目标锚点列表（渲染为 .export-hide 互链 chips）
}

/** 折叠面板 / FAQ 组件 */
export interface AccordionProps extends BaseComponentProps {
  items: AccordionItem[];
  groups?: AccordionGroup[];     // 可选主题分组（非空启用分组渲染，空/缺省保持旧单层 DOM）
  anchorId?: string;             // 组件根锚点 ID（只在 .acc-root 渲染一次）
  defaultOpenFirst?: boolean;    // 默认展开第一项
  allowMultiple?: boolean;       // 允许同时展开多项
  variant?: 'card' | 'plain' | 'separator';
  accentColor?: string;
  autoHeight?: number;
}

/** 图片画廊条目 */
export interface GalleryImageItem {
  id: string;                    // 条目ID（img_UUID）
  src: string;                   // 图片地址
  caption?: string;              // 图注
  credit?: string;               // 版权/摄影方
  sourceUrl?: string;            // 来源链接
}

/** 图片画廊组件 */
export interface ImageGalleryProps extends BaseComponentProps {
  items: GalleryImageItem[];
  columns?: 2 | 3 | 4 | 'auto';  // 列数
  gap?: number;                  // 图片间距 px
  aspectRatio?: 'auto' | '1:1' | '4:3' | '3:4' | '16:9';
  imageRadius?: number;          // 图片圆角 px
  showCaption?: boolean;         // 显示图注
  captionAlign?: 'left' | 'center';
  autoHeight?: number;
}

/** 音频组件 */
export interface AudioProps extends BaseComponentProps {
  src: string;                   // 音频地址（URL 或本地 DataURL）
  title?: string;                // 音频标题
  artist?: string;               // 讲述人/来源
  cover?: string;                // 封面图
  caption?: string;              // 说明文字
  autoplay?: boolean;            // 自动播放
  controls?: boolean;            // 显示原生控制条（默认 true）
  loop?: boolean;                // 循环播放
  autoHeight?: number;
}

/** 封面背景图缩放方式：等比铺满（默认）/ 自适应自动平铺 / 原尺寸 */
export type CoverBackgroundImageMode = 'cover' | 'tile' | 'original';

/** 封面 / 文档头图组件 */
export interface CoverProps extends BaseComponentProps {
  eyebrow?: string;              // 眉题/栏目标签
  title: string;                 // 主标题
  subtitle?: string;             // 副标题/导语
  meta?: string;                 // 作者/日期等元信息
  backgroundImage?: string;      // 背景图
  backgroundImageMode?: CoverBackgroundImageMode; // 背景图缩放方式（默认 cover）
  backgroundImageWidth?: number;  // 背景图自定义宽度 px（>0 时优先于缩放方式）
  backgroundImageHeight?: number; // 背景图自定义高度 px（>0 时优先于缩放方式）
  variant?: 'image' | 'gradient' | 'minimal';
  overlayOpacity?: number;       // 遮罩透明度 0-1
  align?: 'left' | 'center';
  verticalAlign?: 'top' | 'bottom'; // 标题块垂直位置，默认贴顶；配背景图时建议贴底以免压住画面主体
  accentColor?: string;
}

/** 共用旧 ChartProps 的 10 种图表类型（旧 ChartComponent 与旧图表属性面板只认这些） */
export const CHART_PROPS_COMPONENT_TYPES: ComponentType[] = [
  ComponentType.LineChart,
  ComponentType.BarChart,
  ComponentType.AreaChart,
  ComponentType.CandlestickChart,
  ComponentType.TreemapChart,
  ComponentType.PieChart,
  ComponentType.RadarChart,
  ComponentType.GaugeChart,
  ComponentType.MatrixChart,
  ComponentType.PictorialBarChart,
];

/** 全部图表类组件类型列表（13 种） */
export const CHART_COMPONENT_TYPES: ComponentType[] = [
  ...CHART_PROPS_COMPONENT_TYPES,
  ComponentType.QuadrantBubbleChart,
  ComponentType.GanttChart,
  ComponentType.SankeyChart,
];

/** 信源类型 */
export type SourceType = 'media' | 'official' | 'registry' | 'financial' | 'other';

/** 信源可信度状态 */
export type VerificationStatus = 'confirmed' | 'reported' | 'disputed' | 'unverified';

/** 信源条目 */
export interface SourceItem {
  id: string;
  title: string;
  publisher: string;
  date?: string;
  url?: string;
  type: SourceType;
  verificationStatus: VerificationStatus;
  note?: string;
}

/** 引用与参考文献列表组件（关闭类型/机构/可信度开关后即为普通参考链接列表） */
export interface SourceListProps extends BaseComponentProps {
  title?: string;
  items: SourceItem[];
  showType?: boolean;
  showPublisher?: boolean;
  showVerificationStatus?: boolean;
  showNumber?: boolean;            // 显示条目序号（默认 true）
  titleIcon?: string;              // 标题前置图标 URL（留空不显示）
  titleIconWidth?: number;         // 标题图标宽度 px（默认 20）
  titleIconHeight?: number;        // 标题图标高度 px（默认 20）
  titleIconBorderRadius?: number;  // 标题图标圆角百分比 0-100（默认 0）
  listIcon?: string;               // 列表项前置图标 URL（留空不显示）
  listIconWidth?: number;          // 列表项图标宽度 px（默认 16）
  listIconHeight?: number;         // 列表项图标高度 px（默认 16）
  listIconBorderRadius?: number;   // 列表项图标圆角百分比 0-100（默认 0）
  titleFontFamily?: string;        // 标题字体（留空跟随主题）
  titleFontSize?: number;          // 标题字号 px（默认 14）
  titleColor?: string;             // 标题颜色（留空跟随主题文字色）
  listFontFamily?: string;         // 列表条目标题字体（留空跟随主题）
  listFontSize?: number;           // 列表条目标题字号 px（默认 13）
  listColor?: string;              // 列表条目标题颜色（留空跟随主题文字色）
  accentColor?: string;            // 兼容旧数据；仅用于定位按钮等非条目文字强调
  autoHeight?: number;
}

/** 推断/未核实说明条目 */
export interface NoteItem {
  id: string;                                  // 说明唯一 ID（note_UUID，全文档唯一）
  kind: 'inference' | 'unverified';            // inference 推断 / unverified 未核实
  label?: string;                              // 自定义角标短标签（留空按 kind 显示 推断/未核实）
  content: string;                             // 推断依据或未核实说明正文
  sourceId?: string;                           // 可选关联信源 ID（对应 SourceList.items[].id）
}

/** 推断/未核实说明列表组件 */
export interface NoteListProps extends BaseComponentProps {
  title?: string;                              // 列表标题（默认「推断与未核实说明」）
  items: NoteItem[];                           // 说明条目列表
  showSource?: boolean;                        // 显示关联信源角标（默认 true）
  showBodyLocate?: boolean;                    // 显示「正文定位」按钮（默认 true，导出/打印隐藏）
  accentColor?: string;                        // 强调色（留空跟随主题 accent）
  autoHeight?: number;                         // 自动测高回写高度
}

/** 关系图节点形态（auto 表示使用组件默认形态） */
export type RelationNodeShape =
  | 'auto'
  | 'circle'
  | 'photoRect'
  | 'textCircle'
  | 'rect'
  | 'card'
  | 'pill'
  | 'plain'
  | 'avatarStack'
  | 'iconRect'
  | 'sticker'
  | 'heroBanner'
  | 'portraitCard';

/** 关系图节点扩展徽标 */
export interface RelationNodeExtraBadge {
  text: string;
  color?: string;                // 背景色
  textColor?: string;            // 文字颜色
}

/** 关系图节点字段行（如官职、生卒、职务等键值/图标行） */
export interface RelationNodeFieldRow {
  icon?: string;                 // 前缀图标（单个 emoji/符号或短文本）
  text: string;                  // 字段文本
  color?: string;                // 文字颜色覆盖
}

/** 关系图连线形状 */
export type RelationLineShape = 'straight' | 'curve' | 'orthogonal';

/** 关系图连线业务类型（家族谱系图用于区分配偶连线与亲子连线） */
export type RelationLineKind = 'default' | 'parent' | 'spouse';

/** 关系图节点（关系图类组件共用） */
export interface RelationGraphNode {
  id: string;                    // 节点标识（node_UUID）
  text: string;                  // 节点文本
  color: string;                 // 节点主色（头像/卡片/节点背景）
  borderColor: string;           // 节点边框色
  icon: string;                  // 头像或图标URL
  description: string;           // 节点描述
  subtitle?: string;             // 副标题（身份/职务/称谓）
  tags?: string[];               // 标签（如身份标签、事件标签）
  badge?: string;                // 徽标文字（头像右上角/数字）
  badgeColor?: string;           // 徽标背景色
  fontColor?: string;            // 节点文字颜色
  shape?: RelationNodeShape;     // 节点形态（未设置或 auto 时使用组件默认形态）
  level: number;                 // 层级（企业组织关系、家族谱系使用）
  groupId: string;               // 所属分组ID
  width?: number;                // 节点宽度 px（未设置时沿用组件默认宽度）
  height?: number;               // 节点高度 px（未设置时沿用组件默认高度）
  x?: number;                    // 固定坐标 X（px）
  y?: number;                    // 固定坐标 Y（px）
  fixed?: boolean;               // 是否固定坐标不随布局移动
  backgroundColor?: string;      // 卡片/面板背景色（默认 #ffffff）
  titleColor?: string;           // 标题颜色覆盖
  subtitleColor?: string;        // 副标题颜色覆盖
  descriptionColor?: string;     // 描述颜色覆盖
  borderRadius?: number;         // 节点圆角 px（覆盖各形态默认圆角）
  borderWidth?: number;          // 节点边框宽度 px
  fontSize?: number;             // 正文字号基准 px
  titleFontSize?: number;        // 标题字号 px
  fontWeight?: number;           // 标题字重
  textAlign?: 'left' | 'center' | 'right'; // 文本对齐（plain/卡片文本）
  maxLines?: number;             // 描述最大行数（0 或缺省按各形态默认）
  iconBgColor?: string;          // iconRect 图标底色块背景色
  avatarSize?: number;           // 头像直径/尺寸 px
  avatarBorderRadius?: number;   // 头像圆角 px（0-999，50% 用大于边长一半的值）
  avatarBorderWidth?: number;    // 头像描边宽度 px
  ringColor?: string;            // 头像外圈光环颜色（留空不显示光环）
  ringGap?: number;              // 光环与头像间距 px（默认 3）
  avatars?: string[];            // avatarStack 形态的多头像 URL 列表
  badges?: RelationNodeExtraBadge[]; // 附加彩色徽标列表
  labelPosition?: 'bottom' | 'top' | 'left' | 'right' | 'inside'; // circle/photoRect 标签位置（默认 bottom）
  labelBgColor?: string;         // 标签背景色（支持 transparent）
  labelBorderColor?: string;     // 标签边框色
  labelRadius?: number;          // 标签圆角 px
  labelFontSize?: number;        // 标签字号 px
  labelFontColor?: string;       // 标签文字颜色
  labelWidth?: number;           // 标签宽度 px（设置后支持换行）
  tagPosition?: 'above' | 'below'; // 卡片标签相对描述的位置（默认 below）
  tagBgColor?: string;           // 标签背景色覆盖
  tagTextColor?: string;         // 标签文字颜色覆盖
  tagFontSize?: number;          // 标签字号 px
  fields?: RelationNodeFieldRow[]; // 附加信息行（卡片/面板底部逐行展示）
  childrenPlacement?: 'row' | 'column' | ''; // 子级排布偏好（供支持混合方向的布局使用）
  side?: 'left' | 'right' | 'auto'; // 思维导图一级分支左右侧覆盖
  data?: Record<string, unknown>; // 扩展数据（纯JSON）
}

/** 关系图连线（关系图类组件共用） */
export interface RelationGraphLine {
  id: string;                    // 连线标识（line_UUID）
  from: string;                  // 起始节点ID
  to: string;                    // 目标节点ID
  text: string;                  // 连线标签
  color: string;                 // 连线颜色覆盖（空字符串沿用全局）
  fontColor: string;             // 标签颜色覆盖（空字符串沿用全局）
  width?: number;                // 连线宽度覆盖（px）
  dashed?: boolean;              // 是否虚线
  startArrow?: boolean;          // 起始箭头
  endArrow?: boolean;            // 结束箭头
  shape?: RelationLineShape;     // 连线形状覆盖
  kind?: RelationLineKind;       // 连线业务类型
  labelOffsetX?: number;         // 标签水平偏移 px（自定义布局画布生效）
  labelOffsetY?: number;         // 标签垂直偏移 px（自定义布局画布生效）
  labelBgColor?: string;         // 标签背景色覆盖
  labelRotate?: boolean;         // 标签是否沿连线角度旋转
  data?: Record<string, unknown>; // 扩展数据（纯JSON）
}

/** 关系图分组 */
export interface RelationGraphGroup {
  id: string;                    // 分组标识（group_UUID）
  title: string;                 // 分组标题
  rootNodeId: string;            // 分组一级子树根节点ID
  color: string;                 // 分组主题色
}

/** 关系图类组件公共样式配置 */
export interface RelationGraphBaseProps extends BaseComponentProps {
  defaultNodeShape?: RelationNodeShape; // 默认节点形态（auto 表示按组件内置形态）
  lineStartArrow?: boolean;             // 连线默认起始箭头
  lineEndArrow?: boolean;               // 连线默认结束箭头
  lineDashed?: boolean;                 // 连线默认虚线
  layoutMode?: 'auto' | 'fixed';        // 布局方式（auto 自动布局 / fixed 按节点坐标固定布局）
  fitToBox?: boolean;                   // 是否自动缩放适配组件宽高
  showControls?: boolean;               // 缩放控件显示：编辑态默认显示；只读态默认隐藏（显式 true 才显示）
  maxFitScale?: number;                 // 自适应缩放上限倍数（默认 1 只缩不放；调大可放大提高小屏可读性）
  clickZoom?: boolean;                  // 只读态提供「查看大图」弹窗按钮（默认 true）
}

/** 人物关系图组件 */
export interface PersonRelationGraphProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  lineShape: RelationLineShape;                     // 连线形状
  junctionPoint: 'boundary' | 'ltrb' | 'lr' | 'tb'; // 曲线连接点
  labelOnPath: boolean;                             // 标签是否沿路径显示
  multiLineDistance: number;                        // 重复连线间距
  lineColor: string;                                // 连线颜色
  lineFontColor: string;                            // 连线标签颜色
  lineWidth: number;                                // 连线粗细
}

/** 人物多重关系组件 */
export interface PersonMultiRelationProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  lineShape: RelationLineShape;
  labelOnPath: boolean;
  multiLineDistance: number;
  horizontalGap: number;                            // 水平节点间距
  verticalGap: number;                              // 垂直节点间距
  lineColor: string;
  lineFontColor: string;
  lineWidth: number;
}

/** 企业组织关系组件 */
export interface OrgRelationGraphProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  expandLevel: number;                              // 展开层级（1-4）
  showMiniView: boolean;                            // 是否显示缩略图
  lineShape: RelationLineShape;                     // 连线形状
  lineColor: string;
  lineWidth: number;
  levelColors: string[];                            // 各层级配色
  cardWidth: number;                                // 卡片宽度
  horizontalGap: number;                            // 水平节点间距
  verticalGap: number;                              // 垂直节点间距
  direction?: 'vertical' | 'horizontal';           // 树方向（默认 vertical 从上到下；horizontal 从左到右）
}

/** 水平层次关系组件 */
export interface HorizontalHierarchyProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  lineOffset: number;                               // 连线起始偏移
  lineColor: string;
  lineWidth: number;
  lineRadius: number;                               // 连线圆角
  horizontalGap: number;                            // 水平节点间距
  verticalGap: number;                              // 垂直节点间距
  nodeWidth: number;                                // 节点宽度
  nodeHeight: number;                               // 节点高度
  showFolderIcon: boolean;                          // 是否显示文件夹图标
}

/** 树形关系组件 */
export interface TreeRelationProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];
  groupGap: number;                                 // 分组间距
  horizontalGap: number;                            // 组内水平间距
  verticalGap: number;                              // 组内垂直间距
  nodeWidth: number;                                // 节点宽度
  nodeHeight: number;                               // 节点高度
  lineColor: string;
  lineWidth: number;
  lineRadius: number;
}

/** 手绘边框样式 */
export type HandDrawnBorderStyle = 'rough' | 'pencil' | 'thick';

/** 手绘背景纹理 */
export type HandDrawnTexture = 'paper' | 'diagonal' | 'grid' | 'dots';

/** 手绘风格关系图组件 */
export interface HandDrawnRelationGraphProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  enableHandDrawn: boolean;                         // 是否启用手绘风格
  borderStyle: HandDrawnBorderStyle;                // 手绘边框样式
  texture: HandDrawnTexture;                        // 节点背景纹理
  labelOnPath: boolean;                             // 标签是否沿路径显示
  lineColor: string;                                // 连线颜色
  lineFontColor: string;                            // 连线标签颜色
  lineWidth: number;                                // 连线粗细
  nodeWidth: number;                                // 默认节点宽度
  nodeHeight: number;                               // 默认节点高度
  levelGap: number;                                 // 层级间距
}

/** 家族谱系图组件（代际垂直分层、配偶并排、子女汇流总线） */
export interface FamilyTreeProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  nodeWidth: number;                                // 默认节点宽度
  nodeHeight: number;                               // 默认节点高度
  horizontalGap: number;                            // 同辈单元间距
  verticalGap: number;                              // 代际间距
  spouseGap: number;                                // 配偶并排间距
  lineColor: string;                                // 连线颜色
  lineWidth: number;                                // 连线粗细
  showLineLabels: boolean;                          // 是否显示亲子关系标签
  spouseBusOrigin?: 'marriageLine' | 'bottomCenter'; // 亲子总线起点（婚姻线中点 / 父母盒子底边中点）
  spouseJunctionSymbol?: 'none' | 'cross' | 'circle'; // 父母汇流起点符号（十字 / 圆点 / 无）
}

/** 人物分组档案图组件（主人物档案卡 + 分组档案卡列表） */
export interface ProfileGroupGraphProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  groups: RelationGraphGroup[];                     // 分类分组（如家人/搭档/元老）
  nodeWidth: number;                                // 默认档案卡宽度
  nodeHeight: number;                               // 默认档案卡高度
  groupGap: number;                                 // 分组间距
  verticalGap: number;                              // 分组内卡片间距
  lineColor: string;                                // 连线颜色
  lineWidth: number;                                // 连线粗细
  columnsPerRow?: number;                           // 每行最多分组面板数（0/缺省表示单行不换行）
  memberColumns?: number;                           // 分组面板内每行卡片列数（默认 1）
  headerStyle?: 'bar' | 'ribbon';                   // 分组标题样式（实色横条 / 丝带标签）
}

/** 思维导图/知识卡片组件 */
export interface MindMapProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;                                   // 根节点ID（空时自动取无父节点）
  direction: 'both' | 'right' | 'left';             // 分支方向
  nodeWidth: number;                                // 默认节点宽度
  nodeHeight: number;                               // 默认节点高度
  levelGap: number;                                 // 层级间距
  branchGap: number;                                // 分支垂直间距
  lineColor: string;                                // 连线颜色
  lineWidth: number;                                // 连线粗细
  showSectionFrame: boolean;                        // 是否显示分组虚线框
  branchLineStyle?: 'curve' | 'bracket' | 'straight'; // 分支连线样式（贝塞尔曲线 / 直角括号折线 / 直线）
}

/** 事件观点关系图组件（中心事件卡片 + 周边观点卡片 + 带标签箭头） */
export interface EventOpinionGraphProps extends RelationGraphBaseProps {
  nodes: RelationGraphNode[];
  lines: RelationGraphLine[];
  rootId: string;                                   // 中心事件节点ID（空时取第一个节点）
  nodeWidth: number;                                // 周边观点卡片默认宽度
  nodeHeight: number;                               // 周边观点卡片默认高度
  centerWidth: number;                              // 中心事件卡片默认宽度
  centerHeight: number;                             // 中心事件卡片默认高度
  radiusGap: number;                                // 中心卡片与左右列的水平间距
  lineColor: string;                                // 连线默认颜色
  lineFontColor: string;                            // 连线标签默认颜色
  lineWidth: number;                                // 连线默认粗细
}

/** 地图底图来源 */
export type MapSourceType = 'builtin-china' | 'custom';

/** 地图区域锚点（坐标相对底图左上角，单位 px） */
export interface MapRegionAnchor {
  id: string;                    // anchor_UUID
  name: string;                  // 区域名称
  x: number;
  y: number;
  color: string;                 // 锚点颜色（空字符串沿用组件级默认）
  showLabel: boolean;            // 是否显示名称标签
  size?: number;                 // 锚点直径 px（缺省沿用组件级默认）
}

/** 卡片图片 */
export interface MapCardImage {
  url: string;                   // 图片地址（DataURL / URL / 内置素材）
  width: number;                 // 宽度 px
  height: number;                // 高度 px
  borderRadius: number;          // 圆角 px
  position: 'top' | 'left' | 'right'; // 图片相对文本的位置
  fit: 'cover' | 'contain';      // 填充方式
}

/** 卡片文本段 */
export interface MapCardTextBlock {
  id: string;                    // text_UUID
  text: string;
  fontFamily: string;
  fontSize: number;              // px
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
  lineHeight: number;            // 行高倍数
}

/** 图文卡片（坐标为画布坐标，原点 = 底图左上角，可为负或超出底图范围） */
export interface MapInfoCard {
  id: string;                    // card_UUID
  x: number;
  y: number;
  width: number;                 // 卡片宽度 px
  image: MapCardImage | null;
  blocks: MapCardTextBlock[];
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
}

/** 地图连线（锚点 → 卡片） */
export interface MapConnectionLine {
  id: string;                    // line_UUID
  anchorId: string;              // 起点锚点 ID
  cardId: string;                // 终点卡片 ID
  label: string;                 // 连线标签（可空）
  color: string;                 // 空字符串沿用组件级默认
  width?: number;                // 覆盖粗细
  dashed?: boolean;              // 覆盖虚线
  shape?: RelationLineShape;     // 覆盖形状
  startArrow?: boolean;          // 覆盖起始箭头
  endArrow?: boolean;            // 覆盖结束箭头
}

/** 地图组件属性 */
export interface MapRelationGraphProps extends RelationGraphBaseProps {
  mapSource: MapSourceType;      // 底图来源
  mapImage: string;              // 自定义底图地址（builtin 时为空字符串）
  mapWidth: number;              // 底图宽度 px（画布坐标系）
  mapHeight: number;             // 底图高度 px
  anchors: MapRegionAnchor[];
  cards: MapInfoCard[];
  lines: MapConnectionLine[];
  lineShape: RelationLineShape;  // 连线默认形状
  lineColor: string;             // 连线默认颜色
  lineWidth: number;             // 连线默认粗细
  lineLabelColor: string;        // 连线标签颜色
  anchorSize: number;            // 锚点默认直径 px
  anchorColor: string;           // 锚点默认颜色
  showAnchorLabel: boolean;      // 锚点默认是否显示名称标签
}

/** 关系图类组件的属性联合类型 */
export type RelationGraphComponentProps =
  | PersonRelationGraphProps
  | PersonMultiRelationProps
  | OrgRelationGraphProps
  | HorizontalHierarchyProps
  | TreeRelationProps
  | HandDrawnRelationGraphProps
  | FamilyTreeProps
  | ProfileGroupGraphProps
  | MindMapProps
  | EventOpinionGraphProps
  | MapRelationGraphProps;

/** 企业组织关系默认层级配色 */
export const DEFAULT_ORG_LEVEL_COLORS = ['#2f6bff', '#13c2c2', '#52c41a', '#fa8c16'];

/** 关系图类组件类型列表 */
export const RELATION_GRAPH_TYPES: ComponentType[] = [
  ComponentType.PersonRelationGraph,
  ComponentType.PersonMultiRelation,
  ComponentType.OrgRelationGraph,
  ComponentType.HorizontalHierarchy,
  ComponentType.TreeRelation,
  ComponentType.HandDrawnRelationGraph,
  ComponentType.FamilyTree,
  ComponentType.ProfileGroupGraph,
  ComponentType.MindMap,
  ComponentType.EventOpinionGraph,
  ComponentType.MapRelationGraph,
];

/** 组件属性联合类型 */
export type ComponentProps =
  | ContainerProps
  | TextProps
  | ImageProps
  | VideoProps
  | TimelineProps
  | ConnectionLineProps
  | QRCodeProps
  | IconAggregationProps
  | RichTextProps
  | TableProps
  | EventStreamProps
  | ComparisonBoardProps
  | SocialPostCardProps
  | ChatDialogProps
  | PersonRelationGraphProps
  | PersonMultiRelationProps
  | OrgRelationGraphProps
  | HorizontalHierarchyProps
  | TreeRelationProps
  | HandDrawnRelationGraphProps
  | FamilyTreeProps
  | ProfileGroupGraphProps
  | MindMapProps
  | EventOpinionGraphProps
  | MapRelationGraphProps
  | ProfileCardProps
  | SectionHeadingProps
  | TocProps
  | SourceListProps
  | StatGridProps
  | QuoteCardProps
  | ChartProps
  | QuadrantBubbleChartProps
  | GanttChartProps
  | SankeyChartProps
  | CodeBlockProps
  | CalloutProps
  | AccordionProps
  | ImageGalleryProps
  | AudioProps
  | CoverProps
  | NoteListProps;

/** 当前文章数据结构版本 */
export const CURRENT_ARTICLE_SCHEMA_VERSION = 2;

/** 纸张预设 key 常量对象（与 PagePaperPreset 类型同名） */
export const PagePaperPreset = {
  A4: 'a4',
  Letter: 'letter',
  Slide16x9: 'slide16x9',
  Slide4x3: 'slide4x3',
  Mobile: 'mobile',
  Custom: 'custom',
} as const;

export type PagePaperPreset = (typeof PagePaperPreset)[keyof typeof PagePaperPreset];

/** PagePaperPreset 常量别名（兼容不同命名引用习惯） */
export const PagePaperPresetKey = PagePaperPreset;
export const PagePaperPresetOption = PagePaperPreset;

/** 页面方向：纵向 / 横向 */
export type PageOrientation = 'portrait' | 'landscape';

/** 文章审核发布状态常量对象 */
export const ArticleStatus = {
  Draft: 'draft',
  PendingReview: 'pending_review',
  Published: 'published',
} as const;

export type ArticleStatus = (typeof ArticleStatus)[keyof typeof ArticleStatus];

/** 单个页面结构（pages 为 canonical v2 唯一组件数据源） */
export interface ArticlePage {
  id: string;                    // 页唯一 ID（page_UUID）
  title: string;                 // 页标题（留空时目录可回退章节标题）
  paperPreset: PagePaperPreset;  // 纸张预设
  orientation: PageOrientation;  // 页面方向（A4/Letter 支持横向交换宽高）
  containerConfig: ContainerProps; // 页根容器配置（同步为顶层根容器深拷贝）
  components: ComponentProps[];  // 本页组件列表（含根容器与嵌套后代，扁平存放）
}

/** 文档级页眉页脚与页码显示配置 */
export interface ArticlePageChrome {
  showHeader: boolean;
  headerText: string;            // 页眉文字（留空使用文档标题）
  showFooter: boolean;
  showPageNumber: boolean;
}

/** 默认页眉页脚配置 */
export const DEFAULT_ARTICLE_PAGE_CHROME: ArticlePageChrome = {
  showHeader: false,
  headerText: '',
  showFooter: true,
  showPageNumber: true,
};

/** 文章数据结构（v2 以 pages 为唯一数据源） */
export interface Article {
  id: string;                    // 文章唯一ID
  title: string;                 // 文章标题
  creator: string;               // 创建者
  createdAt: string;             // 创建时间 ISO字符串
  updatedAt: string;             // 更新时间 ISO字符串
  schemaVersion: number;         // 数据结构版本（当前为 2）
  pages: ArticlePage[];          // 正文页面列表（canonical 正文组件数据源）
  cover?: ArticlePage;           // 文档封面图独立编辑区（与正文 pages 并列，默认 320×540 竖屏）
  status: ArticleStatus;         // 本地审核发布状态（缺省迁移为 draft）
  reviewComment: string;         // 审核意见（驳回原因等，默认 ''）
  submittedAt?: string;          // 提交送审时间 ISO 字符串
  reviewedAt?: string;           // 审核时间 ISO 字符串
  publishedAt?: string;          // 发布时间 ISO 字符串
  origin?: 'manual' | 'ai';      // 文档来源（手动创建 / AI 生成）
  pageChrome?: ArticlePageChrome; // 文档级页眉页脚配置
  containerConfig?: ContainerProps; // 仅旧数据/导入兼容输入，canonical v2 不再写入
  components?: ComponentProps[];    // 仅旧数据/导入兼容输入，canonical v2 不再写入
}

/** 文章列表项（列表页展示用，不含组件详情） */
export interface ArticleListItem {
  id: string;
  title: string;
  creator: string;
  createdAt: string;
  updatedAt: string;
  status: ArticleStatus;
  pageCount: number;
  source?: 'manual' | 'ai';
  reviewComment?: string;
}

/** 基础属性默认值 */
const DEFAULT_BORDER_COLOR = '#DCDFE6';
const DEFAULT_BORDER_STYLE = 'solid';

/** 生成基础属性默认值 */
function createBaseProps(
  id: string,
  type: ComponentType,
  name: string,
  width: number,
  height: number,
): BaseComponentProps {
  return {
    id,
    type,
    name,
    x: 0,
    y: 0,
    width,
    height,
    zIndex: 1,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    borderColor: DEFAULT_BORDER_COLOR,
    borderWidth: 0,
    borderStyle: DEFAULT_BORDER_STYLE,
    backgroundColor: 'transparent',
    content: '',
  };
}

/** 页面容器组件默认属性（height 为 0 表示不设置高度，使用最小高度并支持自动扩展） */
export function createDefaultContainerProps(id: string): ContainerProps {
  return {
    ...createBaseProps(id, ComponentType.Container, '页面容器', 800, 0),
    zIndex: 1,
    backgroundColor: '#FFFFFF',
    terminal: 'pc',
    pcRatio: '16:9',
    minWidth: 800,
    minHeight: 600,
    autoHeight: 0,
    backgroundImage: '',
    backgroundImageMode: 'normal',
    layoutMode: 'flow',
    flowDirection: 'vertical',
    flowGap: 24,
    flowStackOnNarrow: true,
  };
}

/** 文本组件默认属性 */
export function createDefaultTextProps(id: string): TextProps {
  return {
    ...createBaseProps(id, ComponentType.Text, '文本', 600, 0),
    fontFamily: 'Microsoft YaHei',
    fontSize: 16,
    color: '#333333',
    backgroundColor: 'transparent',
    bold: false,
    lineHeight: 1.5,
    textAlign: 'left',
  };
}

/** 图片组件默认属性 */
export function createDefaultImageProps(id: string): ImageProps {
  return {
    ...createBaseProps(id, ComponentType.Image, '图片', 400, 300),
    src: '',
    borderRadius: 0,
    objectFit: 'contain',
    caption: '',
    credit: '',
    sourceUrl: '',
    captionAlign: 'center',
  };
}

/** 视频组件默认属性 */
export function createDefaultVideoProps(id: string): VideoProps {
  return {
    ...createBaseProps(id, ComponentType.Video, '视频', 640, 360),
    videoUrl: '',
    coverImage: '',
    autoplay: false,
    controls: true,
  };
}

/** 时间线组件默认属性 */
export function createDefaultTimelineProps(id: string): TimelineProps {
  return {
    ...createBaseProps(id, ComponentType.Timeline, '时间线', 800, 0),
    nodes: [],
    tracks: [],
    nodeShape: 'circle',
    nodeColor: '#409EFF',
    nodeSize: 20,
    nodeGap: 60,
    lineColor: '#DCDFE6',
    lineWidth: 2,
    sortOrder: 'asc',
    orientation: 'vertical',
    alternate: false,
    cardMode: 'plain',
    cardBackgroundColor: '#ffffff',
    cardBorderColor: '#e4e7ed',
    cardBorderRadius: 8,
    cardPadding: 12,
    autoHeight: 0,
    timePosition: 'axis-below',
    cardBorderWidth: 1,
    cardVariant: 'card',
    lineStyle: 'solid',
    continuousLine: false,
    showConnectorTick: false,
    connectorTickLength: 12,
    headerTitle: '',
    headerSubtitle: '',
    showSortToggle: false,
    showStatusLabel: true,
    expandable: true,
  };
}

/** 连接线组件默认属性 */
export function createDefaultConnectionLineProps(id: string): ConnectionLineProps {
  return {
    ...createBaseProps(id, ComponentType.ConnectionLine, '连接线', 24, 120),
    color: '#409EFF',
    width: 24,
    lineWidth: 2,
    lineShape: 'straight',
    lineDashed: false,
    label: '',
    labelColor: '#606266',
    labelBgColor: 'rgba(255,255,255,0.92)',
    labelRotate: false,
    startArrow: false,
    endArrow: true,
    arrowStyle: 'triangle',
    direction: 'vertical',
  };
}

/** 二维码组件默认属性 */
export function createDefaultQRCodeProps(id: string): QRCodeProps {
  return {
    ...createBaseProps(id, ComponentType.QRCode, '二维码', 128, 128),
    url: '',
    size: 128,
    color: '#000000',
    bgColor: '#FFFFFF',
    borderRadius: 0,
    caption: '',
    logo: '',
    downloadable: false,
  };
}

/** 图标聚合组件默认属性 */
export function createDefaultIconAggregationProps(id: string): IconAggregationProps {
  return {
    ...createBaseProps(id, ComponentType.IconAggregation, '图标聚合', 200, 48),
    icons: [],
    overlapRatio: 0.5,
    iconSize: 48,
    shape: 'circle',
    showLabel: false,
    labelPosition: 'bottom',
  };
}

/** 富文本组件默认属性 */
export function createDefaultRichTextProps(id: string): RichTextProps {
  return {
    ...createBaseProps(id, ComponentType.RichText, '富文本', 720, 0),
    content: '',
    embeds: [],
    autoHeight: 0,
  };
}

/** 人物关系图组件默认属性 */
export function createDefaultPersonRelationGraphProps(id: string): PersonRelationGraphProps {
  const sample = createPersonRelationGraphSample();
  return {
    ...createBaseProps(id, ComponentType.PersonRelationGraph, '人物关系图', 720, 520),
    nodes: sample.nodes,
    lines: sample.lines,
    lineShape: 'curve',
    junctionPoint: 'boundary',
    labelOnPath: false,
    multiLineDistance: 36,
    lineColor: '#9aa7c7',
    lineFontColor: '#606266',
    lineWidth: 2,
    defaultNodeShape: 'circle',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 人物多重关系组件默认属性 */
export function createDefaultPersonMultiRelationProps(id: string): PersonMultiRelationProps {
  const sample = createPersonMultiRelationSample();
  return {
    ...createBaseProps(id, ComponentType.PersonMultiRelation, '人物多重关系', 720, 520),
    nodes: sample.nodes,
    lines: sample.lines,
    lineShape: 'straight',
    labelOnPath: false,
    multiLineDistance: 50,
    horizontalGap: 200,
    verticalGap: 200,
    lineColor: '#8fa3d6',
    lineFontColor: '#606266',
    lineWidth: 2,
    defaultNodeShape: 'circle',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 企业组织关系组件默认属性 */
export function createDefaultOrgRelationGraphProps(id: string): OrgRelationGraphProps {
  const sample = createOrgRelationGraphSample();
  return {
    ...createBaseProps(id, ComponentType.OrgRelationGraph, '企业组织关系', 900, 600),
    nodes: sample.nodes,
    lines: sample.lines,
    expandLevel: 3,
    showMiniView: false,
    lineShape: 'curve',
    lineColor: '#b6c2dc',
    lineWidth: 2,
    levelColors: [...DEFAULT_ORG_LEVEL_COLORS],
    cardWidth: 180,
    horizontalGap: 120,
    verticalGap: 60,
    defaultNodeShape: 'card',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 水平层次关系组件默认属性 */
export function createDefaultHorizontalHierarchyProps(id: string): HorizontalHierarchyProps {
  const sample = createHorizontalHierarchySample();
  return {
    ...createBaseProps(id, ComponentType.HorizontalHierarchy, '水平层次关系', 760, 480),
    nodes: sample.nodes,
    lines: sample.lines,
    lineOffset: -50,
    lineColor: '#9aa7c7',
    lineWidth: 2,
    lineRadius: 12,
    horizontalGap: 70,
    verticalGap: 18,
    nodeWidth: 200,
    nodeHeight: 36,
    showFolderIcon: true,
    defaultNodeShape: 'auto',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 树形关系组件默认属性 */
export function createDefaultTreeRelationProps(id: string): TreeRelationProps {
  const sample = createTreeRelationSample();
  return {
    ...createBaseProps(id, ComponentType.TreeRelation, '树形关系', 900, 520),
    nodes: sample.nodes,
    lines: sample.lines,
    groups: sample.groups,
    groupGap: 60,
    horizontalGap: 40,
    verticalGap: 14,
    nodeWidth: 150,
    nodeHeight: 40,
    lineColor: '#9aa7c7',
    lineWidth: 2,
    lineRadius: 12,
    defaultNodeShape: 'auto',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 手绘风格关系图组件默认属性 */
export function createDefaultHandDrawnRelationGraphProps(id: string): HandDrawnRelationGraphProps {
  const sample = createHandDrawnRelationGraphSample();
  return {
    ...createBaseProps(id, ComponentType.HandDrawnRelationGraph, '手绘风格关系图', 820, 540),
    nodes: sample.nodes,
    lines: sample.lines,
    enableHandDrawn: true,
    borderStyle: 'rough',
    texture: 'paper',
    labelOnPath: false,
    lineColor: '#6b5b4b',
    lineFontColor: '#5b4f43',
    lineWidth: 2,
    nodeWidth: 160,
    nodeHeight: 92,
    levelGap: 190,
    defaultNodeShape: 'auto',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'auto',
    fitToBox: true,
  };
}

/** 家族谱系图组件默认属性 */
export function createDefaultFamilyTreeProps(id: string): FamilyTreeProps {
  const sample = createFamilyTreeSample();
  return {
    ...createBaseProps(id, ComponentType.FamilyTree, '家族谱系图', 900, 560),
    nodes: sample.nodes,
    lines: sample.lines,
    nodeWidth: 150,
    nodeHeight: 96,
    horizontalGap: 36,
    verticalGap: 72,
    spouseGap: 28,
    lineColor: '#6b8cce',
    lineWidth: 2,
    showLineLabels: true,
    defaultNodeShape: 'card',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'fixed',
    fitToBox: true,
  };
}

/** 人物分组档案图组件默认属性 */
export function createDefaultProfileGroupGraphProps(id: string): ProfileGroupGraphProps {
  const sample = createProfileGroupGraphSample();
  return {
    ...createBaseProps(id, ComponentType.ProfileGroupGraph, '人物分组档案图', 960, 560),
    nodes: sample.nodes,
    lines: sample.lines,
    groups: sample.groups,
    nodeWidth: 200,
    nodeHeight: 150,
    groupGap: 40,
    verticalGap: 16,
    lineColor: '#c0392b',
    lineWidth: 2,
    defaultNodeShape: 'card',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'fixed',
    fitToBox: true,
  };
}

/** 思维导图组件默认属性 */
export function createDefaultMindMapProps(id: string): MindMapProps {
  const sample = createMindMapSample();
  return {
    ...createBaseProps(id, ComponentType.MindMap, '思维导图', 900, 520),
    nodes: sample.nodes,
    lines: sample.lines,
    rootId: sample.rootId,
    direction: 'both',
    nodeWidth: 170,
    nodeHeight: 56,
    levelGap: 64,
    branchGap: 14,
    lineColor: '#c79a4b',
    lineWidth: 2,
    showSectionFrame: true,
    defaultNodeShape: 'auto',
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'fixed',
    fitToBox: true,
  };
}

/** 创建默认表格单元格 */
function createDefaultTableCell(): TableCell {
  return {
    id: `cell_${uuidv4()}`,
    title: '',
    subtitle: '',
    iconUrl: '',
    titleColor: '',
    subtitleColor: '',
  };
}

/** 表格组件默认属性 */
export function createDefaultTableProps(id: string): TableProps {
  const columnDefs = [
    { title: '指标', width: 2, align: 'left' as const, type: 'text' as const },
    { title: '数值', width: 1, align: 'right' as const, type: 'number' as const },
    { title: '说明', width: 2, align: 'left' as const, type: 'text' as const },
  ];
  const columns: TableColumn[] = columnDefs.map((col) => ({
    id: `column_${uuidv4()}`,
    title: col.title,
    width: col.width,
    align: col.align,
    type: col.type,
    decimals: col.type === 'number' ? 0 : null,
    thousandSeparator: col.type === 'number',
  }));
  const sampleRows = [
    ['营业收入', '1285000', '示例数据：金额列支持千分位与小数位'],
    ['同比增长', '0.325', '可设置小数位 1 并在数值列以比例展示'],
  ];
  const rows: TableRow[] = sampleRows.map((vals) => ({
    id: `row_${uuidv4()}`,
    cells: vals.map((val, idx) => ({
      ...createDefaultTableCell(),
      title: val,
      note: idx === 0 && val === '1285000' ? '示例备注' : '',
      source: idx === 0 && val === '1285000' ? '示例来源' : '',
    })),
  }));
  return {
    ...createBaseProps(id, ComponentType.Table, '表格', 640, 0),
    columns,
    rows,
    headerHeight: 48,
    bodyRowHeight: DEFAULT_TABLE_BODY_ROW_HEIGHT,
    headerBgColor: '#F5F7FA',
    headerTextColor: '#303133',
    textColor: '#606266',
    subtitleColor: '#909399',
    zebra: true,
    density: 'normal',
    maxBodyHeight: 0,
    stickyHeader: false,
    showCellNote: true,
    showCellSource: true,
    autoHeight: 0,
  };
}

/** 事件流组件默认属性 */
export function createDefaultEventStreamProps(id: string): EventStreamProps {
  const categoryNames = ['佩洛西', '中方', '美方', '各方表态'];
  const categories: EventStreamCategory[] = categoryNames.map((name) => ({
    id: `category_${uuidv4()}`,
    name,
  }));
  const [pelosi, china, us, reactions] = categories;
  const items: EventStreamItem[] = [
    {
      id: `item_${uuidv4()}`,
      time: '11分钟前',
      title: '又有美国议员乘美军机窜访中国台湾',
      description: '',
      detail: '示例详情：点击「展开详情」查看背景说明、核查要点或补充时间线。',
      categoryId: pelosi.id,
      badge: '新',
      badgeColor: '#e8475b',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '今天 08:02',
      title: '台军方：13日29架次解放军军机巡台',
      description: '',
      categoryId: china.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '昨天 07:36',
      title: '台防务部门：12日24架次解放军军机、6艘次军舰巡台',
      description: '',
      categoryId: china.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '8月12日 15:53',
      title: '佩洛西将台湾称为“国家” 外交部：严重政治挑衅',
      description: '',
      categoryId: pelosi.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '8月12日 15:49',
      title: '外交部：佩洛西窜台是挑战一个中国原则的政治作秀',
      description: '',
      categoryId: reactions.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '8月12日 15:31',
      title: '台军：解放军21架次军机现身台海周边',
      description: '',
      categoryId: us.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '台海网',
      sourceAvatar: '',
      sourceUrl: 'https://example.com',
      sourceText: '【#台军方称今天解放军21架次军机6艘次军舰在台海周边活动#】据台军方最新发布的统计，截至今天（11日）下午5时，共侦获解放军军机21架次、军舰6艘次，持续在台海周边活动。',
    },
    {
      id: `item_${uuidv4()}`,
      time: '8月12日 15:22',
      title: '台军将进行4天“无限高”导弹试射',
      description: '',
      categoryId: us.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
    {
      id: `item_${uuidv4()}`,
      time: '8月12日 10:15',
      title: '王毅再谈佩洛西窜台：与14亿多中国人民为敌，不会有好下场',
      description: '',
      categoryId: reactions.id,
      badge: '',
      badgeColor: '',
      imageUrl: '',
      sourceName: '',
      sourceAvatar: '',
      sourceText: '',
    },
  ];
  return {
    ...createBaseProps(id, ComponentType.EventStream, '事件流', 720, 0),
    items,
    categories,
    activeCategoryId: '',
    sortOrder: 'desc',
    showCategories: true,
    showTimelineLine: true,
    showSortHint: true,
    nodeColor: '#5b7bd5',
    lineColor: '#d9e1f2',
    timeColor: '#909399',
    titleColor: '#303133',
    descriptionColor: '#606266',
    cardBackgroundColor: '#f5f6f8',
    autoHeight: 0,
    expandable: true,
    syncCategoryQuery: true,
  };
}

/** 对照板组件默认属性 */
export function createDefaultComparisonBoardProps(id: string): ComparisonBoardProps {
  const colLeftId = `col_${uuidv4()}`;
  const colRightId = `col_${uuidv4()}`;
  const columns: ComparisonColumn[] = [
    {
      id: colLeftId,
      title: '昆明事件',
      date: '2014年3月1日',
      width: 1,
      color: '#1f1f1f',
      bgColor: '#f6f7f9',
      textColor: '#1f2937',
    },
    {
      id: colRightId,
      title: '伦敦事件',
      date: '2017年3月22日',
      width: 1,
      color: '#009a6f',
      bgColor: '#f2faf7',
      textColor: '#1f2937',
    },
  ];
  const buildRow = (
    leftTitle: string,
    leftSubtitle: string,
    leftLogos: string[],
    rightTitle: string,
    rightSubtitle: string,
    rightLogos: string[],
    highlightColumnId = '',
  ): ComparisonRow => ({
    id: `row_${uuidv4()}`,
    cells: {
      [colLeftId]: { title: leftTitle, subtitle: leftSubtitle, logos: leftLogos },
      [colRightId]: { title: rightTitle, subtitle: rightSubtitle, logos: rightLogos },
    },
    source: '',
    highlightColumnId,
  });
  const sections: ComparisonSection[] = [
    {
      id: `section_${uuidv4()}`,
      title: '定性用词',
      rows: [
        buildRow('持刀袭击', 'Knife attack', ['CNN', 'AP'], '恐怖袭击', 'Terror attack', ['BBC', 'Reuters'], colRightId),
        buildRow('暴力', 'Violence', ['The Guardian', 'Al Jazeera'], '恐怖主义', 'Terrorism', ['The Guardian', 'Al Jazeera']),
        buildRow('持刀砍杀', 'Knife-wielding', ['CCTV'], '恐怖袭击', 'Terrorist attack', ['CNN']),
        buildRow('维汉冲突', 'Uighur-Han conflicts', ['CNN'], '恐怖袭击', 'Terrorist attack', ['CNN']),
      ],
    },
    {
      id: `section_${uuidv4()}`,
      title: '描述用词',
      rows: [
        buildRow('事件', 'Incident', ['AP'], '长久以来担心的袭击', 'Long-feared attack', ['The New York Times']),
        buildRow('持刀砍杀', 'Knife-wielding', ['CCTV'], '真正地残暴、野蛮', 'Truly barbaric', ['USA Today']),
        buildRow('刺伤大众', 'Mass stabbing', ['CNN'], '残暴行为', 'Brutality', ['CNN']),
        buildRow('简陋的武器', 'Rudimentary in weaponry', ['Fox News'], '凶残谋杀', 'Brutally murdered', ['Sky News']),
      ],
    },
  ];
  return {
    ...createBaseProps(id, ComponentType.ComparisonBoard, '对照板', 760, 0),
    title: '外媒对中外两起恐怖事件的新闻用词对比',
    subtitle: '同一类事件，不同视角：从措辞差异看媒体叙事',
    columns,
    accentColor: '',
    mobileLayout: 'stack',
    sections,
    footerName: '资料来源：BBC、CNN、卫报等公开报道',
    footerNote: '示例内容仅用于演示对照排版效果',
    autoHeight: 0,
  };
}

/** 社媒帖子卡片组件默认属性 */
export function createDefaultSocialPostCardProps(id: string): SocialPostCardProps {
  return {
    ...createBaseProps(id, ComponentType.SocialPostCard, '社媒帖子卡片', 420, 0),
    content:
      'It is my great honor to announce that Bill Barr, one of the most respected attorneys in the country, will be leaving the Department of Justice at the end of the year.',
    platformLabel: 'Twitter',
    theme: 'light',
    accentColor: '#1d9bf0',
    authorName: 'Donald J. Trump',
    authorHandle: '@realDonaldTrump',
    authorAvatar: '',
    verified: true,
    publishedAt: '12小时',
    sourceLabel: 'Twitter',
    images: [],
    videoCover: '',
    metrics: {
      reposts: 9800,
      comments: 6500,
      likes: 42500,
      views: 1280000,
    },
    showMetrics: true,
    variant: 'post',
    footerNote: '',
    autoHeight: 0,
  };
}

/** 聊天对话组件默认属性 */
export function createDefaultChatDialogProps(id: string): ChatDialogProps {
  return {
    ...createBaseProps(id, ComponentType.ChatDialog, '聊天对话', 640, 0),
    boxBorderRadius: 16,
    title: '产品讨论组',
    subtitle: '3 人在线 · 刚刚活跃',
    theme: 'wechat',
    showHeader: true,
    showAvatar: true,
    avatarWidth: 38,
    avatarHeight: 38,
    avatarRadius: 25,
    showSenderName: true,
    showTimestamp: true,
    showInputBar: false,
    inputPlaceholder: '输入消息…',
    accentColor: '',
    selfBubbleColor: '',
    otherBubbleColor: '',
    chatBackgroundColor: '',
    bubbleRadius: 12,
    bubbleMaxWidth: 72,
    fontSize: 14,
    messageGap: 16,
    footerNote: '',
    messages: [
      {
        id: `msg_${uuidv4()}`,
        role: 'system',
        type: 'text',
        senderName: '',
        avatar: '',
        content: '今天 10:24',
        time: '',
      },
      {
        id: `msg_${uuidv4()}`,
        role: 'assistant',
        type: 'text',
        senderName: '林晓 · 产品经理',
        avatar: '',
        badge: '',
        avatarColor: '#5b7cfa',
        content: '新版编排器今天可以评审了，我把大家最关心的「拖拽组件」和「自动分页」整理成了演示稿。',
        time: '10:24',
      },
      {
        id: `msg_${uuidv4()}`,
        role: 'user',
        type: 'text',
        senderName: '我',
        avatar: '',
        avatarColor: '#2f6bff',
        content: '太好了！基础组件拖进画布后可以直接调整样式吗？',
        time: '10:25',
      },
      {
        id: `msg_${uuidv4()}`,
        role: 'assistant',
        type: 'image',
        senderName: '林晓 · 产品经理',
        avatar: '',
        avatarColor: '#5b7cfa',
        content: '',
        imageUrl: '',
        imageCaption: '新版组件库与实时属性预览',
        time: '10:25',
      },
      {
        id: `msg_${uuidv4()}`,
        role: 'assistant',
        type: 'voice',
        senderName: '周远 · 设计师',
        avatar: '',
        avatarColor: '#0f9f8f',
        content: '我补充两点视觉细节，语音里有具体说明。',
        duration: 12,
        time: '10:26',
      },
      {
        id: `msg_${uuidv4()}`,
        role: 'user',
        type: 'file',
        senderName: '我',
        avatar: '',
        avatarColor: '#2f6bff',
        content: '',
        fileName: 'NextDoc_交互走查清单.pdf',
        fileSize: '2.4 MB',
        time: '10:27',
        replyTo: '周远 · 设计师：补充视觉细节',
        reaction: '👍 3',
      },
    ],
    autoHeight: 0,
  };
}

/** 事件观点关系图组件默认属性 */
export function createDefaultEventOpinionGraphProps(id: string): EventOpinionGraphProps {
  const sample = createEventOpinionGraphSample();
  return {
    ...createBaseProps(id, ComponentType.EventOpinionGraph, '事件观点关系图', 960, 640),
    nodes: sample.nodes,
    lines: sample.lines,
    rootId: sample.rootId,
    nodeWidth: 200,
    nodeHeight: 104,
    centerWidth: 320,
    centerHeight: 208,
    radiusGap: 88,
    lineColor: '#6f9bd1',
    lineFontColor: '#4c74a8',
    lineWidth: 2,
    defaultNodeShape: 'card',
    lineStartArrow: false,
    lineEndArrow: true,
    lineDashed: false,
    layoutMode: 'fixed',
    fitToBox: true,
  };
}

/** 地图组件默认属性 */
export function createDefaultMapRelationGraphProps(id: string): MapRelationGraphProps {
  const sample = createMapRelationGraphSample();
  return {
    ...createBaseProps(id, ComponentType.MapRelationGraph, '地图组件', 900, 680),
    mapSource: 'builtin-china',
    mapImage: '',
    mapWidth: BUILTIN_CHINA_MAP.width,
    mapHeight: BUILTIN_CHINA_MAP.height,
    anchors: sample.anchors,
    cards: sample.cards,
    lines: sample.lines,
    lineShape: 'straight',
    lineColor: '#303133',
    lineWidth: 2,
    lineLabelColor: '#606266',
    anchorSize: 12,
    anchorColor: '#d03050',
    showAnchorLabel: true,
    lineStartArrow: false,
    lineEndArrow: false,
    lineDashed: false,
    layoutMode: 'fixed',
    fitToBox: true,
  };
}

/** 通用主体档案卡默认属性 */
export function createDefaultProfileCardProps(id: string): ProfileCardProps {
  return {
    ...createBaseProps(id, ComponentType.ProfileCard, '主体档案卡', 620, 0),
    padding: { top: 20, right: 24, bottom: 20, left: 24 },
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    boxBorderRadius: 16,
    avatar: '',
    name: '主体名称',
    latinName: 'Subject Name',
    title: '身份 / 定位 / 核心标签',
    subtitle: '一句话简介：适用于人物档案、企业名片、产品摘要与项目档案。',
    fields: [
      { id: `field_${uuidv4()}`, label: '成立/出生', value: '2017 年 · 中国苏州' },
      { id: `field_${uuidv4()}`, label: '总部/所在地', value: '江苏省苏州市' },
      { id: `field_${uuidv4()}`, label: '核心领域', value: '智能清洁与机器人技术' },
      { id: `field_${uuidv4()}`, label: '代表产品', value: '高速数字马达、扫地机器人' },
    ],
    tags: ['示例标签', '公开资料整理'],
    accentColor: '',
    theme: 'light',
    layout: 'horizontal',
    sourceNote: '',
    fieldColumns: 'auto',
    autoHeight: 0,
  };
}

/** 章节标题默认属性 */
export function createDefaultSectionHeadingProps(id: string): SectionHeadingProps {
  return {
    ...createBaseProps(id, ComponentType.SectionHeading, '章节标题', 800, 0),
    index: '01',
    title: '新章节标题',
    englishLabel: 'SECTION 01',
    intro: '',
    level: 2,
    anchorId: `sec-${uuidv4().replace(/-/g, '').slice(0, 8)}`,
    divider: true,
    accentColor: '',
    autoHeight: 0,
  };
}

/** 目录组件默认属性 */
export function createDefaultTocProps(id: string): TocProps {
  return {
    ...createBaseProps(id, ComponentType.Toc, '目录', 800, 0),
    title: '本文目录',
    maxLevel: 3,
    showProgress: true,
    sticky: false,
    accentColor: '',
    autoHeight: 0,
  };
}

/** 信源/参考文献列表默认属性 */
export function createDefaultSourceListProps(id: string): SourceListProps {
  return {
    ...createBaseProps(id, ComponentType.SourceList, '信源列表', 800, 0),
    title: '参考来源',
    items: [
      {
        id: `source_${uuidv4()}`,
        title: '示例来源：行业研究报告摘要',
        publisher: '示例研究机构',
        date: '2026-01-15',
        url: 'https://example.com/report-1',
        type: 'media',
        verificationStatus: 'reported',
        note: '',
      },
      {
        id: `source_${uuidv4()}`,
        title: '示例来源：官方新闻稿与产品说明',
        publisher: '示例企业官网',
        date: '2026-03-20',
        url: 'https://example.com/press-2',
        type: 'official',
        verificationStatus: 'confirmed',
        note: '',
      },
      {
        id: `source_${uuidv4()}`,
        title: '示例来源：企业工商登记公开信息',
        publisher: '公开工商登记平台',
        date: '2026-06-01',
        url: '',
        type: 'registry',
        verificationStatus: 'reported',
        note: '',
      },
    ],
    showType: true,
    showPublisher: true,
    showVerificationStatus: true,
    showNumber: true,
    titleIcon: '',
    titleIconWidth: 20,
    titleIconHeight: 20,
    titleIconBorderRadius: 0,
    listIcon: '',
    listIconWidth: 16,
    listIconHeight: 16,
    listIconBorderRadius: 0,
    titleFontFamily: '',
    titleFontSize: 14,
    titleColor: '',
    listFontFamily: '',
    listFontSize: 13,
    listColor: '',
    accentColor: '',
    autoHeight: 0,
  };
}

/** 推断/未核实说明列表默认属性 */
export function createDefaultNoteListProps(id: string): NoteListProps {
  return {
    ...createBaseProps(id, ComponentType.NoteList, '推断/未核实说明', 800, 0),
    title: '推断与未核实说明',
    items: [
      {
        id: `note_${uuidv4()}`,
        kind: 'inference',
        label: '',
        content: '示例推断：基于上述公开数据与行业趋势作出的分析判断。',
      },
      {
        id: `note_${uuidv4()}`,
        kind: 'unverified',
        label: '',
        content: '示例未核实：该数据来自单一渠道，尚待官方披露或交叉验证。',
      },
    ],
    showSource: true,
    showBodyLocate: true,
    accentColor: '',
    autoHeight: 0,
  };
}

/** 数字看板组件默认属性 */
export function createDefaultStatGridProps(id: string): StatGridProps {
  return {
    ...createBaseProps(id, ComponentType.StatGrid, '数字看板', 900, 0),
    title: '',
    items: [
      { id: `stat_${uuidv4()}`, value: 1987, unit: '年', prefix: '', label: '创立起点', note: '', trend: '', trendDirection: 'flat', color: '' },
      { id: `stat_${uuidv4()}`, value: 100000, unit: '转/分', prefix: '', label: '高速马达转速', note: '示例数据', trend: '+25%', trendDirection: 'up', color: '' },
      { id: `stat_${uuidv4()}`, value: 400, unit: '亿', prefix: '¥', label: '营收规模', note: '示例数据', trend: '+32.5%', trendDirection: 'up', color: '' },
      { id: `stat_${uuidv4()}`, value: 6000, unit: '人', prefix: '', label: '研发团队规模', note: '', trend: '', trendDirection: 'flat', color: '' },
    ],
    columns: 'auto',
    variant: 'card',
    numberFont: 'sans',
    decimals: 0,
    thousandSeparator: true,
    accentColor: '',
    align: 'center',
    autoHeight: 0,
  };
}

/** 引文/金句卡组件默认属性 */
export function createDefaultQuoteCardProps(id: string): QuoteCardProps {
  return {
    ...createBaseProps(id, ComponentType.QuoteCard, '引文卡片', 640, 0),
    quote: '真正伟大的产品，是把别人认为做不到的事情做成日常。创新不是一句口号，而是每一天对细节的极致追问。',
    author: '示例人物',
    role: '企业创始人 / 首席执行官',
    source: '公开访谈摘录（示例）',
    sourceUrl: '',
    avatar: '',
    theme: 'light',
    size: 'md',
    accentColor: '',
    showAuthor: true,
    showSource: true,
    showQuoteMark: true,
    autoHeight: 0,
  };
}

function createChartProps(
  id: string,
  type: ComponentType,
  chartType: ChartKind,
  name: string,
  overrides: Partial<ChartProps> = {},
): ChartProps {
  return {
    ...createBaseProps(id, type, name, 640, 360),
    padding: { top: 12, right: 12, bottom: 12, left: 12 },
    backgroundColor: '#FFFFFF',
    boxBorderRadius: 12,
    chartType,
    title: '',
    subtitle: '',
    categories: ['1月', '2月', '3月', '4月', '5月', '6月'],
    yCategories: [],
    series: [
      {
        id: `series_${uuidv4()}`,
        name: '系列 1',
        data: [120, 132, 101, 134, 90, 230],
      },
    ],
    ohlc: [],
    unit: '',
    showLegend: true,
    showLabel: false,
    showGrid: true,
    showTooltip: true,
    smooth: true,
    horizontal: false,
    stacked: false,
    donut: false,
    gaugeMin: 0,
    gaugeMax: 100,
    pictorialSymbol: 'roundRect',
    pictorialSymbolSize: 18,
    treemapShowBreadcrumb: false,
    colorPalette: '',
    accentColor: '',
    ...overrides,
  };
}

/** 折线图默认属性 */
export function createDefaultLineChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.LineChart, 'line', '折线图', {
    series: [
      { id: `series_${uuidv4()}`, name: '营收', data: [120, 132, 101, 134, 90, 230] },
      { id: `series_${uuidv4()}`, name: '成本', data: [80, 92, 85, 94, 70, 120] },
    ],
  });
}

/** 柱状图默认属性 */
export function createDefaultBarChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.BarChart, 'bar', '柱状图', {
    categories: ['华东', '华北', '华南', '西南', '海外'],
    series: [
      { id: `series_${uuidv4()}`, name: '2025', data: [320, 240, 180, 150, 120] },
      { id: `series_${uuidv4()}`, name: '2026', data: [380, 280, 210, 190, 170] },
    ],
  });
}

/** 面积图默认属性 */
export function createDefaultAreaChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.AreaChart, 'area', '面积图', {
    series: [
      { id: `series_${uuidv4()}`, name: '访问量', data: [150, 220, 180, 260, 300, 360] },
    ],
  });
}

/** K 线图默认属性 */
export function createDefaultCandlestickChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.CandlestickChart, 'candlestick', 'K线图', {
    categories: ['01-02', '01-03', '01-04', '01-05', '01-06', '01-07'],
    ohlc: [
      [20, 24, 19, 25],
      [24, 22, 21, 25],
      [22, 26, 21, 27],
      [26, 28, 25, 29],
      [28, 25, 24, 29],
      [25, 30, 24, 31],
    ],
    series: [],
    showLegend: false,
    smooth: false,
  });
}

/** 矩形面积图（矩形树图）默认属性 */
export function createDefaultTreemapChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.TreemapChart, 'treemap', '矩形面积图', {
    categories: ['芯片', '机器人', '清洁家电', '汽车', '其他'],
    series: [
      { id: `series_${uuidv4()}`, name: '业务占比', data: [420, 300, 180, 120, 80] },
    ],
    showLegend: false,
    showGrid: false,
    showLabel: true,
    smooth: false,
  });
}

/** 饼状图默认属性 */
export function createDefaultPieChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.PieChart, 'pie', '饼状图', {
    categories: ['线上', '线下', '代理', '其他'],
    series: [
      { id: `series_${uuidv4()}`, name: '渠道占比', data: [45, 30, 18, 7] },
    ],
    showLegend: true,
    showGrid: false,
    showLabel: true,
    smooth: false,
  });
}

/** 雷达图默认属性 */
export function createDefaultRadarChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.RadarChart, 'radar', '雷达图', {
    categories: ['研发', '品牌', '渠道', '供应链', '资金', '人才'],
    series: [
      { id: `series_${uuidv4()}`, name: '本公司', data: [85, 72, 68, 78, 64, 80] },
      { id: `series_${uuidv4()}`, name: '行业均值', data: [70, 75, 72, 70, 72, 68] },
    ],
    showGrid: true,
    smooth: false,
  });
}

/** 仪表盘默认属性 */
export function createDefaultGaugeChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.GaugeChart, 'gauge', '仪表盘', {
    categories: ['目标完成率'],
    series: [
      { id: `series_${uuidv4()}`, name: '完成率', data: [72] },
    ],
    unit: '%',
    gaugeMin: 0,
    gaugeMax: 100,
    showLegend: false,
    showGrid: false,
    showLabel: true,
    smooth: false,
  });
}

/** 矩阵坐标图默认属性 */
export function createDefaultMatrixChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.MatrixChart, 'matrix', '矩阵坐标图', {
    categories: ['Q1', 'Q2', 'Q3', 'Q4'],
    yCategories: ['产品', '渠道', '品牌', '服务'],
    series: [
      {
        id: `series_${uuidv4()}`,
        name: '得分',
        data: [80, 72, 65, 90, 60, 75, 70, 85, 55, 68, 74, 82, 70, 78, 66, 88],
      },
    ],
    showLegend: false,
    showLabel: true,
    showGrid: false,
    smooth: false,
  });
}

/** 象形柱图默认属性 */
export function createDefaultPictorialBarChartProps(id: string): ChartProps {
  return createChartProps(id, ComponentType.PictorialBarChart, 'pictorialBar', '象形柱图', {
    categories: ['手机', '耳机', '手表', '平板', '笔记本'],
    series: [
      { id: `series_${uuidv4()}`, name: '销量', data: [120, 90, 70, 50, 30] },
    ],
    pictorialSymbol: 'roundRect',
    pictorialSymbolSize: 18,
    showLegend: false,
    showLabel: true,
    smooth: false,
  });
}

function createStructuredChartBase(
  id: string,
  type: ComponentType,
  name: string,
  height: number,
): BaseComponentProps {
  return {
    ...createBaseProps(id, type, name, 640, height),
    padding: { top: 12, right: 12, bottom: 12, left: 12 },
    backgroundColor: '#FFFFFF',
    boxBorderRadius: 12,
  };
}

/** 象限气泡图默认属性 */
export function createDefaultQuadrantBubbleChartProps(id: string): QuadrantBubbleChartProps {
  return {
    ...createStructuredChartBase(id, ComponentType.QuadrantBubbleChart, '象限气泡图', 400),
    title: '实施难度 × 业务价值象限',
    subtitle: '气泡大小代表投入规模，分割线为优先级阈值（示例模型）',
    sourceNote: '',
    sourceUrl: '',
    accentColor: '',
    points: [
      { id: `point_${uuidv4()}`, name: '智能客服知识库', x: 2.8, y: 8.6, size: 68, group: '近期优先', note: '数据基础成熟，可快速上线验证价值' },
      { id: `point_${uuidv4()}`, name: '供应链智能补货', x: 4.2, y: 7.8, size: 52, group: '近期优先', note: 'ROI 明确，建议纳入首期预算' },
      { id: `point_${uuidv4()}`, name: '全流程无人仓改造', x: 8.4, y: 8.8, size: 85, group: '中期攻坚', note: '投入大但战略价值高，需分阶段试点' },
      { id: `point_${uuidv4()}`, name: '多模态质检升级', x: 7.2, y: 7.4, size: 60, group: '中期攻坚' },
      { id: `point_${uuidv4()}`, name: '内部制度问答助手', x: 2.4, y: 3.6, size: 28, group: '谨慎观察' },
      { id: `point_${uuidv4()}`, name: '元宇宙品牌展厅', x: 8.2, y: 2.8, size: 36, group: '暂缓投入', note: '技术与传播成本高，短期业务拉动有限' },
    ],
    xName: '实施难度',
    yName: '业务价值',
    sizeName: '投入规模',
    xMin: null,
    xMax: null,
    yMin: null,
    yMax: null,
    thresholdX: 5,
    thresholdY: 5,
    quadrantLabels: {
      topLeft: '优先落地',
      topRight: '重点攻坚',
      bottomLeft: '审慎观察',
      bottomRight: '暂缓投入',
    },
    showQuadrantLabels: true,
    showLabel: true,
    showLegend: true,
    sizeLegend: true,
  };
}

/** 甘特依赖泳道图默认属性 */
export function createDefaultGanttChartProps(id: string): GanttChartProps {
  const base = createStructuredChartBase(id, ComponentType.GanttChart, '甘特路线图', 460);
  const lanes: GanttLane[] = [
    { id: `lane_${uuidv4()}`, name: '数据与评测', color: '#2f6bff' },
    { id: `lane_${uuidv4()}`, name: '模型与工程', color: '#13c2c2' },
    { id: `lane_${uuidv4()}`, name: '灰度与运营', color: '#fa8c16' },
  ];
  const tEvalData = { id: `task_${uuidv4()}`, laneId: lanes[0].id, name: '评测集与标注规范建设', startTime: '2027-01-04', endTime: '2027-01-20', owner: '林晓', progress: 100 };
  const tEvalRun = { id: `task_${uuidv4()}`, laneId: lanes[0].id, name: '基线评测与口径验收', startTime: '2027-01-21', endTime: '2027-02-03', owner: '周远', progress: 70, dependencies: [tEvalData.id] };
  const tArch = { id: `task_${uuidv4()}`, laneId: lanes[1].id, name: '推理服务架构改造', startTime: '2027-01-04', endTime: '2027-01-24', owner: '陈工', progress: 90 };
  const tModel = { id: `task_${uuidv4()}`, laneId: lanes[1].id, name: '领域模型微调与对齐', startTime: '2027-01-25', endTime: '2027-02-18', owner: '陈工', progress: 45, dependencies: [tArch.id] };
  const tIntegration = { id: `task_${uuidv4()}`, laneId: lanes[1].id, name: '业务链路联调与压测', startTime: '2027-02-19', endTime: '2027-03-04', owner: '吴敏', progress: 10, dependencies: [tModel.id, tEvalData.id] };
  const tPilotPrep = { id: `task_${uuidv4()}`, laneId: lanes[2].id, name: '灰度预案与客服培训', startTime: '2027-02-04', endTime: '2027-02-20', owner: '赵宁', progress: 30, dependencies: [tEvalRun.id] };
  const tGray = { id: `task_${uuidv4()}`, laneId: lanes[2].id, name: '5% 小流量灰度验证', startTime: '2027-03-05', endTime: '2027-03-17', owner: '赵宁', progress: 0, dependencies: [tEvalRun.id, tIntegration.id] };
  const tRollout = { id: `task_${uuidv4()}`, laneId: lanes[2].id, name: '全量发布与复盘', startTime: '2027-03-18', endTime: '2027-04-03', owner: '项目组', progress: 0, dependencies: [tGray.id] };
  return {
    ...base,
    title: '90 天推进路线图',
    subtitle: '横轴为真实日期（结束日含当天），箭头表示跨泳道前置依赖',
    sourceNote: '',
    sourceUrl: '',
    accentColor: '',
    startTime: '',
    endTime: '',
    lanes,
    tasks: [tEvalData, tEvalRun, tArch, tModel, tIntegration, tPilotPrep, tGray, tRollout],
    showProgress: true,
    showOwner: true,
    showDependencies: true,
  };
}

/** 桑基流向图默认属性 */
export function createDefaultSankeyChartProps(id: string): SankeyChartProps {
  const base = createStructuredChartBase(id, ComponentType.SankeyChart, '桑基流向图', 400);
  const nTraditional = { id: `node_${uuidv4()}`, name: '传统业务线', color: '#8c8c8c' };
  const nDigital = { id: `node_${uuidv4()}`, name: '数字化部门', color: '#2f6bff' };
  const nSupport = { id: `node_${uuidv4()}`, name: '职能支持部门', color: '#13c2c2' };
  const nShared = { id: `node_${uuidv4()}`, name: '共享人力池', color: '#597ef7' };
  const nAi = { id: `node_${uuidv4()}`, name: 'AI 原生闭环', color: '#52c41a' };
  const nLegacy = { id: `node_${uuidv4()}`, name: '存量维护与损耗', color: '#d9d9d9' };
  return {
    ...base,
    title: '组织重构前后人力流向',
    subtitle: '连线宽度代表人力规模（人），底部自动提示中转损耗与外部补充',
    sourceNote: '',
    sourceUrl: '',
    accentColor: '',
    unit: '人',
    nodes: [nTraditional, nDigital, nSupport, nShared, nAi, nLegacy],
    links: [
      { source: nTraditional.id, target: nShared.id, value: 46, label: '释放可重构人力' },
      { source: nDigital.id, target: nShared.id, value: 30 },
      { source: nSupport.id, target: nShared.id, value: 24 },
      { source: nShared.id, target: nAi.id, value: 82, label: '汇入 AI 闭环团队' },
      { source: nShared.id, target: nLegacy.id, value: 16, label: '保留存量系统维护' },
    ],
    nodeWidth: 18,
    nodePadding: 12,
    showBalanceHint: true,
  };
}

/** 代码块默认属性 */
export function createDefaultCodeBlockProps(id: string): CodeBlockProps {
  return {
    ...createBaseProps(id, ComponentType.CodeBlock, '代码块', 720, 0),
    padding: { top: 16, right: 18, bottom: 16, left: 18 },
    boxBorderRadius: 12,
    code: `function greet(name: string): string {\n  return \`Hello, \${name}!\`;\n}\n\nconsole.log(greet('NextDocCreator'));`,
    language: 'typescript',
    title: '示例代码',
    showLineNumbers: true,
    wrapLines: false,
    theme: 'dark',
    fontSize: 13,
    autoHeight: 0,
  };
}

/** 提示 / 标注卡默认属性 */
export function createDefaultCalloutProps(id: string): CalloutProps {
  return {
    ...createBaseProps(id, ComponentType.Callout, '提示标注卡', 720, 0),
    padding: { top: 16, right: 18, bottom: 16, left: 18 },
    boxBorderRadius: 12,
    variant: 'info',
    title: '提示',
    content: '在这里填写需要强调的说明、注意事项或结论。',
    showIcon: true,
    accentColor: '',
    autoHeight: 0,
  };
}

/** 折叠面板默认属性 */
export function createDefaultAccordionProps(id: string): AccordionProps {
  return {
    ...createBaseProps(id, ComponentType.Accordion, '折叠面板', 720, 0),
    defaultOpenFirst: true,
    allowMultiple: false,
    variant: 'card',
    accentColor: '',
    items: [
      {
        id: `acc_${uuidv4()}`,
        title: '问题一：这个面板适合放什么内容？',
        content: '适合收纳常见问题、补充说明、术语解释等次要但完整的信息。',
      },
      {
        id: `acc_${uuidv4()}`,
        title: '问题二：导出时会展开吗？',
        content: '导出长图与打印时会自动展开全部条目，保证内容完整呈现。',
      },
    ],
    autoHeight: 0,
  };
}

/** 图片画廊默认属性 */
export function createDefaultImageGalleryProps(id: string): ImageGalleryProps {
  return {
    ...createBaseProps(id, ComponentType.ImageGallery, '图片画廊', 720, 0),
    items: [
      {
        id: `img_${uuidv4()}`,
        src: '',
        caption: '示例图片一',
        credit: '',
        sourceUrl: '',
      },
      {
        id: `img_${uuidv4()}`,
        src: '',
        caption: '示例图片二',
        credit: '',
        sourceUrl: '',
      },
    ],
    columns: 'auto',
    gap: 12,
    aspectRatio: '4:3',
    imageRadius: 10,
    showCaption: true,
    captionAlign: 'center',
    autoHeight: 0,
  };
}

/** 音频组件默认属性 */
export function createDefaultAudioProps(id: string): AudioProps {
  return {
    ...createBaseProps(id, ComponentType.Audio, '音频', 640, 0),
    padding: { top: 14, right: 16, bottom: 14, left: 16 },
    boxBorderRadius: 12,
    backgroundColor: '#FFFFFF',
    src: '',
    title: '音频标题',
    artist: '讲述人 / 来源',
    cover: '',
    caption: '',
    autoplay: false,
    controls: true,
    loop: false,
    autoHeight: 0,
  };
}

/** 封面 / 文档头图默认属性 */
export function createDefaultCoverProps(id: string): CoverProps {
  return {
    ...createBaseProps(id, ComponentType.Cover, '封面头图', 800, 360),
    padding: { top: 4, right: 4, bottom: 4, left: 4 },
    boxBorderRadius: 16,
    backgroundColor: 'transparent',
    eyebrow: '专题报道',
    title: '在这里填写文档主标题',
    subtitle: '用一句话概括核心主题、结论或阅读价值。',
    meta: '作者 / 日期',
    backgroundImage: '',
    backgroundImageMode: 'cover',
    backgroundImageWidth: 0,
    backgroundImageHeight: 0,
    variant: 'gradient',
    overlayOpacity: 0.45,
    align: 'left',
    accentColor: '',
  };
}
