# 任务清单

- [x] Task 1: 扩展 relation-graph 精简类型声明并验证地图所需 API
  - [x] 在 `src/types/relationGraphLib.d.ts` 补齐地图组件所需声明：`RGProvider`、`RGHooks.useGraphInstance`、`RGConnectTarget`、`RGConnectSource`、`RGInnerConnectTargetType`、`RGFakeLine`（含 `fromType` / `toType`）、`RGJsonData.fakeLines`，实例方法 `addNodes` / `addLines` / `addFakeLines` / `clearFakeLines` / `updateFakeLine` / `removeFakeLineById` / `updateNode` / `updateNodePosition` / `getOptions` / `setZoom` / `setCanvasOffset` / `getNodesRectBox` / `getCanvasXyByClientXy` / `updateCanvasConnectTargetsPosition` / `stopCreatingLinePlot` 等，事件签名表 `RGRelationGraphEvents`；保持既有声明语义不变
  - [x] 用最小临时验证确认运行时可用：fixed 布局 + 画布内 DOM（底图 + `RGConnectTarget` 卡片端点）+ 锚点节点 + fake line 能同时渲染并连线，验证后删除临时文件
  - [x] 运行 `npx vue-tsc -b --force` 确认类型声明接入无错误

- [x] Task 2: 准备内置中国地图底图资源
  - [x] 获取可商用的中国省级轮廓数据（阿里云 DataV GeoAtlas `100000_full.json`），用一次性脚本转换为 SVG（每个省份一个 `path`，带唯一标识与省份名称属性），脚本属于临时文件、完成后清理
  - [x] 生成的 SVG 放入 `src/assets/map/china.svg`（1000×820，34 省 + 十段线），并输出 `src/assets/map/chinaProvinces.ts`（省份中心点元数据）；文件头注释注明数据来源与许可
  - [x] 校验生成的 SVG 可正常渲染、省份区域可命中（点击可取到省份名称）

- [x] Task 3: 定义地图组件数据类型、默认工厂与示例数据
  - [x] `src/types/article.ts`：`ComponentType` 新增 `MapRelationGraph: 'mapRelationGraph'`；新增 `MapSourceType`、`MapRegionAnchor`、`MapCardImage`、`MapCardTextBlock`、`MapInfoCard`、`MapConnectionLine`、`MapRelationGraphProps`（继承 `RelationGraphBaseProps`）；加入 `ComponentProps` 与 `RelationGraphComponentProps` 联合、`RELATION_GRAPH_TYPES`
  - [x] 实现 `createDefaultMapRelationGraphProps(id)`（`createBaseProps` + 内置示例数据）
  - [x] `src/utils/mapRelationGraph.ts`：ID 生成（`anchor_` / `card_` / `line_` / `text_` 前缀）、内置地图常量、示例数据工厂、默认对象工厂、数据规范化与默认值补齐
  - [x] 补齐所有 `Record<ComponentType, ...>` 映射：`src/utils/articlePages.ts` 的 `componentDefaultFactories`、`src/config/componentPreviews.ts` 的 `COMPONENT_PREVIEW_MAP`、`src/views/ArticleEditor.vue` 的 `componentFactories`

- [x] Task 4: 实现地图组件运行时与渲染（`src/components/relations/`）
  - [x] 画布封装（新增专用封装，不得改变既有 10 个关系图组件行为）：fixed 布局、画布内底图 DOM、锚点节点插槽、卡片 `RGConnectTarget` 端点、fake lines 同步、缩放/平移与自适应、ResizeObserver、卸载清理、编辑态 `relation-no-drag` 防外层拖拽、只读态禁用编辑交互
  - [x] 锚点渲染组件：圆点标记 + 名称标签，支持颜色与标签显隐
  - [x] 图文卡片渲染组件：图片（宽/高/圆角/位置 上-左-右/填充方式）+ 标题 + 多段正文（字体/字号/颜色/粗体/斜体/下划线/对齐/行高）+ 卡片宽度/背景/边框/圆角/内边距；画布内仅静态展示
  - [x] `MapRelationGraph.vue`：数据 → 运行时组装；样式类属性热更新不重置锚点与卡片位置；锚点拖动回写坐标、卡片拖动回写坐标（考虑画布缩放与偏移换算）
  - [x] 画布交互创建：点击底图新增锚点（内置地图自动取省份名称）；从锚点拖线到空白处创建卡片并连线、拖到已有卡片建立连线（不重复创建）；只读态禁用

