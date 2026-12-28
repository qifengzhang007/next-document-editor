<script setup lang="ts">
import { computed } from 'vue';
import type { SankeyChartProps, SankeyLink, SankeyNode } from '../../types/article';
import { createChartItemId } from '../../utils/chartCommon';
import {
  buildSankeyModel,
  collectSankeyRenderWarnings,
  computeSankeyBalance,
  formatSankeyBalanceSummary,
} from '../../utils/sankeyOption';

const props = defineProps<{
  component: SankeyChartProps;
}>();

const emit = defineEmits<{
  patch: [patch: Partial<SankeyChartProps>];
}>();

function patchField<K extends keyof SankeyChartProps>(key: K, value: SankeyChartProps[K]): void {
  emit('patch', { [key]: value } as Partial<SankeyChartProps>);
}

const renderWarnings = computed(() => collectSankeyRenderWarnings(props.component));

const balanceSummary = computed(() => {
  const model = buildSankeyModel(props.component.nodes, props.component.links);
  return formatSankeyBalanceSummary(computeSankeyBalance(model), props.component.unit || '');
});

function patchClampedInt(key: 'nodeWidth' | 'nodePadding', value: number | undefined, min: number, max: number, fallback: number): void {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  patchField(key, Math.min(max, Math.max(min, Math.round(num))));
}

function patchNodes(nodes: SankeyNode[], links?: SankeyLink[]): void {
  emit('patch', links ? { nodes, links } : { nodes });
}

function addNode(): void {
  const nodes = props.component.nodes || [];
  patchNodes([...nodes, { id: createChartItemId('node_'), name: `新节点 ${nodes.length + 1}` }]);
}

function updateNode(index: number, partial: Partial<SankeyNode>): void {
  patchNodes((props.component.nodes || []).map((n, idx) => (idx === index ? { ...n, ...partial } : n)));
}

function removeNode(index: number): void {
  const nodes = props.component.nodes || [];
  const target = nodes[index];
  if (!target) return;
  const nextNodes = nodes.filter((_, idx) => idx !== index);
  const nextLinks = (props.component.links || []).filter((l) => l.source !== target.id && l.target !== target.id);
  patchNodes(nextNodes, nextLinks);
}

function moveNode(index: number, offset: number): void {
  const nodes = [...(props.component.nodes || [])];
  const target = index + offset;
  if (target < 0 || target >= nodes.length) return;
  const item = nodes[index];
  if (!item) return;
  nodes.splice(index, 1);
  nodes.splice(target, 0, item);
  patchNodes(nodes);
}

function addLink(): void {
  const nodes = props.component.nodes || [];
  const links = props.component.links || [];
  const source = nodes[0]?.id || '';
  const targetNode = nodes.length > 1 ? nodes[nodes.length - 1] : undefined;
  const target = targetNode && targetNode.id !== source ? targetNode.id : '';
  patchField('links', [...links, { source, target, value: 10, label: '' }]);
}

function updateLink(index: number, partial: Partial<SankeyLink>): void {
  patchField(
    'links',
    (props.component.links || []).map((l, idx) => (idx === index ? { ...l, ...partial } : l)),
  );
}

function removeLink(index: number): void {
  patchField(
    'links',
    (props.component.links || []).filter((_, idx) => idx !== index),
  );
}

function moveLink(index: number, offset: number): void {
  const links = [...(props.component.links || [])];
  const target = index + offset;
  if (target < 0 || target >= links.length) return;
  const item = links[index];
  if (!item) return;
  links.splice(index, 1);
  links.splice(target, 0, item);
  patchField('links', links);
}
</script>

