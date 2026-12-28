import type { EChartsCoreOption } from 'echarts/core';
import type { GanttChartProps, GanttLane, GanttTask } from '../types/article';
import {
  COMMON_TOOLTIP_STYLE,
  buildPalette,
  clamp,
  createChartItemId,
  escapeHtml,
  formatNumber,
  getReadableTextColor,
  hexToRgba,
  isPlainObject,
  sanitizeChartSourceUrl,
  toBool,
  toFiniteNumber,
  toText,
  type ChartImportIssue,
  type ChartRenderEnv,
} from './chartCommon';

export const GANTT_PROP_KEYS: (keyof GanttChartProps)[] = [
  'title',
  'subtitle',
  'sourceNote',
  'sourceUrl',
  'accentColor',
  'startTime',
  'endTime',
  'lanes',
  'tasks',
  'showProgress',
  'showOwner',
  'showDependencies',
];

const LANE_WHITELIST_KEYS = new Set(['id', 'name', 'color']);
const TASK_WHITELIST_KEYS = new Set([
  'id',
  'laneId',
  'name',
  'startTime',
  'endTime',
  'owner',
  'progress',
  'dependencies',
  'color',
]);

const DAY_MS = 86400000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * 解析真实日期字符串：
 * - 纯 YYYY-MM-DD：start 为当日 00:00，end 为次日 00:00（含结束当日语义）
 * - 带时间部分：按字面时分秒校验，带时区走 Date.parse，无时区按 UTC
 */