- [x] Task 5: 接入渲染分发、组件库入口与预览图
  - [x] `src/components/bases/ComponentRenderer.vue`：新增 typed props 与渲染分支（从 `../relations/` 引用）
  - [x] `src/views/ArticleEditor.vue`：`relationGraphLibrary` 新增「地图组件」项、`componentFactories` 注册
  - [x] `public/component-previews/` 新增地图组件预览图（SVG）并在 `src/config/componentPreviews.ts` 映射

- [x] Task 6: 实现地图属性面板
  - [x] `src/components/bases/PropertyPanel.vue`：新增独立「地图属性」分组（底图来源与尺寸、锚点列表、卡片列表含图片与文本段编辑、连线列表、组件级连线默认样式、「恢复示例数据」），通过既有 `commit()` 回写机制实时同步画布
  - [x] 收窄通用关系图节点/连线编辑的类型与分支，确保地图组件不进入通用节点/连线编辑与其类型特有配置
  - [x] 卡片图片复用项目既有图片选择能力（`MediaUrlPicker` / `localMedia`），支持本地上传与 URL

- [x] Task 7: 预览、导出与兼容性适配
  - [x] 验证 `src/views/ArticlePreview.vue` 中地图组件只读渲染、查看大图与编排器一致
  - [x] 验证 `html2canvas` 导出长图包含底图、锚点、卡片与连线；已在导出 `onclone` 中新增 `normalizeRelationGraphLineSvgs` 修正连线 SVG 盒与内联描边，复验 8/8 连线完整且无偏移
  - [x] 验证既有 10 个关系图组件与历史文章可正常打开、编辑、预览；富文本嵌入白名单不受影响（代码库中不存在旧 `PersonRelation` 组件类型）

- [x] Task 8: 类型检查与端到端验证
  - [x] 执行 `npx vue-tsc --noEmit -p tsconfig.app.json` 与 `npm run build`（`vue-tsc -b && vite build`），均通过
  - [x] 启动 dev server 浏览器验证：切换「关系图」分类、拖入地图组件显示示例、点击底图新增锚点、拖线创建卡片与连线、卡片图文与样式编辑、锚点/卡片拖动回写、调整组件尺寸自适应、恢复示例数据
  - [x] 验证保存 → 重新打开编辑页 → 预览页 → 导出长图完整流程
  - [x] 清理本次产生的全部临时文件 / 临时目录

# 任务依赖
- Task 1、Task 2、Task 3 相互独立，可并行（已完成）
- Task 4 依赖 Task 1、Task 2、Task 3
- Task 5 依赖 Task 3（模板分发需在 Task 4 完成后联调）
- Task 6 依赖 Task 3、Task 4
- Task 7 依赖 Task 4、Task 5、Task 6
- Task 8 依赖所有前置任务完成

# 实现备注（来自 Task 1 验证结论）
- 画布内 DOM 用 `#canvas`（默认插槽，位于节点/连线之下）或 `#canvas-above` 插槽；坐标系为画布坐标，父级 `.rg-map-canvas` 内联 `translate(offset) scale(zoom)`。`#background` / `#view` 是视图坐标，不随画布变换。
- `RGConnectTarget` 必填 `targetId` + `junctionPoint`；注册类型由位置强制决定（节点内 → `NodePoint`，canvas slot → `CanvasPoint`）；默认 wrap 模式测 host 自身矩形。
- fake line 的 `fromType` / `toType` 仅支持 `'node' | 'NodePoint' | 'CanvasPoint'`；`addFakeLines` / `clearFakeLines` / `updateFakeLine` / `removeFakeLineById` / `setJsonData({ nodes, lines, fakeLines })` 均可用；fake line 不受布局影响。
- 节点插槽 props 为 `{ node, checked, dragging }`；`onNodeDragEnd(node, event, xBuff, yBuff)` 时 `node.x/y` 已是新值；只读用 `disableDragNode: true`。
- client → 画布坐标用 `graph.getCanvasXyByClientXy({ x, y })`；`onCanvasClick` 只给事件需自行换算。
- 库在「松手于空白画布」时不触发任何事件，需自行挂 `window mouseup` 取落点；库不会自动建线（不调 `addLines` 即不创建）。
- 端点几何使用缓存：改卡片 host 自身 style 会自动刷新，改祖先元素属性需手动 `updateCanvasConnectTargetsPosition()`；`zoomToFit()` 会纳入 canvas slot 直接子元素。
- `.rg-map-canvas` 为 `pointer-events: none`，卡片靠 `.rg-connect-target { pointer-events: auto }` 交互且其 mousedown 会阻止画布平移。
- `RGHooks.useGraphInstance()` 只能在 `RelationGraph` 插槽内的子组件调用；无需 `RGProvider`。
