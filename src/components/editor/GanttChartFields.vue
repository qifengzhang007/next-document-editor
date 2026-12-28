<script setup lang="ts">
import { computed } from 'vue';
import type { GanttChartProps, GanttLane, GanttTask } from '../../types/article';
import { createChartItemId } from '../../utils/chartCommon';
import {
  collectGanttDependencyIssues,
  estimateRecommendedGanttHeight,
  parseGanttDate,
} from '../../utils/ganttOption';

const props = defineProps<{
  component: GanttChartProps;
}>();

const emit = defineEmits<{
  patch: [patch: Partial<GanttChartProps>];
}>();

function patchField<K extends keyof GanttChartProps>(key: K, value: GanttChartProps[K]): void {
  emit('patch', { [key]: value } as Partial<GanttChartProps>);
}

const dependencyIssues = computed(() => collectGanttDependencyIssues(props.component));

const recommendedHeight = computed(() => estimateRecommendedGanttHeight(props.component));

const windowHints = computed<string[]>(() => {
  const hints: string[] = [];
  const c = props.component;
  const startText = (c.startTime || '').trim();
  const endText = (c.endTime || '').trim();
  const startMs = startText ? parseGanttDate(startText, false) : null;
  const endMs = endText ? parseGanttDate(endText, true) : null;
  if (startText && startMs === null) hints.push(`视图起点「${startText}」不是有效日期（支持 YYYY-MM-DD 或 ISO 日期时间），已忽略。`);
  if (endText && endMs === null) hints.push(`视图终点「${endText}」不是有效日期（支持 YYYY-MM-DD 或 ISO 日期时间），已忽略。`);
  if (startMs !== null && endMs !== null && endMs <= startMs) hints.push('视图窗口终点需晚于起点，当前窗口设置已忽略并自动推算。');
  return hints;
});

const heightHint = computed(() => {
  const h = props.component.height || 0;
  if (h > 0 && h < recommendedHeight.value) {
    return `当前组件高度 ${h}px 小于建议高度 ${recommendedHeight.value}px，部分泳道或子行可能偏紧凑。可在上方「基础属性 → 高度」手动调大（此处不会自动改高度）。`;
  }
  return '';
});

function taskDateError(task: GanttTask): string {
  const s = parseGanttDate(task.startTime, false);
  const e = parseGanttDate(task.endTime, true);
  if (s === null || e === null) return '日期格式无效（示例 2027-01-15），该任务暂不绘制，本地保存会保留原文。';
  if (e <= s) return '结束时间需晚于开始时间，该任务暂不绘制。';
  return '';
}

function laneName(laneId: string): string {
  return (props.component.lanes || []).find((l) => l.id === laneId)?.name || laneId;
}

function patchLanes(nextLanes: GanttLane[], nextTasks?: GanttTask[]): void {
  emit('patch', nextTasks ? { lanes: nextLanes, tasks: nextTasks } : { lanes: nextLanes });
}

function addLane(): void {
  const lanes = props.component.lanes || [];
  patchLanes([...lanes, { id: createChartItemId('lane_'), name: `泳道 ${lanes.length + 1}` }]);
}

function updateLane(index: number, partial: Partial<GanttLane>): void {
  patchLanes((props.component.lanes || []).map((l, idx) => (idx === index ? { ...l, ...partial } : l)));
}

function removeLane(index: number): void {
  const lanes = props.component.lanes || [];
  if (lanes.length <= 1) return;
  const target = lanes[index];
  if (!target) return;
  const remaining = lanes.filter((_, idx) => idx !== index);
  const fallbackLaneId = remaining[0]?.id || '';
  const tasks = (props.component.tasks || []).map((t) =>
    t.laneId === target.id ? { ...t, laneId: fallbackLaneId } : t,
  );
  patchLanes(remaining, tasks);
}

function moveLane(index: number, offset: number): void {
  const lanes = [...(props.component.lanes || [])];
  const target = index + offset;
  if (target < 0 || target >= lanes.length) return;
  const item = lanes[index];
  if (!item) return;
  lanes.splice(index, 1);
  lanes.splice(target, 0, item);
  patchLanes(lanes);
}

function formatUtcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function defaultWindowStart(): string {
  const parsed = parseGanttDate((props.component.startTime || '').trim(), false);
  if (parsed !== null) return formatUtcDate(parsed);
  return '2027-01-04';
}

