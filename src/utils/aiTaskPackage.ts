import { v4 as uuidv4 } from 'uuid';
import {
  ArticleStatus,
  COMPARISON_CELL_EMBEDDABLE_TYPES,
  ComponentType,
  CURRENT_ARTICLE_SCHEMA_VERSION,
  DEFAULT_ARTICLE_PAGE_CHROME,
  DEFAULT_CONTAINER_THEME,
  PagePaperPreset,
} from '../types/article';
import type {
  Article,
  ArticlePage,
  ComponentProps,
  ContainerProps,
  ContainerThemeTokens,
  PageOrientation,
  QuoteCardProps,
  RichTextProps,
  SectionHeadingProps,
  SourceListProps,
  StatGridProps,
} from '../types/article';
import {
  createArticlePage,
  createDefaultPropsForComponentType,
  PAGE_PAPER_PRESETS,
} from './articlePages';
import { AUTO_HEIGHT_COMPONENT_TYPES } from './layout';
import { EMBEDDABLE_RICH_TEXT_TYPES, RICH_TEXT_ANCHOR_CLASS } from './richText';
import {
  VISUAL_STYLE_PRESETS,
  VisualStyleKey,
  findVisualStylePreset,
} from './themePresets';
import type { VisualStylePreset } from './themePresets';

/** 外部 AI 创作需求单参数 */
export interface AiCreationBrief {
  topic: string;
  audience: string;
  scenario:
    | 'event-review'
    | 'person-profile'
    | 'deep-report'
    | 'business-briefing'
    | 'courseware'
    | 'other';
  narrative: 'chronological' | 'biographical' | 'analytical' | 'free';
  layoutDirection: 'word-a4' | 'ppt-16x9' | 'agent-choice' | 'mobile';
  /** 视觉风格（7 种预设 / 经典默认 / 由 Agent 选择） */
  visualStyle: VisualStyleKey;
  pageRange: string;
  density: 'concise' | 'balanced' | 'rich';
  timeScope: string;
  regionLanguage: string;
  mustCover: string;
  referenceMaterial: string;
  minSources: number;
  sourcePreference: string;
}

/** 默认创作需求单 */
export const DEFAULT_AI_CREATION_BRIEF: AiCreationBrief = {
  topic: '',
  audience: '希望快速看清来龙去脉与关键证据的专业读者及公众',
  scenario: 'deep-report',
  narrative: 'chronological',
  layoutDirection: 'word-a4',
  visualStyle: VisualStyleKey.AgentChoice,
  pageRange: '4-8 页',
  density: 'balanced',
  timeScope: '以近 3 年关键进展为主，追溯必要历史背景',
  regionLanguage: '中文（中国大陆及全球相关地区；外文原始信源优先核对原文）',
  mustCover: '',
  referenceMaterial: '',
  minSources: 8,
  sourcePreference:
    '优先官方公告、监管披露与财报、权威主流媒体；社媒仅作舆情/观点佐证；传闻与争议须显著标注并交叉核验',
};

const SCENARIO_LABELS: Record<AiCreationBrief['scenario'], string> = {
  'event-review': '事件复盘（event-review）',
  'person-profile': '人物专题（person-profile）',
  'deep-report': '深度报告（deep-report）',
  'business-briefing': '产品或商业简报（business-briefing）',
  courseware: '课件讲解（courseware）',
  other: '其他专题（other）',
};

const NARRATIVE_LABELS: Record<AiCreationBrief['narrative'], string> = {
  chronological: '编年体（chronological：按时间线先后组织章节与事件）',
  biographical: '纪传体（biographical：以核心人物/主体的行动、决策与经历顺序为主线）',
  analytical: '分析论证（analytical：按子问题拆解、因果链、论据与反方观点组织）',
  free: '自由结构（free：根据素材内在逻辑选择最清晰的结构）',
};

const LAYOUT_LABELS: Record<AiCreationBrief['layoutDirection'], string> = {
  'word-a4': 'Word A4 深度文档（word-a4）',
  'ppt-16x9': 'PPT 16:9 精简演示（ppt-16x9）',
  'agent-choice': 'Word 与 PPT 由 Agent 根据题材自主选择（agent-choice）',
  mobile: '移动端阅读（mobile）',
};

const DENSITY_LABELS: Record<AiCreationBrief['density'], string> = {
  concise: '精简（concise：每页信息聚焦，少字多图/表）',
  balanced: '均衡（balanced：详略得当，正文与可视化穿插）',
  rich: '丰富（rich：论证充分、信息密度高、多维度展开）',
};

const VISUAL_STYLE_LABELS: Record<VisualStyleKey, string> = {
  classic: '经典默认（classic：系统默认外观）',
  'editorial-magazine': '杂志编辑风（editorial-magazine）',
  newspaper: '报刊风（newspaper）',
  'annual-report': '年报风（annual-report）',
  academic: '学术风（academic）',
  minimal: '极简风（minimal）',
  sketchbook: '手账手绘风（sketchbook）',
  'dark-tech': '深色科技风（dark-tech）',
  'agent-choice': '由 Agent 根据题材在 7 种视觉风格中选择（agent-choice）',
};

function describeVisualStyle(preset: VisualStylePreset): string {
  return [
    `- ${preset.name}（${preset.key}）：${preset.summary}。`,
    `  排版要点：${preset.layoutHints}`,
    `  theme 令牌（原样写入每页根容器 theme，8 色键与排版键都要写全）：${JSON.stringify(preset.tokens)}`,
  ].join('\n');
}

/** 章节版式节奏规则：所有风格通用，用于打破“每页同构”的模板化排版 */
const LAYOUT_RHYTHM_RULES = [
  '【章节版式节奏（反模板化硬要求，所有风格通用）】',
  '1. 每个一级章节（level=2 的 sectionHeading 所辖正文）从下列“版式型”中选择一种组织本节内容，不要每节都用同一种：',
  '   A 全宽叙述型：sectionHeading + richText（可接 table）；',
  '   B 图文环绕型：richText 的 embeds 内嵌 image（richTextLayout.wrapMode="around"、floatSide 取 "left" 或 "right"、width 260–340），让文字绕图排版；',
  '   C 分栏卡片型：嵌套横向 flow 子容器（flowDirection:"horizontal"）按不等比例分栏（如 1:2、2:1、1:1:1，子项 width 作权重），每栏放不同组件；',
  '   D 数据页型：statGrid + 图表 + table / comparisonBoard 组合，图表独占一行；',
  '   E 金句过渡型：整节只放 sectionHeading + quoteCard(size:"lg") + 1 段短 richText，用于章节转折或总结；',
  '   F 通栏大图型：image（flowFullBleed:true、height 360–480）或 imageGallery + 图注 + 正文。',
  '2. 相邻两个一级章节的版式型必须不同；正文页数 ≥3 时全篇至少出现 4 种版式型。',
  '3. 禁止连续出现 3 个及以上宽度都等于内容宽的全宽组件而中间没有任何版式变化。点缀类组件（quoteCard、callout、profileCard、qrcode）的 width 可设为内容宽的 55%–75%，形成错位与留白（纵向 flow 中子项默认靠左）。',
  '4. theme 令牌（配色 + 排版键）全篇各页根容器保持一致，但版式节奏必须有变化；不要每页都按“cover → callout → statGrid → toc → sectionHeading → richText → table”的同一顺序堆叠组件。',
];

/** 生成视觉风格专项要求（写入提示词第九节） */
function buildVisualStyleGuide(visualStyle: VisualStyleKey): string {
  const label = VISUAL_STYLE_LABELS[visualStyle] ?? visualStyle;
  const lines = [`【视觉风格：${label}】`];
  if (visualStyle === 'agent-choice') {
    lines.push(
      '请根据题材、读者与场景在下列 7 种风格中选择最贴合的一种，整篇只用这一种（不要混搭不同风格的字体与装饰），并把所选风格的 theme 令牌原样写入每页根容器：',
    );
    VISUAL_STYLE_PRESETS.forEach((preset) => lines.push(describeVisualStyle(preset)));
  } else {
    const preset = findVisualStylePreset(visualStyle);
    if (preset) {
      lines.push(
        '本篇必须且只使用该风格：字体、字号、标题装饰、圆角、阴影一律由下列 theme 令牌驱动，组件不要再用内联 style 覆盖字体与字号（富文本内确需强调的加粗/颜色除外）：',
        describeVisualStyle(preset),
      );
    } else {
      lines.push(
        `使用系统默认外观，theme 写默认 8 色令牌：${JSON.stringify(DEFAULT_CONTAINER_THEME)}；章节标题使用默认装饰。`,
      );
    }
  }
  lines.push('排版令牌字段说明：fontHeading 标题字体、fontBody 正文字体（均为 CSS font-family 值）、headingWeight 标题字重、fontSizeH2/fontSizeH3 标题字号 px、fontSizeBody 正文字号 px、lineHeightBody 正文行高、headingDecor 章节标题装饰（divider / top-rule / left-bar / underline / double-rule / plain）、radius 卡片圆角 px、cardShadow 卡片阴影（none / soft / strong）。不要自行发明其他 theme 键。');
  return lines.join('\n');
}

function formatBriefList(raw: string): string {
  const items = raw
    .split(/[\n;；]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length === 0) return '（未指定硬性清单，请根据主题与检索结果提炼 5–8 个必须回答的核心子问题）';
  return items.map((item, index) => `  ${index + 1}. ${item}`).join('\n');
}

