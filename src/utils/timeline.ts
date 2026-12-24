import type { TimelineNode, TimelineProps, TimelineTrack } from '../types/article';

/** 时间线节点排序方式 */
export type TimelineSortOrder = 'asc' | 'desc';

/**
 * 解析可比较的排序值：
 * 1. sortTime（数值直接取，字符串尝试转数值或日期）优先；
 * 2. 从 time 中提取 YYYY-MM-DD / YYYY年M月D日 等日期结构；
 * 3. 无法结构化解析时返回 null，交由 localeCompare 兜底。
 */
/** 解析“11分钟前 / 3小时前 / 2天前 / 今天 08:02 / 昨天 07:36 / 前天 09:00”为时间戳等价值（越大越新） */
function resolveRelativeTimestamp(text: string): number | null {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const relMin = /(\d+)\s*分钟前/.exec(text);
  if (relMin) return -Number(relMin[1]) * 60000;
  const relHour = /(\d+)\s*小时前/.exec(text);
  if (relHour) return -Number(relHour[1]) * 3600000;
  const relDay = /(\d+)\s*天前/.exec(text);
  if (relDay) return -Number(relDay[1]) * 86400000;
  const dayWord = /(今天|昨日|昨天|前天)\s*(\d{1,2}):(\d{2})/.exec(text);
  if (dayWord) {
    const dayOffset = dayWord[1] === '今天' ? 0 : dayWord[1] === '前天' ? 2 : 1;
    const timeMinutes = Number(dayWord[2]) * 60 + Number(dayWord[3]);
    const minutesAgo = nowMinutes + dayOffset * 1440 - timeMinutes;
    return -minutesAgo * 60000;
  }
  return null;
}

function resolveSortableValue(raw: string | number | undefined | null): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  const text = String(raw ?? '').trim();
  if (!text) {
    return null;
  }
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    return Number(text);
  }
  const relative = resolveRelativeTimestamp(text);
  if (relative !== null) {
    return relative;
  }
  const dateMatch = /(\d{4})[年./-](\d{1,2})(?:[月./-](\d{1,2}))?/.exec(text);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = dateMatch[3] ? Number(dateMatch[3]) : 1;
    const timeMatch = /(\d{1,2}):(\d{2})/.exec(text.slice(dateMatch.index + dateMatch[0].length));
    const hour = timeMatch ? Number(timeMatch[1]) : 0;
    const minute = timeMatch ? Number(timeMatch[2]) : 0;
    return new Date(year, month - 1, day, hour, minute).getTime();
  }
  return null;
}

/** 比较两个条目的排序键（支持 sortTime 覆盖与字符串兜底） */
export function compareTimelineSortKeys(
  aTime: string,
  bTime: string,
  aSortTime?: string | number,
  bSortTime?: string | number,
  order: TimelineSortOrder = 'asc',
): number {
  const leftRaw = aSortTime !== undefined && aSortTime !== '' ? aSortTime : aTime;
  const rightRaw = bSortTime !== undefined && bSortTime !== '' ? bSortTime : bTime;
  const leftText = String(leftRaw ?? '').trim();
  const rightText = String(rightRaw ?? '').trim();
  if (!leftText && !rightText) {
    return 0;
  }
  if (!leftText) {
    return 1; // 空时间始终排最后
  }
  if (!rightText) {
    return -1;
  }
  const leftVal = resolveSortableValue(leftRaw);
  const rightVal = resolveSortableValue(rightRaw);
  let result = 0;
  if (leftVal !== null && rightVal !== null && leftVal !== rightVal) {
    result = leftVal - rightVal < 0 ? -1 : 1;
  } else {
    result = leftText.localeCompare(rightText, 'zh-CN', { numeric: true });
  }
  return order === 'desc' ? -result : result;
}

/**
 * 按时间对时间线节点排序（返回新数组，不修改原数组）。
 * 优先使用节点 sortTime 排序，空时间始终排在最后。
 */
export function sortTimelineNodes(
  nodes: TimelineNode[],
  order: TimelineSortOrder = 'asc',
): TimelineNode[] {
  return [...nodes].sort((a, b) =>
    compareTimelineSortKeys(a.time ?? '', b.time ?? '', a.sortTime, b.sortTime, order),
  );
}

/** 规范化轨道列表：过滤非法项、按 id 去重保留首个 */
export function normalizeTimelineTracks(tracks?: TimelineTrack[]): TimelineTrack[] {
  if (!Array.isArray(tracks)) return [];
  const result: TimelineTrack[] = [];
  const seen = new Set<string>();
  for (const raw of tracks) {
    if (!raw || typeof raw !== 'object') continue;
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const track: TimelineTrack = {
      id,
      name: typeof raw.name === 'string' ? raw.name : id,
    };
    if (typeof raw.color === 'string') track.color = raw.color;
    result.push(track);
  }
  return result;
}

