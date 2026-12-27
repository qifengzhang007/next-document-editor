import {
  DEFAULT_CONTAINER_THEME,
  DEFAULT_THEME_TYPOGRAPHY,
  ThemeCardShadow,
  ThemeHeadingDecor,
} from '../types/article';
import type {
  ContainerThemeTokens,
  ThemeColorKey,
  ThemeTypographyKey,
} from '../types/article';

/** 视觉风格 key（classic 为既有默认外观） */
export const VisualStyleKey = {
  Classic: 'classic',
  EditorialMagazine: 'editorial-magazine',
  Newspaper: 'newspaper',
  AnnualReport: 'annual-report',
  Academic: 'academic',
  Minimal: 'minimal',
  Sketchbook: 'sketchbook',
  DarkTech: 'dark-tech',
  /** 由 Agent 根据题材在 7 种风格中自行选择 */
  AgentChoice: 'agent-choice',
} as const;
export type VisualStyleKey = (typeof VisualStyleKey)[keyof typeof VisualStyleKey];

/** 单个视觉风格预设 */
export interface VisualStylePreset {
  key: Exclude<VisualStyleKey, 'agent-choice'>;
  name: string;
  /** 一句话风格描述（界面与提示词共用） */
  summary: string;
  /** 排版与组件选型要点（写入 AI 提示词） */
  layoutHints: string;
  tokens: ContainerThemeTokens;
}

const SANS_CN = "'Helvetica Neue', Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif";
const SERIF_CN = "Georgia, 'Times New Roman', 'Songti SC', 'SimSun', serif";
const SERIF_TIMES = "'Times New Roman', 'Songti SC', SimSun, serif";