function addTask(): void {
  const lanes = props.component.lanes || [];
  const startText = defaultWindowStart();
  const startMs = parseGanttDate(startText, false) ?? Date.UTC(2027, 0, 4);
  const endText = formatUtcDate(startMs + 7 * 24 * 3600 * 1000 - 1);
  const tasks: GanttTask[] = [
    ...(props.component.tasks || []),
    {
      id: createChartItemId('task_'),
      laneId: lanes[0]?.id || '',
      name: `新任务 ${(props.component.tasks || []).length + 1}`,
      startTime: startText,
      endTime: endText,
      owner: '',
      progress: 0,
      dependencies: [],
    },
  ];
  patchField('tasks', tasks);
}

function updateTask(index: number, partial: Partial<GanttTask>): void {
  patchField(
    'tasks',
    (props.component.tasks || []).map((t, idx) => (idx === index ? { ...t, ...partial } : t)),
  );
}

function removeTask(index: number): void {
  const tasks = props.component.tasks || [];
  const removed = tasks[index];
  if (!removed) return;
  const next = tasks
    .filter((_, idx) => idx !== index)
    .map((t) => {
      const deps = Array.isArray(t.dependencies) ? t.dependencies : [];
      return deps.includes(removed.id) ? { ...t, dependencies: deps.filter((id) => id !== removed.id) } : t;
    });
  patchField('tasks', next);
}

function moveTask(index: number, offset: number): void {
  const tasks = [...(props.component.tasks || [])];
  const target = index + offset;
  if (target < 0 || target >= tasks.length) return;
  const item = tasks[index];
  if (!item) return;
  tasks.splice(index, 1);
  tasks.splice(target, 0, item);
  patchField('tasks', tasks);
}

function patchDependencies(task: GanttTask, value: unknown): void {
  const ids = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  updateTaskById(task.id, { dependencies: ids });
}

function updateTaskById(taskId: string, partial: Partial<GanttTask>): void {
  patchField(
    'tasks',
    (props.component.tasks || []).map((t) => (t.id === taskId ? { ...t, ...partial } : t)),
  );
}
</script>

