# 地图组件（关系图分类）Spec

## Why
现有「关系图」分类的 10 个组件都以「节点—连线」表达关系，缺少「以地图为底板、从地图不同区域引出连接线、另一端展示图文混排静态内容」的叙事形式（参考效果图：`事件展示形式/人物事件关系示例图/人物-地图-事件-参考示例图.jpg`）。新增「地图组件」使编排器能产出「地图 + 区域标注 + 图文卡片」的事件/产业分布类内容，参考 relation-graph 官方示例 `jin-yong-sect-map-browser`（地图作底板、固定点位节点、DOM 端点 + fake line 连线）。

## What Changes
- 新增组件类型 `ComponentType.MapRelationGraph`（`'mapRelationGraph'`），显示名「地图组件」，归属左侧「关系图」分类，可拖入画布。
- 渲染基于 `@relation-graph/vue@3.1.2`：`layoutName: 'fixed'` 固定布局；地图底图与图文卡片作为画布内容 DOM；区域锚点作为固定坐标图节点（自定义节点插槽渲染锚点标记与名称标签）；锚点→卡片连线使用 fake line（`RGConnectTarget` DOM 端点 + `addFakeLines` / `clearFakeLines` / `setJsonData.fakeLines`）。
- 扩展 `src/types/relationGraphLib.d.ts` 精简类型声明，补齐地图组件所需的导出与实例 API（`RGProvider`、`RGHooks.useGraphInstance`、`RGConnectTarget`、`RGConnectSource`、`RGInnerConnectTargetType`、`RGFakeLine`，实例方法 `addNodes` / `addLines` / `addFakeLines` / `clearFakeLines` / `updateFakeLine` / `removeFakeLineByIds` / `updateNode` / `removeConnectTarget` / `getOptions` / `setZoom` / `setCanvasOffset` / `getNodesRectBox`，事件 `onNodeClick` / `onCanvasClick` / `onLineBeCreated` / `onDragConnectEnd` 等），既有声明语义保持不变。
- 新增内置中国地图底图资源（省级轮廓 SVG，随项目存放、构建后离线可用；来源需可商用并在实现记录中注明，参考效果图注明底图来自阿里云 DataV）。
- 底图支持两种来源：内置中国地图 / 自定义图片（本地上传转 DataURL 或填写图片 URL，复用项目既有图片选择能力）。
- 编辑态支持画布交互自由创建连接线：从区域锚点拖出连线，在画布空白处松手即在落点创建图文卡片并建立连线；拖到已有卡片上则建立锚点→该卡片的连线；锚点可拖动调整位置；卡片可在画布内拖动定位；所有位置变更回写数据。
- 图文混排卡片（静态展示，编辑通过属性面板完成）：1 张图片（宽度、高度、圆角、位置 上/左/右、填充方式）+ 标题 + 多段正文（每段可设字体、字号、颜色、粗体、斜体、下划线、对齐、行高）；卡片级可设宽度、背景色、边框色、圆角、内边距。
- 连线支持颜色、粗细、虚线、形状（直线/曲线/折线）、起止箭头、标签文字，提供组件级默认值与单条覆盖。
- 数据模型为纯 JSON，标识遵循 `anchor_UUID` / `card_UUID` / `line_UUID`；保存、重新打开、预览、导出长图表现一致。
- 组件加入 `RELATION_GRAPH_TYPES`（获得缩略图处理、只读「查看大图」、分页高度估算等统一处理），但属性面板使用独立的「地图属性」分组，不进入通用关系图节点/连线编辑。
- 所有新增组件文件统一放置在 `src/components/relations/` 目录内。
- **BREAKING**：无（不修改既有组件类型、数据结构与渲染逻辑）。