/** 7 种视觉风格预设 */
export const VISUAL_STYLE_PRESETS: VisualStylePreset[] = [
  {
    key: VisualStyleKey.EditorialMagazine,
    name: '杂志编辑风',
    summary: '衬线大标题 + 无衬线正文，暖白纸面，红色点睛',
    layoutHints:
      '大标题压阵、留白充足：章节标题用 top-rule 细线；每章至少一处“大图 + 文字环绕”（richText embeds 内嵌 image，richTextLayout.wrapMode="around"）；关键引语用 size:"lg" 的 quoteCard 独占一段并设为内容宽的 70–80%；图文双栏用横向 flow 子容器按 1.2:1 分配。',
    tokens: {
      ink: '#1A1A1A',
      paper: '#FBFAF7',
      accent: '#C8102E',
      muted: '#6B6B6B',
      line: '#D9D4CB',
      success: '#1F7A4D',
      warning: '#B45309',
      danger: '#B91C1C',
      fontHeading: SERIF_CN,
      fontBody: SANS_CN,
      headingWeight: 700,
      fontSizeH2: 34,
      fontSizeH3: 20,
      fontSizeBody: 16,
      lineHeightBody: 1.9,
      headingDecor: ThemeHeadingDecor.TopRule,
      radius: 2,
      cardShadow: ThemeCardShadow.None,
    },
  },
  {
    key: VisualStyleKey.Newspaper,
    name: '报刊风',
    summary: '新闻纸底色，衬线粗黑标题配上下双线，直角无阴影',
    layoutHints:
      '信息密度高、版面紧凑：flowGap 取 16–20；章节标题用 double-rule；多用横向 flow 子容器做 2–3 栏等分（如左事件流、中时间线、右表格）；表格 zebra:true、正文 15px；引语卡用 theme:"paper"；图片加 caption 图注并注明 credit。',
    tokens: {
      ink: '#111111',
      paper: '#F4F1E8',
      accent: '#8B1A1A',
      muted: '#555555',
      line: '#B9B3A4',
      success: '#1F6B45',
      warning: '#9A5B12',
      danger: '#A31621',
      fontHeading: SERIF_TIMES,
      fontBody: SERIF_TIMES,
      headingWeight: 900,
      fontSizeH2: 30,
      fontSizeH3: 18,
      fontSizeBody: 15,
      lineHeightBody: 1.75,
      headingDecor: ThemeHeadingDecor.DoubleRule,
      radius: 0,
      cardShadow: ThemeCardShadow.None,
    },
  },
  {
    key: VisualStyleKey.AnnualReport,
    name: '年报风',
    summary: '海军蓝标题配金色强调，小圆角浅阴影卡片，数据优先',
    layoutHints:
      '结论与数据先行：每章开头放 statGrid（variant:"card"）给 3–4 个核心指标，再接图表（lineChart/barChart）与 table；数据页用横向 flow 子容器按 1:2 分配（左结论 callout，右图表）；章节标题用 left-bar；quoteCard、profileCard 用 theme:"light"。',
    tokens: {
      ink: '#0F2740',
      paper: '#FFFFFF',
      accent: '#B08D2E',
      muted: '#5B6B7F',
      line: '#D8DFE8',
      success: '#15803D',
      warning: '#B45309',
      danger: '#DC2626',
      fontHeading: "'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      fontBody: "'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      headingWeight: 800,
      fontSizeH2: 26,
      fontSizeH3: 18,
      fontSizeBody: 15,
      lineHeightBody: 1.7,
      headingDecor: ThemeHeadingDecor.LeftBar,
      radius: 6,
      cardShadow: ThemeCardShadow.Soft,
    },
  },
  {
    key: VisualStyleKey.Academic,
    name: '学术风',
    summary: '白底黑字，无衬线粗体编号标题配宋体正文，零圆角',
    layoutHints:
      '以论证为主、装饰最少：章节标题用 plain 且 index 写 1、1.1 形式编号；正文段落长而完整，图表必须带 title 与 sourceNote 注记；表格用 density:"normal" 且首列左对齐；引语用 quoteCard theme:"paper"；不要使用社媒卡等口语化组件。',
    tokens: {
      ink: '#1A1A1A',
      paper: '#FFFFFF',
      accent: '#1F4E79',
      muted: '#595959',
      line: '#D0D0D0',
      success: '#1F6B45',
      warning: '#9A5B12',
      danger: '#A31621',
      fontHeading: SANS_CN,
      fontBody: SERIF_TIMES,
      headingWeight: 700,
      fontSizeH2: 22,
      fontSizeH3: 17,
      fontSizeBody: 15,
      lineHeightBody: 1.8,
      headingDecor: ThemeHeadingDecor.Plain,
      radius: 0,
      cardShadow: ThemeCardShadow.None,
    },
  },
  {
    key: VisualStyleKey.Minimal,
    name: '极简风',
    summary: '纯白底、中等字重大标题、短下划线、大量留白',
    layoutHints:
      '少即是多：flowGap 取 40–48，padding 取 72；正文与卡片组件 width 设为内容宽的 72–80%（靠左）；每页组件不超过 4–5 个；章节标题用 underline；不叠卡片，数据用 statGrid variant:"plain"；图片 height 给 420 以上做通栏（flowFullBleed:true）。',
    tokens: {
      ink: '#111111',
      paper: '#FFFFFF',
      accent: '#2563EB',
      muted: '#6B7280',
      line: '#E5E5E5',
      success: '#15803D',
      warning: '#B45309',
      danger: '#DC2626',
      fontHeading: SANS_CN,
      fontBody: SANS_CN,
      headingWeight: 500,
      fontSizeH2: 32,
      fontSizeH3: 18,
      fontSizeBody: 16,
      lineHeightBody: 1.75,
      headingDecor: ThemeHeadingDecor.Underline,
      radius: 4,
      cardShadow: ThemeCardShadow.None,
    },
  },
  {
    key: VisualStyleKey.Sketchbook,
    name: '手账手绘风',
    summary: '米黄纸面、楷体标题、橙色强调、大圆角卡片',
    layoutHints:
      '轻松亲切：章节标题用 left-bar 并写 index；多用 callout（tip/success）、quoteCard、imageGallery（columns:2）、handDrawnRelationGraph、orientation:"horizontal" 的 timeline；卡片组件 backgroundColor 用纸色或浅色块并配 boxBorderRadius；每章 1–2 张图。',
    tokens: {
      ink: '#3F3A34',
      paper: '#FFF9EE',
      accent: '#E0752D',
      muted: '#7A7167',
      line: '#E8DCC8',
      success: '#3F8F5A',
      warning: '#B7791F',
      danger: '#C0423A',
      fontHeading: "'KaiTi', 'STKaiti', 'Microsoft YaHei', serif",
      fontBody: "'Microsoft YaHei', 'PingFang SC', sans-serif",
      headingWeight: 700,
      fontSizeH2: 28,
      fontSizeH3: 19,
      fontSizeBody: 16,
      lineHeightBody: 1.9,
      headingDecor: ThemeHeadingDecor.LeftBar,
      radius: 14,
      cardShadow: ThemeCardShadow.Soft,
    },
  },
  {
    key: VisualStyleKey.DarkTech,
    name: '深色科技风',
    summary: '深灰蓝底、浅色文字、亮蓝强调，适合数据与演示',
    layoutHints:
      '深色版面：组件一律选深色变体（statGrid variant:"dark"、quoteCard theme:"dark"、profileCard theme:"dark"、chatDialog theme:"dark"、codeBlock theme:"dark"）；多用 comparisonBoard、mindMap、barChart/pieChart；不要放白底截图类图片，必要时用 image 组件加 padding；表格 headerBgColor 用 "#161B22"、zebra:false。',
    tokens: {
      ink: '#E6EDF7',
      paper: '#0D1117',
      accent: '#58A6FF',
      muted: '#8B949E',
      line: '#30363D',
      success: '#3FB950',
      warning: '#D29922',
      danger: '#F85149',
      fontHeading: "'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      fontBody: "'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      headingWeight: 800,
      fontSizeH2: 26,
      fontSizeH3: 18,
      fontSizeBody: 15,
      lineHeightBody: 1.75,
      headingDecor: ThemeHeadingDecor.Underline,
      radius: 8,
      cardShadow: ThemeCardShadow.None,
    },
  },
];

