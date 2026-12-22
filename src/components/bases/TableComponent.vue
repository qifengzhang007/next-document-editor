<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { FolderOpened, Picture, Plus } from '@element-plus/icons-vue';
import { v4 as uuidv4 } from 'uuid';
import { DEFAULT_TABLE_BODY_ROW_HEIGHT } from '../../types/article';
import type { TableCell, TableProps, TableSelection } from '../../types/article';
import { LOCAL_DEMO_IMAGES, readImageFileAsDataUrl } from '../../utils/localMedia';

const props = defineProps<{
  component: TableProps;
  readonly?: boolean;
  tableSelection?: TableSelection | null;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
  update: [component: TableProps];
  selectTarget: [target: TableSelection];
}>();

const rootRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let lastHeight = 0;
/** 每一行实际高度（用于计算单元格内图片为近似正方形铺满） */
const rowHeights = ref<Record<string, number>>({});
let lastRowHeights = '';

/** 图标 URL 浮层编辑状态 */
const editingIcon = ref<{ rowIndex: number; columnIndex: number } | null>(null);
const iconDraft = ref('');
const iconFileInputRef = ref<HTMLInputElement | null>(null);
const iconUploading = ref(false);

function triggerLocalIconFile(): void {
  iconFileInputRef.value?.click();
}

async function handleLocalIconFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  iconUploading.value = true;
  try {
    const url = await readImageFileAsDataUrl(file);
    iconDraft.value = url;
    confirmIconEditor();
  } catch (err) {
    window.alert(err instanceof Error ? err.message : '本地图片读取失败');
  } finally {
    iconUploading.value = false;
  }
}

function pickDemoIcon(url: string): void {
  iconDraft.value = url;
  confirmIconEditor();
}

