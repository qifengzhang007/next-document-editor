import { v4 as uuidv4 } from 'uuid';

export interface ChartImportIssue {
  severity: 'error' | 'warning';
  field: string;
  message: string;
}

export interface ChartRenderEnv {
  width: number;
  accent: string;
  ink: string;
  muted: string;
  line: string;
  labelBg: string;
}

export const DEFAULT_CHART_PALETTE = [
  '#2f6bff',
  '#13c2c2',
  '#fa8c16',
  '#722ed1',
  '#52c41a',
  '#eb2f96',
  '#f5222d',
  '#8c8c8c',
];

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function toText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

export function toTrimmedText(value: unknown, fallback = ''): string {
  return toText(value, fallback).trim();
}

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value.trim());
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export function toNullableFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  return toFiniteNumber(value);
}

export function toBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function escapeHtml(value: unknown): string {
  return toText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeTooltipText(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '-';
  if (Math.abs(value) >= 1e8 || (value !== 0 && Math.abs(value) < 1e-4)) {
    return value.toExponential(2);
  }
  return String(Math.round(value * 100) / 100);
}

export function isDangerousChartUrl(value: string): boolean {
  const normalized = value.replace(/^[\s\u0000-\u0020]+/, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

export function sanitizeChartSourceUrl(value: unknown): string {
  const str = toText(value).trim();
  if (!str || isDangerousChartUrl(str)) return '';
  return str;
}

export function createChartItemId(prefix: string): string {
  return `${prefix}${uuidv4()}`;
}

export function buildPalette(accent?: string): string[] {
  const first = accent && accent.trim() ? accent.trim() : DEFAULT_CHART_PALETTE[0];
  const rest = DEFAULT_CHART_PALETTE.filter((c) => c.toLowerCase() !== first.toLowerCase());
  return [first, ...rest];
}

export function hexToRgba(color: string, alpha: number): string {
  const str = color.trim();
  const short = /^#([0-9a-f]{3})$/i.exec(str);
  if (short) {
    const [r, g, b] = short[1].split('').map((ch) => parseInt(ch + ch, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const full = /^#([0-9a-f]{6})$/i.exec(str);
  if (full) {
    const n = parseInt(full[1], 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return str;
}

export function isDarkBackgroundColor(bg: string | undefined): boolean {
  if (!bg) return false;
  const str = bg.trim().toLowerCase();
  let r = 255;
  let g = 255;
  let b = 255;
  const short = /^#([0-9a-f]{3})$/i.exec(str);
  const full = /^#([0-9a-f]{6})$/i.exec(str);
  const rgbMatch = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(str);
  if (short) {
    const [rs, gs, bs] = short[1].split('').map((ch) => ch + ch);
    r = parseInt(rs, 16); g = parseInt(gs, 16); b = parseInt(bs, 16);
  } else if (full) {
    const n = parseInt(full[1], 16);
    r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
  } else if (rgbMatch) {
    r = Number(rgbMatch[1]); g = Number(rgbMatch[2]); b = Number(rgbMatch[3]);
  } else {
    return false;
  }
  const toLin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b) < 0.35;
}

export function getReadableTextColor(color: string): string {
  const full = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!full) return '#FFFFFF';
  const n = parseInt(full[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.58 ? '#1F2937' : '#FFFFFF';
}

export const COMMON_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(30, 41, 59, 0.94)',
  borderColor: 'rgba(30, 41, 59, 0.94)',
  borderWidth: 0,
  padding: [8, 10] as [number, number],
  textStyle: { color: '#FFFFFF', fontSize: 12 },
  extraCssText: 'max-width:280px;white-space:normal;word-break:break-word;box-shadow:0 4px 12px rgba(0,0,0,0.16);',
};