<template>
  <div class="scf-panel">
    <el-form-item label="流量单位">
      <el-input :model-value="component.unit || ''" placeholder="如：万元、人、人·天" @update:model-value="(v: string) => patchField('unit', v)" />
    </el-form-item>
    <el-form-item label="节点宽度 (px)">
      <el-input-number :min="8" :max="40" :model-value="component.nodeWidth ?? 18" @update:model-value="(v: number | undefined) => patchClampedInt('nodeWidth', v, 8, 40, 18)" />
    </el-form-item>
    <el-form-item label="节点间距 (px)">
      <el-input-number :min="4" :max="40" :model-value="component.nodePadding ?? 12" @update:model-value="(v: number | undefined) => patchClampedInt('nodePadding', v, 4, 40, 12)" />
    </el-form-item>
    <div class="field-hint" style="margin-top: -8px; margin-bottom: 8px">节点间距对应 ECharts nodeGap（同一层内相邻节点的间距）。</div>
    <el-form-item label="底部差额提示">
      <el-switch :model-value="component.showBalanceHint !== false" @update:model-value="(v: boolean | string | number) => patchField('showBalanceHint', Boolean(v))" />
    </el-form-item>

    <div class="balance-preview" :class="{ 'is-imbalanced': balanceSummary.hasImbalance }" :title="balanceSummary.title">
      预览：{{ balanceSummary.text }}
    </div>
    <div v-for="(msg, i) in renderWarnings" :key="'w' + i" class="field-warn-hint">{{ msg }}</div>

    <div class="list-header-bar">
      <span class="field-section-title">节点（{{ (component.nodes || []).length }}）</span>
      <el-button size="small" type="primary" link @click="addNode">+ 新增节点</el-button>
    </div>
    <div v-for="(node, index) in component.nodes || []" :key="node.id || index" class="list-item">
      <div class="list-item-header">
        <span class="list-item-title">节点 #{{ index + 1 }} · {{ node.id }}</span>
        <div class="item-actions">
          <el-button size="small" link :disabled="index === 0" @click="moveNode(index, -1)">上移</el-button>
          <el-button size="small" link :disabled="index === (component.nodes || []).length - 1" @click="moveNode(index, 1)">下移</el-button>
          <el-button size="small" link type="danger" @click="removeNode(index)">删除</el-button>
        </div>
      </div>
      <div class="node-inline-row">
        <el-input :model-value="node.name" placeholder="节点名称" @update:model-value="(v: string) => updateNode(index, { name: v })" />
        <el-color-picker :model-value="node.color || ''" @update:model-value="(v: string | null) => updateNode(index, { color: v || undefined })" />
      </div>
    </div>
    <div class="field-hint" style="margin-bottom: 8px">删除节点会同步删除所有以它为起点或终点的连线。</div>

    <div class="list-header-bar">
      <span class="field-section-title">流量连线（{{ (component.links || []).length }}）</span>
      <el-button size="small" type="primary" link @click="addLink">+ 新增连线</el-button>
    </div>
    <div v-if="!(component.nodes || []).length" class="field-warn-hint">请先添加至少 2 个节点，再配置流量连线。</div>
    <div v-for="(link, index) in component.links || []" :key="index" class="list-item">
      <div class="list-item-header">
        <span class="list-item-title">连线 #{{ index + 1 }}</span>
        <div class="item-actions">
          <el-button size="small" link :disabled="index === 0" @click="moveLink(index, -1)">上移</el-button>
          <el-button size="small" link :disabled="index === (component.links || []).length - 1" @click="moveLink(index, 1)">下移</el-button>
          <el-button size="small" link type="danger" @click="removeLink(index)">删除</el-button>
        </div>
      </div>
      <el-form-item label="起点节点">
        <el-select filterable :model-value="link.source" placeholder="选择起点" @update:model-value="(v: string) => updateLink(index, { source: v })">
          <el-option v-for="node in component.nodes || []" :key="node.id" :label="node.name || node.id" :value="node.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="终点节点">
        <el-select filterable :model-value="link.target" placeholder="选择终点" @update:model-value="(v: string) => updateLink(index, { target: v })">
          <el-option v-for="node in component.nodes || []" :key="node.id" :label="node.name || node.id" :value="node.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="流量数值">
        <el-input-number :controls="false" :min="0" :model-value="link.value" @update:model-value="(v: number | undefined) => updateLink(index, { value: typeof v === 'number' && Number.isFinite(v) ? v : 0 })" />
      </el-form-item>
      <div v-if="!Number.isFinite(link.value) || link.value <= 0 || link.source === link.target || !link.source || !link.target" class="field-warn-hint">
        数值须大于 0，且起点与终点需不同并已选择节点；不满足条件的连线暂不绘制（保存草稿时保留，导入校验时会清理）。
      </div>
      <el-form-item label="连线说明">
        <el-input :model-value="link.label || ''" placeholder="可选，tooltip 中展示" @update:model-value="(v: string) => updateLink(index, { label: v })" />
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

.node-inline-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-hint {
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}

.balance-preview {
  font-size: 12px;
  line-height: 1.5;
  padding: 5px 8px;
  border-radius: 4px;
  color: #606266;
  background: rgba(148, 163, 184, 0.1);
  margin-bottom: 6px;
}

.balance-preview.is-imbalanced {
  color: #b45309;
  background: rgba(217, 119, 6, 0.1);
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