<template>
  <div class="gcf-panel">
    <div class="field-section-title">视图窗口与显示开关</div>
    <el-form-item label="视图起点">
      <el-input :model-value="component.startTime || ''" clearable placeholder="YYYY-MM-DD，留空自动推算" @update:model-value="(v: string) => patchField('startTime', v)" />
    </el-form-item>
    <el-form-item label="视图终点">
      <el-input :model-value="component.endTime || ''" clearable placeholder="YYYY-MM-DD（含当天），留空自动推算" @update:model-value="(v: string) => patchField('endTime', v)" />
    </el-form-item>
    <div v-for="(hint, i) in windowHints" :key="'w' + i" class="field-warn-hint">{{ hint }}</div>

    <el-form-item label="显示完成进度">
      <el-switch :model-value="component.showProgress !== false" @update:model-value="(v: boolean | string | number) => patchField('showProgress', Boolean(v))" />
    </el-form-item>
    <el-form-item label="条内显示负责人">
      <el-switch :model-value="component.showOwner !== false" @update:model-value="(v: boolean | string | number) => patchField('showOwner', Boolean(v))" />
    </el-form-item>
    <el-form-item label="绘制依赖箭头">
      <el-switch :model-value="component.showDependencies !== false" @update:model-value="(v: boolean | string | number) => patchField('showDependencies', Boolean(v))" />
    </el-form-item>
    <div class="field-hint" style="margin-bottom: 6px">纯日期 endTime 按「含当天」处理；依赖箭头随画布绘制，导出长图同样保留。推荐高度 {{ recommendedHeight }}px。</div>
    <div v-if="heightHint" class="field-warn-hint">{{ heightHint }}</div>
    <div v-for="(msg, i) in dependencyIssues" :key="'d' + i" class="field-warn-hint">{{ msg }}</div>

    <div class="list-header-bar">
      <span class="field-section-title">泳道（{{ (component.lanes || []).length }}）</span>
      <el-button size="small" type="primary" link @click="addLane">+ 新增泳道</el-button>
    </div>
    <div v-for="(lane, index) in component.lanes || []" :key="lane.id || index" class="list-item">
      <div class="list-item-header">
        <span class="list-item-title">泳道 #{{ index + 1 }} · {{ lane.id }}</span>
        <div class="item-actions">
          <el-button size="small" link :disabled="index === 0" @click="moveLane(index, -1)">上移</el-button>
          <el-button size="small" link :disabled="index === (component.lanes || []).length - 1" @click="moveLane(index, 1)">下移</el-button>
          <el-button size="small" link type="danger" :disabled="(component.lanes || []).length <= 1" @click="removeLane(index)">删除</el-button>
        </div>
      </div>
      <div class="lane-inline-row">
        <el-input :model-value="lane.name" placeholder="泳道名称" @update:model-value="(v: string) => updateLane(index, { name: v })" />
        <el-color-picker :model-value="lane.color || ''" @update:model-value="(v: string | null) => updateLane(index, { color: v || undefined })" />
      </div>
    </div>
    <div class="field-hint" style="margin-bottom: 8px">最后一条泳道不可删除；删除泳道时，其下任务自动迁移到剩余第一条泳道。</div>

    <div class="list-header-bar">
      <span class="field-section-title">任务（{{ (component.tasks || []).length }}）</span>
      <el-button size="small" type="primary" link :disabled="!(component.lanes || []).length" @click="addTask">+ 新增任务</el-button>
    </div>
    <div v-for="(task, index) in component.tasks || []" :key="task.id || index" class="list-item">
      <div class="list-item-header">
        <span class="list-item-title">任务 #{{ index + 1 }} · {{ task.id }}</span>
        <div class="item-actions">
          <el-button size="small" link :disabled="index === 0" @click="moveTask(index, -1)">上移</el-button>
          <el-button size="small" link :disabled="index === (component.tasks || []).length - 1" @click="moveTask(index, 1)">下移</el-button>
          <el-button size="small" link type="danger" @click="removeTask(index)">删除</el-button>
        </div>
      </div>
      <el-form-item label="任务名称">
        <el-input :model-value="task.name" placeholder="任务名称" @update:model-value="(v: string) => updateTask(index, { name: v })" />
      </el-form-item>
      <el-form-item label="所属泳道">
        <el-select :model-value="task.laneId" placeholder="选择泳道" @update:model-value="(v: string) => updateTask(index, { laneId: v })">
          <el-option v-for="lane in component.lanes || []" :key="lane.id" :label="lane.name || lane.id" :value="lane.id" />
        </el-select>
      </el-form-item>
      <div class="range-grid">
        <el-form-item label="开始日期">
          <el-input :model-value="task.startTime" placeholder="YYYY-MM-DD" @update:model-value="(v: string) => updateTask(index, { startTime: v })" />
        </el-form-item>
        <el-form-item label="结束日期">
          <el-input :model-value="task.endTime" placeholder="YYYY-MM-DD" @update:model-value="(v: string) => updateTask(index, { endTime: v })" />
        </el-form-item>
      </div>
      <div v-if="taskDateError(task)" class="field-warn-hint">{{ taskDateError(task) }}</div>
      <div class="range-grid">
        <el-form-item label="负责人">
          <el-input :model-value="task.owner || ''" placeholder="可选" @update:model-value="(v: string) => updateTask(index, { owner: v })" />
        </el-form-item>
        <el-form-item label="进度 (%)">
          <el-input-number :controls="false" :min="0" :max="100" :model-value="task.progress ?? 0" @update:model-value="(v: number | undefined) => updateTask(index, { progress: Math.min(100, Math.max(0, v ?? 0)) })" />
        </el-form-item>
      </div>
      <el-form-item label="前置依赖">
        <el-select
          :model-value="task.dependencies || []"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="选择前置任务（可多选）"
          @update:model-value="(v: unknown) => patchDependencies(task, v)"
        >
          <el-option
            v-for="other in (component.tasks || []).filter((t) => t.id !== task.id)"
            :key="other.id"
            :label="`${other.name} · ${laneName(other.laneId)}`"
            :value="other.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="颜色覆盖">
        <div class="color-row">
          <el-color-picker :model-value="task.color || ''" @update:model-value="(v: string | null) => updateTask(index, { color: v || undefined })" />
          <span class="field-hint">留空使用所属泳道颜色</span>
        </div>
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

.lane-inline-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-row {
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
