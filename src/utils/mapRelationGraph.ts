import { v4 as uuidv4 } from 'uuid';
import chinaMapUrl from '../assets/map/china.svg?url';
import chinaMapRaw from '../assets/map/china.svg?raw';
import { CHINA_PROVINCES } from '../assets/map/chinaProvinces';
import type { ChinaProvinceMeta } from '../assets/map/chinaProvinces';
import { LOCAL_DEMO_IMAGES } from './localMedia';
import type {
  MapCardImage,
  MapCardTextBlock,
  MapConnectionLine,
  MapInfoCard,
  MapRegionAnchor,
} from '../types/article';

/** 卡片文本段默认字体 */
const DEFAULT_MAP_FONT_FAMILY = 'Microsoft YaHei, PingFang SC, sans-serif';

/** 生成地图组件数据标识（anchor_UUID / card_UUID / line_UUID / text_UUID） */
export function createMapId(prefix: 'anchor' | 'card' | 'line' | 'text'): string {
  return `${prefix}_${uuidv4()}`;
}

/** 内置中国地图底图（画布坐标系 1000×820，url 用于 <img>，raw 用于内联 SVG） */
export const BUILTIN_CHINA_MAP = {
  width: 1000,
  height: 820,
  url: chinaMapUrl,
  raw: chinaMapRaw,
  provinces: CHINA_PROVINCES,
};

/** 省级行政区全称 → 简称 */
const PROVINCE_SHORT_NAMES: Record<string, string> = {
  北京市: '北京',
  天津市: '天津',
  河北省: '河北',
  山西省: '山西',
  内蒙古自治区: '内蒙古',
  辽宁省: '辽宁',
  吉林省: '吉林',
  黑龙江省: '黑龙江',
  上海市: '上海',
  江苏省: '江苏',
  浙江省: '浙江',
  安徽省: '安徽',
  福建省: '福建',
  江西省: '江西',
  山东省: '山东',
  河南省: '河南',
  湖北省: '湖北',
  湖南省: '湖南',
  广东省: '广东',
  广西壮族自治区: '广西',
  海南省: '海南',
  重庆市: '重庆',
  四川省: '四川',
  贵州省: '贵州',
  云南省: '云南',
  西藏自治区: '西藏',
  陕西省: '陕西',
  甘肃省: '甘肃',
  青海省: '青海',
  宁夏回族自治区: '宁夏',
  新疆维吾尔自治区: '新疆',
  台湾省: '台湾',
  香港特别行政区: '香港',
  澳门特别行政区: '澳门',
};

/** 省份全称转简称（如 江苏省→江苏、广西壮族自治区→广西），未知名称兜底去掉行政后缀 */
export function toProvinceShortName(fullName: string): string {
  const value = (fullName ?? '').trim();
  if (!value) {
    return '';
  }
  return PROVINCE_SHORT_NAMES[value] ?? value.replace(/(特别行政区|自治区|省|市)$/, '');
}