## Impact
- Affected specs: `add-relation-graph-components`（关系图组件体系）、组件系统、左侧组件库、属性面板、文章预览与长图导出
- Affected code:
  - `src/types/article.ts`（`ComponentType`、地图组件数据类型与属性接口、默认属性工厂、`ComponentProps` / `RelationGraphComponentProps` 联合、`RELATION_GRAPH_TYPES`）
  - `src/types/relationGraphLib.d.ts`（补齐地图组件所需的库类型声明）
  - `src/utils/relationGraph.ts` 或新增 `src/utils/mapRelationGraph.ts`（示例数据、ID 生成、数据规范化）
  - `src/assets/map/`（新增内置中国地图 SVG 资源）
  - `src/components/relations/`（新增地图组件及其画布封装、卡片与锚点渲染组件）
  - `src/components/bases/ComponentRenderer.vue`（新增渲染分发分支）
  - `src/components/bases/PropertyPanel.vue`（新增独立「地图属性」分组）
  - `src/views/ArticleEditor.vue`（「关系图」分类组件库项、`componentFactories` 注册）
  - `src/utils/articlePages.ts`（`componentDefaultFactories` 注册）
  - `src/config/componentPreviews.ts`、`public/component-previews/`（预览图映射与资源）
  - `src/views/ArticlePreview.vue`（必要时适配只读渲染与导出长图）
- 不影响：既有 10 个关系图组件、旧 `PersonRelationComponent`、富文本嵌入白名单、历史文章数据结构。

## ADDED Requirements

### Requirement: 地图组件类型与分类入口
系统 SHALL 在编排器左侧「关系图」分类下提供「地图组件」，支持拖入画布生成组件实例，并内置可离线展示的示例数据。

#### Scenario: 分类展示与拖入
- **WHEN** 用户切换到「关系图」分类并将「地图组件」拖入画布
- **THEN** 生成 `组件类型_UUID` 标识的组件实例，右侧属性面板展示「地图属性」分组，画布立即呈现内置示例（地图底图 + 若干区域锚点 + 图文卡片 + 连接线）

#### Scenario: 保留既有关系图组件
- **WHEN** 用户查看「关系图」分类
- **THEN** 原有 10 个关系图组件入口与行为保持不变

### Requirement: 地图底图
系统 SHALL 支持内置中国地图与自定义图片两种底图来源，底图在画布坐标系中具有明确尺寸（`mapWidth` / `mapHeight`），锚点坐标以底图左上角为原点。

#### Scenario: 内置中国地图离线可用
- **WHEN** 组件使用内置中国地图底图且处于无网络环境
- **THEN** 底图仍能正常渲染（资源随项目打包，不依赖运行时外链）

#### Scenario: 切换自定义底图
- **WHEN** 用户在属性面板选择本地图片或填写图片 URL 作为底图
- **THEN** 画布按新底图与设定尺寸渲染，已有锚点按原坐标保留

#### Scenario: 底图加载失败
- **WHEN** 自定义底图地址无效或图片解码失败
- **THEN** 画布显示占位提示，锚点、卡片与连线仍按坐标渲染，不出现空白或报错中断

### Requirement: 区域锚点
系统 SHALL 支持在底图上放置多个区域锚点（圆点标记 + 名称标签），每个锚点可设置名称、颜色、是否显示标签；编辑态支持点击底图新增锚点、拖动锚点调整位置并回写坐标。

#### Scenario: 画布点击新增锚点
- **WHEN** 编辑态用户点击底图某位置
- **THEN** 在该位置新增锚点并回写坐标，锚点立即渲染并可在属性面板继续编辑名称与颜色

#### Scenario: 内置地图点击省份自动取名
- **WHEN** 用户在内置中国地图上点击某个省份区域新增锚点
- **THEN** 锚点名称默认填充为该省份名称（用户可再修改）

#### Scenario: 拖动锚点回写坐标
- **WHEN** 编辑态用户拖动锚点
- **THEN** 锚点位置实时移动并回写坐标，与其相连的连线同步更新，不触发整图重排

#### Scenario: 只读态不可编辑锚点
- **WHEN** 组件处于预览/只读态
- **THEN** 锚点不可拖动、底图点击不新增锚点

