import { RGLineShape, type JsonLine } from '@relation-graph/vue';
import type { RelationGraphLine, RelationLineShape } from '../../types/article';

/** 将业务连线形状转换为 relation-graph 的连线形状枚举 */
export function toRGLineShape(
  shape: RelationLineShape | undefined,
  fallback: RGLineShape,
): RGLineShape {
  if (!shape) {
    return fallback;
  }
  switch (shape) {
    case 'straight':
      return RGLineShape.StandardStraight;
    case 'orthogonal':
      return RGLineShape.StandardOrthogonal;
    case 'curve':
      return RGLineShape.StandardCurve;
    default:
      return fallback;
  }
}

/** 关系图连线默认配置 */
export interface RelationLineBuildDefaults {
  lineShape: RGLineShape;
  startArrow?: boolean;
  endArrow?: boolean;
  dashed?: boolean;
}

/** 将业务连线转换为 relation-graph 的 JsonLine（统一处理箭头、虚线、粗细、形状覆盖） */
export function buildRelationJsonLine(
  line: RelationGraphLine,
  defaults: RelationLineBuildDefaults,
  extra?: Partial<JsonLine>,
): JsonLine {
  const startArrow = line.startArrow ?? defaults.startArrow ?? false;
  const endArrow = line.endArrow ?? defaults.endArrow ?? false;
  const dashed = line.dashed ?? defaults.dashed ?? false;
  return {
    id: line.id,
    from: line.from,
    to: line.to,
    text: line.text,
    ...(line.color ? { color: line.color } : {}),
    ...(line.fontColor ? { fontColor: line.fontColor } : {}),
    ...(line.width && line.width > 0 ? { lineWidth: Math.max(1, Math.round(line.width)) } : {}),
    showStartArrow: startArrow,
    showEndArrow: endArrow,
    ...(dashed ? { dashType: 2 } : {}),
    ...(line.shape ? { lineShape: toRGLineShape(line.shape, defaults.lineShape) } : {}),
    data: { ...line },
    ...extra,
  };
}
