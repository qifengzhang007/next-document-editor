# 表格组件开发计划

## 1. 概述

在基础组件分类中新增「表格」组件（`ComponentType.Table = 'table'`），提供类似 Markdown 的轻量级表格展示能力：

- 无分页，首行为表头，默认 3 列 × 3 行（1 行表头 + 2 行正文）。
- 表头高度、表头背景色、表头文字颜色可设置。
- 正文支持全局主标题颜色、副标题颜色设置，并允许单元格单独覆盖主/副标题颜色；副标题默认换行、浅灰色显示。
- 每个正文单元格支持主标题、副标题，以及图片/图标链接地址；图标在左、主副标题在右上下排列。
- 属性面板支持增删行、增删列，并逐格编辑内容；画布与预览页共用同一渲染组件，保证预览与导出长图效果一致。

## 2. 现状分析

- [article.ts](file:///e:/project2026/next-event-show/src/types/article.ts)：`ComponentType` 为「常量对象 + 同名联合类型」，`ComponentProps` 为联合类型，各组件通过 `createDefaultXxxProps(id)` 提供默认属性；tsconfig 开启 `erasableSyntaxOnly`，禁止 `enum`。
- [ComponentRenderer.vue](file:///e:/project2026/next-event-show/src/components/ComponentRenderer.vue)：按 `componentType` 分发业务组件，外壳统一处理定位、拖拽、缩放、选中与删除；已支持向父级转发 `autoHeight` 事件。
- [PropertyPanel.vue](file:///e:/project2026/next-event-show/src/components/PropertyPanel.vue)：通过 `localComponent` 深拷贝 + `commit()` 回写属性；列表型子项（时间线节点、图标、人物、关系）均在对应折叠分组内增删改。
- [ArticleEditor.vue](file:///e:/project2026/next-event-show/src/views/ArticleEditor.vue)：`componentLibrary` 驱动左侧组件库，`componentFactories` 注册默认属性工厂；`handleAutoHeight` 目前只回写富文本的 `autoHeight`。
- [layout.ts](file:///e:/project2026/next-event-show/src/utils/layout.ts)：`getComponentLayoutHeight` 目前仅对容器与富文本使用实际/测量高度，其余 0 高度组件按 100 估算。表格高度随行数变化，需要沿用富文本的 `autoHeight` 测量模式，避免容器自动扩展与预览最小高度计算失真。
- [componentPreviews.ts](file:///e:/project2026/next-event-show/src/config/componentPreviews.ts)：`COMPONENT_PREVIEW_MAP` 为 `Record<ComponentType, string>`，新增组件类型必须补充键值；预览图位于 `public/component-previews/`。
- [ArticlePreview.vue](file:///e:/project2026/next-event-show/src/views/ArticlePreview.vue) 复用 `ComponentRenderer`，无需单独改动；富文本嵌入白名单（`src/utils/richText.ts`）不包含 `table`，表格作为独立画布组件使用。

## 3. 需求确认结论

| 议题 | 结论 |
| --- | --- |
| 行列维护 | 属性面板支持添加/删除行、添加/删除列，并逐格编辑单元格；至少保留 1 列，正文行可删至 0 行 |
| 默认结构 | 3 列 × 3 行（首行表头 + 2 行正文）；默认表头文字为 `列 1`、`列 2`、`列 3` |
| 单元格排版 | 图标在左、主标题与副标题在右上下两行；表头仅主标题，不支持副标题与图标 |
| 颜色粒度 | 全局设置表头文字色、正文主标题色、副标题色；单元格可分别覆盖主标题色与副标题色，留空表示沿用全局 |
| 列宽 | 按 Markdown 轻量风格，`table-layout: fixed` 等宽均分，不提供单列宽度配置 |
| 其他 | 不提供分页、合并单元格、单元格对齐等未要求功能 |

## 4. 数据模型

### 4.1 `src/types/article.ts`

- `ComponentType` 增加 `Table: 'table'`。
- 新增类型：

```ts
/** 表格正文单元格 */
export interface TableCell {
  id: string;              // cell_UUID
  title: string;           // 主标题
  subtitle: string;        // 副标题（默认换行浅灰显示）
  iconUrl: string;         // 图片/图标链接地址
  titleColor: string;      // 主标题颜色覆盖，空字符串沿用全局
  subtitleColor: string;   // 副标题颜色覆盖，空字符串沿用全局
}

/** 表格列（表头） */
export interface TableColumn {
  id: string;              // column_UUID
  title: string;           // 表头文字（仅主标题）
}

/** 表格正文行 */
export interface TableRow {
  id: string;              // row_UUID
  cells: TableCell[];      // 与 columns 按索引一一对应
}

/** 表格组件 */
export interface TableProps extends BaseComponentProps {
  columns: TableColumn[];
  rows: TableRow[];
  headerHeight: number;      // 表头高度 px
  headerBgColor: string;     // 表头背景色
  headerTextColor: string;   // 表头文字颜色
  textColor: string;         // 正文主标题全局颜色
  subtitleColor: string;     // 正文副标题全局颜色
  autoHeight?: number;       // height=0 时测量得到的实际高度 px
}
```

- `ComponentProps` 联合类型加入 `TableProps`。
- 新增 `createDefaultTableProps(id)`：
  - 基础属性：名称「表格」、`width: 640`、`height: 0`（自适应）、`backgroundColor: 'transparent'`。
  - 默认值：`headerHeight: 48`、`headerBgColor: '#F5F7FA'`、`headerTextColor: '#303133'`、`textColor: '#606266'`、`subtitleColor: '#909399'`、`autoHeight: 0`。
  - `columns`：3 列，`title` 分别为 `列 1`、`列 2`、`列 3`；`rows`：2 行，每行 3 个空单元格。
  - 子项 ID 使用 `column_${uuidv4()}` / `row_${uuidv4()}` / `cell_${uuidv4()}`；在 `article.ts` 中引入 `v4 as uuidv4` 生成默认子项 ID。

## 5. 分文件改动

### 5.1 `src/types/article.ts`

- 按第 4 节增加类型、联合类型分支与默认工厂。
- 不改动其他组件类型与默认值。

### 5.2 新建 `src/components/TableComponent.vue`

- props：`{ component: TableProps; readonly?: boolean }`；emits：`autoHeight: [height: number]`。
- 使用原生 `<table>` 渲染，根节点 `ref` 用于测量高度：
  - 根容器宽度 `100%`，`<table>` 设置 `width: 100%; border-collapse: collapse; table-layout: fixed;`。
  - 表头 `<th>`：应用 `height: ${headerHeight}px`、`backgroundColor: headerBgColor`、`color: headerTextColor`、`font-weight: 600`；内容为 `column.title`。
  - 正文 `<td>`：按 `row.cells` 逐列渲染；单元格内容 `.table-cell-content` 为横向 flex 居中：
    - `cell.iconUrl` 非空时左侧渲染 `img.table-cell-icon`（24×24px、`object-fit: contain`、`flex-shrink: 0`）；
    - 右侧 `.table-cell-text` 纵向排列：`cell.title`（`display: block`，颜色为 `cell.titleColor || component.textColor`）与 `cell.subtitle`（`display: block`，换行显示，颜色为 `cell.subtitleColor || component.subtitleColor`，12px）；两者为空时不渲染对应节点。
  - 统一单元格样式：`border: 1px solid #ebeef5`、`padding: 8px 12px`、`vertical-align: middle`、`text-align: left`、`word-break: break-word`；正文主标题 14px、行高 1.5。
  - 表格边框线颜色固定为 `#ebeef5`，不新增额外配置项。
- 高度测量：在 `onMounted` 中立即测量根节点 `offsetHeight` 并向外 `emit('autoHeight', height)`，同时用 `ResizeObserver` 监听根节点尺寸变化，高度变化时再次派发；`onBeforeUnmount` 断开监听。`readonly` 态保持同样渲染与测量，不影响预览布局。

### 5.3 `src/components/ComponentRenderer.vue`

- 导入 `TableProps` 与 `TableComponent`，新增 `tableProps` 计算属性。
- 模板增加分发分支：`TableComponent v-else-if="componentType === ComponentType.Table"`，传入 `component`、`readonly`，并监听 `@autoHeight` 后通过 `emit('autoHeight', props.component.id, height)` 向上转发（与富文本的转发方式一致）。
- 不改变现有边框、拖拽、缩放与父子同步逻辑。

### 5.4 `src/components/PropertyPanel.vue`

- 导入 `TableProps`、`TableRow`/`TableCell` 类型；新增 `tableProps` 计算属性与 `setTableField = createFieldSetter<TableProps>()`。
- 新增操作方法（全部通过 `commit()` 修改深拷贝副本）：
  - `setTableHeaderTitle(columnIndex, value)`：更新指定列表头文字。
  - `addTableColumn()`：追加列并给每一行追加一个空单元格。
  - `removeTableColumn(columnIndex)`：列数 `<= 1` 时不执行；删除列并同步删除各行对应单元格。
  - `addTableRow()`：按当前列数创建新行空单元格。
  - `removeTableRow(rowIndex)`：删除指定正文行。
  - `setTableCellField(rowIndex, columnIndex, field, value)`：更新单元格的 `title` / `subtitle` / `iconUrl` / `titleColor` / `subtitleColor`。
  - 全局颜色更新时清空恢复默认：表头背景 `#F5F7FA`、表头文字 `#303133`、正文主标题 `#606266`、副标题 `#909399`。
- 新增折叠分组「表格属性」`name="table"`，条件 `componentType === ComponentType.Table`：
  - 全局样式：表头高度(px) `el-input-number`（min 0）；表头背景色、表头文字色、正文主标题色、副标题颜色四个 `el-color-picker`。
  - 表头/列编辑：按列渲染 `.list-item`，标题「第 N 列」+「删除列」按钮（仅剩 1 列时禁用），内含「表头文字」输入框；下方「添加列」按钮。
  - 正文行编辑：按行渲染 `.list-item`，标题「第 N 行」+「删除行」按钮；行内按列渲染嵌套单元格编辑块（`v-for` 遍历 `row.cells`），字段为主标题、副标题、图标URL、主标题色、副标题色；输入框提供 `placeholder` 提示，颜色留空表示沿用全局。行列表下方提供「添加行」按钮，并显示一行说明「单元格颜色留空时沿用全局颜色」。
  - 复用现有 `.list-item` / `.list-item-header` / `.add-button` 样式，并补充单元格嵌套块样式（浅色背景/左边框区分层级）。

### 5.5 `src/views/ArticleEditor.vue`

- 导入 `createDefaultTableProps`，在 `componentFactories` 注册 `[ComponentType.Table]: createDefaultTableProps`。
- 在 `componentLibrary` 中增加 `{ type: ComponentType.Table, label: '表格', icon: TableIcon }`（位置放在「富文本」之后或「文本」之后均可，计划放在「富文本」之后）。
- 新增本地 SVG 图标 `TableIcon`（沿用 `QrCodeIcon` 的 `h('svg', ...)` 写法，绘制 3×3 网格/表格图形），避免与「页面容器」的 `Grid` 图标重复。
- 扩展 `handleAutoHeight(id, height)`：当组件类型为 `Table` 时，若 `table.autoHeight !== height`，回写 `autoHeight` 并调用 `applyAutoHeightExpansions()`，与富文本分支并列处理。

### 5.6 `src/utils/layout.ts`

- `getComponentLayoutHeight` 增加表格分支：`height > 0 ? height : autoHeight > 0 ? autoHeight : 100`，使容器自动高度扩展与预览页 `contentMinHeight` 计算能感知表格实际高度。

### 5.7 组件预览图

- 修改 `src/config/componentPreviews.ts`，增加 `[ComponentType.Table]: '/component-previews/table.svg'`。
- 新建 `public/component-previews/table.svg`：沿用现有预览图 120×72 画布与蓝白配色，绘制带表头背景、网格线和若干单元格内容的表格示意图。

## 6. 假设与不做项

- 表格整体高度默认自适应（`height: 0`），由内容撑开；通过 `autoHeight` 回写参与容器扩展与预览高度计算，用户仍可通过属性面板设置固定高度或拖拽缩放。
- 图标尺寸固定为 24×24px，不提供逐图标大小配置；图标加载失败时不额外做占位处理。
- 单元格副标题无论是否为空均按块级换行布局；只有存在内容时才渲染节点。
- 表格不加入富文本可嵌入类型白名单，也不参与富文本内部拖入逻辑。
- 不修改 `AGENTS.md`、`readme.md`、`ArticlePreview.vue` 与存储逻辑；文章数据仍按现有 JSON 序列化保存到 `localStorage`。

## 7. 验证步骤

1. 运行 `npx vue-tsc -b --force`，确认新增类型、模板事件参数与 `Record<ComponentType, ...>` 映射均无类型错误。
2. 运行 `npm run dev`，在编辑器左侧「基础组件」中确认出现「表格」卡片及预览图。
3. 拖入表格组件，验证默认 3 列 × 3 行显示、表头背景与高度生效、正文图标在左且主/副标题在右换行显示。
4. 在属性面板验证：修改表头高度/背景色/表头文字色/正文主标题色/副标题色即时生效；单元格覆盖颜色后生效，清空后恢复沿用全局颜色。
5. 验证增删行、增删列、逐格编辑主标题/副标题/图标 URL 均即时更新画布；删除列后各行单元格数量与表头保持一致；仅剩 1 列时删除列按钮禁用；删除最后一行后仍可重新添加行。
6. 保存文章并在预览页打开，确认表格渲染与编辑器一致；调整行数使表格变高后，确认容器扩展与预览最小高度正常；点击「导出长图」确认表格内容完整导出。
7. 刷新页面/重新进入编辑页，确认表格数据（含副标题、图标 URL、颜色覆盖）从 `localStorage` 正确恢复。