export function parseGanttDate(value: unknown, isEnd: boolean): number | null {
  if (typeof value !== 'string') return null;
  const str = value.trim();
  if (!str) return null;
  const m = DATE_RE.exec(str);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dateCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    dateCheck.getUTCFullYear() !== year ||
    dateCheck.getUTCMonth() !== month - 1 ||
    dateCheck.getUTCDate() !== day
  ) {
    return null;
  }
  if (m[4] === undefined) {
    const midnight = Date.UTC(year, month - 1, day);
    return isEnd ? midnight + DAY_MS : midnight;
  }
  const hh = Number(m[4]);
  const mm = Number(m[5]);
  const ss = m[6] !== undefined ? Number(m[6]) : 0;
  if (hh > 23 || mm > 59 || ss > 59) return null;
  const ms = m[7] !== undefined ? Number(m[7].padEnd(3, '0')) : 0;
  if (m[8]) {
    let tz = m[8];
    if (tz !== 'Z' && !tz.includes(':')) tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${String(ss).padStart(2, '0')}.${String(ms).padStart(3, '0')}${tz}`;
    const parsed = Date.parse(iso);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return Date.UTC(year, month - 1, day, hh, mm, ss, ms);
}

function normalizeDependenciesLossless(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (id && !result.includes(id)) result.push(id);
  }
  return result;
}

/** 本地无损归一：保留日期草稿原文，不删除倒置或非法日期的任务 */
export function normalizeGanttPropsLossless(merged: GanttChartProps): GanttChartProps {
  const raw = merged as unknown as Record<string, unknown>;
  const seenLaneIds = new Set<string>();
  const lanes: GanttLane[] = [];
  const rawLanes = Array.isArray(raw.lanes) ? raw.lanes : [];
  for (const item of rawLanes) {
    if (!isPlainObject(item)) continue;
    let id = toText(item.id).trim();
    if (!id || seenLaneIds.has(id)) {
      id = createChartItemId('lane_');
      while (seenLaneIds.has(id)) id = createChartItemId('lane_');
    }
    seenLaneIds.add(id);
    lanes.push({
      id,
      name: toText(item.name),
      color: typeof item.color === 'string' ? item.color.trim() : '',
    });
  }

  const seenTaskIds = new Set<string>();
  const tasks: GanttTask[] = [];
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  for (const item of rawTasks) {
    if (!isPlainObject(item)) continue;
    let id = toText(item.id).trim();
    if (!id || seenTaskIds.has(id)) {
      id = createChartItemId('task_');
      while (seenTaskIds.has(id)) id = createChartItemId('task_');
    }
    seenTaskIds.add(id);
    const progress = toFiniteNumber(item.progress);
    tasks.push({
      id,
      laneId: toText(item.laneId).trim(),
      name: toText(item.name),
      startTime: toText(item.startTime),
      endTime: toText(item.endTime),
      owner: toText(item.owner),
      progress: progress === null ? 0 : clamp(progress, 0, 100),
      dependencies: normalizeDependenciesLossless(item.dependencies),
      color: typeof item.color === 'string' ? item.color.trim() : '',
    });
  }

  return {
    ...merged,
    title: toText(raw.title),
    subtitle: toText(raw.subtitle),
    sourceNote: toText(raw.sourceNote),
    sourceUrl: sanitizeChartSourceUrl(raw.sourceUrl),
    accentColor: toText(raw.accentColor).trim(),
    startTime: toText(raw.startTime).trim(),
    endTime: toText(raw.endTime).trim(),
    lanes,
    tasks,
    showProgress: toBool(raw.showProgress, true),
    showOwner: toBool(raw.showOwner, true),
    showDependencies: toBool(raw.showDependencies, true),
  };
}

function hasDependencyCycle(tasks: GanttTask[]): boolean {
  const edges = new Map<string, string[]>();
  for (const t of tasks) {
    edges.set(t.id, (t.dependencies ?? []).filter((d) => d !== t.id));
  }
  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (id: string): boolean => {
    if (done.has(id)) return false;
    if (visiting.has(id)) return true;
    visiting.add(id);
    for (const next of edges.get(id) ?? []) {
      if (edges.has(next) && visit(next)) return true;
    }
    visiting.delete(id);
    done.add(id);
    return false;
  };
  for (const id of edges.keys()) {
    if (visit(id)) return true;
  }
  return false;
}

export function normalizeGanttPropsForImport(
  rawComp: Record<string, unknown>,
  defaults: GanttChartProps,
): { value: GanttChartProps; issues: ChartImportIssue[] } {
  const issues: ChartImportIssue[] = [];
  const lanes: GanttLane[] = [];
  const laneIds = new Set<string>();
  let laneShapeWarned = false;
  let laneExtraWarned = false;
  let laneMissingIdCount = 0;
  const dupLaneIds = new Set<string>();

  const rawLanes = rawComp.lanes !== undefined ? rawComp.lanes : defaults.lanes;
  if (!Array.isArray(rawLanes)) {
    issues.push({ severity: 'warning', field: 'lanes', message: 'lanes 非数组，已回退默认泳道' });
  } else {
    for (const item of rawLanes) {
      if (!isPlainObject(item)) {
        laneShapeWarned = true;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!LANE_WHITELIST_KEYS.has(key)) laneExtraWarned = true;
      }
      let id = toText(item.id).trim();
      if (!id) {
        id = createChartItemId('lane_');
        laneMissingIdCount += 1;
      } else if (laneIds.has(id)) {
        dupLaneIds.add(id);
        continue;
      }
      laneIds.add(id);
      lanes.push({
        id,
        name: toText(item.name, `泳道 ${lanes.length + 1}`),
        color: typeof item.color === 'string' ? item.color.trim() : '',
      });
    }
  }

  if (lanes.length === 0) {
    lanes.push({ id: createChartItemId('lane_'), name: '默认泳道', color: '' });
    issues.push({ severity: 'warning', field: 'lanes', message: '泳道为空，已补充一条默认泳道' });
  }
  const firstLaneId = lanes[0].id;
  for (const id of dupLaneIds) {
    issues.push({ severity: 'error', field: 'lanes', message: `lanes.id 重复："${id}"，泳道 ID 必须唯一` });
  }
  if (laneShapeWarned || laneExtraWarned) {
    issues.push({ severity: 'warning', field: 'lanes', message: '已按白名单清理泳道中的非对象项或多余字段' });
  }
  if (laneMissingIdCount > 0) {
    issues.push({ severity: 'warning', field: 'lanes', message: `已为 ${laneMissingIdCount} 条缺少 ID 的泳道自动补齐 ID` });
  }

  const tasks: GanttTask[] = [];
  const seenTaskIds = new Set<string>();
  const dupTaskIds = new Set<string>();
  let taskMissingIdCount = 0;
  let taskShapeWarned = false;
  let taskExtraWarned = false;
  let taskFieldWarned = false;
  let invalidDateTaskCount = 0;
  let remappedLaneCount = 0;
  const survivingIds = new Set<string>();

  const rawTasks = rawComp.tasks !== undefined ? rawComp.tasks : defaults.tasks;
  if (rawTasks !== undefined && !Array.isArray(rawTasks)) {
    issues.push({ severity: 'warning', field: 'tasks', message: 'tasks 非数组，已忽略' });
  }

  if (Array.isArray(rawTasks)) {
    for (const item of rawTasks) {
      if (!isPlainObject(item)) {
        taskShapeWarned = true;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!TASK_WHITELIST_KEYS.has(key)) taskExtraWarned = true;
      }
      let id = toText(item.id).trim();
      if (!id) {
        id = createChartItemId('task_');
        taskMissingIdCount += 1;
      } else if (seenTaskIds.has(id)) {
        dupTaskIds.add(id);
        continue;
      }
      seenTaskIds.add(id);

      const startTime = toText(item.startTime).trim();
      const endTime = toText(item.endTime).trim();
      const sMs = parseGanttDate(startTime, false);
      const eMs = parseGanttDate(endTime, true);
      if (sMs === null || eMs === null || eMs <= sMs) {
        invalidDateTaskCount += 1;
        continue;
      }

      let laneId = toText(item.laneId).trim();
      if (!laneIds.has(laneId)) {
        laneId = firstLaneId;
        remappedLaneCount += 1;
      }
      const progressNum = toFiniteNumber(item.progress);
      if (item.progress !== undefined && progressNum === null) taskFieldWarned = true;

      tasks.push({
        id,
        laneId,
        name: toText(item.name, `任务 ${tasks.length + 1}`),
        startTime,
        endTime,
        owner: toText(item.owner),
        progress: progressNum === null ? 0 : clamp(progressNum, 0, 100),
        dependencies: Array.isArray(item.dependencies)
          ? item.dependencies.filter((d): d is string => typeof d === 'string').map((d) => d.trim())
          : [],
        color: typeof item.color === 'string' ? item.color.trim() : '',
      });
      survivingIds.add(id);
    }
  }

  let depCleanedCount = 0;
  for (const task of tasks) {
    const cleaned: string[] = [];
    for (const dep of task.dependencies ?? []) {
      if (!dep || dep === task.id || !survivingIds.has(dep) || cleaned.includes(dep)) {
        depCleanedCount += 1;
        continue;
      }
      cleaned.push(dep);
    }
    task.dependencies = cleaned;
  }

  for (const id of dupTaskIds) {
    issues.push({ severity: 'error', field: 'tasks', message: `tasks.id 重复："${id}"，任务 ID 必须唯一` });
  }
  if (taskShapeWarned || taskExtraWarned) {
    issues.push({ severity: 'warning', field: 'tasks', message: '已按白名单清理任务中的非对象项或多余字段' });
  }
  if (taskMissingIdCount > 0) {
    issues.push({ severity: 'warning', field: 'tasks', message: `已为 ${taskMissingIdCount} 个任务自动补齐 ID` });
  }
  if (invalidDateTaskCount > 0) {
    issues.push({
      severity: 'warning',
      field: 'tasks',
      message: `已剔除 ${invalidDateTaskCount} 个日期非法或起止倒置的任务，并同步清理指向它们的依赖`,
    });
  }
  if (remappedLaneCount > 0) {
    issues.push({ severity: 'warning', field: 'tasks', message: `${remappedLaneCount} 个任务的 laneId 失效，已归入第一条泳道` });
  }
  if (taskFieldWarned) {
    issues.push({ severity: 'warning', field: 'tasks', message: '部分任务的 progress 非数值，已回退为 0' });
  }
  if (depCleanedCount > 0) {
    issues.push({ severity: 'warning', field: 'tasks', message: `已清理 ${depCleanedCount} 个无效、重复或自引用的依赖引用` });
  }
  if (hasDependencyCycle(tasks)) {
    issues.push({ severity: 'warning', field: 'tasks', message: '任务依赖存在循环，将按原样绘制并用虚线警示箭头提示' });
  }

  let viewStart = rawComp.startTime !== undefined ? toText(rawComp.startTime).trim() : toText(defaults.startTime);
  let viewEnd = rawComp.endTime !== undefined ? toText(rawComp.endTime).trim() : toText(defaults.endTime);
  const ws = viewStart ? parseGanttDate(viewStart, false) : null;
  const we = viewEnd ? parseGanttDate(viewEnd, true) : null;
  if ((viewStart && ws === null) || (viewEnd && we === null) || (ws !== null && we !== null && we <= ws)) {
    if (viewStart || viewEnd) {
      issues.push({ severity: 'warning', field: 'startTime', message: '视图窗口起止日期无效或窗口倒置，已重置为按任务自动推算' });
    }
    viewStart = '';
    viewEnd = '';
  }

  const rawUrl = rawComp.sourceUrl !== undefined ? rawComp.sourceUrl : defaults.sourceUrl;
  const cleanUrl = sanitizeChartSourceUrl(rawUrl);
  if (toText(rawUrl).trim() && !cleanUrl) {
    issues.push({ severity: 'warning', field: 'sourceUrl', message: '已移除危险的 sourceUrl 链接' });
  }

  return {
    value: {
      ...defaults,
      title: rawComp.title !== undefined ? toText(rawComp.title) : defaults.title,
      subtitle: rawComp.subtitle !== undefined ? toText(rawComp.subtitle) : defaults.subtitle,
      sourceNote: rawComp.sourceNote !== undefined ? toText(rawComp.sourceNote) : defaults.sourceNote,
      sourceUrl: cleanUrl,
      accentColor: rawComp.accentColor !== undefined ? toText(rawComp.accentColor).trim() : defaults.accentColor,
      startTime: viewStart,
      endTime: viewEnd,
      lanes,
      tasks,
      showProgress: toBool(rawComp.showProgress, true),
      showOwner: toBool(rawComp.showOwner, true),
      showDependencies: toBool(rawComp.showDependencies, true),
    },
    issues,
  };
}

export interface GanttLayoutEntry {
  task: GanttTask;
  origIndex: number;
  laneIndex: number;
  subRow: number;
  subRowCount: number;
  startMs: number;
  endMs: number;
}

export interface GanttComputedModel {
  lanes: GanttLane[];
  validTasks: GanttLayoutEntry[];
  byTaskId: Map<string, GanttLayoutEntry>;
  laneSubRowCounts: number[];
  viewStartMs: number;
  viewEndMs: number;
}

function resolveModelLanes(props: GanttChartProps): GanttLane[] {
  const raw = Array.isArray(props.lanes) ? props.lanes.filter(isPlainObject) : [];
  const seen = new Set<string>();
  const result: GanttLane[] = [];
  for (const item of raw as GanttLane[]) {
    const id = toText(item.id).trim() || createChartItemId('lane_');
    if (seen.has(id)) continue;
    seen.add(id);
    result.push({ id, name: toText(item.name), color: toText(item.color) });
  }
  if (result.length === 0) result.push({ id: '__default_lane__', name: '默认泳道', color: '' });
  return result;
}

export function computeGanttModel(props: GanttChartProps): GanttComputedModel {
  const lanes = resolveModelLanes(props);
  const laneIndexById = new Map(lanes.map((lane, idx) => [lane.id, idx]));
  const rawTasks = Array.isArray(props.tasks) ? props.tasks : [];

  interface RawValid {
    task: GanttTask;
    origIndex: number;
    laneIndex: number;
    startMs: number;
    endMs: number;
    subRow: number;
  }
  const rawValid: RawValid[] = [];
  rawTasks.forEach((task, origIndex) => {
    if (!isPlainObject(task)) return;
    const startMs = parseGanttDate(task.startTime, false);
    const endMs = parseGanttDate(task.endTime, true);
    if (startMs === null || endMs === null || endMs <= startMs) return;
    const laneIdx = laneIndexById.get(toText(task.laneId).trim()) ?? 0;
    rawValid.push({ task: task as GanttTask, origIndex, laneIndex: laneIdx, startMs, endMs, subRow: 0 });
  });

  const laneSubRowCounts: number[] = new Array(lanes.length).fill(1);
  const subRowsByLane: number[][] = lanes.map(() => []);
  for (let laneIdx = 0; laneIdx < lanes.length; laneIdx++) {
    const laneItems = rawValid
      .filter((item) => item.laneIndex === laneIdx)
      .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.origIndex - b.origIndex);
    const rowEndMs: number[] = [];
    for (const item of laneItems) {
      let chosen = -1;
      for (let r = 0; r < rowEndMs.length; r++) {
        if (item.startMs >= rowEndMs[r]) {
          chosen = r;
          break;
        }
      }
      if (chosen === -1) {
        chosen = rowEndMs.length;
        rowEndMs.push(item.endMs);
      } else {
        rowEndMs[chosen] = item.endMs;
      }
      item.subRow = chosen;
    }
    laneSubRowCounts[laneIdx] = Math.max(1, rowEndMs.length);
    subRowsByLane[laneIdx] = rowEndMs;
    for (const item of laneItems) {
      (item as unknown as { subRowCount: number }).subRowCount = laneSubRowCounts[laneIdx];
    }
  }

  const validTasks: GanttLayoutEntry[] = rawValid.map((item) => ({
    task: item.task,
    origIndex: item.origIndex,
    laneIndex: item.laneIndex,
    subRow: item.subRow,
    subRowCount: (item as unknown as { subRowCount?: number }).subRowCount ?? 1,
    startMs: item.startMs,
    endMs: item.endMs,
  }));
  const byTaskId = new Map<string, GanttLayoutEntry>();
  for (const entry of validTasks) byTaskId.set(entry.task.id, entry);

  let viewStartMs = 0;
  let viewEndMs = 0;
  if (validTasks.length > 0) {
    const dataMin = Math.min(...validTasks.map((t) => t.startMs));
    const dataMax = Math.max(...validTasks.map((t) => t.endMs));
    const pad = Math.max((dataMax - dataMin) * 0.03, DAY_MS / 2);
    viewStartMs = dataMin - pad;
    viewEndMs = dataMax + pad;
  } else {
    const baseStart = parseGanttDate(props.startTime, false) ?? Date.UTC(2027, 0, 1);
    viewStartMs = baseStart;
    viewEndMs = baseStart + 30 * DAY_MS;
  }
  const ws = props.startTime ? parseGanttDate(props.startTime, false) : null;
  const we = props.endTime ? parseGanttDate(props.endTime, true) : null;
  if (ws !== null) viewStartMs = ws;
  if (we !== null) viewEndMs = we;
  if (viewEndMs <= viewStartMs) {
    viewEndMs = viewStartMs + DAY_MS;
  }

  return { lanes, validTasks, byTaskId, laneSubRowCounts, viewStartMs, viewEndMs };
}

export function estimateRecommendedGanttHeight(props: Pick<GanttChartProps, 'lanes' | 'tasks'>): number {
  const model = computeGanttModel(props as GanttChartProps);
  const laneHeights = model.laneSubRowCounts.map((count) => Math.max(44, count * 28 + (count - 1) * 4 + 14));
  const lanesTotal = laneHeights.reduce((acc, h) => acc + h, 0);
  const headerHeight = (props as GanttChartProps).title ? 46 : 12;
  return Math.ceil(lanesTotal + 36 + headerHeight + 34);
}

export interface GanttArrowShape {
  points: [number, number][];
  polygon: [number, number][];
  warning: boolean;
}

function buildArrowHead(
  tipX: number,
  tipY: number,
  dirX: number,
  dirY: number,
  length = 7,
  halfWidth = 3.8,
): [number, number][] {
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  const bx = tipX - ux * length;
  const by = tipY - uy * length;
  return [
    [tipX, tipY],
    [bx - uy * halfWidth, by + ux * halfWidth],
    [bx + uy * halfWidth, by - ux * halfWidth],
  ];
}

export function computeGanttArrowShapes(
  from: { x: number; y: number },
  to: { x: number; y: number },
  detourOffset = 16,
): GanttArrowShape {
  const dx = to.x - from.x;
  if (dx >= 28) {
    const midX = from.x + dx / 2;
    const lineEndX = to.x - 6;
    return {
      warning: false,
      points: [
        [from.x, from.y],
        [midX, from.y],
        [midX, to.y],
        [lineEndX, to.y],
      ],
      polygon: buildArrowHead(to.x, to.y, 1, 0),
    };
  }
  const stubX1 = from.x + 10;
  const stubX2 = to.x - 10;
  const detourY = Math.min(from.y, to.y) - detourOffset;
  const lastStartX = to.x - 10;
  return {
    warning: true,
    points: [
      [from.x, from.y],
      [stubX1, from.y],
      [stubX1, detourY],
      [stubX2, detourY],
      [lastStartX, to.y],
      [to.x, to.y],
    ],
    polygon: buildArrowHead(to.x, to.y, to.x - lastStartX || 1, 0),
  };
}

interface CustomRenderItemApiLike {
  coord(data: [number, number]): number[];
  getWidth(): number;
  getHeight(): number;
}

interface BarBox {
  x: number;
  y: number;
  width: number;
  height: number;
  centerY: number;
  rightX: number;
}

function computeLaneBandPx(api: CustomRenderItemApiLike, laneCount: number, anchorMs: number): number {
  if (laneCount <= 1) {
    return Math.max(56, api.getHeight());
  }
  const y0 = api.coord([anchorMs, 0])[1];
  const y1 = api.coord([anchorMs, 1])[1];
  if (Number.isFinite(y0) && Number.isFinite(y1) && Math.abs(y1 - y0) > 0.5) {
    return Math.abs(y1 - y0);
  }
  return Math.max(40, api.getHeight() / laneCount);
}

function computeEntryBarBox(entry: GanttLayoutEntry, api: CustomRenderItemApiLike, laneCount: number, anchorMs: number): BarBox {
  const pStart = api.coord([entry.startMs, entry.laneIndex]);
  const pEnd = api.coord([entry.endMs, entry.laneIndex]);
  const xStart = pStart[0];
  const xEnd = pEnd[0];
  const laneCenterY = pStart[1];
  const bandPx = computeLaneBandPx(api, laneCount, anchorMs);
  const padY = 6;
  const rowGap = 4;
  const usable = Math.max(12, bandPx - 2 * padY);
  const rawBarH = (usable - (entry.subRowCount - 1) * rowGap) / entry.subRowCount;
  const barH = clamp(rawBarH, 6, 28);
  const stackH = entry.subRowCount * barH + (entry.subRowCount - 1) * rowGap;
  const stackTop = laneCenterY - stackH / 2;
  const topY = stackTop + entry.subRow * (barH + rowGap);
  const x = Math.min(xStart, xEnd);
  const width = Math.max(4, Math.abs(xEnd - xStart));
  return { x, y: topY, width, height: barH, centerY: topY + barH / 2, rightX: x + width };
}

function formatShortDate(ms: number, narrow: boolean): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  const monthDay = `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return narrow ? monthDay : `${d.getUTCFullYear()}-${monthDay}`;
}

