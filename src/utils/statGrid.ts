import type { StatItem } from '../types/article';

export interface ResolvedStatTrend {
  text: string;
  direction: 'up' | 'down' | 'flat';
}

function parseFiniteStatNumber(value: number | string | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function resolveManualStatTrend(item: StatItem): ResolvedStatTrend | null {
  const manualText = typeof item.trend === 'string' ? item.trend.trim() : '';
  if (!manualText) return null;
  const direction =
    item.trendDirection === 'up' || item.trendDirection === 'down' ? item.trendDirection : 'flat';
  return { text: manualText, direction };
}

/**
 * 解析数字看板趋势：manual 返回手填趋势；auto 按 (current - base) / |base| 计算百分比。
 * 基期为 0 或数值非法时回退手填结果，绝不返回 NaN% / Infinity%。
 */
export function resolveStatTrend(item: StatItem): ResolvedStatTrend | null {
  if (item.trendMode !== 'auto') {
    return resolveManualStatTrend(item);
  }

  const current = parseFiniteStatNumber(item.value);
  const base = parseFiniteStatNumber(item.compareValue);
  if (current === null || base === null || base === 0) {
    return resolveManualStatTrend(item);
  }

  const pct = ((current - base) / Math.abs(base)) * 100;
  if (!Number.isFinite(pct)) {
    return resolveManualStatTrend(item);
  }

  const decimals = Number.isFinite(item.trendDecimals)
    ? Math.min(4, Math.max(0, Math.round(item.trendDecimals as number)))
    : 1;
  const rounded = Number(pct.toFixed(decimals));
  if (rounded === 0) {
    return { text: `${(0).toFixed(decimals)}%`, direction: 'flat' };
  }
  if (rounded > 0) {
    return { text: `+${rounded.toFixed(decimals)}%`, direction: 'up' };
  }
  return { text: `${rounded.toFixed(decimals)}%`, direction: 'down' };
}