/** 按全称或简称查找内置地图省份元数据 */
export function findChinaProvince(name: string): ChinaProvinceMeta | undefined {
  const value = (name ?? '').trim();
  if (!value) {
    return undefined;
  }
  return CHINA_PROVINCES.find(
    (province) => province.name === value || toProvinceShortName(province.name) === value,
  );
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toPositiveNumber(value: unknown, fallback: number): number {
  const num = toFiniteNumber(value, fallback);
  return num > 0 ? num : fallback;
}

function toNonNegativeNumber(value: unknown, fallback: number): number {
  const num = toFiniteNumber(value, fallback);
  return num >= 0 ? num : fallback;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 补齐并校验单个区域锚点（兼容旧数据缺失字段） */
export function normalizeMapAnchor(anchor: Partial<MapRegionAnchor>): MapRegionAnchor {
  return {
    id: anchor.id || createMapId('anchor'),
    name: toText(anchor.name),
    x: Math.round(toFiniteNumber(anchor.x, 0)),
    y: Math.round(toFiniteNumber(anchor.y, 0)),
    color: toText(anchor.color),
    showLabel: anchor.showLabel !== false,
    ...(typeof anchor.size === 'number' && Number.isFinite(anchor.size) && anchor.size > 0
      ? { size: Math.round(anchor.size) }
      : {}),
  };
}

/** 补齐并校验卡片图片；无有效地址时返回 null */
export function normalizeMapCardImage(
  image: Partial<MapCardImage> | null | undefined,
): MapCardImage | null {
  if (!image || typeof image !== 'object') {
    return null;
  }
  const url = toText(image.url).trim();
  if (!url) {
    return null;
  }
  return {
    url,
    width: Math.round(toPositiveNumber(image.width, 120)),
    height: Math.round(toPositiveNumber(image.height, 80)),
    borderRadius: Math.round(toNonNegativeNumber(image.borderRadius, 0)),
    position: image.position === 'left' || image.position === 'right' ? image.position : 'top',
    fit: image.fit === 'contain' ? 'contain' : 'cover',
  };
}

/** 补齐并校验单个卡片文本段 */
export function normalizeMapCardTextBlock(block: Partial<MapCardTextBlock>): MapCardTextBlock {
  return {
    id: block.id || createMapId('text'),
    text: toText(block.text),
    fontFamily: toText(block.fontFamily) || DEFAULT_MAP_FONT_FAMILY,
    fontSize: Math.round(toPositiveNumber(block.fontSize, 13)),
    color: toText(block.color) || '#303133',
    bold: block.bold === true,
    italic: block.italic === true,
    underline: block.underline === true,
    align: block.align === 'center' || block.align === 'right' ? block.align : 'left',
    lineHeight: toPositiveNumber(block.lineHeight, 1.6),
  };
}

/** 补齐并校验单张图文卡片 */
export function normalizeMapCard(card: Partial<MapInfoCard>): MapInfoCard {
  return {
    id: card.id || createMapId('card'),
    x: Math.round(toFiniteNumber(card.x, 0)),
    y: Math.round(toFiniteNumber(card.y, 0)),
    width: Math.round(toPositiveNumber(card.width, 220)),
    image: normalizeMapCardImage(card.image),
    blocks: Array.isArray(card.blocks)
      ? card.blocks.filter(Boolean).map((block) => normalizeMapCardTextBlock(block))
      : [],
    backgroundColor: toText(card.backgroundColor) || '#ffffff',
    borderColor: toText(card.borderColor) || '#e4e7ed',
    borderWidth: Math.round(toNonNegativeNumber(card.borderWidth, 1)),
    borderRadius: Math.round(toNonNegativeNumber(card.borderRadius, 8)),
    padding: Math.round(toNonNegativeNumber(card.padding, 12)),
  };
}

/** 补齐并校验单条地图连线 */
export function normalizeMapLine(line: Partial<MapConnectionLine>): MapConnectionLine {
  return {
    id: line.id || createMapId('line'),
    anchorId: toText(line.anchorId),
    cardId: toText(line.cardId),
    label: toText(line.label),
    color: toText(line.color),
    ...(typeof line.width === 'number' && Number.isFinite(line.width) && line.width > 0
      ? { width: Math.round(line.width) }
      : {}),
    ...(typeof line.dashed === 'boolean' ? { dashed: line.dashed } : {}),
    ...(line.shape ? { shape: line.shape } : {}),
    ...(typeof line.startArrow === 'boolean' ? { startArrow: line.startArrow } : {}),
    ...(typeof line.endArrow === 'boolean' ? { endArrow: line.endArrow } : {}),
  };
}

/** 创建默认文本段（未传 id 时生成新标识） */
export function createDefaultMapTextBlock(
  partial: Partial<MapCardTextBlock> = {},
): MapCardTextBlock {
  return normalizeMapCardTextBlock(partial);
}

/** 创建默认图文卡片（宽 220、白底、1px 浅灰边框、圆角 8、内边距 12；默认含标题段 + 正文段） */
export function createDefaultMapCard(partial: Partial<MapInfoCard> = {}): MapInfoCard {
  const { blocks, ...rest } = partial;
  return normalizeMapCard({
    width: 220,
    backgroundColor: '#ffffff',
    borderColor: '#e4e7ed',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    ...rest,
    blocks: Array.isArray(blocks)
      ? blocks
      : [
          createDefaultMapTextBlock({ text: '卡片标题', fontSize: 18, color: '#1f2d3d', bold: true }),
          createDefaultMapTextBlock({ text: '卡片正文内容' }),
        ],
  });
}

/** 创建默认区域锚点（名称「区域」、坐标原点、颜色沿用组件级默认、显示名称标签） */
export function createDefaultMapAnchor(partial: Partial<MapRegionAnchor> = {}): MapRegionAnchor {
  return normalizeMapAnchor({
    name: '区域',
    x: 0,
    y: 0,
    color: '',
    showLabel: true,
    ...partial,
  });
}

/** 创建默认地图连线（锚点 → 卡片，无标签、颜色沿用组件级默认） */
export function createDefaultMapLine(
  anchorId: string,
  cardId: string,
  partial: Partial<MapConnectionLine> = {},
): MapConnectionLine {
  return normalizeMapLine({ anchorId, cardId, label: '', color: '', ...partial });
}

/** 示例卡片内容（省份 + 数量标题、正文段、高亮段、可选图片与摆放坐标） */
interface MapSampleCardInput {
  province: string;
  title: string;
  body: string[];
  highlight: string;
  imageName?: string;
  x: number;
  y: number;
}

/** 取本地演示素材地址（素材缺失时返回空字符串） */
function findDemoImageUrl(name: string): string {
  return LOCAL_DEMO_IMAGES.find((item) => item.name === name)?.url ?? '';
}

/** 创建示例卡片图片（120×80、圆角 6、置于文本上方） */
function createSampleImage(name: string): MapCardImage | null {
  const url = findDemoImageUrl(name);
  return url
    ? { url, width: 120, height: 80, borderRadius: 6, position: 'top', fit: 'cover' }
    : null;
}

/** 创建示例卡片（标题加粗深色、正文 13px、末段红色加粗高亮） */
function createSampleCard(input: MapSampleCardInput): MapInfoCard {
  return normalizeMapCard({
    x: input.x,
    y: input.y,
    width: 220,
    image: input.imageName ? createSampleImage(input.imageName) : null,
    blocks: [
      createDefaultMapTextBlock({
        text: input.title,
        fontSize: 19,
        color: '#1f2d3d',
        bold: true,
      }),
      ...input.body.map((text) => createDefaultMapTextBlock({ text })),
      createDefaultMapTextBlock({ text: input.highlight, color: '#c0392b', bold: true }),
    ],
    backgroundColor: '#ffffff',
    borderColor: '#e4e7ed',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  });
}

/**
 * 示例数据：地图 + 8 个省份锚点 + 环绕地图四周的图文卡片 + 锚点到卡片连线。
 * 卡片坐标为画布坐标（原点 = 底图左上角），左列 x≈-280、右列 x≈1040、上/下各一张。
 */
export function createMapRelationGraphSample(): {
  anchors: MapRegionAnchor[];
  cards: MapInfoCard[];
  lines: MapConnectionLine[];
} {
  const cardInputs: MapSampleCardInput[] = [
    {
      province: '河南省',
      title: '河南 2 只',
      body: ['焦作追创智造基金', '追创中部基金'],
      highlight: '智能制造、科技投资',
      imageName: 'scene-city',
      x: -280,
      y: 60,
    },
    {
      province: '湖北省',
      title: '湖北 2 只',
      body: ['武汉临空港追创智造基金', '潜江天空工场基金'],
      highlight: '智能家电、智能制造',
      x: -280,
      y: 330,
    },
    {
      province: '四川省',
      title: '四川 3 只',
      body: ['追创智蓉基金', '宜宾高新前沿创投基金', '四川智达创投基金'],
      highlight: '智能农机、清洁机器人',
      x: -280,
      y: 560,
    },
    {
      province: '山东省',
      title: '山东 1 只',
      body: ['枣庄追创基金'],
      highlight: '泛机器人、消费电子',
      x: 600,
      y: -150,
    },
    {
      province: '江苏省',
      title: '江苏 9 只',
      body: ['追觅生态智能制造基金', '苏州追创聚力基金', '苏州追创智远基金'],
      highlight: '智能制造、低空经济',
      imageName: 'scene-data',
      x: 1040,
      y: 60,
    },
    {
      province: '浙江省',
      title: '浙江 7 只',
      body: ['绍兴追觅生态基金', '嘉兴追创智秀基金'],
      highlight: '人形机器人、智能家电',
      imageName: 'scene-city',
      x: 1040,
      y: 330,
    },
    {
      province: '福建省',
      title: '福建 4 只',
      body: ['国升追创机器人基金', '厦门追创谷瑞基金'],
      highlight: '机器人、人工智能',
      x: 1040,
      y: 590,
    },
    {
      province: '广西壮族自治区',
      title: '广西 1 只',
      body: ['柳州天空工场 AI 基金'],
      highlight: '智能出行、电动摩托车',
      x: 380,
      y: 840,
    },
  ];

  const anchors: MapRegionAnchor[] = [];
  const cards: MapInfoCard[] = [];
  const lines: MapConnectionLine[] = [];

  for (const input of cardInputs) {
    const province = findChinaProvince(input.province);
    if (!province) {
      continue;
    }
    const anchor = createDefaultMapAnchor({
      name: toProvinceShortName(province.name),
      x: Math.round(province.cx),
      y: Math.round(province.cy),
      color: '',
      showLabel: true,
    });
    const card = createSampleCard(input);
    anchors.push(anchor);
    cards.push(card);
    lines.push(createDefaultMapLine(anchor.id, card.id));
  }

  return { anchors, cards, lines };
}
