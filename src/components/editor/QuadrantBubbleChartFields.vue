<script setup lang="ts">
import { computed } from 'vue';
import type { QuadrantBubbleChartProps, QuadrantLabels, QuadrantPoint } from '../../types/article';
import { createChartItemId } from '../../utils/chartCommon';
import { resolveQuadrantDomain } from '../../utils/quadrantBubbleOption';

const props = defineProps<{
  component: QuadrantBubbleChartProps;
}>();

const emit = defineEmits<{
  patch: [patch: Partial<QuadrantBubbleChartProps>];
}>();

function patchField<K extends keyof QuadrantBubbleChartProps>(key: K, value: QuadrantBubbleChartProps[K]): void {
  emit('patch', { [key]: value } as Partial<QuadrantBubbleChartProps>);
}

function patchNullableNumber(key: 'xMin' | 'xMax' | 'yMin' | 'yMax', value: number | undefined): void {
  patchField(key, typeof value === 'number' && Number.isFinite(value) ? value : null);
}

function patchNumber(key: 'thresholdX' | 'thresholdY', value: number | undefined, fallback: number): void {
  patchField(key, typeof value === 'number' && Number.isFinite(value) ? value : fallback);
}

const rangeErrorHints = computed<string[]>(() => {
  const hints: string[] = [];
  const c = props.component;
  if (c.xMin !== null && c.xMin !== undefined && c.xMax !== null && c.xMax !== undefined && c.xMin >= c.xMax) {
    hints.push('X 轴下限需小于上限，当前手动范围无效，已回退自动范围。');
  }
  if (c.yMin !== null && c.yMin !== undefined && c.yMax !== null && c.yMax !== undefined && c.yMin >= c.yMax) {
    hints.push('Y 轴下限需小于上限，当前手动范围无效，已回退自动范围。');
  }
  const xValues = (c.points || []).map((p) => Number(p.x)).filter((v) => Number.isFinite(v));
  const yValues = (c.points || []).map((p) => Number(p.y)).filter((v) => Number.isFinite(v));
  const [xDomainMin, xDomainMax] = resolveQuadrantDomain(xValues, c.xMin, c.xMax, [0, 10]);
  const [yDomainMin, yDomainMax] = resolveQuadrantDomain(yValues, c.yMin, c.yMax, [0, 10]);
  const tx = c.thresholdX ?? 5;
  const ty = c.thresholdY ?? 5;
  if (tx < xDomainMin || tx > xDomainMax) {
    hints.push(`X 阈值 ${tx} 超出当前横轴范围 [${xDomainMin.toFixed(1)}, ${xDomainMax.toFixed(1)}]，图中已内收至边缘内侧显示。`);
  }
  if (ty < yDomainMin || ty > yDomainMax) {
    hints.push(`Y 阈值 ${ty} 超出当前纵轴范围 [${yDomainMin.toFixed(1)}, ${yDomainMax.toFixed(1)}]，图中已内收至边缘内侧显示。`);
  }
  return hints;
});

function patchQuadrantLabel(key: keyof QuadrantLabels, value: string): void {
  patchField('quadrantLabels', { ...(props.component.quadrantLabels || {}), [key]: value });
}

function updatePoints(nextPoints: QuadrantPoint[]): void {
  patchField('points', nextPoints);
}

function updatePoint(index: number, partial: Partial<QuadrantPoint>): void {
  const points = (props.component.points || []).map((p, idx) => (idx === index ? { ...p, ...partial } : p));
  updatePoints(points);
}

function addPoint(): void {
  const points = props.component.points || [];
  updatePoints([
    ...points,
    {
      id: createChartItemId('point_'),
      name: `新数据点 ${points.length + 1}`,
      x: 5,
      y: 5,
      size: 30,
      group: '',
      note: '',
    },
  ]);
}

function removePoint(index: number): void {
  updatePoints((props.component.points || []).filter((_, idx) => idx !== index));
}

