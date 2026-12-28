import { ComponentType } from '../types/article';

/**
 * 组件库大图标预览图配置。
 *
 * 预览图默认存放在 `public/component-previews/` 目录下，路径以 `/` 开头（对应 public 根目录）。
 * 后续需要替换预览效果图时：
 * 1. 直接覆盖 `public/component-previews/` 下的同名文件；或
 * 2. 修改下方对应组件的路径（支持 png / jpg / webp / svg，也支持完整 URL）。
 *
 * 预览图加载失败时，组件库会自动回退为组件内置图标。
 */
export const COMPONENT_PREVIEW_MAP: Record<ComponentType, string> = {
  [ComponentType.Container]: '/component-previews/container.svg',
  [ComponentType.Text]: '/component-previews/text.svg',
  [ComponentType.Image]: '/component-previews/image.svg',
  [ComponentType.Video]: '/component-previews/video.svg',
  [ComponentType.Timeline]: '/component-previews/timeline.svg',
  [ComponentType.ConnectionLine]: '/component-previews/connection-line.svg',
  [ComponentType.QRCode]: '/component-previews/qrcode.svg',
  [ComponentType.IconAggregation]: '/component-previews/icon-aggregation.svg',
  [ComponentType.RichText]: '/component-previews/rich-text.svg',
  [ComponentType.Table]: '/component-previews/table.svg',
  [ComponentType.PersonRelationGraph]: '/component-previews/person-relation-graph.svg',
  [ComponentType.PersonMultiRelation]: '/component-previews/person-multi-relation.svg',
  [ComponentType.OrgRelationGraph]: '/component-previews/org-relation-graph.svg',
  [ComponentType.HorizontalHierarchy]: '/component-previews/horizontal-hierarchy.svg',
  [ComponentType.TreeRelation]: '/component-previews/tree-relation.svg',
  [ComponentType.HandDrawnRelationGraph]: '/component-previews/hand-drawn-relation-graph.svg',
  [ComponentType.FamilyTree]: '/component-previews/family-tree.svg',
  [ComponentType.ProfileGroupGraph]: '/component-previews/profile-group-graph.svg',
  [ComponentType.MindMap]: '/component-previews/mind-map.svg',
  [ComponentType.EventStream]: '/component-previews/event-stream.svg',
  [ComponentType.ComparisonBoard]: '/component-previews/comparison-board.svg',
  [ComponentType.SocialPostCard]: '/component-previews/social-post-card.svg',
  [ComponentType.ChatDialog]: '/component-previews/chat-dialog.svg',
  [ComponentType.EventOpinionGraph]: '/component-previews/event-opinion-graph.svg',
  [ComponentType.MapRelationGraph]: '/component-previews/map-relation-graph.svg',
  [ComponentType.ProfileCard]: '/component-previews/profile-card.svg',
  [ComponentType.SectionHeading]: '/component-previews/section-heading.svg',
  [ComponentType.Toc]: '/component-previews/toc.svg',
  [ComponentType.SourceList]: '/component-previews/source-list.svg',
  [ComponentType.StatGrid]: '/component-previews/stat-grid.svg',
  [ComponentType.QuoteCard]: '/component-previews/quote-card.svg',
  [ComponentType.LineChart]: '/component-previews/line-chart.svg',
  [ComponentType.BarChart]: '/component-previews/bar-chart.svg',
  [ComponentType.AreaChart]: '/component-previews/area-chart.svg',
  [ComponentType.CandlestickChart]: '/component-previews/candlestick-chart.svg',
  [ComponentType.TreemapChart]: '/component-previews/treemap-chart.svg',
  [ComponentType.PieChart]: '/component-previews/pie-chart.svg',
  [ComponentType.RadarChart]: '/component-previews/radar-chart.svg',
  [ComponentType.GaugeChart]: '/component-previews/gauge-chart.svg',
  [ComponentType.MatrixChart]: '/component-previews/matrix-chart.svg',
  [ComponentType.PictorialBarChart]: '/component-previews/pictorial-bar-chart.svg',
  [ComponentType.QuadrantBubbleChart]: '/component-previews/quadrant-bubble-chart.svg',
  [ComponentType.GanttChart]: '/component-previews/gantt-chart.svg',
  [ComponentType.SankeyChart]: '/component-previews/sankey-chart.svg',
  [ComponentType.CodeBlock]: '/component-previews/code-block.svg',
  [ComponentType.Callout]: '/component-previews/callout.svg',
  [ComponentType.Accordion]: '/component-previews/accordion.svg',
  [ComponentType.ImageGallery]: '/component-previews/image-gallery.svg',
  [ComponentType.Audio]: '/component-previews/audio.svg',
  [ComponentType.Cover]: '/component-previews/cover.svg',
  [ComponentType.NoteList]: '/component-previews/note-list.svg',
};
