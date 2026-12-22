# 富文本组件开发计划

## 1. 概述

在基础组件分类中新增「富文本」组件（`ComponentType.RichText = 'richText'`），实现轻量级 UEditor 风格的图文混排：

- 富文本组件顶部提供文本样式工具栏：字体、字号、字体颜色、背景颜色、行间距；选中文本后快速应用样式。
- 支持从左侧组件库将非文本组件拖入富文本编辑区，按落点位置嵌入文本流；文字与非文本组件混排。
- 混排模式支持「自动避让模式」（默认）与「文本环绕模式」；环绕模式支持左/右环绕切换。
- 嵌入的非文本组件选中后，继续使用现有右侧属性面板控制属性与内容；右侧面板额外提供「混排属性」分组用于切换避让/环绕及对齐方式。
- 编辑器与预览页共用同一富文本组件，保证预览效果与设计器一致，长图导出包含混排内容。

## 2. 现状分析

已阅读核心文件，当前架构如下：

- [article.ts](file:///e:/project2026/next-event-show/src/types/article.ts)：`ComponentType` 为「常量对象 + 同名联合类型」，`BaseComponentProps` 为所有组件共有属性，`ComponentProps` 为 9 种组件联合类型，各组件有 `createDefaultXxxProps(id)` 工厂。`tsconfig.app.json` 开启 `erasableSyntaxOnly`，禁止 `enum`；开启 `noUnusedLocals` / `noUnusedParameters`。
- [ComponentRenderer.vue](file:///e:/project2026/next-event-show/src/components/ComponentRenderer.vue)：所有画布组件使用 `position: absolute` 绝对定位外壳，按 `componentType` 分发业务组件；拖拽移动、右下角 resize、删除确认、父子同步移动均在此实现；向嵌套容器递归转发事件；`show readonly` 隐藏编辑态外框/工具条。
- [layout.ts](file:///e:/project2026/next-event-show/src/utils/layout.ts)：通过坐标计算父子关系（容器按横向包含 + 纵向范围；非容器按四角完全包含）；`getComponentLayoutHeight` 用于自动高度容器扩展（0 高度按 100 估算）；`computeAutoHeightUpdates` 计算容器自动扩展高度。
- [ArticleEditor.vue](file:///e:/project2026/next-event-show/src/views/ArticleEditor.vue)：左侧 `componentLibrary`（基础分类，`COMPONENT_PREVIEW_MAP` 预览图 + 图标兜底）与 `componentFactories`；画布 `@dragover.prevent` + `@drop="onDrop"` 创建组件并计算坐标/层级；`selectedComponentId` 单选；`handleComponentUpdate` 按 ID 替换顶层 `components[]` 中的组件；保存只写 localStorage。
- [PropertyPanel.vue](file:///e:/project2026/next-event-show/src/components/PropertyPanel.vue)：对选中组件做 JSON 深拷贝，`commit()` 修改后 `emit('update')`；按类型分组展示属性；所有字段均为纯数据。
- [ArticlePreview.vue](file:///e:/project2026/next-event-show/src/views/ArticlePreview.vue)：复用 `ComponentRenderer` + `readonly` 渲染；根据顶层组件底部计算 `contentMinHeight`；`html2canvas` 导出长图。
- [TextComponent.vue](file:///e:/project2026/next-event-show/src/components/TextComponent.vue)、[ImageComponent.vue](file:///e:/project2026/next-event-show/src/components/ImageComponent.vue)：业务组件为纯展示组件，props 为 `component` + `readonly`。

关键冲突与选型结论：

- 现有组件全部依赖绝对坐标 `x/y` 定位，且父子关系由 `layout.ts` 通过坐标包含关系判定。富文本内部文本流会随内容变化重排，无法用固定 `x/y` 描述嵌入组件位置。
- 因此**嵌入的非文本组件不放入顶层 `components[]`**，而是存在富文本组件自己的 `embeds` 数据中：富文本 `content`（HTML 字符串）内保存隐藏的流内占位锚点（`contenteditable="false"` 的 `span[data-embed-id]`），嵌入组件的真实 Vue 渲染内容通过富文本内部的**绝对定位浮层**覆盖在锚点位置。这样：
  - 文本环绕/避让由浏览器文本流排版天然完成（锚点设置 `float` 或块级占位即可）；
  - 不干扰顶层组件的父子判定、zIndex、容器自动高度和拖拽逻辑；
  - 富文本保存时 `content` 与 `embeds` 一起 JSON 序列化，预览页按同一套锚点 + 浮层逻辑还原。

## 3. 数据模型与排版规则

### 3.1 类型定义（`src/types/article.ts`）

```ts
ComponentType.RichText = 'richText'

/** 富文本内嵌入组件的混排布局配置 */
export interface RichTextEmbedLayout {
  wrapMode: 'avoid' | 'around';          // 自动避让（默认）| 文本环绕
  floatSide: 'left' | 'right';           // 环绕模式悬浮方向，默认 left
  blockAlign: 'left' | 'center' | 'right'; // 避让模式在整行留白中的对齐，默认 left
}

/** 所有组件基础属性新增可选字段：仅嵌入富文本时写入 */
BaseComponentProps {
  ...
  richTextLayout?: RichTextEmbedLayout;
}

/** 富文本组件属性 */
export interface RichTextProps extends BaseComponentProps {
  embeds: ComponentProps[];              // 嵌入的非文本组件，每项携带 richTextLayout
  autoHeight?: number;                   // height=0 时测量得到的实际内容高度（用于布局/预览）
}
```

- `ComponentProps` 联合类型加入 `RichTextProps`；`createDefaultRichTextProps(id)` 默认 `width: 720`、`height: 0`（自适应）、`backgroundColor: 'transparent'`、`content: ''`、`embeds: []`、`autoHeight: 0`，名称为「富文本」。
- 可嵌入白名单（定义在 `src/utils/richText.ts`）：`image`、`video`、`timeline`、`connectionLine`、`qrcode`、`iconAggregation`、`personRelation`。`container`、`text`、`richText` 不可嵌入。拖入这些不可嵌入类型到富文本区域时不拦截，事件继续冒泡到画布，按现有行为放置为独立组件。

### 3.2 锚点与排版规则

保存的 `content` HTML 中，每个嵌入组件对应一个锚点元素：

```html
<span class="rich-text-embed-anchor" data-embed-id="{嵌入组件ID}" contenteditable="false"></span>
```

锚点本身不可见（`visibility: hidden; pointer-events: none;`），只负责在文本流中占位；视觉内容由浮层按锚点实际 `getBoundingClientRect()` 定位渲染。

- **自动避让模式（默认，`wrapMode: 'avoid'`）**：
  - 锚点样式：`display: block; float: none; clear: both; width: 100%; height: 组件高度;`（并应用组件 margin）。
  - 效果：组件占据整行高度区间，该区间内不排文字，文字在组件下方新一行继续排列。
  - 组件实际宽度小于正文宽度时，浮层按 `blockAlign` 在整行内水平对齐（默认靠左；右侧面板可改左/中/右）。
- **文本环绕模式（`wrapMode: 'around'`）**：
  - 锚点样式：`display: block; float: left | right; width: 组件宽度; height: 组件高度;`（并应用组件 margin）。
  - 效果：组件悬浮在左侧或右侧，文字在另一侧自动换行，达到组件底部后继续占满整行；`floatSide` 默认 `left`，右侧面板可切换左/右。
- 嵌入组件高度为 `height > 0 ? height : 100`；对于 `height = 0` 的自适应组件（如时间线），渲染后测量浮层实际高度回填锚点高度。宽度不足 0 时回退为 100 或默认值，避免 0 尺寸占位。
- 右侧属性面板修改嵌入组件的 `width/height/margin/padding/border/backgroundColor/richTextLayout` 或类型专属属性后，锚点样式与浮层同步更新，文本自动重排。

### 3.3 文字样式存储

- 文字样式直接以行内样式持久化在 `content` HTML 中：
  - 字体：`font-family`
  - 字号：`font-size: Npx`
  - 字体颜色：`color`
  - 背景颜色：`background-color`
  - 行间距：`line-height`
- 富文本默认基础样式：`font-family: 'Microsoft YaHei'`、`font-size: 16px`、`color: #333333`、`line-height: 1.6`。默认样式写在编辑区根样式上，预览页保持一致。
- 行间距作用于选区覆盖的段落块（`p / div / li / h1-h6`）；若选区位于裸文本节点中，则对选区包裹的 `span` 设置 `line-height`。字体、字号、颜色、背景色作用于选区文本（拆分文本节点并包裹 `<span style="...">`，跳过 `contenteditable="false"` 锚点）。

## 4. 分文件改动

### 4.1 `src/types/article.ts`

- `ComponentType` 增加 `RichText: 'richText'`。
- 新增 `RichTextEmbedLayout`、`RichTextProps`。
- `BaseComponentProps` 增加可选 `richTextLayout?: RichTextEmbedLayout`。
- `ComponentProps` 联合类型加入 `RichTextProps`。
- 新增 `createDefaultRichTextProps(id)` 工厂。
- 不改动其他组件类型与默认值。

### 4.2 `src/utils/layout.ts`

- `getComponentLayoutHeight` 增加富文本分支：`height > 0 ? height : (autoHeight > 0 ? autoHeight : 100)`，使自动高度容器扩展与预览最小高度计算能感知富文本实际高度。
- 不改变现有父子判定逻辑；富文本嵌入组件位于 `embeds` 内，不参与顶层坐标判定。

### 4.3 新建 `src/utils/richText.ts`

存放可复用的纯工具与 DOM 选区工具：

- `EMBEDDABLE_RICH_TEXT_TYPES`：可嵌入组件类型白名单常量 + `isEmbeddableComponentType(type)`。
- `getRichTextEmbedLayout(component)`：读取 `component.richTextLayout`，缺省返回 `{ wrapMode: 'avoid', floatSide: 'left', blockAlign: 'left' }`（兼容异常/旧数据）。
- `createRichTextAnchor(id)`：创建带 `data-embed-id` 的锚点元素。
- 选区工具：
  - `saveSelection(editor)`：将当前 `Selection` 中位于编辑器内的 `Range` 深拷贝保存。
  - `restoreSelection(range)`：恢复选区。
  - `applyInlineTextStyle(editor, range, styleProp, value)`：拆分边界文本节点并包裹 `<span>`，避免破坏锚点与已有嵌套结构；相同样式相邻可合并（可选）。
  - `applyBlockLineHeight(editor, range, value)`：查找并设置选区涉及的块级元素行高，必要时包裹裸文本选区。
  - `getClosestBlockElement(editor, node)` 等内部辅助函数。

### 4.4 新建 `src/components/RichTextComponent.vue`

props：沿用业务组件约定 `component: RichTextProps`、`readonly?: boolean`，额外接收 `selectedId?: string`（用于高亮当前嵌入组件）。
emits：`update: [component: RichTextProps]`、`select: [id: string]`、`autoHeight: [height: number]`。

组件结构：

```text
.rich-text-component
├── .rich-text-toolbar（仅编辑态显示，含拖拽区；按钮/下拉均为 no-drag）
│   ├── 字体 select
│   ├── 字号 select
│   ├── 字体颜色 el-color-picker
│   ├── 背景颜色 el-color-picker
│   └── 行间距 select
├── .rich-text-body（position: relative）
│   ├── .rich-text-editor（contenteditable，编辑态；纯展示 div + v-html，预览态）
│   └── .rich-text-overlay（绝对定位浮层，按锚点矩形渲染嵌入组件）
└── 空内容占位提示（仅编辑态）
```

实现要点：

1. **内容初始化与同步**
   - 编辑态不绑定 `v-html`，由 `onMounted` 将 `component.content` 写入 `editorRef.innerHTML`；监听 `props.component.content`，仅当与当前 `innerHTML` 不同且编辑器未聚焦时才覆盖，避免输入过程光标重置。
   - 预览态可直接 `v-html` 渲染，但同样需要执行锚点样式恢复（`nextTick` 后按 `embeds` 设置锚点样式/尺寸）。
   - 输入 `@input` 时从 `editorRef.innerHTML` 读取 HTML，并协调锚点与 `embeds`：锚点被键盘删除则同步移除对应 embed；已不存在于 `embeds` 的孤立锚点则移除。随后 emit `update`（包含最新 `content` 与 `embeds`）。

2. **顶部工具栏（仅 `!readonly` 显示）**
   - 字体选项：微软雅黑、宋体、黑体、楷体、仿宋、Arial、Times New Roman（值使用 CSS `font-family`）。
   - 字号选项：12 / 14 / 16 / 18 / 20 / 24 / 28 / 32 / 36 / 48 px。
   - 行间距选项：1 / 1.2 / 1.5 / 1.8 / 2 / 2.5。
   - 颜色：`el-color-picker`，字体颜色作用于选区 `color`，背景颜色作用于选区 `background-color`；清空颜色时移除对应样式。
   - 交互：监听 `selectionchange`（及编辑器 `mouseup/keyup`）保存选区；点击工具栏控件前不丢失已保存选区；应用样式后恢复选区、同步 HTML、emit `update`。
   - 未选中文本时（非折叠选区不存在且行间距也无可用段落）用 `ElMessage.warning('请先选中需要设置样式的文本')` 提示；行间距允许光标位于段落内时作用于当前段落。
   - 工具栏按钮/下拉容器阻止 `mousedown` 冒泡（no-drag），空白背景与左侧拖动手柄仍可触发外层组件拖拽移动。

3. **从左侧组件库拖入嵌入组件**
   - 编辑区监听 `dragover` / `drop`（不使用模板 `.stop/.prevent` 修饰符，由处理函数判定）：
     - 读取 `event.dataTransfer.getData('componentType')`；仅当类型在 `EMBEDDABLE_RICH_TEXT_TYPES` 内时处理，否则直接返回、事件继续冒泡给画布 `onDrop` 创建独立组件。
     - 可嵌入时：`preventDefault()` + `stopPropagation()`；用 `document.caretRangeFromPoint`（兼容 `caretPositionFromPoint`）获取落点 Range，若不在编辑区内则追加到末尾。
     - 使用对应 `createDefaultXxxProps` 工厂生成组件（ID 规则 `组件类型_UUID`），写入默认 `richTextLayout: { wrapMode: 'avoid', floatSide: 'left', blockAlign: 'left' }`。
     - 创建锚点并插入到 Range 位置；同时写入 `embeds`、更新 `content`、emit `update`、触发浮层重算，并 emit `select(嵌入组件ID)` 让右侧属性面板立即展示该组件属性。
   - 组件库拖拽源 `ArticleEditor.onDragStart` 已写入 `componentType`，无需修改拖拽协议。

4. **浮层渲染嵌入组件与选中态**
   - 模板按 `embed.component.type` 分发渲染 7 个业务组件：`ImageComponent`、`VideoComponent`、`TimelineComponent`、`ConnectionLineComponent`、`QRCodeComponent`、`IconAggregationComponent`、`PersonRelationComponent`，props 传 `component` + `readonly`。
   - 每个浮层项 `position: absolute`，`left/top/width/height` 来自 `overlayRects[embed.id]`；外层容器应用嵌入组件的 `backgroundColor / border / padding`，并 `box-sizing: border-box`。
   - `updateOverlayRects()`：遍历 `embeds`，查找对应锚点 `[data-embed-id]`；以 `.rich-text-body` 的 `getBoundingClientRect()` 为原点计算：
     - `around`：`left/top = 锚点 left/top`，`width/height = 锚点实际尺寸`；
     - `avoid`：`top = 锚点 top`，`width = min(组件宽, 锚点行宽)`，`height = 组件高` 或锚点高；按 `blockAlign` 计算 `left = 锚点 left + (行宽 - 宽) * 比例`（left 0、center 0.5、right 1）。
   - 触发重算时机：`onMounted`、`nextTick`、编辑器 `input`、`ResizeObserver`（编辑器/浮层项尺寸变化）、`props.component.embeds` 深度变化、窗口 resize 或字体加载后（`document.fonts?.ready`）。
   - `height = 0` 的自适应嵌入组件：浮层项渲染后测量 `offsetHeight`，更新锚点高度并重新计算浮层矩形。
   - 浮层项在编辑态可点击选中：`@mousedown.stop.prevent` emit `select(embed.component.id)`；选中时（`selectedId === embed.component.id`）展示蓝色选中边框与右上角名称 + `×` 删除按钮（样式与现有 ComponentRenderer 工具条一致）。
   - 删除嵌入组件：点击 `×` 时从 DOM 移除对应锚点、从 `embeds` 移除、emit `update`；若删除的是当前选中项则 emit `select('')` 清空选中。
   - 预览态（`readonly`）：无选中框/删除按钮/浮层交互，浮层项 `pointer-events: none`，仅展示业务组件内容；锚点仍隐藏占位以保证排版与编辑态一致。

5. **自动高度测量**
   - 编辑态用 `ResizeObserver` 观察组件根节点尺寸变化，emit `autoHeight(Math.ceil(height))`，供 ArticleEditor 回写 `component.autoHeight`（用于容器自动高度与预览 `contentMinHeight`）。
   - 卸载时清理 `ResizeObserver`、`document` 级别事件监听（`selectionchange`、`mouseup/keyup` 等），避免泄漏。

6. **编辑态交互隔离**
   - 编辑区、工具栏控件、浮层项分别使用 `.rich-text-no-drag` 或事件 `stopPropagation`，避免触发外层 `ComponentRenderer` 的 `onDragStart`，保证文本可选中、光标可定位、组件属性可编辑。
   - 点击编辑器时 emit `select(props.component.id)` 让富文本本身成为选中组件；点击浮层项时选中嵌入组件。

### 4.5 `src/components/ComponentRenderer.vue`

- 导入 `RichTextComponent`、`RichTextProps`，新增 `richTextProps` 计算属性与模板分支：

```html
<RichTextComponent
  v-else-if="componentType === ComponentType.RichText"
  :component="richTextProps"
  :readonly="readonly"
  :selected-id="selectedId"
  @update="(updated) => emit('update', updated)"
  @select="(id) => emit('select', id)"
  @autoHeight="(height) => emit('autoHeight', props.component.id, height)"
/>
```

- `defineEmits` 增加：
  - `update: [component: ComponentProps]`
  - `autoHeight: [id: string, height: number]`
- 容器嵌套渲染处新增 `@update="forwardUpdate"`、`@autoHeight="forwardAutoHeight"` 及对应转发函数，保证富文本嵌套在页面容器内时事件能向上传递。
- `onDragStart`：保留 `.component-toolbar` 排除逻辑；新增排除富文本内部交互区（目标命中 `.rich-text-no-drag` 或 `.rich-text-component` 内部交互元素时不启动拖拽），富文本可通过顶部工具栏空白/拖拽手柄或外层内边距拖动。
- `handleDelete`：富文本的嵌入组件不在 `allComponents` 中，现有 `childComponents` 判定自然为空；删除富文本时嵌入组件随 `embeds` 一并删除，无需额外确认逻辑。
- 不改变其他组件的渲染与交互。

### 4.6 `src/components/PropertyPanel.vue`

- 导入 `RichTextProps` / `RichTextEmbedLayout` 相关类型（仅类型使用）；新增 `setRichTextLayout` 提交函数（`commit` 修改 `(draft as BaseComponentProps).richTextLayout` 的字段，需先确保对象存在）。
- 当选中的组件是富文本嵌入组件（`baseProps.richTextLayout` 存在）时：
  - 基础属性中隐藏「X坐标」「Y坐标」「层级深度」（文本流中位置由排版决定，不适用绝对坐标/层级）。
  - 新增折叠分组「混排属性」（放在基础/间距/边框之后、类型专属属性之前）：
    - 排版模式：`自动避让`（`avoid`）/ `文本环绕`（`around`）。
    - 当 `wrapMode === 'around'`：环绕位置 单选 `左环绕`（`left`）/ `右环绕`（`right`）。
    - 当 `wrapMode === 'avoid'`：水平对齐 单选 `靠左`/`居中`/`靠右`（`blockAlign`）。
  - 其余类型专属属性分组（图片、视频、时间线、连接线、二维码、图标聚合、关系图）保持原样，编辑后通过 `update` 事件回写嵌入组件。
- 富文本组件本身（`componentType === ComponentType.RichText`）不新增专属属性分组；基础属性、间距、边框、背景色等保持可用。
- 设置 `richTextLayout` 的字段均通过 `commit` + 深拷贝，保持纯数据与 PropertyPanel 现有约定。

### 4.7 `src/views/ArticleEditor.vue`

- 导入 `EditPen` 图标、`RichTextProps` 类型、`createDefaultRichTextProps`。
- `componentLibrary` 基础分类追加：`{ type: ComponentType.RichText, label: '富文本', icon: EditPen }`，位于文本/图片等基础组件附近。
- `componentFactories` 增加 `[ComponentType.RichText]: createDefaultRichTextProps`。
- 新增递归工具（脚本内局部函数或放在 `utils/richText.ts`）：
  - `findComponentByIdDeep(components, id)`：从顶层 `components[]` 与各富文本的 `embeds[]` 中查找组件。
  - `replaceComponentDeep(components, updated)`：顶层找不到时递归替换富文本 `embeds` 中的对应组件。
- `selectedComponent` 计算属性改为 `findComponentByIdDeep(components.value, selectedComponentId.value)`，支持选中嵌入组件后右侧面板显示其属性。
- `handleComponentUpdate(updated)`：优先按顶层 ID 替换（保持现有逻辑）；未命中时调用 `replaceComponentDeep` 更新嵌入组件；更新后继续执行 `normalizeContainerHeight` 与 `applyAutoHeightExpansions`。
- 新增 `handleAutoHeight(id, height)`：递归找到富文本组件，若 `autoHeight` 有变化则回写（仅属性赋值，不替换对象，避免频繁重建）；必要时触发 `applyAutoHeightExpansions`。
- 模板中画布 `ComponentRenderer` 增加 `@update="handleComponentUpdate"` 与 `@autoHeight="handleAutoHeight"`。
- `handleDeleteComponent` 补充递归删除能力：若 ID 存在于富文本 `embeds` 中（作为兜底），同步移除；常规嵌入删除由 `RichTextComponent` 自身完成并 emit `update`。
- `handleComponentUpdate` 替换组件后若当前选中 ID 已不存在，清空 `selectedComponentId`。

### 4.8 组件库预览图

- `src/config/componentPreviews.ts`：`COMPONENT_PREVIEW_MAP` 增加 `[ComponentType.RichText]: '/component-previews/rich-text.svg'`。
- 新建 `public/component-previews/rich-text.svg`：与现有预览图风格一致的富文本示意图（工具栏 + 文本行 + 内嵌图片占位）。图片加载失败时仍可回退到 `EditPen` 图标。

## 5. 数据流与事件流

```text
左侧组件库 dragstart(componentType)
        ↓ 拖入富文本编辑区
RichTextComponent.handleDrop
  → 白名单校验 → 工厂生成组件 + 默认 richTextLayout(avoid)
  → 光标处插入锚点 span[data-embed-id] → embeds[] 增加 → emit update
        ↓
ComponentRenderer（顶层或嵌套容器转发 update）
        ↓
ArticleEditor.handleComponentUpdate / replaceComponentDeep
        ↓
components[] 中 RichTextProps 更新 → RichTextComponent 重算锚点与浮层矩形
        ↓
选中嵌入组件：RichTextComponent emit select(embedId)
        ↓
ArticleEditor.selectedComponent（递归查找）→ PropertyPanel
        ↓
PropertyPanel 修改组件/混排属性 → emit update → ArticleEditor 递归写回 embeds[]
        ↓
保存：RichTextProps.content + embeds 一并写入 localStorage
        ↓
ArticlePreview：ComponentRenderer readonly → RichTextComponent（无工具栏/无选中框，锚点+浮层还原混排）
        ↓
html2canvas 导出长图
```

文字编辑路径：`RichTextComponent` 工具栏/输入修改 DOM → 读取 `innerHTML` + 同步 `embeds` → `emit update` → ArticleEditor 更新组件；`ResizeObserver` 测量高度 → `emit autoHeight` → ArticleEditor 回写 `autoHeight`。

## 6. 假设与已确认的决策

- **拖入来源**：仅左侧组件库拖入（用户已确认）；不支持把画布上已有独立组件迁移进富文本。
- **环绕模式**：支持左/右环绕切换（用户已确认），在右侧「混排属性」中设置；默认左环绕。
- **工具栏范围**：只实现用户列出的基础 5 项（字体、字号、字体颜色、背景颜色、行间距）；用户未选择加粗/斜体/对齐/列表/撤销等扩展项，不额外增加。
- **默认混排模式**：自动避让（`avoid`）；避让为整行跳过占位，组件默认靠左展示，右侧「混排属性」可改左/中/右。
- **可嵌入类型**：非文本组件（图片、视频、时间线、连接线、二维码、图标聚合、人物关系）；容器、文本、富文本自身不嵌入。拖入不可嵌入类型时落到画布现有 `onDrop` 逻辑处理。
- **嵌入组件数据归属**：存于富文本 `RichTextProps.embeds`，不进入顶层 `components[]`，避免绝对坐标体系与文本流排版冲突。
- **嵌入组件属性**：沿用现有右侧属性面板；宽度/高度、间距、边框、背景色、类型专属属性均生效；X/Y/层级隐藏。嵌入组件不支持在富文本内拖拽移动位置（位置由文本流与落点顺序决定），尺寸通过右侧面板调整。
- **删除行为**：嵌入组件选中后可通过右上角 `×` 删除，同时移除锚点；使用键盘删除锚点时通过 `input` 后的锚点协调逻辑同步清理 `embeds`。
- **富文本高度**：默认 `height: 0` 自适应内容增长，并测量回写 `autoHeight`；用户可在右侧面板或通过外层 resize 手柄设置固定高度。
- **向后兼容**：仅新增组件类型与可选字段，不迁移旧文章数据；旧文章无 `richText` 组件，可正常加载。

## 7. 验证步骤

1. 类型检查与构建：
   - `npx vue-tsc -b --force` 无错误（重点检查 `Record<ComponentType, ...>` 映射完整性、事件签名、`noUnusedLocals`）。
   - `npm run build` 成功。
2. 启动 `npm run dev` 浏览器验证：
   - 左侧基础组件出现「富文本」，图标/预览图显示正常；拖动到画布生成组件并选中。
   - 在富文本内输入多行文本，选中文本分别设置字体、字号、颜色、背景色、行间距，样式即时生效；取消/重新选择文本正常；未选中文本时出现提示。
   - 从组件库拖入图片/视频/时间线/连接线/二维码/图标聚合/关系图到富文本不同位置，锚点插入在落点处；默认自动避让：文本跳至组件下方，无文字出现在组件高度区间内；右侧面板修改宽度/高度、组件内容/属性后浮层实时更新。
   - 切换嵌入组件为「文本环绕」并切换左/右环绕，文字在另一侧自动换行；切回避让恢复整行避让。
   - 右侧面板修改避让对齐（左/中/右），组件在整行留白内位置变化。
   - 选中嵌入组件时右侧显示其原有属性分组（如图片属性、视频属性等）及「混排属性」，X/Y/层级隐藏；修改属性后视图同步。
   - 选中嵌入组件点击 `×` 删除，锚点移除、文字重排；使用键盘删除锚点后 `embeds` 同步清理。
   - 拖入不可嵌入组件（页面容器、文本、富文本）到富文本区域，不会嵌入，而是按画布独立组件放置。
   - 移动富文本组件、调整宽度/高度：可通过顶部工具栏拖拽区/外层区域拖动，编辑器内可正常选中文字；富文本在页面容器内时事件正常冒泡；内容高度变化后容器自动扩展正常。
   - 保存文章后刷新页面重新加载：文字样式、嵌入组件、混排模式、对齐、组件属性均完整恢复。
   - 新窗口预览：富文本不显示工具栏与删除/选中框，文字与非文本组件排版与设计器一致；文章底部高度足够，无内容裁切。
   - 导出长图：包含富文本文字样式与嵌入组件，排版与预览一致。
3. 回归检查：
   - 原有 9 个组件的拖入、选中、移动、缩放、删除、属性编辑、保存、预览、长图导出不受影响。

## 8. 实现注意事项

- 严格遵守项目约定：不使用 `enum`；所有组件属性为可 JSON 序列化的纯数据；组件 ID `组件类型_UUID`；组件名/子项 ID 命名规则与现有保持一致。
- `contenteditable` 编辑态避免在每次父组件更新时重设 `innerHTML`，只在外部内容与当前 DOM 不一致且非输入中时同步。
- 选区应用样式时跳过锚点节点（`[data-embed-id]` / `contenteditable="false"`），避免破坏嵌入占位。
- 浮层与锚点测量使用 `requestAnimationFrame`/`nextTick` 合并调度，避免输入时频繁同步重排；`ResizeObserver` 与全局事件在 `onBeforeUnmount` 清理。
- 拖入/删除/样式变更后调用 `emit('update', clone)` 传递完整 `RichTextProps`，不要直接修改父组件传入的 props 对象。
- 富文本在预览态与编辑态使用同一套内容 DOM 结构与样式类，仅隐藏工具栏/选中框/浮层交互，确保 `html2canvas` 截图与预览一致。
- 新增文件/临时文件仅限本计划列出的源码与静态资源；验证完成后清理临时调试产物。