export function collectGanttDependencyIssues(props: GanttChartProps): string[] {
  const model = computeGanttModel(props);
  const messages: string[] = [];
  const rawTasks = Array.isArray(props.tasks) ? props.tasks : [];

  const badDateTasks = rawTasks.filter((t) => {
    const s = parseGanttDate(t?.startTime, false);
    const e = parseGanttDate(t?.endTime, true);
    return s === null || e === null || e <= s;
  });
  if (badDateTasks.length > 0) {
    messages.push(`${badDateTasks.length} 个任务的日期无效或起止倒置（当前暂不绘制，修正后自动恢复）：${badDateTasks.slice(0, 4).map((t) => t.name || t.id).join('、')}${badDateTasks.length > 4 ? ' 等' : ''}`);
  }

  const validIdSet = new Set(model.validTasks.map((t) => t.task.id));
  let missingDepCount = 0;
  let selfDepCount = 0;
  for (const entry of model.validTasks) {
    const deps = Array.isArray(entry.task.dependencies) ? entry.task.dependencies : [];
    for (const dep of deps) {
      if (dep === entry.task.id) selfDepCount += 1;
      else if (!validIdSet.has(dep)) missingDepCount += 1;
    }
  }
  if (missingDepCount > 0) messages.push(`有 ${missingDepCount} 处依赖指向不存在或未生效的任务，对应箭头未绘制。`);
  if (selfDepCount > 0) messages.push('存在任务依赖自身的配置，对应引用已忽略。');
  const validTasksAsProps = model.validTasks.map((e) => e.task);
  if (hasDependencyCycle(validTasksAsProps)) {
    messages.push('任务之间存在循环依赖，图中用虚线警示箭头照画，请确认业务时序。');
  }

  const narrowBarTasks = model.validTasks.filter((e) => e.subRowCount > 1).length;
  if (narrowBarTasks > 0) {
    messages.push('部分泳道存在并发重叠任务，已自动分配子行展示；高度不足时条内文字会省略。');
  }
  return messages;
}