/**
 * 按轨道分组并在每轨内按 order 排序（不改原数组）。
 * trackId 为空或不在 tracks 中的节点统一归入第 1 条轨道，保证不丢节点。
 */
export function groupTimelineNodesByTrack(
  nodes: TimelineNode[],
  tracks: TimelineTrack[],
  order: TimelineSortOrder = 'asc',
): Array<{ track: TimelineTrack; nodes: TimelineNode[] }> {
  const validTracks = normalizeTimelineTracks(tracks);
  if (validTracks.length === 0) return [];
  const firstTrackId = validTracks[0].id;
  const validIds = new Set(validTracks.map((track) => track.id));
  const buckets = new Map<string, TimelineNode[]>();
  for (const track of validTracks) buckets.set(track.id, []);

  for (const node of nodes ?? []) {
    const targetId =
      node.trackId && validIds.has(node.trackId) ? node.trackId : firstTrackId;
    buckets.get(targetId)!.push(node);
  }

  return validTracks.map((track) => ({
    track,
    nodes: sortTimelineNodes(buckets.get(track.id) ?? [], order),
  }));
}

/** 时间线场景版式预设名称 */
export type TimelineScenePresetKey =
  | 'newsLive'
  | 'mediaLeft'
  | 'financingSplit'
  | 'darkAlternate'
  | 'milestoneAxis';

export const TIMELINE_SCENE_PRESETS: Array<{ key: TimelineScenePresetKey; label: string }> = [
  { key: 'newsLive', label: '新闻实时流' },
  { key: 'mediaLeft', label: '左图右文' },
  { key: 'financingSplit', label: '融资双侧' },
  { key: 'darkAlternate', label: '深色交替' },
  { key: 'milestoneAxis', label: '虚线大事记' },
];

/**
 * 将时间线场景版式预设应用到 draft（仅调整版式与配色字段，不删除用户已有节点内容）。
 */
/** 预设演示节点（仅在时间线当前没有任何节点时自动填充，避免一键预设显示空占位） */
function fillPresetSampleNodes(draft: TimelineProps, preset: TimelineScenePresetKey): void {
  if (draft.nodes.length > 0) return;
  if (preset === 'newsLive') {
    const news = [
      { time: '11分钟前', sortTime: 5, title: '多方代表抵达会场，闭门磋商进入第二天', badge: '最新', color: '#ef4444', desc: '现场消息称，本轮磋商重点围绕下一阶段合作安排展开，各方媒体在会场外等候。' },
      { time: '今天 10:26', sortTime: 4, title: '相关工作组发布联合声明回应外界关切', badge: '', color: '#2f6bff', desc: '声明表示将继续保持沟通渠道畅通，并就后续议程安排交换意见。' },
      { time: '今天 08:02', sortTime: 3, title: '有关部门召开专题新闻发布会介绍情况', badge: '', color: '#2f6bff', desc: '发布会上披露了最新进展数据，并回答记者提问。' },
      { time: '昨天 19:40', sortTime: 2, title: '分析人士解读当前局势走向与关键变量', badge: '解读', color: '#8b5cf6', desc: '专家普遍认为短期仍需观察多方表态与实际行动之间的匹配度。' },
      { time: '昨天 15:12', sortTime: 1, title: '多方宣布启动新一轮技术层面磋商', badge: '', color: '#2f6bff', desc: '' },
    ];
    draft.nodes = news.map((item, idx) => ({
      id: `node_${Date.now()}_${idx}`,
      time: item.time,
      sortTime: item.sortTime,
      title: item.title,
      description: item.desc,
      imageUrl: '',
      badge: item.badge,
      badgeColor: item.color,
      nodeColor: item.color,
      timeColor: '#64748b',
      mediaUrl: '',
      mediaPosition: 'bottom',
      contentAlign: 'left',
    }));
    return;
  }
  const rounds = [
    { time: '2025.12', title: 'B+轮 · 2.5 亿美元', badge: '最新', desc: '引入多家战略产业资本，投后估值约 30 亿美元。' },
    { time: '2024.06', title: 'B轮 · 1.2 亿美元', badge: '', desc: '用于核心产品研发与海外市场拓展。' },
    { time: '2022.09', title: 'A+轮 · 6000 万美元', badge: '', desc: '老股东超额跟投，完成关键里程碑验证。' },
    { time: '2021.03', title: 'A轮 · 2000 万美元', badge: '', desc: '组建百人研发团队，产品正式上线。' },
    { time: '2019.08', title: '天使轮 · 500 万美元', badge: '', desc: '创始团队完成冷启动验证。' },
  ];
  draft.nodes = rounds.map((item, idx) => ({
    id: `node_${Date.now()}_${idx}`,
    time: item.time,
    sortTime: item.time,
    title: item.title,
    description: item.desc,
    imageUrl: '',
    badge: item.badge,
    badgeColor: '#2f6bff',
    mediaUrl: '',
    mediaPosition: 'bottom',
    contentAlign: 'left',
  }));
}