/** 既有默认外观（经典蓝 + 默认排版） */
export const DEFAULT_VISUAL_STYLE_PRESET: VisualStylePreset = {
  key: VisualStyleKey.Classic,
  name: '经典蓝',
  summary: '系统默认外观',
  layoutHints: '使用系统默认排版。',
  tokens: { ...DEFAULT_CONTAINER_THEME },
};

/** 属性面板可一键套用的全部风格预设（默认外观 + 7 种视觉风格） */
export const ALL_THEME_PRESETS: VisualStylePreset[] = [DEFAULT_VISUAL_STYLE_PRESET, ...VISUAL_STYLE_PRESETS];

/** 按 key 查找视觉风格预设（agent-choice 或未知 key 回落为 null） */
export function findVisualStylePreset(
  key: string | null | undefined,
): VisualStylePreset | null {
  return VISUAL_STYLE_PRESETS.find((item) => item.key === key) ?? null;
}

const THEME_COLOR_KEYS: ThemeColorKey[] = [
  'ink',
  'paper',
  'accent',
  'muted',
  'line',
  'success',
  'warning',
  'danger',
];

const HEADING_DECOR_VALUES = Object.values(ThemeHeadingDecor) as string[];
const CARD_SHADOW_VALUES = Object.values(ThemeCardShadow) as string[];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, min: number, max: number): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.min(max, Math.max(min, Math.round(num * 10) / 10));
}

/**
 * 合并多个主题令牌来源（后者覆盖前者）并逐字段清洗：
 * 颜色 8 键必填回落默认值；排版键非法时丢弃（渲染端回落组件默认样式）。
 */