### Requirement: 自由创建连接线（画布交互）
编辑态下系统 SHALL 支持从任一区域锚点拖出连接线：松手在画布空白处时在落点创建图文卡片并建立锚点→卡片连线；松手在已有卡片上时建立锚点→该卡片连线；同一锚点可连接多个卡片，同一卡片可被多个锚点连接。

#### Scenario: 拖到空白处创建卡片与连线
- **WHEN** 编辑态用户从锚点拖出连线并在画布空白处松手
- **THEN** 在落点生成默认图文卡片，建立一条锚点→该卡片的连线，数据回写并可继续在属性面板编辑卡片内容

#### Scenario: 拖到已有卡片建立连线
- **WHEN** 编辑态用户从锚点拖出连线并松手在已有卡片上
- **THEN** 建立锚点→该卡片的连线，不新增卡片，不重复创建相同连线

#### Scenario: 只读态不创建连线
- **WHEN** 组件处于预览/只读态
- **THEN** 画布内不提供拖线创建、卡片拖动等编辑交互，仅保留缩放、平移与查看大图

### Requirement: 图文混排卡片
卡片 SHALL 支持 1 张图片 + 标题 + 多段正文，并作为静态内容展示（编辑通过属性面板完成，画布内不提供富文本编辑）；图片支持宽度、高度、圆角、位置（上/左/右）、填充方式；每个文本段支持字体、字号、颜色、粗体、斜体、下划线、对齐、行高；卡片支持宽度、背景色、边框色、圆角、内边距；编辑态卡片可拖动定位并回写坐标。

#### Scenario: 图片尺寸与圆角设置
- **WHEN** 用户在属性面板修改卡片图片的宽度、高度或圆角
- **THEN** 画布中该卡片图片按新尺寸与圆角实时渲染，连线端点位置随之更新

#### Scenario: 文本字体、字号、颜色设置
- **WHEN** 用户修改某文本段的字体、字号、颜色或其他文本属性
- **THEN** 画布中该文本段按新属性实时渲染，其他文本段与卡片位置保持不变

#### Scenario: 多段文本与图片位置
- **WHEN** 用户为卡片配置多段正文并将图片位置切换为上/左/右
- **THEN** 卡片按所选位置进行图文混排，文本在卡片宽度内正常换行，不溢出卡片

#### Scenario: 卡片拖动定位
- **WHEN** 编辑态用户拖动卡片
- **THEN** 卡片位置实时移动并回写坐标，相连连线同步更新

### Requirement: 连接线样式
系统 SHALL 支持连接线的颜色、粗细、虚线、形状（直线/曲线/折线）、起止箭头与标签文字，并提供组件级默认值与单条连线覆盖。

#### Scenario: 组件级默认样式
- **WHEN** 用户修改组件级连线颜色/粗细/形状/虚线/箭头
- **THEN** 所有未单独覆盖的连线实时按新样式渲染

#### Scenario: 单条连线覆盖
- **WHEN** 用户为某条连线单独设置颜色或粗细
- **THEN** 仅该连线按覆盖值渲染，其余连线保持组件级默认值

### Requirement: 地图组件运行时
系统 SHALL 使用 `@relation-graph/vue` 的 fixed 布局渲染地图组件：底图与卡片作为画布内容 DOM、锚点作为固定坐标节点、连线为 fake line；并处理缩放/平移、容器尺寸变化、属性热更新与卸载清理。

#### Scenario: 底图、锚点、卡片、连线同时渲染
- **WHEN** 组件挂载并加载数据
- **THEN** 底图、锚点、卡片、连线同时正确渲染，且整体自适应组件宽高（不截断、不留大片空白）

#### Scenario: 属性变更实时生效
- **WHEN** 用户修改卡片内容、锚点样式或连线样式
- **THEN** 画布实时更新，且不重置锚点与卡片当前位置

#### Scenario: 容器尺寸变化
- **WHEN** 组件被拖拽调整尺寸或外层容器尺寸变化
- **THEN** 画布跟随容器重新适配，内容仍完整可见