export function applyTimelineScenePreset(draft: TimelineProps, preset: TimelineScenePresetKey): void {
  fillPresetSampleNodes(draft, preset);
  // 先还原容易冲突的公共外观为浅色底
  draft.backgroundColor = 'transparent';
  draft.boxBorderRadius = undefined;
  draft.boxShadow = undefined;
  draft.headerTitle = '';
  draft.headerSubtitle = '';
  draft.showSortToggle = true;
  draft.cardTextColor = '';
  draft.cardBorderWidth = 1;
  draft.cardVariant = 'card';
  draft.lineStyle = 'solid';
  draft.continuousLine = false;
  draft.showConnectorTick = false;
  draft.connectorTickLength = 12;
  draft.lineColor = '#d5dcea';
  draft.nodeColor = '#409EFF';
  draft.titleFontSize = undefined;
  draft.descFontSize = undefined;

  switch (preset) {
    case 'newsLive':
      draft.orientation = 'vertical';
      draft.alternate = false;
      draft.timePosition = 'beside-dot';
      draft.cardMode = 'plain';
      draft.nodeShape = 'circle';
      draft.nodeSize = 10;
      draft.nodeGap = 28;
      draft.showConnectorTick = false;
      draft.lineColor = '#e3e8f0';
      break;
    case 'mediaLeft':
      draft.orientation = 'vertical';
      draft.alternate = false;
      draft.timePosition = 'content-top';
      draft.cardMode = 'card';
      draft.cardBackgroundColor = '#f6f8fc';
      draft.cardBorderColor = '#eef1f6';
      draft.cardBorderWidth = 0;
      draft.cardBorderRadius = 10;
      draft.cardPadding = 14;
      draft.nodeSize = 14;
      draft.nodeGap = 20;
      for (const node of draft.nodes) {
        if (node.mediaUrl) {
          node.mediaPosition = 'left';
          node.mediaWidth = node.mediaWidth || 140;
          node.mediaHeight = node.mediaHeight || 92;
        }
      }
      break;
    case 'financingSplit':
      draft.orientation = 'vertical';
      draft.alternate = true;
      draft.timePosition = 'opposite-side';
      draft.cardMode = 'card';
      draft.cardBackgroundColor = '#ffffff';
      draft.cardBorderColor = '#e8edf5';
      draft.cardBorderWidth = 0;
      draft.cardBorderRadius = 12;
      draft.cardPadding = 14;
      draft.boxShadow = '0 2px 10px rgba(31, 45, 92, 0.04)';
      draft.nodeShape = 'hollowCircle';
      draft.nodeSize = 14;
      draft.nodeColor = '#2f6bff';
      draft.lineColor = '#c7d6f5';
      draft.showConnectorTick = true;
      draft.connectorTickLength = 14;
      break;
    case 'darkAlternate':
      draft.orientation = 'vertical';
      draft.alternate = true;
      draft.timePosition = 'opposite-side';
      draft.cardMode = 'card';
      draft.cardBackgroundColor = '#222b3c';
      draft.cardTextColor = '#f4f7ff';
      draft.cardBorderColor = '#31405a';
      draft.cardBorderWidth = 0;
      draft.cardBorderRadius = 10;
      draft.cardPadding = 14;
      draft.backgroundColor = '#151c28';
      draft.boxBorderRadius = 12;
      draft.boxShadow = 'none';
      draft.nodeShape = 'circle';
      draft.nodeSize = 12;
      draft.nodeColor = '#4c8dff';
      draft.lineColor = '#354562';
      for (const node of draft.nodes) {
        node.timeColor = '#7fb0ff';
      }
      break;
    case 'milestoneAxis':
      draft.orientation = 'vertical';
      draft.alternate = false;
      draft.timePosition = 'axis-below';
      draft.cardMode = 'card';
      draft.cardBackgroundColor = '#ffffff';
      draft.cardBorderColor = '#e5ebf5';
      draft.cardBorderWidth = 1;
      draft.cardBorderRadius = 8;
      draft.lineStyle = 'dashed';
      draft.continuousLine = true;
      draft.nodeShape = 'diamond';
      draft.nodeColor = '#6c5ce7';
      draft.lineColor = '#a99cf5';
      break;
  }
}
