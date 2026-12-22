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
  EventOpinionGraph: 'eventOpinionGraph',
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
}

/** 页面容器背景图片缩放模式：正常 / 平铺 / 拉伸 / 等比填充 / 等比适应 */
export type ContainerBackgroundImageMode = 'normal' | 'tile' | 'stretch' | 'cover' | 'contain';

/** 页面容器组件 */
export interface ContainerProps extends BaseComponentProps {
  terminal: 'pc' | 'mobile';               // 终端类型
  pcRatio: '16:9' | '16:10' | 'custom';    // PC端比例
  minWidth: number;                        // 最小宽度
  minHeight: number;                       // 最小高度
  autoHeight?: number;                     // 高度不设置（height=0）时自动扩展后的高度 px
  backgroundImage?: string;                // 背景图片URL
  backgroundImageMode?: ContainerBackgroundImageMode; // 背景图片缩放模式（默认 normal）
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
}

/** 时间线组件 */
export interface TimelineProps extends BaseComponentProps {
  nodes: TimelineNode[];         // 时间节点列表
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
}

/** 表格列（表头） */
export interface TableColumn {
  id: string;                    // 列ID（column_UUID）
  title: string;                 // 表头文字（仅主标题）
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
}

/** 对照板单元格 */
export interface ComparisonRow {
  id: string;                    // 行ID（row_UUID）
  leftTitle: string;             // 左侧主文本
  leftSubtitle?: string;         // 左侧副文本
  leftLogos?: string[];          // 左侧来源媒体标识
  rightTitle: string;            // 右侧主文本
  rightSubtitle?: string;        // 右侧副文本
  rightLogos?: string[];         // 右侧来源媒体标识
}

/** 对照板分区 */
export interface ComparisonSection {
  id: string;                    // 分区ID（section_UUID）
  title: string;                 // 分区标题
  color?: string;                // 分区丝带颜色覆盖（留空沿用右侧主题色）
  rows: ComparisonRow[];         // 分区对照行
}

/** 对照板/对比表组件 */
export interface ComparisonBoardProps extends BaseComponentProps {
  title: string;                 // 顶部标题
  subtitle: string;              // 顶部副标题
  leftTitle: string;             // 左侧列头标题
  rightTitle: string;            // 右侧列头标题
  leftDate?: string;             // 左侧列头日期/说明
  rightDate?: string;            // 右侧列头日期/说明
  leftColor: string;             // 左侧列头背景色
  rightColor: string;            // 右侧列头背景色（也作为分区标题丝带色）
  leftBgColor: string;           // 左侧单元格背景色
  rightBgColor: string;          // 右侧单元格背景色
  leftTextColor: string;         // 左侧文字颜色
  rightTextColor: string;        // 右侧文字颜色
  sections: ComparisonSection[]; // 对照分区列表
  footerName?: string;           // 底部来源/作者
  footerNote?: string;           // 底部说明
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
  columnHeaderPlacement?: 'top' | 'afterFirstSection' | 'eachSection'; // 左右列头位置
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
  footerNote: string;            // 底部备注文字
  autoHeight?: number;           // height=0 时测量得到的实际内容高度 px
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
  | EventOpinionGraphProps;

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
  | PersonRelationGraphProps
  | PersonMultiRelationProps
  | OrgRelationGraphProps
  | HorizontalHierarchyProps
  | TreeRelationProps
  | HandDrawnRelationGraphProps
  | FamilyTreeProps
  | ProfileGroupGraphProps
  | MindMapProps
  | EventOpinionGraphProps;

/** 文章数据结构 */
export interface Article {
  id: string;                    // 文章唯一ID
  title: string;                 // 文章标题
  creator: string;               // 创建者
  createdAt: string;             // 创建时间 ISO字符串
  updatedAt: string;             // 更新时间 ISO字符串
  containerConfig: ContainerProps;  // 页面容器配置
  components: ComponentProps[];  // 组件列表（有序）
}

/** 文章列表项（列表页展示用，不含组件详情） */
export interface ArticleListItem {
  id: string;
  title: string;
  creator: string;
  createdAt: string;
  updatedAt: string;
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
  };
}

/** 图标聚合组件默认属性 */
export function createDefaultIconAggregationProps(id: string): IconAggregationProps {
  return {
    ...createBaseProps(id, ComponentType.IconAggregation, '图标聚合', 200, 48),
    icons: [],
    overlapRatio: 0.5,
    iconSize: 48,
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
  const columns: TableColumn[] = ['列 1', '列 2', '列 3'].map((title) => ({
    id: `column_${uuidv4()}`,
    title,
  }));
  const rows: TableRow[] = Array.from({ length: 2 }, () => ({
    id: `row_${uuidv4()}`,
    cells: columns.map(() => createDefaultTableCell()),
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
  };
}

/** 对照板组件默认属性 */
export function createDefaultComparisonBoardProps(id: string): ComparisonBoardProps {
  const buildRow = (
    leftTitle: string,
    leftSubtitle: string,
    leftLogos: string[],
    rightTitle: string,
    rightSubtitle: string,
    rightLogos: string[],
  ): ComparisonRow => ({
    id: `row_${uuidv4()}`,
    leftTitle,
    leftSubtitle,
    leftLogos,
    rightTitle,
    rightSubtitle,
    rightLogos,
  });
  const sections: ComparisonSection[] = [
    {
      id: `section_${uuidv4()}`,
      title: '定性用词',
      rows: [
        buildRow('持刀袭击', 'Knife attack', ['CNN', 'AP'], '恐怖袭击', 'Terror attack', ['BBC', 'Reuters']),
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
    leftTitle: '昆明事件',
    rightTitle: '伦敦事件',
    leftDate: '2014年3月1日',
    rightDate: '2017年3月22日',
    leftColor: '#1f1f1f',
    rightColor: '#009a6f',
    leftBgColor: '#232323',
    rightBgColor: '#009a6f',
    leftTextColor: '#ffffff',
    rightTextColor: '#ffffff',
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
    footerNote: '',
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