/** 测量每一行实际高度，图片不参与行高占位，避免影响表格布局 */
function measureRowHeights(root: HTMLElement): void {
  const rowsElements = Array.from(root.querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const next: Record<string, number> = {};
  rowsElements.forEach((rowElement, index) => {
    const row = props.component.rows[index];
    if (row) {
      next[row.id] = Math.round(rowElement.getBoundingClientRect().height);
    }
  });
  const serialized = JSON.stringify(next);
  if (serialized !== lastRowHeights) {
    lastRowHeights = serialized;
    rowHeights.value = next;
  }
}

/** 测量表格实际高度并通知父级，用于容器自动扩展与预览高度计算 */
function measureHeight(): void {
  const root = rootRef.value;
  if (!root) {
    return;
  }
  const height = Math.round(root.getBoundingClientRect().height);
  if (height > 0 && height !== lastHeight) {
    lastHeight = height;
    emit('autoHeight', height);
  }
  measureRowHeights(root);
}

/** 点击浮层外部时关闭图标 URL 编辑浮层（捕获阶段监听，避免内部元素阻止冒泡导致无法关闭） */
function handleDocumentMousedown(event: MouseEvent): void {
  if (!editingIcon.value) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (target?.closest('.table-icon-popover') || target?.closest('.table-icon-trigger')) {
    return;
  }
  editingIcon.value = null;
}

onMounted(() => {
  measureHeight();
  if (rootRef.value) {
    resizeObserver = new ResizeObserver(measureHeight);
    resizeObserver.observe(rootRef.value);
  }
  document.addEventListener('mousedown', handleDocumentMousedown, true);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  document.removeEventListener('mousedown', handleDocumentMousedown, true);
});

/** 深拷贝当前表格属性 */
function cloneTable(): TableProps {
  return JSON.parse(JSON.stringify(props.component)) as TableProps;
}

function emitUpdate(draft: TableProps): void {
  emit('update', draft);
}

/** 创建空单元格 */
function createEmptyCell(): TableCell {
  return {
    id: `cell_${uuidv4()}`,
    title: '',
    subtitle: '',
    iconUrl: '',
    titleColor: '',
    subtitleColor: '',
  };
}

/** 选中表头 */
function selectHeader(columnIndex: number): void {
  if (props.readonly) {
    return;
  }
  emit('selectTarget', { kind: 'header', columnIndex });
}

/** 选中正文单元格 */
function selectCell(rowIndex: number, columnIndex: number): void {
  if (props.readonly) {
    return;
  }
  emit('selectTarget', { kind: 'cell', rowIndex, columnIndex });
}

/** 当前列是否被选中 */
function isHeaderSelected(columnIndex: number): boolean {
  if (props.readonly || !props.tableSelection) {
    return false;
  }
  return props.tableSelection.kind === 'header' && props.tableSelection.columnIndex === columnIndex;
}

/** 当前单元格是否被选中 */
function isCellSelected(rowIndex: number, columnIndex: number): boolean {
  const selection = props.tableSelection;
  return (
    !props.readonly &&
    selection?.kind === 'cell' &&
    selection.rowIndex === rowIndex &&
    selection.columnIndex === columnIndex
  );
}

/** 更新表头文字 */
function updateHeaderTitle(columnIndex: number, value: string): void {
  const draft = cloneTable();
  const column = draft.columns[columnIndex];
  if (!column) {
    return;
  }
  column.title = value;
  emitUpdate(draft);
}

/** 更新单元格主标题或副标题 */
function updateCellText(rowIndex: number, columnIndex: number, field: 'title' | 'subtitle', value: string): void {
  const draft = cloneTable();
  const cell = draft.rows[rowIndex]?.cells[columnIndex];
  if (!cell) {
    return;
  }
  cell[field] = value;
  emitUpdate(draft);
}

function handleHeaderInput(columnIndex: number, event: Event): void {
  const target = event.target as HTMLInputElement | null;
  if (!target) {
    return;
  }
  updateHeaderTitle(columnIndex, target.value);
}

function handleCellInput(
  rowIndex: number,
  columnIndex: number,
  field: 'title' | 'subtitle',
  event: Event,
): void {
  const target = event.target as HTMLInputElement | null;
  if (!target) {
    return;
  }
  updateCellText(rowIndex, columnIndex, field, target.value);
}

/** 打开单元格图标 URL 编辑浮层 */
function openIconEditor(rowIndex: number, columnIndex: number): void {
  if (props.readonly) {
    return;
  }
  selectCell(rowIndex, columnIndex);
  const cell = props.component.rows[rowIndex]?.cells[columnIndex];
  iconDraft.value = cell?.iconUrl ?? '';
  editingIcon.value = { rowIndex, columnIndex };
}

/** 当前单元格是否正在编辑图标 URL */
function isEditingIcon(rowIndex: number, columnIndex: number): boolean {
  return (
    editingIcon.value?.rowIndex === rowIndex && editingIcon.value?.columnIndex === columnIndex
  );
}

/** 确认图标 URL */
function confirmIconEditor(): void {
  const target = editingIcon.value;
  if (!target) {
    return;
  }
  const draft = cloneTable();
  const cell = draft.rows[target.rowIndex]?.cells[target.columnIndex];
  if (cell) {
    cell.iconUrl = iconDraft.value.trim();
    emitUpdate(draft);
  }
  editingIcon.value = null;
}

/** 取消图标 URL 编辑 */
function cancelIconEditor(): void {
  editingIcon.value = null;
}

/** 在表格最右侧添加一列 */
function addColumn(): void {
  if (props.readonly) {
    return;
  }
  const draft = cloneTable();
  draft.columns.push({
    id: `column_${uuidv4()}`,
    title: '',
  });
  draft.rows.forEach((row) => {
    row.cells.push(createEmptyCell());
  });
  emitUpdate(draft);
}

/** 删除选中列；未选中时删除最后一列（至少保留一列） */
function removeColumn(): void {
  if (props.readonly) {
    return;
  }
  const draft = cloneTable();
  if (draft.columns.length <= 1) {
    return;
  }
  const selection = props.tableSelection;
  const columnIndex =
    selection && selection.columnIndex < draft.columns.length
      ? selection.columnIndex
      : draft.columns.length - 1;
  draft.columns.splice(columnIndex, 1);
  draft.rows.forEach((row) => {
    row.cells.splice(columnIndex, 1);
  });
  emitUpdate(draft);
}

/** 在表格最下方添加一行 */
function addRow(): void {
  if (props.readonly) {
    return;
  }
  const draft = cloneTable();
  draft.rows.push({
    id: `row_${uuidv4()}`,
    cells: draft.columns.map(() => createEmptyCell()),
  });
  emitUpdate(draft);
}

/** 删除选中行；未选中时删除最后一行 */
function removeRow(): void {
  if (props.readonly) {
    return;
  }
  const draft = cloneTable();
  if (draft.rows.length === 0) {
    return;
  }
  const selection = props.tableSelection;
  const rowIndex =
    selection?.kind === 'cell' && selection.rowIndex < draft.rows.length
      ? selection.rowIndex
      : draft.rows.length - 1;
  draft.rows.splice(rowIndex, 1);
  emitUpdate(draft);
}

/** 表头单元格样式 */
function getHeaderStyle(): Record<string, string> {
  return {
    height: `${props.component.headerHeight}px`,
    backgroundColor: props.component.headerBgColor || '#F5F7FA',
    color: props.component.headerTextColor || '#303133',
  };
}

/** 正文单元格样式：正文行高作为单元格最小高度，内容更高时自动撑开 */
function getBodyCellStyle(): Record<string, string> {
  const rowHeight = props.component.bodyRowHeight ?? DEFAULT_TABLE_BODY_ROW_HEIGHT;
  return {
    height: `${rowHeight}px`,
  };
}

/** 单元格内图片尺寸：高度 = 单元格高度 * 98%，宽度 = 高度 */
function getCellIconSize(rowId: string): number {
  const rowHeight =
    rowHeights.value[rowId] ?? props.component.bodyRowHeight ?? DEFAULT_TABLE_BODY_ROW_HEIGHT;
  return Math.max(1, Math.round(rowHeight * 0.98));
}

/** 单元格内图片样式 */
function getCellIconStyle(rowId: string): Record<string, string> {
  const size = `${getCellIconSize(rowId)}px`;
  return {
    width: size,
    height: size,
  };
}

/** 单元格内容左内边距：为左侧绝对定位的图片预留空间，避免文字重叠 */
function getCellContentStyle(rowId: string, iconUrl: string): Record<string, string> {
  if (!iconUrl) {
    return {};
  }
  return {
    paddingLeft: `${getCellIconSize(rowId)}px`,
  };
}

/** 单元格主标题颜色：单元格覆盖优先，否则沿用全局 */
function getTitleColor(cell: TableCell): string {
  return cell.titleColor || props.component.textColor || '#606266';
}

/** 单元格副标题颜色：单元格覆盖优先，否则沿用全局 */
function getSubtitleColor(cell: TableCell): string {
  return cell.subtitleColor || props.component.subtitleColor || '#909399';
}
</script>

<template>
  <div
    ref="rootRef"
    class="table-component"
    :class="{ 'is-readonly': readonly }"
  >
    <table class="table-element">
      <thead>
        <tr>
          <th
            v-for="(column, columnIndex) in component.columns"
            :key="column.id"
            :style="getHeaderStyle()"
            :class="{ 'is-selected': isHeaderSelected(columnIndex) }"
            @click.stop="selectHeader(columnIndex)"
          >
            <input
              v-if="!readonly"
              class="table-inline-input table-header-input"
              :value="column.title"
              placeholder="表头"
              @mousedown.stop
              @click.stop
              @focus="selectHeader(columnIndex)"
              @input="handleHeaderInput(columnIndex, $event)"
            />
            <template v-else>
              {{ column.title }}
            </template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, rowIndex) in component.rows"
          :key="row.id"
        >
          <td
            v-for="(cell, columnIndex) in row.cells"
            :key="cell.id"
            :style="getBodyCellStyle()"
            :class="{ 'is-selected': isCellSelected(rowIndex, columnIndex) }"
            @click.stop="selectCell(rowIndex, columnIndex)"
          >
            <div
              class="table-cell-content"
              :style="getCellContentStyle(row.id, cell.iconUrl)"
            >
              <template v-if="!readonly">
                <img
                  v-if="cell.iconUrl"
                  class="table-cell-icon"
                  :style="getCellIconStyle(row.id)"
                  :src="cell.iconUrl"
                  alt=""
                />
                <div class="table-cell-text">
                  <input
                    class="table-inline-input table-cell-title-input"
                    :style="{ color: getTitleColor(cell) }"
                    :value="cell.title"
                    placeholder="主标题"
                    @mousedown.stop
                    @click.stop
                    @focus="selectCell(rowIndex, columnIndex)"
                    @input="handleCellInput(rowIndex, columnIndex, 'title', $event)"
                  />
                  <input
                    class="table-inline-input table-cell-subtitle-input"
                    :style="{ color: getSubtitleColor(cell) }"
                    :value="cell.subtitle"
                    placeholder="副标题"
                    @mousedown.stop
                    @click.stop
                    @focus="selectCell(rowIndex, columnIndex)"
                    @input="handleCellInput(rowIndex, columnIndex, 'subtitle', $event)"
                  />
                </div>
                <button
                  type="button"
                  class="table-icon-trigger"
                  :class="{ 'has-icon': Boolean(cell.iconUrl) }"
                  title="设置图片/图标链接"
                  @mousedown.stop
                  @click.stop="openIconEditor(rowIndex, columnIndex)"
                >
                  <el-icon><Picture /></el-icon>
                </button>
                <div
                  v-if="isEditingIcon(rowIndex, columnIndex)"
                  class="table-icon-popover"
                  @mousedown.stop
                  @click.stop
                  @keydown.stop
                >
                  <input
                    v-model="iconDraft"
                    class="table-icon-popover-input"
                    placeholder="请输入网络 URL，或点击下方选择本地图片"
                    @keyup.enter="confirmIconEditor"
                    @keyup.esc="cancelIconEditor"
                  />
                  <div class="table-icon-local-row">
                    <button
                      type="button"
                      class="table-popover-btn"
                      :disabled="iconUploading"
                      @click="triggerLocalIconFile"
                    >
                      <el-icon><Plus /></el-icon>
                      <span>本地图片</span>
                    </button>
                    <input
                      ref="iconFileInputRef"
                      type="file"
                      accept="image/*"
                      style="display: none"
                      @change="handleLocalIconFileChange"
                    >
                    <el-popover
                      placement="bottom-end"
                      width="256"
                      trigger="click"
                    >
                      <template #reference>
                        <button type="button" class="table-popover-btn" title="从本地素材库选择">
                          <el-icon><FolderOpened /></el-icon>
                          <span>素材库</span>
                        </button>
                      </template>
                      <div class="table-demo-grid">
                        <img
                          v-for="asset in LOCAL_DEMO_IMAGES"
                          :key="asset.url"
                          :src="asset.url"
                          :alt="asset.name"
                          :title="asset.name"
                          class="table-demo-thumb"
                          @click="pickDemoIcon(asset.url)"
                        />
                      </div>
                    </el-popover>
                  </div>
                  <div class="table-icon-popover-actions">
                    <button
                      type="button"
                      class="table-popover-btn is-primary"
                      @click="confirmIconEditor"
                    >
                      确定
                    </button>
                    <button
                      type="button"
                      class="table-popover-btn"
                      @click="cancelIconEditor"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </template>
              <template v-else>
                <img
                  v-if="cell.iconUrl"
                  class="table-cell-icon"
                  :style="getCellIconStyle(row.id)"
                  :src="cell.iconUrl"
                  alt=""
                />
                <div
                  v-if="cell.title || cell.subtitle"
                  class="table-cell-text"
                >
                  <span
                    v-if="cell.title"
                    class="table-cell-title"
                    :style="{ color: getTitleColor(cell) }"
                  >
                    {{ cell.title }}
                  </span>
                  <span
                    v-if="cell.subtitle"
                    class="table-cell-subtitle"
                    :style="{ color: getSubtitleColor(cell) }"
                  >
                    {{ cell.subtitle }}
                  </span>
                </div>
              </template>
            </div>
          </td>
        </tr>
      </tbody>
    </table>

    <template v-if="!readonly">
      <div class="table-side-actions">
        <button
          type="button"
          class="table-action-btn"
          title="在右侧添加列"
          @mousedown.stop
          @click.stop="addColumn"
        >
          +
        </button>
        <button
          type="button"
          class="table-action-btn is-remove"
          :disabled="component.columns.length <= 1"
          title="删除选中列（未选中时删除最后一列）"
          @mousedown.stop
          @click.stop="removeColumn"
        >
          −
        </button>
      </div>
      <div class="table-bottom-actions">
        <button
          type="button"
          class="table-action-btn"
          title="在下方添加行"
          @mousedown.stop
          @click.stop="addRow"
        >
          +
        </button>
        <button
          type="button"
          class="table-action-btn is-remove"
          :disabled="component.rows.length === 0"
          title="删除选中行（未选中时删除最后一行）"
          @mousedown.stop
          @click.stop="removeRow"
        >
          −
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.table-component {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}