#### Scenario: 编辑态不误触外层拖拽
- **WHEN** 用户在编排器中操作地图组件内部（点击、拖线、拖动锚点/卡片、平移、缩放）
- **THEN** 内部交互生效且不触发外层画布组件拖拽；点击组件工具栏/边框仍可选中、移动、调整尺寸、删除

#### Scenario: 卸载清理
- **WHEN** 组件被删除或页面切换
- **THEN** 销毁 relation-graph 实例并移除 ResizeObserver / 事件监听，无内存泄漏

### Requirement: 地图属性面板
系统 SHALL 为地图组件提供独立的「地图属性」分组，覆盖底图设置、区域锚点列表、卡片列表（含图片与文本段编辑）、连线列表与「恢复示例数据」，所有修改实时回写画布。

#### Scenario: 编辑锚点、卡片与连线
- **WHEN** 用户选中地图组件
- **THEN** 面板展示底图设置、锚点列表、卡片列表、连线列表，支持新增/删除与字段编辑（锚点名称/颜色/坐标/标签显隐；卡片宽度/背景/边框/圆角/内边距、图片 URL 与宽高圆角位置、标题与多段文本的字体/字号/颜色等属性；连线起止、颜色、粗细、形状、虚线、箭头、标签），修改后画布实时更新

#### Scenario: 恢复示例数据
- **WHEN** 用户点击「恢复示例数据」
- **THEN** 底图、锚点、卡片、连线恢复为内置示例并重新适配视图

#### Scenario: 不展示通用关系图节点/连线编辑
- **WHEN** 用户选中地图组件
- **THEN** 面板不展示通用关系图组件的节点/连线编辑与其类型特有布局配置

### Requirement: 数据模型与兼容性
系统 SHALL 将地图组件数据定义为可 JSON 序列化的纯数据，标识符合约定；并保证保存、重新打开、预览与导出长图表现一致，且不影响既有组件与历史文章。

#### Scenario: 纯数据与标识约定
- **WHEN** 生成锚点 / 卡片 / 连线数据
- **THEN** 标识符合 `anchor_UUID` / `card_UUID` / `line_UUID` 约定，属性中不包含函数、组件实例或 DOM 引用，可被 `JSON.parse(JSON.stringify())` 无损拷贝

#### Scenario: 保存后重新打开与预览一致
- **WHEN** 用户保存文章并重新打开编辑页或预览页
- **THEN** 地图组件按保存的数据与配置渲染，效果与编排器一致

#### Scenario: 导出长图
- **WHEN** 用户在预览页点击「导出长图」
- **THEN** 导出的 PNG 中包含地图底图、锚点、卡片与连线，不出现空白或缺失

#### Scenario: 历史文章与其他组件兼容
- **WHEN** 打开包含旧关系图组件或其他组件的历史文章
- **THEN** 既有组件仍按原有逻辑正常渲染与编辑，不出现类型错误或样式破坏

#### Scenario: 类型检查通过
- **WHEN** 执行 `npx vue-tsc -b --force` 与生产构建
- **THEN** 类型检查与构建均通过

## MODIFIED Requirements

### Requirement: 关系图组件类型清单（`RELATION_GRAPH_TYPES`）
`RELATION_GRAPH_TYPES` SHALL 在既有 10 个关系图组件基础上新增地图组件类型，使缩略图禁用缩放控件、只读「查看大图」弹窗、分页高度估算等统一处理覆盖地图组件；属性面板 SHALL 因此对地图组件走独立「地图属性」分组，不得展示通用节点/连线编辑。

#### Scenario: 统一处理覆盖地图组件
- **WHEN** 地图组件出现在页面缩略图、只读预览或分页估算流程中
- **THEN** 与其他关系图组件一致地被处理（缩略图不显示缩放控件、只读态可查看大图、分页高度按关系图规则估算）

#### Scenario: 属性面板独立分支
- **WHEN** 属性面板识别到地图组件类型
- **THEN** 渲染「地图属性」分组，不渲染通用关系图节点/连线编辑与其类型特有配置

## REMOVED Requirements
无。