function movePoint(index: number, offset: number): void {
  const points = [...(props.component.points || [])];
  const target = index + offset;
  if (target < 0 || target >= points.length) return;
  const item = points[index];
  if (!item) return;
  points.splice(index, 1);
  points.splice(target, 0, item);
  updatePoints(points);
}

function toFiniteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
</script>

<template>
  <div class="qbf-panel">
    <div class="field-section-title">坐标轴与象限阈值</div>
    <el-form-item label="X 轴名称">
      <el-input :model-value="component.xName || ''" placeholder="实施难度" @update:model-value="(v: string) => patchField('xName', v)" />
    </el-form-item>
    <el-form-item label="Y 轴名称">
      <el-input :model-value="component.yName || ''" placeholder="业务价值" @update:model-value="(v: string) => patchField('yName', v)" />
    </el-form-item>
    <el-form-item label="气泡大小维度">
      <el-input :model-value="component.sizeName || ''" placeholder="投入规模" @update:model-value="(v: string) => patchField('sizeName', v)" />
    </el-form-item>

    <div class="range-grid">
      <el-form-item label="X 最小值">
        <el-input-number :controls="false" placeholder="自动" :model-value="component.xMin ?? undefined" @update:model-value="(v: number | undefined) => patchNullableNumber('xMin', v)" />
      </el-form-item>
      <el-form-item label="X 最大值">
        <el-input-number :controls="false" placeholder="自动" :model-value="component.xMax ?? undefined" @update:model-value="(v: number | undefined) => patchNullableNumber('xMax', v)" />
      </el-form-item>
      <el-form-item label="Y 最小值">
        <el-input-number :controls="false" placeholder="自动" :model-value="component.yMin ?? undefined" @update:model-value="(v: number | undefined) => patchNullableNumber('yMin', v)" />
      </el-form-item>
      <el-form-item label="Y 最大值">
        <el-input-number :controls="false" placeholder="自动" :model-value="component.yMax ?? undefined" @update:model-value="(v: number | undefined) => patchNullableNumber('yMax', v)" />
      </el-form-item>
      <el-form-item label="X 象限阈值">
        <el-input-number :controls="false" :model-value="component.thresholdX ?? 5" @update:model-value="(v: number | undefined) => patchNumber('thresholdX', v, 5)" />
      </el-form-item>
      <el-form-item label="Y 象限阈值">
        <el-input-number :controls="false" :model-value="component.thresholdY ?? 5" @update:model-value="(v: number | undefined) => patchNumber('thresholdY', v, 5)" />
      </el-form-item>
    </div>
    <div v-for="(hint, i) in rangeErrorHints" :key="i" class="field-warn-hint">{{ hint }}</div>

    <div class="field-section-title">象限名称与开关</div>
    <div class="range-grid">
      <el-form-item label="左上象限">
        <el-input :model-value="component.quadrantLabels?.topLeft || ''" placeholder="优先落地" @update:model-value="(v: string) => patchQuadrantLabel('topLeft', v)" />
      </el-form-item>
      <el-form-item label="右上象限">
        <el-input :model-value="component.quadrantLabels?.topRight || ''" placeholder="重点攻坚" @update:model-value="(v: string) => patchQuadrantLabel('topRight', v)" />
      </el-form-item>
      <el-form-item label="左下象限">
        <el-input :model-value="component.quadrantLabels?.bottomLeft || ''" placeholder="审慎观察" @update:model-value="(v: string) => patchQuadrantLabel('bottomLeft', v)" />
      </el-form-item>
      <el-form-item label="右下象限">
        <el-input :model-value="component.quadrantLabels?.bottomRight || ''" placeholder="暂缓投入" @update:model-value="(v: string) => patchQuadrantLabel('bottomRight', v)" />
      </el-form-item>
    </div>

    <el-form-item label="显示象限名称">
      <el-switch :model-value="component.showQuadrantLabels !== false" @update:model-value="(v: boolean | string | number) => patchField('showQuadrantLabels', Boolean(v))" />
    </el-form-item>
    <el-form-item label="显示点名称标签">
      <el-switch :model-value="component.showLabel !== false" @update:model-value="(v: boolean | string | number) => patchField('showLabel', Boolean(v))" />
    </el-form-item>
    <el-form-item label="显示分组图例">
      <el-switch :model-value="component.showLegend !== false" @update:model-value="(v: boolean | string | number) => patchField('showLegend', Boolean(v))" />
    </el-form-item>
    <el-form-item label="显示大小图例">
      <el-switch :model-value="component.sizeLegend !== false" @update:model-value="(v: boolean | string | number) => patchField('sizeLegend', Boolean(v))" />
    </el-form-item>

    <div class="list-header-bar">
      <span class="field-section-title">数据点（{{ (component.points || []).length }}）</span>
      <el-button size="small" type="primary" link @click="addPoint">+ 新增数据点</el-button>
    </div>
    <div v-for="(point, index) in component.points || []" :key="point.id || index" class="list-item">
      <div class="list-item-header">
        <span class="list-item-title">点 #{{ index + 1 }} · {{ point.id }}</span>
        <div class="item-actions">
          <el-button size="small" link :disabled="index === 0" @click="movePoint(index, -1)">上移</el-button>
          <el-button size="small" link :disabled="index === (component.points || []).length - 1" @click="movePoint(index, 1)">下移</el-button>
          <el-button size="small" link type="danger" @click="removePoint(index)">删除</el-button>
        </div>
      </div>
      <el-form-item label="名称">
        <el-input :model-value="point.name" placeholder="数据点名称" @update:model-value="(v: string) => updatePoint(index, { name: v })" />
      </el-form-item>
      <div class="range-grid">
        <el-form-item label="X 值">
          <el-input-number :controls="false" :model-value="point.x" @update:model-value="(v: number | undefined) => updatePoint(index, { x: toFiniteOr(v, point.x) })" />
        </el-form-item>
        <el-form-item label="Y 值">
          <el-input-number :controls="false" :model-value="point.y" @update:model-value="(v: number | undefined) => updatePoint(index, { y: toFiniteOr(v, point.y) })" />
        </el-form-item>
        <el-form-item label="规模 size">
          <el-input-number :controls="false" :min="0" :model-value="point.size ?? 0" @update:model-value="(v: number | undefined) => updatePoint(index, { size: Math.max(0, toFiniteOr(v, 0)) })" />
        </el-form-item>
        <el-form-item label="分组 group">
          <el-input :model-value="point.group || ''" placeholder="默认组" @update:model-value="(v: string) => updatePoint(index, { group: v })" />
        </el-form-item>
      </div>
      <el-form-item label="颜色覆盖">
        <div class="table-color-field">
          <el-color-picker :model-value="point.color || ''" @update:model-value="(v: string | null) => updatePoint(index, { color: v || undefined })" />
          <span class="field-hint">留空按分组色板着色</span>
        </div>
      </el-form-item>
      <el-form-item label="分析说明">
        <el-input type="textarea" :rows="2" :model-value="point.note || ''" placeholder="tooltip 中展示的补充说明（纯文本）" @update:model-value="(v: string) => updatePoint(index, { note: v })" />
      </el-form-item>
    </div>
  </div>
</template>

<style scoped>
.field-section-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin: 8px 0;
}

.list-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
}

.range-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 10px;
}

.range-grid :deep(.el-input-number) {
  width: 100%;
}

.list-item {
  padding: 8px;
  margin-bottom: 8px;
  background-color: #f5f7fa;
  border-radius: 4px;
}

.list-item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 6px;
}

.list-item-title {
  font-size: 11px;
  color: #909399;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 2px;
}

.item-actions :deep(.el-button + .el-button) {
  margin-left: 4px;
}

.table-color-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-hint {
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}

.field-warn-hint {
  font-size: 12px;
  color: #b45309;
  background: rgba(217, 119, 6, 0.09);
  border-radius: 4px;
  padding: 5px 8px;
  margin: 4px 0;
  line-height: 1.5;
}
</style>