function buildDirectionGuide(layoutDirection: AiCreationBrief['layoutDirection']): string {
  const common = [
    '【四种版式方向通用原则】所有页面使用统一的 paperPreset、orientation 与根容器 theme；但章节版式节奏必须变化（严格遵守第九节“章节版式节奏”规则，不要每页同构）。不要为了凑页数注水，页数在内容完整的前提下服从需求范围。【导入端默认自动按纸高分页约定】本系统导入对话框默认勾选「按纸高自动拆分超页流式页」：因此对 Word/A4 深度长文，请按逻辑章节与完整段落/组件单元自然组织流式 pages（整组件不切断，孤行章节标题自动随正文移到下一页，超大组件独占一页，新页标题自动带「（续）」），不必手工凑像素高度把每页塞满到刚好 1123px，也不要为了凑页数把一页拆得稀碎；而 PPT 16:9 幻灯片仍坚持「一页一个核心观点」，每个非自动高度组件给准确固定 height 并确保单页总高度控制在纸高可用区内，避免被自动分页拆出大量续页。',
  ];
  if (layoutDirection === 'word-a4' || layoutDirection === 'agent-choice') {
    common.push(
      '【Word A4 方向】paperPreset="a4"（宽 794、minHeight 1123，纵向 portrait，或按需横向 landscape），根容器 flow、flowDirection="vertical"、flowGap=24、padding 约 56px、height=0。内容深厚、论证完整：开头放 profileCard（如适用）或导语 richText + toc 目录；每页围绕 1–2 个逻辑章节组织（用 sectionHeading level=2 分页界），避免把十几个标题挤在一页或半页空白硬凑页数；末尾设置独立信源页或文末独立 sourceList（推荐独立信源页，便于跨页跳转核对）。',
    );
  }
  if (layoutDirection === 'ppt-16x9' || layoutDirection === 'agent-choice') {
    common.push(
      '【PPT 16:9 方向】paperPreset="slide16x9"（宽 1280、minHeight 720），根容器 flow、layoutMode="flow"、padding 约 {top:40,right:48,bottom:40,left:48}、flowGap 16–22、height=0、minHeight=720。坚持「一页一个核心结论」：页标题（page.title）与页面首个 sectionHeading.title 直接写完整结论判断句（如“海外营收占比提升是本轮毛利改善的主因”，不要只写“营收分析”）；少字重可视化，优先 statGrid / comparisonBoard / table / quoteCard / mindMap / 关系图，大段叙述压缩成 3–5 条短 bullet；每页组件精简（通常 3–6 个），严格控制组件总高度不溢出 720 高度内容区。结构建议：封面页（主标题+副标题+时间范围+核心结论一句话）→ 目录或核心摘要 → 章节内容页（可加章节过渡页）→ 总结与展望 → 信源页（信源页可紧凑排列，正文页尽量少放大段文献）。页数必须服从需求单的期望页数范围。',
    );
  }
  if (layoutDirection === 'agent-choice') {
    common.push(
      '【当前选择 agent-choice】请你作为资深编辑在 Word A4 深度文档与 PPT 16:9 演示之间做二选一：若主题偏重脉络考据、长篇论证与文献综述选 A4；若面向汇报演示、结论先行与图表表达选 16:9。选定后全篇 pages 的 paperPreset 必须统一，不要混用纸张。',
    );
  }
  if (layoutDirection === 'mobile') {
    common.push(
      '【移动端方向】paperPreset="mobile"、orientation="portrait"，根容器 terminal="mobile"、width=370、minWidth=370、layoutMode="flow"、padding 建议 {top:24,right:20,bottom:24,left:20}（内容宽约 330px）、flowGap 18–22。单列纵向阅读优先；横向多栏必须 flowStackOnNarrow=true 以便窄屏自动堆叠；组件 width 设为约 330，表格列数控制在 2–3 列（过多列改用卡片式 statGrid/comparisonBoard mobileLayout="stack"），字号与图注简洁，按手机阅读节奏分页。',
    );
  }
  return common.join('\n');
}