export function buildGanttOption(
  props: GanttChartProps,
  env: ChartRenderEnv,
): EChartsCoreOption {
  const model = computeGanttModel(props);
  const { lanes, validTasks, byTaskId, viewStartMs, viewEndMs } = model;
  const width = env.width;
  const narrow = width > 0 && width < 520;
  const palette = buildPalette(props.accentColor || env.accent);
  const showProgress = props.showProgress !== false;
  const showOwner = props.showOwner !== false;
  const showDependencies = props.showDependencies !== false;

  const taskNameById = new Map<string, string>();
  for (const t of Array.isArray(props.tasks) ? props.tasks : []) {
    if (t && typeof t.id === 'string' && !taskNameById.has(t.id)) taskNameById.set(t.id, t.name || t.id);
  }

  const seriesData = validTasks.map((entry) => ({
    value: [entry.startMs, entry.endMs, entry.laneIndex],
    name: entry.task.name || '未命名任务',
  }));

  const depsSeries: Record<string, unknown> = {
    type: 'custom',
    id: 'gantt-deps',
    name: '依赖箭头',
    z: 2,
    silent: true,
    clip: true,
    animation: false,
    dimensions: ['start', 'end', 'lane'],
    encode: { x: 0, y: 2 },
    data: seriesData,
    renderItem: (params: { dataIndex: number }, api: CustomRenderItemApiLike) => {
      const entry = validTasks[params.dataIndex];
      if (!entry || !showDependencies) return { type: 'group', $mergeChildren: false, silent: true, children: [] };
      const children: Record<string, unknown>[] = [];
      const targetBox = computeEntryBarBox(entry, api, lanes.length, viewStartMs);
      const deps = Array.isArray(entry.task.dependencies) ? Array.from(new Set(entry.task.dependencies)) : [];
      for (const depId of deps) {
        if (!depId || depId === entry.task.id) continue;
        const pred = byTaskId.get(depId);
        if (!pred) continue;
        const predBox = computeEntryBarBox(pred, api, lanes.length, viewStartMs);
        const arrow = computeGanttArrowShapes(
          { x: predBox.rightX, y: predBox.centerY },
          { x: targetBox.x, y: targetBox.centerY },
          Math.max(12, targetBox.height),
        );
        const stroke = arrow.warning ? '#d97706' : hexToRgba(env.muted, 0.85);
        const fill = arrow.warning ? '#d97706' : env.muted;
        children.push({
          type: 'polyline',
          shape: { points: arrow.points },
          style: {
            fill: null,
            stroke,
            lineWidth: 1.3,
            ...(arrow.warning ? { lineDash: [4, 3] } : {}),
          },
          silent: true,
        });
        children.push({
          type: 'polygon',
          shape: { points: arrow.polygon },
          style: { fill, stroke: fill },
          silent: true,
        });
      }
      return { type: 'group', $mergeChildren: false, silent: true, children };
    },
  };

  const barsSeries: Record<string, unknown> = {
    type: 'custom',
    id: 'gantt-bars',
    name: '任务',
    z: 3,
    clip: true,
    animation: false,
    dimensions: ['start', 'end', 'lane'],
    encode: { x: 0, y: 2 },
    data: seriesData,
    renderItem: (params: { dataIndex: number }, api: CustomRenderItemApiLike) => {
      const entry = validTasks[params.dataIndex];
      if (!entry) return { type: 'group', $mergeChildren: false, children: [] };
      const box = computeEntryBarBox(entry, api, lanes.length, viewStartMs);
      const lane = lanes[entry.laneIndex];
      const barColor = (entry.task.color && entry.task.color.trim()) || (lane?.color && lane.color.trim()) || palette[entry.laneIndex % palette.length];
      const radius = Math.min(4, box.height / 2);
      const children: Record<string, unknown>[] = [
        {
          type: 'rect',
          shape: { x: box.x, y: box.y, width: box.width, height: box.height, r: radius },
          style: { fill: barColor },
          silent: false,
        },
      ];

      const progress = clamp(toFiniteNumber(entry.task.progress) ?? 0, 0, 100);
      if (showProgress && progress > 0) {
        children.push({
          type: 'rect',
          shape: {
            x: box.x,
            y: box.y,
            width: Math.max(1, (box.width * progress) / 100),
            height: box.height,
            r: radius,
          },
          style: { fill: 'rgba(15, 23, 42, 0.22)' },
          silent: true,
        });
      }

      if (box.height >= 13 && box.width >= 36) {
        const name = entry.task.name || '未命名';
        const owner = (entry.task.owner ?? '').trim();
        const text = box.width >= 116 && showOwner && owner ? `${name} · ${owner}` : name;
        children.push({
          type: 'text',
          style: {
            text,
            x: box.x + 6,
            y: box.centerY,
            fill: getReadableTextColor(barColor),
            fontSize: box.height >= 20 ? 11 : 10,
            fontWeight: 500,
            verticalAlign: 'middle',
            align: 'left',
            width: Math.max(8, box.width - 12),
            overflow: 'truncate',
          },
          silent: true,
        });
      }

      return { type: 'group', $mergeChildren: false, children };
    },
  };

  return {
    animation: false,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
    grid: {
      left: narrow ? 4 : 8,
      right: narrow ? 36 : 48,
      top: 12,
      bottom: 30,
      containLabel: true,
    },
    tooltip: {
      trigger: 'item',
      confine: true,
      ...COMMON_TOOLTIP_STYLE,
      formatter: (params: { seriesIndex?: number; dataIndex?: number }) => {
        if (params.seriesIndex !== 1) return '';
        const entry = validTasks[params.dataIndex ?? -1];
        if (!entry) return '';
        const t = entry.task;
        const laneName = lanes[entry.laneIndex]?.name || '未分配泳道';
        const lines = [`<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(t.name || '未命名任务')}</div>`];
        lines.push(`<div style="font-size:11px;opacity:0.85;margin-bottom:4px;">泳道：${escapeHtml(laneName)}</div>`);
        lines.push(`<div>${escapeHtml(t.startTime)} ~ ${escapeHtml(t.endTime)}</div>`);
        if (t.owner) lines.push(`<div>负责人：${escapeHtml(t.owner)}</div>`);
        if (showProgress) lines.push(`<div>完成进度：${formatNumber(t.progress ?? 0)}%</div>`);
        const deps = Array.isArray(t.dependencies) ? t.dependencies : [];
        if (deps.length > 0) {
          const names = deps.map((id) => taskNameById.get(id) || id).join('、');
          lines.push(`<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.16);">前置任务：${escapeHtml(names)}</div>`);
        }
        return lines.join('');
      },
    },
    xAxis: {
      type: 'time',
      min: viewStartMs,
      max: viewEndMs,
      axisLabel: {
        color: env.muted,
        fontSize: narrow ? 10 : 11,
        hideOverlap: true,
        formatter: (value: number) => formatShortDate(value, narrow),
      },
      axisLine: { lineStyle: { color: env.line } },
      axisTick: { show: false },
      splitLine: { show: true, lineStyle: { color: env.line, type: 'dashed', opacity: 0.7 } },
    },
    yAxis: {
      type: 'category',
      data: lanes.map((l) => l.id),
      inverse: true,
      splitArea: { show: true, areaStyle: { color: ['rgba(148,163,184,0.03)', 'rgba(148,163,184,0.08)'] } },
      splitLine: { show: true, lineStyle: { color: env.line } },
      axisLine: { lineStyle: { color: env.line } },
      axisTick: { show: false },
      axisLabel: {
        color: env.ink,
        fontSize: narrow ? 10 : 12,
        fontWeight: 500,
        width: narrow ? 64 : 96,
        overflow: 'truncate',
        formatter: (value: string) => {
          const found = lanes.find((l) => l.id === value);
          return found?.name || '未命名泳道';
        },
      },
    },
    series: [depsSeries, barsSeries],
  } as EChartsCoreOption;
}