.table-element {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.table-element th,
.table-element td {
  padding: 8px 12px;
  vertical-align: middle;
  text-align: left;
  word-break: break-word;
  border: 1px solid #ebeef5;
  box-sizing: border-box;
}

.table-element td {
  position: relative;
}

.table-element th {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
}

.table-element th.is-selected,
.table-element td.is-selected {
  box-shadow: inset 0 0 0 2px #2f6bff;
}

.table-cell-content {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 38px;
}

.table-cell-icon {
  position: absolute;
  top: 50%;
  left: 4px;
  display: block;
  object-fit: cover;
  border-radius: 4px;
  transform: translateY(-50%);
}

.table-cell-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.table-cell-title {
  display: block;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}

.table-cell-subtitle {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.4;
  word-break: break-word;
}

.table-inline-input {
  display: block;
  width: 100%;
  padding: 0;
  font-family: inherit;
  background-color: transparent;
  border: none;
  outline: none;
  box-sizing: border-box;
}

.table-inline-input::placeholder {
  color: #c0c4cc;
  font-weight: 400;
}

.table-inline-input:focus {
  box-shadow: 0 1px 0 #2f6bff;
}

.table-header-input {
  height: 22px;
  font-size: 14px;
  font-weight: 600;
  line-height: 22px;
  color: inherit;
}

.table-cell-title-input {
  height: 21px;
  font-size: 14px;
  line-height: 21px;
}

.table-cell-subtitle-input {
  height: 17px;
  margin-top: 2px;
  font-size: 12px;
  line-height: 17px;
}

.table-icon-trigger {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  margin-left: auto;
  font-size: 14px;
  color: #909399;
  cursor: pointer;
  background-color: #fff;
  border: 1px dashed #c0c4cc;
  border-radius: 4px;
}

.table-icon-trigger:hover,
.table-icon-trigger.has-icon {
  color: #2f6bff;
  border-color: #2f6bff;
}

.table-icon-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  width: 230px;
  padding: 8px;
  text-align: left;
  background-color: #fff;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(31, 42, 68, 0.16);
}