/** 生成可直接交给外部 AI 智能体执行的完整中文创作提示词 */
export function buildAiAgentPrompt(brief: AiCreationBrief): string {
  const merged: AiCreationBrief = { ...DEFAULT_AI_CREATION_BRIEF, ...brief };
  const topic = merged.topic.trim() || '（未填写主题，请围绕参考材料提炼核心主题）';
  const minSources = Number.isFinite(merged.minSources) ? Math.max(1, Math.round(merged.minSources)) : 8;
  const autoHeightList = AUTO_HEIGHT_COMPONENT_TYPES.join(' / ');
  const embedWhitelist = EMBEDDABLE_RICH_TEXT_TYPES.join(' / ');
  const allTypes = Object.values(ComponentType).join('、');
  const allTypeCount = Object.values(ComponentType).length;

  return [
    '你是「事件与人物深度研究 + 可视化长文/演示文稿架构师」智能体。请在当前环境完成真实联网检索、交叉核验、信息去重分类，最终输出可直接被本系统 NextDocCreator 导入的多页文章纯 JSON。',
    '',
    '一、本次创作需求单（Brief 参数清单）',
    `- 主题 / 核心问题（topic）：${topic}`,
    `- 目标读者（audience）：${merged.audience || '一般专业读者'}`,
    `- 使用场景（scenario）：${SCENARIO_LABELS[merged.scenario] ?? merged.scenario}`,
    `- 叙事方式（narrative）：${NARRATIVE_LABELS[merged.narrative] ?? merged.narrative}`,
    `- 版式方向（layoutDirection）：${LAYOUT_LABELS[merged.layoutDirection] ?? merged.layoutDirection}`,
    `- 视觉风格（visualStyle）：${VISUAL_STYLE_LABELS[merged.visualStyle] ?? merged.visualStyle}`,
    `- 期望页数或幻灯片数范围（pageRange）：${merged.pageRange || '按内容逻辑合理分页'}`,
    `- 单页信息密度（density）：${DENSITY_LABELS[merged.density] ?? merged.density}`,
    `- 时间范围（timeScope）：${merged.timeScope || '不限，优先最新进展与完整脉络'}`,
    `- 地域与语言（regionLanguage）：${merged.regionLanguage || '中文为主，可引用外文原始资料'}`,
    `- 最少信源数（minSources）：不少于 ${minSources} 个真实、可访问、相互独立的信源（不要同一篇稿件的多个转载重复计数）`,
    `- 信源偏好（sourcePreference）：${merged.sourcePreference}`,
    '- 必须覆盖的问题清单（mustCover）：',
    formatBriefList(merged.mustCover),
    `- 参考链接 / 用户已有资料（referenceMaterial）：${merged.referenceMaterial.trim() || '（无，完全依赖你的真实检索）'}`,
    '',
    '二、工作流（必须按步骤真实执行，不要跳步编造）',
    '1. 拆解子问题：围绕主题拆解出核心事实问题、关键数字、关键人物/机构、时间线、争议焦点与因果机制，列出中英文检索关键词组合。',
    '2. 多渠道检索原始来源：使用你可用的网页搜索/抓取工具检索原始资料。优先级：官方公告/政府与监管文件/企业财报与招股书/司法或工商公开记录 > 权威主流通讯社与财经媒体 > 行业研究报告与学术论文 > 社交媒体帖子（仅作为当事人表态或舆情证据，不作为硬事实唯一依据）。若用户提供了 referenceMaterial，先核实其链接与内容再扩展检索。',
    '3. 记录证据台账：对每条拟采用的证据记录：真实 URL、文章/公告标题、发布机构（publisher）、发布日期（date，YYYY-MM-DD，未知可留空）、来源类型 type、可信度状态 verificationStatus。',
    '4. 交叉核验与去重：关键数字与事实尽量由 2 个及以上独立来源交叉印证；合并转载同源稿件；剔除无法打开、标题党或与主题无关的来源；记录不同口径（如统计区间、币种、名义值/同比）差异。',
    '5. 按叙事方式分类组织：编年体严格按时间先后（为 timeline 节点配 sortTime 或规范 time 格式）排列；纪传体按人物/主体的阶段与关键行为事件组织；分析论证按“论点—证据—反方/争议—小结”组织；最后形成文档提纲并分配到具体页（每页明确承载哪些子问题与结论）。',
    '6. 选组件与主题：依据下方组件选型表为每段内容选择最合适组件；按第九节视觉风格写全 theme 令牌（8 色 + 排版键），并按“章节版式节奏”规则为各章分配不同版式型。',
    '7. 自检并输出纯 JSON：完成第九节自检清单后再输出，不输出检索过程叙述。',
    '',
    '三、真实性与信源引用硬规则（最高优先级，违反即作废）',
    '1. 严禁编造事实、数字、百分比、引语、人物言论、文件名、发布日期、URL 或图片链接。没有检索到的信息宁可不写，不要用“看起来合理”的数值填充。示例模板里的占位文本和 example.com 域名仅演示结构，禁止照抄进正式产出。',
    '2. 可信度分级：SourceItem.verificationStatus 与结论表述严格区分：',
    '   - confirmed：官方一手披露、监管/财报原文或多独立权威来源一致证实的确定事实；',
    '   - reported：权威媒体报道但未经当事方正式公告确认（报道口径）；',
    '   - disputed：不同来源或当事方说法互相矛盾、存在明显争议（正文须写明争议双方口径）；',
    '   - unverified：单一来源、网传截图、匿名爆料或暂无法核实的信息。',
    '   无法核实的信息必须标注 unverified 或明确写“尚待核实”；timeline 节点的 status 只能取 confirmed / rumor / unverified，传闻属性节点写 status:"rumor" 并在正文/详情中说明传闻来源；争议事项配 SourceItem.verificationStatus="disputed" 并优先用 comparisonBoard 对照不同口径。',
    '3. SourceList 与 SourceItem：全篇末尾（建议最后一页或最后一页底部）必须放置一个或多个 sourceList 组件。每个 SourceItem 结构为：',
    '   { "id": "source_唯一UUID", "title": "资料标题", "publisher": "发布机构", "date": "YYYY-MM-DD", "url": "https://真实可访问链接", "type": "official", "verificationStatus": "confirmed", "note": "可选备注（口径说明等）" }',
    '   其中 id 必须非空且全文档唯一（格式 source_xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx）；type 只能取 official / financial / registry / media / other；url 必须是真实检索到的 http/https 链接（不要编造路径，不要写 localhost）。',
    '4. 正文引用格式：正文中凡涉及关键事实、数字、引语处，紧跟对应来源上标：',
    '   <sup class="rich-text-cite" data-cite-id="对应SourceItem.id" contenteditable="false">[1]</sup>',
    '   注意：data-cite-id 必须精确等于某个 sourceList.items[].id；方括号里的整数 n 随便写一个数字即可（如 [1]），系统导入保存时会按 SourceList 全局出现顺序自动重排所有编号并把断链引用显示为 [!]，因此绝不要漏写 data-cite-id，也不要只写纯文本 [1]。timeline 节点关联信源用节点字段 "sourceId": "对应SourceItem.id"（无需手写序号）。推断/未核实结论在正文紧跟说明角标 <sup class="rich-text-note" data-note-id="对应NoteItem.id" contenteditable="false">[推断 1]</sup>（不要加 rich-text-cite class，文本与编号由系统按 noteList 顺序自动写为 [推断 n] 或 [自定义label n]），并在文末（sourceList 旁）放置 noteList 组件集中说明推断依据或未核实原因，实现双向跳转。',
    '5. 图片与媒体：ImageProps.src、VideoProps.videoUrl/coverImage 只能填真实检索到且可公开访问的 https URL（或本地文件内嵌的 data:image/...、data:video/... DataURL，但你做纯网络检索时不要编造 base64），禁止编造图床链接；找不到可靠图片 URL 时图片 src 留空字符串 "" 或干脆不放图片组件，宁可留空也不放破图假图。外部图片尽量填写版权图注 caption、版权来源 credit、来源链接 sourceUrl（如“图/摄：路透社”）。正文不要嵌入外部 <iframe>。',
    '',
    '四、输出格式与多页 JSON 顶层结构',
    '1. 最终回复只输出一个 JSON 对象本身：不要输出任何前言、后语、解释说明或 Markdown 代码围栏（不要写 ```json）。JSON 内不得包含注释、尾逗号或未转义换行符（字符串内换行用 \\n，HTML 标签直接写在一行字符串里）。',
    '2. 顶层结构固定如下（schemaVersion 固定 2）：',
    '{',
    '  "schemaVersion": 2,',
    '  "title": "文章主标题（非空，精炼概括核心主题）",',
    '  "creator": "AI 生成",',
    '  "status": "pending_review",',
    '  "origin": "ai",',
    '  "reviewComment": "",',
    '  "pageChrome": { "showHeader": false, "headerText": "", "showFooter": true, "showPageNumber": true },',
    '  "pages": [ /* 非空正文页面数组，至少 1 页 */ ],',
    '  "cover": { /* 可选：封面图独立编辑区，结构同单个 page，建议 custom、portrait、320×540；不输出则省略 */ }',
    '}',
    '（说明：系统导入创建新文档时会重新生成文章 id、按用户选择重置 status 为 pending_review 或 draft，但仍请按上述规范完整输出；不要输出顶层 components 或顶层 containerConfig。cover 为可选文档封面属性，不计入正文 pages 页数；若输出 cover，其中组件 ID、页 ID 与锚点仍须与正文全篇唯一，组件 ID 也不得与正文重复。）',
    '3. 每个 page 对象结构：',
    '{',
    '  "id": "page_唯一UUID",',
    '  "title": "本页标题（Word 可写章节名；PPT 写本页核心结论句）",',
    '  "paperPreset": "a4",',
    '  "orientation": "portrait",',
    '  "containerConfig": { /* 与本页顶层根容器完全相同的深拷贝对象 */ },',
    '  "components": [ /* 本页顶层根容器 + 本页所有子孙组件（扁平数组，非树形 children） */ ]',
    '}',
    '4. 纸张 paperPreset 枚举与精确尺寸（width × minHeight）：',
    `   - a4：${PAGE_PAPER_PRESETS.a4.width} × ${PAGE_PAPER_PRESETS.a4.height}（横向 landscape 交换为 ${PAGE_PAPER_PRESETS.a4.height} × ${PAGE_PAPER_PRESETS.a4.width}）`,
    `   - letter：${PAGE_PAPER_PRESETS.letter.width} × ${PAGE_PAPER_PRESETS.letter.height}（横向 landscape 交换为 ${PAGE_PAPER_PRESETS.letter.height} × ${PAGE_PAPER_PRESETS.letter.width}）`,
    `   - slide16x9：${PAGE_PAPER_PRESETS.slide16x9.width} × ${PAGE_PAPER_PRESETS.slide16x9.height}`,
    `   - slide4x3：${PAGE_PAPER_PRESETS.slide4x3.width} × ${PAGE_PAPER_PRESETS.slide4x3.height}`,
    `   - mobile：${PAGE_PAPER_PRESETS.mobile.width} × ${PAGE_PAPER_PRESETS.mobile.height}（根容器 terminal 写 "mobile"）`,
    `   - custom：自定义尺寸（默认 ${PAGE_PAPER_PRESETS.custom.width} × ${PAGE_PAPER_PRESETS.custom.height}，width 建议 320–2000、minHeight 300–3000）`,
    '   orientation 只能取 "portrait" 或 "landscape"（非 A4/Letter 固定比例纸张通常写 "portrait" 即可，尺寸按上表）。',
    '',
    '五、多页与布局通用约定（组件父子关系与坐标口径）',
    '1. 首选流式长文 layoutMode:"flow" 而非绝对定位海报：流式按 components 数组顺序自上而下排列，不需要你推算文字像素高度，不会文字重叠。每页恰好 1 个顶层根容器（type:"container"，不设 parentId、不设 flowPlacement），建议根容器配置：layoutMode:"flow"、flowDirection:"vertical"、flowGap 按第九节视觉风格（未指定时取 24）、flowStackOnNarrow:true、width 为纸张宽度、minWidth 与 width 相同、minHeight 为纸张高度、height:0、padding 按纸张（A4 约 56，16:9 约 40–48，mobile 约 20–24；极简等留白型风格可按第九节加大）。',
    '2. 扁平 components + 显式 parentId：每页 components 是扁平数组，必须同时包含根容器自身与归属于它的所有子组件（含嵌套子容器的后代，不要再往对象里塞 children 字段）。所有非根组件必须显式写 "parentId": "所属容器的id"，严禁把子组件只放 components 里不写 parentId（会变成画布顶层散件），严禁跨页 parentId（parentId 只能指向本页 components 内的 container 组件 id），严禁自引用或循环 parentId。',
    '3. flow 子组件通用写法：设 "flowPlacement":"flow"，垂直 margin 归零（"margin":{"top":0,"right":0,"bottom":0,"left":0}），组件间距统一由父容器 flowGap 控制，不要给 flow 子组件写上下 margin 或左右大 margin（如需左右留白可在卡片 padding 内处理）。"zIndex" 取父容器 zIndex+1（根 zIndex=1 时子组件 zIndex=2）。组件 width 建议设为父容器内容宽（约等于父容器 width − 左右 padding；嵌套子容器内同理），渲染受 maxWidth:100% 约束；点缀类组件可按第九节节奏规则收窄到内容宽的 55%–75% 形成错位留白。',
    `4. 自动高度组件（设 "height":0，可同时写 "autoHeight":0 或省略 autoHeight 让其自动测量）共 ${AUTO_HEIGHT_COMPONENT_TYPES.length} 种：${autoHeightList}。另外纵向 flow 的 container 容器也写 height:0 随文档流自然撑开（合计 ${AUTO_HEIGHT_COMPONENT_TYPES.length + 1} 类 height:0 场景）。非自动高度组件（text/image/video/connectionLine/qrcode、全部 13 种图表组件、cover 封面头图、各关系图等）必须给合理固定的 height（px 数字，严禁写 0），例如 image 300–420、video 360、前 10 种 ChartProps 图表 320–420、quadrantBubbleChart 400、sankeyChart 400、ganttChart 460（泳道/子行多时可加大到 520–680）、cover 300–420、关系图 480–620。`,
    '5. 局部多栏并排（双栏/多栏卡片）：不要在 flow 里嵌套 layoutMode:"absolute" 子容器！而是在纵向 flow 里放一个嵌套横向 flow 子容器（它本身也是 page.components 中的一项，parentId 指向外层根容器）：layoutMode:"flow"、flowDirection:"horizontal"、flowGap:20（16–24）、flowStackOnNarrow:true、backgroundColor:"transparent"、borderWidth:0、padding:{top:0,right:0,bottom:0,left:0}、height:0、minHeight:200、width 为外层内容宽。再把并排的卡片（如左 profileCard、右 quoteCard/小 richText）的 parentId 设为该横向子容器的 id，横向流里各子项的 width 作为 flex 权重按比例分配宽度（例如左右等宽都给 300 或左 2 右 1 权重思路下用 400/200 等比例数值），系统会自动按比例分配并受窄屏堆叠保护。',
    '6. ID 与 anchorId 唯一性：组件 id 格式 "组件type_UUID"（如 richText_3f8a1b2c-1111-4222-8333-abcdefabcdef、container_、statGrid_ 等），含 RichText.embeds 内嵌组件在内全文档所有组件 id 绝不重复；页 id 格式 page_UUID 唯一；子条目 id 用 source_UUID（信源）、node_UUID（时间线/关系图/桑基节点）、line_UUID（连线）、point_UUID（象限数据点）、lane_UUID（甘特泳道）、task_UUID（甘特任务）、stat_UUID（指标）、row_UUID（行）/cell_UUID（表格单元格）/column_UUID（表格列）、col_UUID（对照板列）/section_UUID（对照板分区）/field_UUID（档案字段）/item_UUID（事件流条目）/category_UUID（事件流分类）/icon_UUID（图标）等带前缀字符串。所有 anchorId（尤其 sectionHeading.anchorId 及任何显式 anchorId）全文档唯一且只能包含英文字母、数字、下划线、连字符（正则 ^[A-Za-z0-9_-]+$），推荐 sec-01、sec-02、sec-03… 递增命名。',
    '7. 仅当明确做短篇幅固定海报才用根容器 layoutMode:"absolute"（本任务非必要不用）：此时子组件 x/y 采用相对画布内容盒的统一坐标口径而非纯局部 left/top——渲染 left ≈ child.x − (parent.x + parent.margin.left + borderWidth + padding.left)。例如 parent 在 (60,80)、margin 归零、padding 40，想让子项距容器内边缘左 40 上 120，则 child.x 约写 60+40=100、child.y 约写 80+120=200（margin 归零），非自动高度组件必须给准确 height，自动高度组件 height:0 按自然高度渲染；所有子组件仍显式写 parentId。',
    '',
    `六、完整 ${allTypeCount} 种组件清单与选型决策（type 必须严格取自以下值：${allTypes}）`,
    'A. 通用与内容组件（27 种）：',
    '1. container 页面容器/分组子容器：仅用于页面根容器或 flow 分组/多栏容器，不直接填文字（文字用子组件）。',
    '2. richText 富文本（首选正文载体）：长段叙述、背景分析、段落论点、图文混排。字段 { content:"<p>HTML</p>", embeds:[] }，height:0。支持安全标签 p/div/span/h2/h3/h4/strong/em/u/s/br/hr/ul/ol/li/blockquote/a/img/table/thead/tbody/tr/th/td，内联样式 style 支持 font-size/color/font-weight/text-align/line-height 等；禁止 script/style 标签、iframe、form、on* 事件属性与 javascript: 链接。正文小标题可直接写 <h2>/<h3> 或显式加粗小标题段落 <p data-toc-level="3" style="font-weight:600">小标题</p>（会被目录默认收录；保存/导入自动为缺失 id 的标题块写确定性 id），未加 data-toc-level 的普通 <strong> 段落不进目录；富文本内互链可写 <a href="#目标anchorId">链接文字</a>（点击支持跨页跳转并自动展开目标折叠条目）。',
    '3. sectionHeading 章节标题：章节切分。字段 { level:2|3, title:"章节名", index:"01", englishLabel:"", intro:"可选导语", anchorId:"sec-01", divider:true, accentColor:"" }，height:0。主章节用 level:2，子节用 level:3。',
    '4. statGrid 数字看板：核心数字指标、财务 KPI、关键比率，不要在富文本里手写 HTML 数字网格。同比/环比优先写 trendMode:"auto" + compareValue 基期数值（基期为 0 或无基期时用 trendMode:"manual" + trend/trendDirection）。字段见下方详细结构，height:0。',
    '5. quoteCard 引文卡/金句卡：人物原话、官方表态原句、报告摘要原文引用（用原文，不要改写冒充原话）。字段 { quote:"原文引语", author:"发言人", role:"职务", source:"来源名称", sourceUrl:"https://...", avatar:"", theme:"light"|"dark"|"paper", size:"sm"|"md"|"lg", accentColor:"", showAuthor:true, showSource:true }，height:0。',
    '6. table 数据表格：多维结构化数据、财务表格、参数清单。字段与 cells 数组规则见下方，height:0。',
    '7. comparisonBoard 对照板：多方口径对比、竞品/方案对比、争议双方/外媒措辞对比（2–8 列，单元格支持富文本 richText 与内嵌图表 embeds）。字段与 row.cells 键控规则见下方八.5，height:0。',
    '8. timeline 时间线：事件演进、融资历程、关键节点复盘与双轨/多轨并列编年（按叙事为编年体时尤其适用）。字段 { nodes:TimelineNode[], tracks:[{ id:"track_UUID", name:"制度线", color:"#b45309" }, { id:"track_UUID", name:"技术线", color:"#2f6bff" }], orientation:"vertical"|"horizontal", sortOrder:"asc"|"desc", nodeShape:"circle", lineColor:"#DCDFE6", nodeColor:"#2f6bff", headerTitle:"可选轴标题" }，height:0。TimelineNode = { id:"node_UUID", time:"2026-03-15", sortTime:"2026-03-15", title:"节点事件", description:"一句话简述", detail:"可折叠补充背景", trackId:"可选对应tracks.id", imageUrl:"", mediaUrl:"", badge:"可选徽标", sourceId:"对应SourceItem.id", status:"confirmed"|"rumor"|"unverified", position:"right" }。多轨规则：tracks.length >= 2 时启用并列多轨泳道（如制度线/技术线），每轨内部各自按时间 sortOrder 排序，泳道内统一纵向左轴右卡、轴线与圆点默认取轨道 color（节点 nodeColor 覆盖仍优先），宽屏并列而窄屏自动纵向堆叠；节点未写 trackId 或写无效 trackId 自动归入第 1 轨不丢节点。单轨时间线不要传 tracks（或只传 1 条），保留 horizontal/alternate/timePosition 等全部原有表现。',
    '9. eventStream 事件流/动态聚合：带分类筛选的高频多来源动态流（如各方表态汇总、舆情时间线快讯）。字段 { categories:[{id:"category_UUID",name:"分类名"}], items:[{id:"item_UUID",time:"MM-DD HH:mm",sortTime:"2026-01-01 12:00",title:"动态标题",description:"摘要",detail:"长背景详情",categoryId:"对应分类id",sourceName:"来源名",sourceUrl:"https://...",imageUrl:"",badge:"新",anchorId:"可选合法锚点"}], activeCategoryId:"", sortOrder:"desc", showCategories:true, showTimelineLine:true }，height:0。',
    '10. profileCard 主体档案卡：人物简历卡、公司/机构名片、产品档案。字段 { avatar:"", name:"主体名称", latinName:"", title:"身份/定位/核心标签", subtitle:"一句话简介", fields:[{id:"field_UUID",label:"成立时间",value:"2017 年",icon:""}, {id:"field_UUID",label:"总部",value:"..."}], tags:["标签1","标签2"], accentColor:"", theme:"light"|"dark"|"paper", layout:"horizontal"|"vertical"|"compact", sourceNote:"资料来源说明", fieldColumns:"auto"|2|3 }，height:0。',
    '11. toc 目录：默认汇总全文 sectionHeading（H2/H3）以及富文本内 h2/h3 与带 data-toc-level="2|3" 的标记小标题，无需手填条目列表。字段 { title:"本文目录", maxLevel:2|3, includeRichTextHeadings:true, showProgress:true, sticky:false, accentColor:"" }，height:0。设 includeRichTextHeadings:false 可只显示 sectionHeading（不影响预览左侧大纲）。放在开头章节标题之后或正文最前。',
    '12. sourceList 信源列表：文末/信源页参考文献，自动显示全局编号供点击跳转。字段 { title:"参考来源", items:[SourceItem...], showType:true, showPublisher:true, showVerificationStatus:true, showNumber:true }，height:0。',
    '13. socialPostCard 社媒帖子卡：当事人推文/微博/社媒原帖证据或舆情样本。字段 { platformLabel:"X / 微博", theme:"light"|"dark", accentColor:"", authorName:"账号昵称", authorHandle:"@账号", authorAvatar:"", verified:false, publishedAt:"发布时间", sourceLabel:"客户端/来源", content:"帖子原文内容", images:[], videoCover:"", metrics:{reposts:0,comments:0,likes:0,views:0}, showMetrics:true, variant:"post"|"quote", footerNote:"备注/截图存档说明" }，height:0。社媒内容作为言论证据而非已证实事实，配合 unverified/reported 信源。',
    '14. image 图片：新闻现场图、产品图、图表截图。字段 { src:"https 真实图片URL 或空", borderRadius:0, objectFit:"contain"|"cover", caption:"图注（含必要说明）", credit:"版权/摄影方", sourceUrl:"原图页面链接", captionAlign:"left"|"center"|"right" }，必须给固定 height（如 320）。',
    '15. video 视频：公开视频链接嵌入。字段 { videoUrl:"https 视频地址", coverImage:"封面URL", autoplay:false, controls:true }，固定 height（如 360）。',
    '16. text 纯文本：短标题、注释或说明标签（长文正文请优先用 richText）。字段 { content:"纯文本", fontFamily:"Microsoft YaHei", fontSize:16, color:"#1F2937", bold:false, lineHeight:1.5, textAlign:"left"|"center"|"right" }，给固定 height（如 40）。',
    '17. qrcode 二维码：放置官方原文/报告链接扫码入口。字段 { url:"https://真实链接", size:128, color:"#000000", bgColor:"#FFFFFF", caption:"扫码查看原文" }，固定 height（如 160，含 caption 略高）。',
    '18. iconAggregation 图标聚合：多机构/多平台 Logo 组合（也可展示名称标签）。字段 { icons:[{id:"icon_UUID",src:"图标URL或空",link:"https://官网或空",name:"机构名",bgColor:"#E5E7EB",textColor:"#1F2937"}], overlapRatio:0.3, iconSize:48, shape:"circle"|"rounded"|"rect", showLabel:true, labelPosition:"bottom" }，height:0（showLabel=true 时自适应）。',
    '19. connectionLine 连接线：流程或版式中的分隔/指向线。字段 { direction:"horizontal"|"vertical", lineWidth:2, color:"#9aa7c7", startArrow:false, endArrow:true, arrowStyle:"solid", lineShape:"straight", lineDashed:false, label:"可选连线标签" }，width/height 给明确像素。',
    '20. codeBlock 代码块：技术文档、配置片段、接口示例。字段 { code:"代码文本（换行用\\n）", language:"plaintext"|"javascript"|"typescript"|"json"|"html"|"css"|"bash"|"python"|"sql"|"java"|"go"|"rust"|"yaml"|"markdown", title:"可选标题", showLineNumbers:true, wrapLines:false, theme:"dark"|"light", fontSize:13 }，height:0。',
    '21. callout 提示标注卡：提示、注意、警告、结论、编者按。字段 { variant:"info"|"tip"|"warning"|"danger"|"success", title:"可选标题", content:"正文（支持\\n换行）", showIcon:true, accentColor:"" }，height:0。',
    '22. accordion 折叠面板/FAQ：常见问题、补充说明、长详情收纳。字段 { anchorId:"可选组件根锚点", groups:[{ id:"accgroup_UUID", title:"主题分组名", anchorId:"可选分组锚点" }], items:[{ id:"acc_UUID", title:"条目标题", content:"条目内容", groupId:"可选所属分组id", anchorId:"可选条目锚点", relatedAnchors:["可选互链目标锚点"] }], defaultOpenFirst:true, allowMultiple:false, variant:"card"|"plain"|"separator", accentColor:"" }，height:0。规则：groups 非空时按 groups 顺序渲染非空分组头（组头导出/打印可见），groupId 空或无效排末尾未分组；三级 anchorId 均须全篇唯一且只含 [A-Za-z0-9_-]；FAQ 可按主题分组或拆成多个带不同 anchorId 的 Accordion，用 relatedAnchors 或富文本 <a href="#锚点"> 互链，点击自动展开目标折叠条目并跨页滚动定位。',
    '23. imageGallery 图片画廊：多图现场、产品图集、证据截图组。字段 { items:[{ id:"img_UUID", src:"https 图片URL", caption:"图注", credit:"版权/摄影方", sourceUrl:"来源链接" }], columns:"auto"|2|3|4, gap:12, aspectRatio:"auto"|"1:1"|"4:3"|"3:4"|"16:9", imageRadius:10, showCaption:true, captionAlign:"left"|"center" }，height:0。',
    '24. audio 音频：采访录音、播客片段、现场声音。字段 { src:"https 音频URL", title:"音频标题", artist:"讲述人/来源", cover:"封面图URL或空", caption:"可选说明", autoplay:false, controls:true, loop:false }，height:0。',
    '25. cover 封面/文档头图：文档首页、专题头图、演示封面。字段 { eyebrow:"眉题/栏目标签", title:"主标题", subtitle:"副标题/导语", meta:"作者/日期", backgroundImage:"背景图URL或空", backgroundImageMode:"cover"|"tile"|"original", backgroundImageWidth:0, backgroundImageHeight:0, variant:"image"|"gradient"|"minimal", overlayOpacity:0.45, align:"left"|"center", accentColor:"" }，固定 height（如 360）。backgroundImageMode：cover 等比铺满（默认）、tile 自适应自动平铺、original 原尺寸；backgroundImageWidth/Height 为自定义像素尺寸（0 为不设置，>0 时优先于缩放方式）。',
    '26. noteList 推断/未核实说明：集中解释分析推断依据或尚待核实的信息（与 sourceList 信源列表配套放在文末或信源页）。字段 { title:"推断与未核实说明", items:[{ id:"note_UUID", kind:"inference"|"unverified", label:"可选自定义短标签", content:"说明正文", sourceId:"可选关联 SourceItem.id" }], showSource:true, showBodyLocate:true, accentColor:"", autoHeight:0 }，height:0。规则：NoteItem.id 格式 note_UUID 且全篇唯一不重复；正文对应位置写 <sup class="rich-text-note" data-note-id="对应NoteItem.id" contenteditable="false">[推断 1]</sup>（角标 class 只用 rich-text-note 不要写 rich-text-cite），系统按全篇 noteList 顺序自动同步编号与 [推断 n]/[未核实 n]/[自定义label n] 文本；点击正文角标跳到说明条目、点击条目「正文定位」跳回正文（按钮导出/打印自动隐藏，角标与说明正文保留）；noteList 不进 RichText.embeds 白名单。',
    '27. chatDialog 聊天对话：还原访谈问答、群聊/IM 讨论、AI 助手对话实录等过程性证据。字段 { title:"对话标题", subtitle:"可选说明", theme:"light"|"wechat"|"dark", showHeader:true, showAvatar:true, showSenderName:true, showTimestamp:true, showInputBar:false, accentColor:"", messages:[{ id:"msg_UUID", role:"user"|"assistant"|"system", type:"text", senderName:"发言人", avatar:"", content:"消息文本", time:"HH:mm" }], footerNote:"可选存档说明", autoHeight:0 }，height:0（自动高度）。',
    '',
    'C. 13 种图表组件（type 为下列固定值，全部使用固定像素 height，严禁 height:0）：',
    '   - 第 1–10 种共用 ChartProps 统一字段结构（固定 height 如 360）：',
    '   - 字段：{ chartType:"由组件类型决定", title:"可选标题", subtitle:"可选副标题/口径时间说明", sourceNote:"数据来源与口径注记（纯文本支持\\n换行，显示在图表底部独立脚注栏）", sourceUrl:"可选来源原文链接 https://...", unit:"数值单位（如 万/%/人）", yAxisType:"value"|"log", dualYAxis:false, secondaryYAxisType:"value"|"log", secondaryUnit:"右轴单位/名称", categories:["类目1","类目2"], yCategories:["矩阵行类目"], series:[{ id:"series_UUID", name:"系列名", data:[数值数组], yAxisIndex:0 }], ohlc:[[开盘,收盘,最低,最高]], showLegend:true, showLabel:false, showGrid:true, showTooltip:true, smooth:true, horizontal:false, stacked:false, donut:false, gaugeMin:0, gaugeMax:100, pictorialSymbol:"roundRect"|"circle"|"rect"|"triangle"|"diamond"|"pin", pictorialSymbolSize:18, treemapShowBreadcrumb:false, colorPalette:"", accentColor:"" }。出处与来源脚注必须写 sourceNote/sourceUrl，不要把出处塞进 subtitle；sourceUrl 仅允许 http/https 等安全链接（禁止 javascript:）。双 Y 轴与对数轴仅对 line/bar/area 生效：量纲悬殊（如同一图 11000 与 100）用 dualYAxis:true，主系列 yAxisIndex:0、右轴系列 yAxisIndex:1 并写 secondaryUnit；单轴跨数量级可用 yAxisType:"log"（logBase:10，数据必须全部 >0，≤0 点不显示）；横向柱状 horizontal:true 时 dualYAxis 不生效回退单轴，yAxisType:"log" 作用于数值横轴 xAxis；dualYAxis 与 stacked 同开时按所属轴分组堆叠不跨轴叠加。',
    '   1. lineChart 折线图：趋势变化、多系列对比；量纲悬殊系列开启 dualYAxis:true 并给右轴系列设 yAxisIndex:1 与 secondaryUnit；跨数量级单轴设 yAxisType:"log"（数据须 >0）。',
    '   2. barChart 柱状图：类目对比、排名（horizontal:true 可横向；纵向支持 dualYAxis/yAxisType，横向仅 yAxisType 作用于数值横轴且双轴回退单轴）。',
    '   3. areaChart 面积图：趋势与累计量（stacked:true 可堆叠；双轴开启时堆叠按 yAxisIndex 分轴进行；支持 yAxisType:"log" 但数据须 >0）。',
    '   4. candlestickChart K线图：股票/价格波动，ohlc 与 categories 一一对应。',
    '   5. treemapChart 矩形面积图（矩形树图）：占比与层级，categories 为条目名、series[0].data 为对应数值。',
    '   6. pieChart 饼状图：占比结构，categories 为条目名、series[0].data 为对应数值，donut:true 为环形。',
    '   7. radarChart 雷达图：多维能力对比，categories 为维度名、各系列 data 与维度一一对应。',
    '   8. gaugeChart 仪表盘：单值完成率/评分，categories[0] 为指标名、series[0].data[0] 为当前值，配 gaugeMin/gaugeMax/unit。',
    '   9. matrixChart 矩阵坐标图：固定格子矩阵/热力对比，categories 为 X 类目、yCategories 为 Y 类目、series[0].data 按行优先展开（连续四象限定位请用第 11 种）。',
    '   10. pictorialBarChart 象形柱图：带图形符号的柱状对比，配 pictorialSymbol/pictorialSymbolSize。',
    '   - 第 11–13 种为独立结构化 Props 模板（不使用 chartType/categories/series，固定 height 且不进任何 embeds 白名单）：',
    '   11. quadrantBubbleChart 象限气泡图：连续四象限定位（如 X=实施难度、Y=业务价值、气泡大小=投入/市场空间）。固定 height 建议 400。字段 { type:"quadrantBubbleChart", title:"实施难度 × 业务价值象限", subtitle:"分析模型口径说明（如四维等权模型）", sourceNote:"", sourceUrl:"", accentColor:"", points:[{ id:"point_UUID", name:"事项名称", x:2.8, y:8.6, size:68, group:"近期优先", color:"", note:"tooltip 补充说明（纯文本）" }], xName:"实施难度", yName:"业务价值", sizeName:"投入规模", xMin:0, xMax:10, yMin:0, yMax:10, thresholdX:5, thresholdY:5, quadrantLabels:{ topLeft:"优先落地", topRight:"重点攻坚", bottomLeft:"审慎观察", bottomRight:"暂缓投入" }, showQuadrantLabels:true, showLabel:true, showLegend:true, sizeLegend:true }。规则：points[].id 组件内唯一（point_UUID）；x/y 为有限数值；size 正数按比例映射气泡直径（缺省/<=0 用默认直径）；thresholdX/Y 必须落在对应轴范围内以四等分语义切分四象限；xMin/xMax/yMin/yMax 可写 null 自动推算（min 必须 < max）。',
    '   12. ganttChart 甘特/依赖泳道路线图：阶段任务持续时长、跨泳道前置依赖、负责人与完成进度。固定 height 建议 460（任务/子行多可加大到 560–680）。字段 { type:"ganttChart", title:"90 天推进路线图", subtitle:"", sourceNote:"", sourceUrl:"", accentColor:"", startTime:"2027-01-01（可选视图起点，留空 "" 自动推算）", endTime:"2027-04-10（可选视图终点含当天，留空自动）", lanes:[{ id:"lane_UUID", name:"数据与评测", color:"#2f6bff" }], tasks:[{ id:"task_UUID", laneId:"对应lanes[].id", name:"评测集构建", startTime:"2027-01-04", endTime:"2027-01-15", owner:"张工", progress:60, dependencies:[], color:"" }, { id:"task_UUID_2", laneId:"另一条lane.id", name:"小灰度发布", startTime:"2027-01-16", endTime:"2027-01-30", owner:"李工", progress:0, dependencies:["上面前置任务的task_UUID"] }], showProgress:true, showOwner:true, showDependencies:true }。规则：日期用真实字符串 YYYY-MM-DD（兼容带时间 ISO）；纯日期 endTime 含当天（如 01-04 至 01-04 为 1 天），endTime 必须晚于 startTime；lanes 至少 1 条且 id 组件内唯一（lane_UUID）；tasks[].id 组件内唯一（task_UUID）；dependencies 引用同组件内其他任务 task.id 字符串数组（不要写任务名称），指向不存在的 id 或成环时画警示虚线箭头但建议避免；跨泳道箭头始终绘制并随长图导出。',
    '   13. sankeyChart 桑基/价值流资金流宽度图：人力、预算、订单或数据从多部门分散流转汇聚为少数闭环。固定 height 建议 400。字段 { type:"sankeyChart", title:"价值流重构流向", subtitle:"", sourceNote:"", sourceUrl:"", accentColor:"", unit:"人", nodes:[{ id:"node_UUID", name:"部门/环节名称", color:"" }], links:[{ source:"起点nodes[].id", target:"终点nodes[].id", value:46, label:"可选口径说明" }], nodeWidth:18, nodePadding:12, showBalanceHint:true }。规则：nodes[].id 组件内唯一（node_UUID）；links 不需要 id，source/target 必须精确等于 nodes[].id 且 source!==target（不自环），value 为有限正数 >0；同一 (source,target) 只保留一条（重复会被合并求和）；整体拓扑必须无环（DAG），成环回边在导入时会被剔除并给非阻断 warning；底部非阻断显示中转节点流入−流出差额（正为损耗/未分配，负为外部补充），纯源头/纯终点不计差额；nodeWidth 范围 8–40、nodePadding（映射 nodeGap）范围 4–40。',
    '',
    'B. 11 种关系图组件（1–10 种 nodes/lines 均为扁平对象数组；节点统一用 { id:"node_UUID", text:"节点名", subtitle:"副标题/身份", color:"#2f6bff", borderColor:"", icon:"头像URL或空", description:"描述", level:0, groupId:"所属分组id或空", tags:[], fontColor:"", backgroundColor:"" }，lines 用 { id:"line_UUID", from:"起始节点id", to:"目标节点id", text:"关系标签（如 持股51% / 父子 / 反对）", color:"", width:2, dashed:false, startArrow:false, endArrow:true }；关系图必须给非零固定 height 如 520–620，width 设为内容宽，fitToBox:true，showControls 可 true，layoutMode 通常 "auto"（树形固定布局类型可沿用工厂习惯或设 auto））：',
    '1. personRelationGraph 人物关系图：人物之间多样的社会关系、亲缘/师承/商业往来总览（自由网状关系，曲线/直线）。',
    '2. personMultiRelation 人物多重关系：两人之间同时存在多重身份/关系标签（多线并行不重叠，multiLineDistance 控制间距）——强调“既是商业伙伴又是竞争对手”等多维关系时用。',
    '3. orgRelationGraph 企业组织关系：公司组织架构、股权层级控制链、部门汇报关系（自上而下层级树，支持 expandLevel 展开层级与 levelColors）。',
    '4. horizontalHierarchy 横向层级：横向从左到右的树状层级/汇报链/流程分层（横向展开节省纵向空间，PPT 友好）。',
    '5. treeRelation 树形关系：带显式 groups 分组框的树状结构（产品线体系、知识分类体系、家族分支树且带分组）。',
    '6. handDrawnRelationGraph 手绘关系图：轻松/科普/故事化风格的人物或概念手绘风关系（rough/pencil 手绘边框质感），风格活泼时用。',
    '7. familyTree 家族谱系图：严格代际分层、配偶并排、子女汇流总线的家族谱系（区分 lines 亲缘/配偶连线，可设 lineKind 或配偶关系字段，配 spouseGap）。',
    '8. profileGroupGraph 主体分组档案图：核心人物档案卡 + 周边按类别分组的关联人群卡片（家人/搭档/元老/核心团队分组面板），强调每个人物的小档案与分组归属。',
    '9. mindMap 思维导图：概念拆解、问题树、知识框架、报告逻辑导图（中心 rootId 主题向外发散分支，direction:"both"|"right"|"left"，配 rootId 为根节点 id）。',
    '10. eventOpinionGraph 事件观点关系图：中心一个核心事件（rootId 指向中心节点）+ 周边各利益相关方/不同阵营观点卡及带立场标签的箭头（谁支持/质疑/回应了这一事件）——舆情立场图谱首选。',
    '11. mapRelationGraph 地图关系图：在中国地图等底图上标注地区锚点，并用连线连到旁侧信息卡（数据模型与 1–10 完全不同，不用 nodes，lines 也不含 from/to）。字段 { mapSource:"builtin-china"|"custom", mapImage:"自定义底图URL（builtin-china 留空）", mapWidth:800, mapHeight:500, anchors:[{ id:"anchor_UUID", name:"地区/点位名", x:底图内像素X, y:底图内像素Y, color:"", showLabel:true }], cards:[{ id:"card_UUID", x:底图内像素X, y:底图内像素Y, width:220, image:null, blocks:[{ id:"text_UUID", text:"卡片文字", fontFamily:"Microsoft YaHei", fontSize:14, color:"#1F2937", bold:false, italic:false, underline:false, align:"left", lineHeight:1.5 }], backgroundColor:"#FFFFFF", borderColor:"#DCDFE6", borderWidth:1, borderRadius:8, padding:10 }], lines:[{ id:"line_UUID", anchorId:"对应anchors[].id", cardId:"对应cards[].id", label:"连线标签", color:"", shape:"straight", endArrow:true }], lineShape:"straight"|"curve"|"orthogonal", lineColor:"", lineWidth:2, anchorSize:14, anchorColor:"#2f6bff", showAnchorLabel:true, fitToBox:true, height:560 }（blocks 具体子字段可按简单文本卡结构给出，或仅用 anchors 不建 cards/lines）。不确定地图精细排版时优先用 1–10 种标准关系图。',
    '',
    `七、富文本嵌入（RichText.embeds）白名单与锚点规则（极易出错，严格遵守）`,
    `1. 嵌入白名单仅 ${EMBEDDABLE_RICH_TEXT_TYPES.length} 种类型：${embedWhitelist}。严禁把 richText、table、statGrid、sourceList、noteList、profileCard、图表、关系图等放进 embeds！（数字看板、表格、图表、关系图请直接作为页面级组件放在外层容器里。）`,
    '2. 嵌入组件数据存放在所属 RichText 组件的 embeds 数组中，不要重复放进 page.components 顶层列表（否则会在页面上额外再渲染一次）；嵌入组件本身不要写 parentId（或留空），并携带混排布局 "richTextLayout":{"wrapMode":"avoid"|"around","floatSide":"left"|"right","blockAlign":"left"|"center"|"right"}（环绕 around 建议 floatSide:left/right 且 width 约 260–340；整行避让 avoid 是默认推荐）。',
    `3. 正文占位锚点：在 RichText.content 需要插入该嵌入组件的位置写空 span 锚点：<span class="${RICH_TEXT_ANCHOR_CLASS}" data-embed-id="嵌入组件的id" contenteditable="false"></span>（class 固定为 ${RICH_TEXT_ANCHOR_CLASS}，span 内为空，不要自己往 span 里塞内容或图片）。锚点的 data-embed-id 必须与 embeds 数组里某个嵌入组件的 id 完全一致且一一对应；embeds 里有几个组件，content 里就应有对应个数的 data-embed-id 锚点（不需要混排锚点的普通正文段落不受限）。`,
    '',
    '八、常用组件精确字段模板（严格按字段名与类型写，禁止自造字段名）',
    '1. 所有组件共同基础字段：{ id, type, name:"中文显示名", x:0, y:0, width:内容宽数值, height:高度数值（自动高度写0）, zIndex:父zIndex+1, parentId:"父容器id", flowPlacement:"flow", margin:{top:0,right:0,bottom:0,left:0}, padding:{top:数值,right:数值,bottom:数值,left:数值}, borderColor:"#DCDFE6", borderWidth:0, borderStyle:"solid", backgroundColor:"transparent", content:"" }。注意 x/y 四个 margin/padding 方向值必须是有限数字，不能写字符串或 null。',
    '2. 主题令牌 ContainerProps.theme：8 个颜色键必须齐全，并按第九节视觉风格写入排版键（fontHeading、fontBody、headingWeight、fontSizeH2、fontSizeH3、fontSizeBody、lineHeightBody、headingDecor、radius、cardShadow；全篇各页根容器一致）。颜色键：{ "ink":"#1F2937"（正文主色）, "paper":"#FFFFFF"（纸面底色）, "accent":"#2F6BFF"（强调色）, "muted":"#6B7280"（次要灰）, "line":"#E5E7EB"（分割线/边框）, "success":"#15803D"（正向/上涨绿）, "warning":"#B45309"（警示琥珀）, "danger":"#DC2626"（风险/下跌红） }。例如金墨纸色可用 ink:"#2B2620", paper:"#F7F4ED", accent:"#8A6A24", muted:"#7A7265", line:"#E3DDD0", success:"#3F6B4F", warning:"#A66A1F", danger:"#B23B3B"。各子组件的 accentColor 尽量留空字符串 "" 让它自动跟随容器 theme.accent（换主题不返工），不要硬编码蓝色。',
    '3. statGrid：{ type:"statGrid", title:"可选看板标题", items:[{ id:"stat_UUID", value:128.5 或 "字符串原样展示", unit:"亿", prefix:"¥", label:"指标名称", note:"同比口径/补充说明", trendMode:"manual"|"auto", compareValue:114.06, trendDecimals:1, trend:"+12.5%", trendDirection:"up"|"down"|"flat", color:"" }], columns:"auto" 或 2|3|4, variant:"plain"|"card"|"dark", numberFont:"sans"|"serif"|"mono", decimals:1, thousandSeparator:true, accentColor:"", align:"left"|"center"|"right" }，height:0。规则：trendMode 默认 "manual"（显示 trend + trendDirection）；同比/环比用 "auto" + compareValue（当前 value 与基期 compareValue 均为有效数字且 compareValue!==0 时自动算 (value-compareValue)/|compareValue|*100%，按 trendDecimals 0–4 位小数输出 ±x.x% 与箭头/颜色；compareValue 支持带逗号字符串；基期为 0 或非数字时回退手填 trend/trendDirection，因此基期为 0 必须直接用 manual）。',
    '4. table：{ type:"table", columns:[{ id:"column_UUID", title:"表头名", width:权重如1或2, align:"left"|"center"|"right", type:"text"|"number", decimals:数值列小数位或null, thousandSeparator:true }], rows:[{ id:"row_UUID", cells:[ 与 columns 按索引一一对应的单元格数组！ { id:"cell_UUID", title:"单元格主文本/数值字符串", subtitle:"副标题说明（可空字符串）", iconUrl:"", titleColor:"", subtitleColor:"", note:"可选备注小字", source:"可选来源文字", sourceUrl:"可选来源URL", rowspan:3, colspan:1 } ] }], headerHeight:48, bodyRowHeight:56, headerBgColor:"#F5F7FA", headerTextColor:"#303133", textColor:"#606266", subtitleColor:"#909399", zebra:true, density:"compact"|"normal"|"loose", maxBodyHeight:0, stickyHeader:false, showCellNote:true, showCellSource:true }。关键提醒：Table 的 row.cells 是数组（顺序对应 columns[i]），cells 数量必须等于 columns 数量；合并为非破坏性原生 rowspan/colspan（默认 1，可不写）：首列分区纵向合并只需给该分区首行首格写 "rowspan": 3，被覆盖行同列位置仍在 cells 原索引保留一个单元格对象（其文字原样保留，渲染自动跳过且支持取消合并恢复）；横向合并写 "colspan": 2；row.cells 数量仍必须等于 columns.length，跨度不要越界或与其他合并重叠。金额/数值列设 type:"number"、align:"right"、decimals 与 thousandSeparator，且该列单元格 title 写纯数字字符串如 "1285000"（不要带货币符号，货币单位写在列头 title 如“营收（亿元）”）。',
    '5. comparisonBoard：{ type:"comparisonBoard", title:"对比主题标题", subtitle:"副标题/对比视角说明", columnMinWidth:0, columns:[ 2 到 8 列：{ id:"col_UUID", title:"列头名称（如 公司A / 公司B / 监管口径）", date:"可选日期", width:1, color:"#1f2937", bgColor:"#f6f7f9", textColor:"#1f2937" } ], sections:[{ id:"section_UUID", title:"分区标题（如 核心指标 / 战略表述）", rows:[{ id:"row_UUID", cells:{ "列1的id": { "title":"该列内容", "subtitle":"可选副标题", "logos":["可选标签如Reuters"], "richText":"可选富文本HTML如<p><strong>重点</strong>说明</p>（trim非空时优先于title/subtitle渲染，导入经DOMPurify清洗）", "embeds":[ /* 可选内嵌图表：完整图表组件对象（type 只能是下方 10 种图表之一），height 建议 240–320，id 全篇唯一，不要写 parentId */ ] }, "列2的id": { "title":"该列内容" } }, source:"可选行级来源说明", highlightColumnId:"需要高亮差异的列id或空字符串" }] }] }，height:0。关键规则：① comparisonBoard 的 row.cells 与 table 不同——它是以 column.id 为 key 的对象（Record）而不是数组！cells 的 key 必须严格等于本组件 columns 里定义的 id，highlightColumnId 也必须等于某列 id。② 列数 2–8 列（编辑器最多加到 8 列；>4 列自动在组件内部横向滚动防挤压，columnMinWidth 可给 120–240 指定单列最小像素宽，0 为自动 150；窄屏 stack 自动纵向堆叠全部列）。③ 单元格 embeds 只允许 10 种图表类型（lineChart/barChart/areaChart/candlestickChart/treemapChart/pieChart/radarChart/gaugeChart/matrixChart/pictorialBarChart），非图表类型（table/noteList/richText/callout 等）会阻断导入；cell.embeds 里的图表对象只放在 cells 中，严禁重复放进 page.components，也不用写 parentId 或正文 data-embed-id 锚点；所有 cell embeds 的 id 与全篇所有组件 id 互不重复（导入全局查重，重复阻断）。④ 单元格 richText 只写安全排版标签（p/strong/em/ul/ol/li/a/br 等），禁止 script/style/iframe/on* 属性与 javascript: 链接；richText 为空时可省略该键。',
    '6. sourceList：{ type:"sourceList", title:"参考来源", items:[ { id:"source_UUID", title:"真实标题", publisher:"发布机构", date:"YYYY-MM-DD", url:"https://...", type:"official"|"financial"|"registry"|"media"|"other", verificationStatus:"confirmed"|"reported"|"disputed"|"unverified", note:"可选备注" } ], showType:true, showPublisher:true, showVerificationStatus:true, showNumber:true }，height:0。date/publisher 保持精简以便单行展示。',
    '7. noteList：{ type:"noteList", title:"推断与未核实说明", items:[ { id:"note_UUID", kind:"inference"|"unverified", label:"可选短标签（可省略）", content:"推断依据/未核实说明正文", sourceId:"可选关联 SourceItem.id（可省略）" } ], showSource:true, showBodyLocate:true, accentColor:"", autoHeight:0 }，height:0。正文角标固定写 <sup class="rich-text-note" data-note-id="对应NoteItem.id" contenteditable="false">[推断 1]</sup>，方括号内文字仅作占位（系统保存/导入时重写为 [推断 n]/[未核实 n]/[label n]，断链显示 [!]）；所有 NoteItem.id 全篇唯一，正文每个 data-note-id 必须能在某个 noteList.items[].id 中找到（0 断链），NoteItem.sourceId 非空时必须对应存在的 SourceItem.id；noteList 只能放在 page.components（设 parentId 为根容器或子容器 id），严禁放进 RichText.embeds。',
    '',
    '九、版式方向、视觉风格与章节版式节奏专项要求',
    buildDirectionGuide(merged.layoutDirection),
    '',
    buildVisualStyleGuide(merged.visualStyle),
    '',
    ...LAYOUT_RHYTHM_RULES,
    '',
    '十、输出前自检清单（逐项确认全部满足后再输出 JSON）',
    '1. JSON 可被 JSON.parse 直接解析：首字符是 {、尾字符是 }，无 Markdown 围栏、无解释文字、无注释、无尾逗号、字符串内双引号已转义。',
    '2. 顶层 schemaVersion===2、title 非空、status:"pending_review"、origin:"ai"；pages 非空且页数符合期望范围（或内容逻辑），每页 id（page_...）唯一、paperPreset/orientation 全篇统一合法。',
    '3. 每页 components 包含且仅包含 1 个无 parentId 的顶层根容器（type:"container"），且 page.containerConfig 为该根容器的完整深拷贝；其余所有子组件 parentId 均指向本页某个 container 的 id（无跨页 parentId、无自引用、无环、无指向非容器）。',
    `4. 全文档所有组件 id（含 RichText.embeds 与对照板 cell.embeds 内的组件）互不重复且符合 组件type_UUID；组件 type 全部在 ${allTypeCount} 种白名单内（不含任何臆造类型名）；所有 x/y/width/height/zIndex 及 margin/padding 四方向值都是有限数字。`,
    `5. 流式子组件均有 flowPlacement:"flow"、垂直 margin 为 0；${AUTO_HEIGHT_COMPONENT_TYPES.length} 种自动高度组件 height:0（flow 根容器也 height:0），非自动高度组件给了合理固定 height；多栏使用横向 flow 子容器而非 absolute 子容器。`,
    '6. 所有 sectionHeading 的 anchorId（及任何显式 anchorId）非空、全文档唯一且只含 [A-Za-z0-9_-]。',
    '7. 全文至少包含 1 个 sourceList，信源总数满足 minSources 要求；所有 SourceItem.id 全文档非空唯一，url 均为真实检索到的链接；每个 SourceItem.verificationStatus 已按 confirmed/reported/disputed/unverified 如实标注，传闻与争议显著标注（timeline status:"rumor"/"unverified"）。若正文使用了推断/未核实说明角标 <sup class="rich-text-note" data-note-id="..." contenteditable="false">，则必须有对应 noteList 组件（长文建议文末 sourceList 旁放 1 个 noteList），所有 NoteItem.id 全文档非空唯一（note_UUID 前缀）、每个 data-note-id 0 断链、NoteItem.sourceId 非空时指向存在的 SourceItem.id，且 noteList 绝不放进 RichText.embeds。',
    '8. 正文每个 <sup class="rich-text-cite" data-cite-id="..." contenteditable="false">[n]</sup> 的 data-cite-id 都能在 SourceList.items[].id 中找到（0 断链），引用上标放在对应事实/数字/引语之后；严禁编造事实、数字、引语或 URL。',
    `9. 富文本 content 与对照板 cell.richText 均无 script/style 标签、无 iframe/form、无 on* 事件属性、无 javascript: 链接；所有图片/视频/链接字段无 javascript:/vbscript: 协议；若使用富文本嵌入，仅用 ${EMBEDDABLE_RICH_TEXT_TYPES.length} 种白名单类型，嵌入组件仅在 embeds 中且每个 embed 在正文有对应 data-embed-id 锚点；对照板列数在 2–8 列、row.cells 是以 column.id 为 key 的对象（非数组），cell.embeds 若使用仅限 ${COMPARISON_CELL_EMBEDDABLE_TYPES.length} 种图表类型、不设 parentId、无 data-embed-id、ID 全篇唯一且绝不重复放进 page.components。`,
    '10. 各页根容器 theme 令牌（8 色 + 排版键）一致，组件 accentColor 大多留空跟随主题；相邻一级章节版式型不同、正文页数 ≥3 时全篇至少出现 4 种版式型，没有连续 3 个以上无版式变化的全宽等宽组件；排版整洁，无大段重复内容。',
  ].join('\n');
}