export function mergeThemeTokens(...sources: Array<unknown>): ContainerThemeTokens {
  const merged: ContainerThemeTokens = { ...DEFAULT_CONTAINER_THEME };
  for (const source of sources) {
    if (!isPlainObject(source)) continue;
    for (const key of THEME_COLOR_KEYS) {
      const value = source[key];
      if (typeof value === 'string' && value.trim()) {
        merged[key] = value.trim();
      }
    }
    if (typeof source.fontHeading === 'string' && source.fontHeading.trim().length <= 300) {
      merged.fontHeading = source.fontHeading.trim();
    }
    if (typeof source.fontBody === 'string' && source.fontBody.trim().length <= 300) {
      merged.fontBody = source.fontBody.trim();
    }
    const weight = toFiniteNumber(source.headingWeight, 100, 900);
    if (weight !== null) merged.headingWeight = weight;
    const sizeH2 = toFiniteNumber(source.fontSizeH2, 18, 56);
    if (sizeH2 !== null) merged.fontSizeH2 = sizeH2;
    const sizeH3 = toFiniteNumber(source.fontSizeH3, 14, 40);
    if (sizeH3 !== null) merged.fontSizeH3 = sizeH3;
    const sizeBody = toFiniteNumber(source.fontSizeBody, 12, 24);
    if (sizeBody !== null) merged.fontSizeBody = sizeBody;
    const lineHeight = toFiniteNumber(source.lineHeightBody, 1.2, 2.4);
    if (lineHeight !== null) merged.lineHeightBody = lineHeight;
    if (typeof source.headingDecor === 'string' && HEADING_DECOR_VALUES.includes(source.headingDecor)) {
      merged.headingDecor = source.headingDecor as ContainerThemeTokens['headingDecor'];
    }
    const radius = toFiniteNumber(source.radius, 0, 48);
    if (radius !== null) merged.radius = radius;
    if (typeof source.cardShadow === 'string' && CARD_SHADOW_VALUES.includes(source.cardShadow)) {
      merged.cardShadow = source.cardShadow as ContainerThemeTokens['cardShadow'];
    }
  }
  return merged;
}

const CARD_SHADOW_CSS: Record<Exclude<ContainerThemeTokens['cardShadow'], undefined>, string> = {
  [ThemeCardShadow.None]: 'none',
  [ThemeCardShadow.Soft]: '0 4px 16px rgba(0, 0, 0, 0.08)',
  [ThemeCardShadow.Strong]: '0 10px 30px rgba(0, 0, 0, 0.14)',
};

/** 主题令牌 → `--article-*` CSS 变量（仅输出已提供的排版键，未提供的由组件样式回落） */
export function buildThemeCssVars(theme?: ContainerThemeTokens | null): Record<string, string> {
  if (!theme) return {};
  const vars: Record<string, string> = {
    '--article-ink': theme.ink,
    '--article-paper': theme.paper,
    '--article-accent': theme.accent,
    '--article-muted': theme.muted,
    '--article-line': theme.line,
    '--article-success': theme.success,
    '--article-warning': theme.warning,
    '--article-danger': theme.danger,
  };
  if (theme.fontHeading) vars['--article-font-heading'] = theme.fontHeading;
  if (theme.fontBody) vars['--article-font-body'] = theme.fontBody;
  if (theme.headingWeight !== undefined) vars['--article-heading-weight'] = String(theme.headingWeight);
  if (theme.fontSizeH2 !== undefined) vars['--article-font-size-h2'] = `${theme.fontSizeH2}px`;
  if (theme.fontSizeH3 !== undefined) vars['--article-font-size-h3'] = `${theme.fontSizeH3}px`;
  if (theme.fontSizeBody !== undefined) vars['--article-font-size-body'] = `${theme.fontSizeBody}px`;
  if (theme.lineHeightBody !== undefined) vars['--article-line-height-body'] = String(theme.lineHeightBody);
  if (theme.headingDecor) vars['--article-heading-decor'] = theme.headingDecor;
  if (theme.radius !== undefined) vars['--article-radius'] = `${theme.radius}px`;
  if (theme.cardShadow) vars['--article-card-shadow'] = CARD_SHADOW_CSS[theme.cardShadow];
  return vars;
}

/** 属性面板展示用：配色 + 排版令牌补齐默认值 */
export function withDefaultTypography(
  theme?: ContainerThemeTokens | null,
): Required<ContainerThemeTokens> {
  return { ...DEFAULT_CONTAINER_THEME, ...DEFAULT_THEME_TYPOGRAPHY, ...(theme ?? {}) };
}

export type { ThemeTypographyKey, ThemeColorKey };