.table-icon-popover-input {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
  color: #303133;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  outline: none;
  box-sizing: border-box;
}

.table-icon-popover-input:focus {
  border-color: #2f6bff;
}

.table-icon-popover-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 8px;
}

.table-icon-local-row {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}

.table-icon-local-row .table-popover-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.table-demo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}

.table-demo-thumb {
  width: 100%;
  height: 48px;
  object-fit: cover;
  cursor: pointer;
  background: #f5f7fa;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
}

.table-demo-thumb:hover {
  border-color: #409eff;
}

.table-popover-btn {
  height: 24px;
  padding: 0 10px;
  font-size: 12px;
  color: #606266;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}

.table-popover-btn:hover {
  color: #2f6bff;
  border-color: #2f6bff;
}

.table-popover-btn.is-primary {
  color: #fff;
  background-color: #2f6bff;
  border-color: #2f6bff;
}

.table-side-actions {
  position: absolute;
  top: 50%;
  right: -26px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transform: translateY(-50%);
}

.table-bottom-actions {
  position: absolute;
  bottom: -26px;
  left: 50%;
  z-index: 10;
  display: flex;
  gap: 4px;
  transform: translateX(-50%);
}

.table-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  font-size: 14px;
  line-height: 1;
  color: #2f6bff;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid #2f6bff;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(47, 107, 255, 0.15);
}

.table-action-btn:hover:not(:disabled) {
  color: #fff;
  background-color: #2f6bff;
}

.table-action-btn.is-remove {
  color: #f56c6c;
  border-color: #f56c6c;
  box-shadow: 0 2px 4px rgba(245, 108, 108, 0.15);
}

.table-action-btn.is-remove:hover:not(:disabled) {
  color: #fff;
  background-color: #f56c6c;
}

.table-action-btn:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}
</style>