/** 生成 Article v2 多页结构的 JSON Schema（draft-07） */
export function buildArticleJsonSchema(): Record<string, unknown> {
  const boxSchema = {
    type: 'object',
    properties: {
      top: { type: 'number' },
      right: { type: 'number' },
      bottom: { type: 'number' },
      left: { type: 'number' },
    },
    additionalProperties: true,
  };

  const componentSchema: Record<string, unknown> = {
    type: 'object',
    required: ['id', 'type'],
    additionalProperties: true,
    description:
      '组件通用结构。id 全文档唯一（建议 type_UUID，含 RichText.embeds 内嵌组件）；type 限全部组件白名单。所有非根组件必须写 parentId 指向本页某 container.id（禁止跨页/自引用/循环）。flow 子组件写 flowPlacement="flow"、垂直 margin=0；自动高度组件与 flow 容器 height 写 0，非自动高度组件（图片/视频/图表/封面/关系图等）写准确像素高度。content 对 richText 为 HTML 正文（引用写 <sup class="rich-text-cite" data-cite-id="sourceId" contenteditable="false">[n]</sup>），对 text/socialPostCard 为文本。embeds 仅允许白名单类型。',
    properties: {
      id: { type: 'string', minLength: 1, description: '全局唯一组件 ID（type_UUID）' },
      type: {
        type: 'string',
        enum: Object.values(ComponentType),
        description: '组件白名单类型之一',
      },
      name: { type: 'string' },
      parentId: {
        type: 'string',
        description: '父容器组件 ID（必须同页且 type=container；页面顶层根容器不写此字段）',
      },
      flowPlacement: { type: 'string', enum: ['flow', 'absolute'] },
      flowFullBleed: { type: 'boolean' },
      x: { type: 'number' },
      y: { type: 'number' },
      width: { type: 'number' },
      height: { type: 'number', description: '0 表示自动高度（仅自动高度类型与 flow 容器可用 0）' },
      zIndex: { type: 'number' },
      margin: boxSchema,
      padding: boxSchema,
      borderColor: { type: 'string' },
      borderWidth: { type: 'number' },
      borderStyle: { type: 'string' },
      backgroundColor: { type: 'string' },
      theme: {
        type: 'object',
        description:
          '仅容器组件使用。8 个颜色键必填：ink/paper/accent/muted/line/success/warning/danger；可选排版键：fontHeading、fontBody（CSS font-family 值）、headingWeight、fontSizeH2、fontSizeH3、fontSizeBody、lineHeightBody、headingDecor（divider/top-rule/left-bar/underline/double-rule/plain）、radius、cardShadow（none/soft/strong）',
        properties: {
          ink: { type: 'string' },
          paper: { type: 'string' },
          accent: { type: 'string' },
          muted: { type: 'string' },
          line: { type: 'string' },
          success: { type: 'string' },
          warning: { type: 'string' },
          danger: { type: 'string' },
          fontHeading: { type: 'string' },
          fontBody: { type: 'string' },
          headingWeight: { type: 'number', minimum: 100, maximum: 900 },
          fontSizeH2: { type: 'number' },
          fontSizeH3: { type: 'number' },
          fontSizeBody: { type: 'number' },
          lineHeightBody: { type: 'number' },
          headingDecor: { type: 'string', enum: ['divider', 'top-rule', 'left-bar', 'underline', 'double-rule', 'plain'] },
          radius: { type: 'number', minimum: 0 },
          cardShadow: { type: 'string', enum: ['none', 'soft', 'strong'] },
        },
      },
      content: { type: 'string' },
      includeRichTextHeadings: { type: 'boolean', description: 'toc 是否收录富文本 h2/h3 与 data-toc-level 标记小标题（默认 true）' },
      sourceNote: { type: 'string', description: '图表数据来源/脚注（纯文本支持换行）或档案卡资料来源说明' },
      sourceUrl: { type: 'string', description: '可选来源原文链接（禁止 javascript:/vbscript: 等危险协议）' },
      yAxisType: { type: 'string', enum: ['value', 'log'], description: '折线/柱状/面积主数值轴刻度类型（log 为 logBase:10，数据须 >0；横向柱状作用于数值横轴）' },
      dualYAxis: { type: 'boolean', description: '是否启用双 Y 轴（仅纵向 line/bar/area 生效，横向柱状回退单轴）' },
      secondaryYAxisType: { type: 'string', enum: ['value', 'log'], description: '双 Y 轴右轴刻度类型（log 时数据须 >0）' },
      secondaryUnit: { type: 'string', description: '双 Y 轴右轴单位/名称' },
      anchorId: {
        type: 'string',
        pattern: '^[A-Za-z0-9_-]+$',
        description: '全文档唯一锚点 ID（仅字母数字下划线连字符），sectionHeading 必填',
      },
      embeds: {
        type: 'array',
        description: `嵌入组件数组：RichText.embeds 仅 ${EMBEDDABLE_RICH_TEXT_TYPES.length} 种白名单类型（组件 id 与正文 data-embed-id 锚点对应，noteList/sourceList/table/图表/关系图禁止放入）；对照板 ComparisonCellData.embeds 仅 ${COMPARISON_CELL_EMBEDDABLE_TYPES.length} 种图表类型（ID 全篇唯一、无 parentId、不用 data-embed-id、不重复放进 page.components）`,
        items: { type: 'object', required: ['id', 'type'] },
      },
      items: { type: 'array', description: 'statGrid / sourceList / noteList / eventStream 等的条目数组；noteList.items 为 NoteItem：{ id:"note_UUID（全篇唯一）", kind:"inference"|"unverified", label?:string, content:string, sourceId?:string }，正文用 sup.rich-text-note[data-note-id] 引用且 0 断链' },
      nodes: { type: 'array', description: '时间线节点 / 关系图节点（{id,text,...}）/ 桑基图节点（{ id:"node_UUID", name, color? }）数组' },
      lines: { type: 'array' },
      links: {
        type: 'array',
        description: 'sankeyChart 流量连线数组：[{ source:"nodes[].id", target:"另一nodes[].id且不等于source", value:正有限数>0, label?:"可选说明" }]，无 id 字段，整体须无环（DAG），同一(source,target)不重复',
      },
      points: {
        type: 'array',
        description: 'quadrantBubbleChart 数据点数组：[{ id:"point_UUID（组件内唯一）", name:string, x:有限数, y:有限数, size?:正数映射气泡直径, group?:分组名, color?:颜色, note?:tooltip纯文本说明 }]',
      },
      lanes: {
        type: 'array',
        description: 'ganttChart 泳道数组（至少 1 条）：[{ id:"lane_UUID（组件内唯一）", name:string, color?:string }]',
      },
      tasks: {
        type: 'array',
        description: 'ganttChart 任务数组：[{ id:"task_UUID（组件内唯一）", laneId:"对应lanes[].id", name:string, startTime:"YYYY-MM-DD或ISO时间", endTime:"YYYY-MM-DD（含当天）或ISO时间且晚于startTime", owner?:string, progress?:0-100数值, dependencies?:前置任务task.id字符串数组, color?:string }]',
      },
      groups: { type: 'array' },
      columns: {
        description: 'table 的列定义数组，或 comparisonBoard 的 2–8 列定义数组（>4 列组件内横向滚动），或 statGrid 列数',
      },
      columnMinWidth: { type: 'number', minimum: 0, maximum: 400, description: 'comparisonBoard 单列最小宽度 px（0 自动默认 150；>0 或列数 >4 时组件内横滚）' },
      richText: { type: 'string', description: 'comparisonBoard 单元格可选富文本 HTML（非空优先于 title/subtitle 渲染，导入经 sanitizeRichTextHtml 清洗）' },
      rows: { type: 'array', description: 'table.rows[].cells 为长度等于 columns.length 的数组；单元格可选 rowspan/colspan（正整数默认 1）实现非破坏合并，被覆盖格保留在原 cells 索引位置且文字不删除' },
      sections: { type: 'array', description: 'comparisonBoard.sections[].rows[].cells 为按 column.id 键控的 Record 对象（非数组），单元格含 title/subtitle/logos/richText?/embeds?（embeds 仅 10 种图表）' },
    },
  };

  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://nextdoccreator.local/schemas/article-v2.schema.json',
    title: 'NextDocCreator Article Schema v2',
    description:
      '多页文章 canonical v2 结构。pages 为唯一组件数据源；每页 components 为扁平数组（含顶层根容器与嵌套子组件），通过 parentId 表达父子归属。导入创建新文档时系统会分配新文章 ID 并按用户选择设置 status。',
    type: 'object',
    required: ['title', 'pages'],
    additionalProperties: true,
    properties: {
      schemaVersion: {
        type: 'number',
        default: 2,
        maximum: 2,
        description: '数据结构版本，固定为 2',
      },
      id: { type: 'string', description: '文章 ID（创建新文档导入时由系统重新生成）' },
      title: { type: 'string', minLength: 1, description: '文档标题（trim 后非空）' },
      creator: { type: 'string', default: 'AI 生成' },
      status: {
        type: 'string',
        enum: ['draft', 'pending_review', 'published'],
        default: 'pending_review',
      },
      origin: { type: 'string', enum: ['ai', 'manual'], default: 'ai' },
      reviewComment: { type: 'string' },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' },
      pageChrome: {
        type: 'object',
        additionalProperties: false,
        properties: {
          showHeader: { type: 'boolean' },
          headerText: { type: 'string' },
          showFooter: { type: 'boolean' },
          showPageNumber: { type: 'boolean' },
        },
      },
      pages: {
        type: 'array',
        minItems: 1,
        description: '正文页面列表（至少 1 页）',
        items: {
          type: 'object',
          required: ['id', 'components'],
          additionalProperties: true,
          properties: {
            id: { type: 'string', minLength: 1, description: '页唯一 ID（page_UUID）' },
            title: { type: 'string', description: '页标题' },
            paperPreset: {
              type: 'string',
              enum: ['a4', 'letter', 'slide16x9', 'slide4x3', 'mobile', 'custom'],
            },
            orientation: { type: 'string', enum: ['portrait', 'landscape'] },
            containerConfig: {
              type: 'object',
              description: '本页顶层根容器的深拷贝（components 中根容器变更后同步）',
            },
            components: {
              type: 'array',
              minItems: 1,
              items: componentSchema,
              description: '本页扁平组件列表（首项建议为顶层根容器），数组顺序即 flow 阅读顺序',
            },
          },
        },
      },
      cover: {
        type: 'object',
        description:
          '可选文档封面图独立编辑区（结构同单个 page，默认 custom、portrait、320×540；组件/页 ID 与锚点须与正文全篇唯一，不计入正文 pages 页数）',
        required: ['id', 'components'],
        additionalProperties: true,
        properties: {
          id: { type: 'string', minLength: 1, description: '封面页唯一 ID（不得与正文页 ID 重复）' },
          title: { type: 'string', default: '封面图' },
          paperPreset: {
            type: 'string',
            enum: ['custom', 'a4', 'letter', 'slide16x9', 'slide4x3', 'mobile'],
            default: 'custom',
          },
          orientation: { type: 'string', enum: ['portrait', 'landscape'], default: 'portrait' },
          containerConfig: { type: 'object' },
          components: {
            type: 'array',
            minItems: 1,
            items: componentSchema,
          },
        },
      },
    },
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 生成最小合法双页示例模板（演示根容器、章节标题、富文本引用、数字看板、引文卡与信源列表） */
export function buildExampleArticleJson(brief?: Partial<AiCreationBrief>): Article {
  const merged: AiCreationBrief = { ...DEFAULT_AI_CREATION_BRIEF, ...(brief ?? {}) };
  let paperPreset: PagePaperPreset = PagePaperPreset.A4;
  let orientation: PageOrientation = 'portrait';

  if (merged.layoutDirection === 'ppt-16x9') {
    paperPreset = PagePaperPreset.Slide16x9;
    orientation = 'landscape';
  } else if (merged.layoutDirection === 'mobile') {
    paperPreset = PagePaperPreset.Mobile;
    orientation = 'portrait';
  }

  const rawTopic = (merged.topic ?? '').trim();
  const topicLabel = rawTopic || '示例主题（请替换为真实主题）';
  const articleTitle = rawTopic
    ? `${rawTopic}（AI 创作示例模板）`
    : 'AI 创作多页文档示例模板（导入后请替换内容）';

  const page1: ArticlePage = createArticlePage({
    title: `${topicLabel}：背景与核心脉络（示例页）`,
    paperPreset,
    orientation,
  });
  const page2: ArticlePage = createArticlePage({
    title: '观点摘录与信源列表（示例页）',
    paperPreset,
    orientation,
  });

  // 指定了具体视觉风格时，示例模板直接套用该风格的 theme 令牌（agent-choice 保持默认外观）
  const stylePreset = findVisualStylePreset(merged.visualStyle);
  const themeTokens: ContainerThemeTokens = stylePreset
    ? { ...DEFAULT_CONTAINER_THEME, ...stylePreset.tokens }
    : { ...DEFAULT_CONTAINER_THEME };
  const root1 = page1.components[0] as ContainerProps;
  const root2 = page2.components[0] as ContainerProps;
  for (const root of [root1, root2]) {
    root.theme = { ...themeTokens };
    if (paperPreset === PagePaperPreset.Mobile) {
      root.padding = { top: 24, right: 20, bottom: 24, left: 20 };
    }
  }

  const contentWidthOf = (root: ContainerProps): number =>
    root.width - root.padding.left - root.padding.right;

  const prepareChild = (
    comp: ComponentProps,
    root: ContainerProps,
  ): ComponentProps => {
    comp.parentId = root.id;
    comp.flowPlacement = 'flow';
    comp.x = 0;
    comp.y = 0;
    comp.width = contentWidthOf(root);
    comp.height = 0;
    comp.zIndex = (root.zIndex || 1) + 1;
    comp.margin = { top: 0, right: 0, bottom: 0, left: 0 };
    return comp;
  };

  // 第 1 页：sectionHeading + richText（含引用上标）+ statGrid（明确标注示例占位）
  const heading1 = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.SectionHeading,
      `sectionHeading_${uuidv4()}`,
    ),
    root1,
  ) as SectionHeadingProps;
  heading1.level = 2;
  heading1.index = '01';
  heading1.anchorId = 'sec-01';
  heading1.title = `${topicLabel}：背景与核心问题（示例章节）`;
  heading1.intro = '本页演示章节标题、富文本引用上标与数字看板的组合（占位内容非检索事实）。';
  heading1.englishLabel = 'EXAMPLE SECTION 01';

  const richText1 = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.RichText,
      `richText_${uuidv4()}`,
    ),
    root1,
  ) as RichTextProps;
  richText1.content = `<p>本段为「${escapeHtml(topicLabel)}」的结构演示文本（示例占位内容，非真实检索结论）。正式生成时，请在此撰写经过交叉核验的事实陈述，并紧跟对应来源的引用上标<sup class="rich-text-cite" data-cite-id="source_example_1" contenteditable="false">[1]</sup>。</p><p><strong>模板使用提示：</strong>请在外部 AI 智能体完成联网检索与核验后，将其返回的纯 JSON 粘贴到第 2 步导入；本段及数字看板中的占位文字请在正式文档中全部替换。</p>`;
  richText1.embeds = [];

  const statGrid = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.StatGrid,
      `statGrid_${uuidv4()}`,
    ),
    root1,
  ) as StatGridProps;
  statGrid.title = '关键指标看板示例（占位演示）';
  statGrid.columns = 3;
  statGrid.variant = 'card';
  statGrid.items = [
    {
      id: `stat_${uuidv4()}`,
      value: '示例',
      unit: '',
      prefix: '',
      label: '指标一（示例占位）',
      note: '示例数据（导入后请替换）',
      trend: '',
      trendDirection: 'flat',
    },
    {
      id: `stat_${uuidv4()}`,
      value: '示例',
      unit: '',
      prefix: '',
      label: '指标二（示例占位）',
      note: '示例数据（导入后请替换）',
      trend: '',
      trendDirection: 'flat',
    },
    {
      id: `stat_${uuidv4()}`,
      value: '示例',
      unit: '',
      prefix: '',
      label: '指标三（示例占位）',
      note: '示例数据（导入后请替换）',
      trend: '',
      trendDirection: 'flat',
    },
  ];

  // 第 2 页：sectionHeading sec-02 + quoteCard + sourceList
  const heading2 = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.SectionHeading,
      `sectionHeading_${uuidv4()}`,
    ),
    root2,
  ) as SectionHeadingProps;
  heading2.level = 2;
  heading2.index = '02';
  heading2.anchorId = 'sec-02';
  heading2.title = '引语摘录与信源核验（示例章节）';
  heading2.intro = '';
  heading2.englishLabel = 'EXAMPLE SECTION 02';

  const quoteCard = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.QuoteCard,
      `quoteCard_${uuidv4()}`,
    ),
    root2,
  ) as QuoteCardProps;
  quoteCard.quote =
    '此处为引文卡示例占位文字：正式生成时请替换为带来源的公开原话，切勿改写或虚构发言。';
  quoteCard.author = '示例发言人（占位）';
  quoteCard.role = '';
  quoteCard.source = '示例占位来源（请替换）';
  quoteCard.sourceUrl = 'https://example.com/';
  quoteCard.theme = 'light';
  quoteCard.size = 'md';

  const sourceList = prepareChild(
    createDefaultPropsForComponentType(
      ComponentType.SourceList,
      `sourceList_${uuidv4()}`,
    ),
    root2,
  ) as SourceListProps;
  sourceList.title = '参考来源（示例占位，请替换为真实检索结果）';
  sourceList.items = [
    {
      id: 'source_example_1',
      title: '示例占位来源（请替换为真实检索到的资料标题）',
      publisher: '示例占位来源（请替换）',
      url: 'https://example.com/',
      type: 'other',
      verificationStatus: 'unverified',
      note: '示例来源占位，请替换为真实检索链接',
    },
  ];

  page1.components.push(heading1, richText1, statGrid);
  page2.components.push(heading2, quoteCard, sourceList);
  page1.containerConfig = JSON.parse(JSON.stringify(root1)) as ContainerProps;
  page2.containerConfig = JSON.parse(JSON.stringify(root2)) as ContainerProps;

  const nowIso = new Date().toISOString();
  return {
    id: uuidv4(),
    title: articleTitle,
    creator: 'AI 生成',
    createdAt: nowIso,
    updatedAt: nowIso,
    schemaVersion: CURRENT_ARTICLE_SCHEMA_VERSION,
    pages: [page1, page2],
    status: ArticleStatus.PendingReview,
    reviewComment: '',
    origin: 'ai',
    pageChrome: { ...DEFAULT_ARTICLE_PAGE_CHROME },
  };
}
