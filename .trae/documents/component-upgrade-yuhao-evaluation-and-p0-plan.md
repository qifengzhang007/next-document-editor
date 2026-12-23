# 《俞浩与追觅九年》组件升级可行性评估与核心升级实施计划（v2 修订版）

> 输入文档：[component-upgrade-list-yuhao-profile.md](component-upgrade-list-yuhao-profile.md)
> 实测文章：`yuhao-dreame-profile-20261223`（`src/data/presetArticles/yuHaoDreameArticle.json`）
> **v2 修订依据（用户最新确认原则，覆盖 v1 中的兼容策略）：**
> 1. **开发阶段不做老数据/旧文档兼容包袱**：允许破坏性数据契约升级；旧测试文章可改属性适配或删除，不写 localStorage 旧副本迁移代码、不做旧字段双写镜像、不为旧版固定 `height` 写法保留兼容分支。内置测试预置 JSON 同步适配新契约，本地旧缓存验证时直接清除。
> 2. **通用性优先（放眼互联网）**：优先开发在新闻长文、企业年报、研究报告、知识库、专栏博客、电商参数对比、产品复盘等场景中广泛适用的能力；只服务极少数特殊场景的冷门功能不立即开发，归入“延后观察池”由用户后续统一决策。
> 3. **本次开发范围**：输出修订后的可行性评估与路线图，并在计划确认后实施**首批核心升级**——原 P0 五项 + **高通用且能直接改善现有组件的 P1-7 主题令牌核心**（提前并入首批，避免新组件刚写完就因硬编码蓝色二次返工）。新增 4 个组件类型：`profileCard`、`sectionHeading`、`toc`、`sourceList`，组件总数 23 → **27**。

---

## 1. 通用性视角下的 21 项清单分级处置

评级说明：
- **S 级（极高通用，互联网内容/文档产品基础设施）**：优先本轮或批次 2 落地。
- **A 级（高通用，主流叙事场景常用）**：批次 2–3 落地。
- **B 级（特定垂类/特定排版形态有用）**：延后观察池，等后续与其他冷门组件统一评估，本轮不写代码。

| 清单编号 | 原名称 | 通用性评级 | 处置决策（修订后） | 关键理由与裁剪 |
| --- | --- | --- | --- | --- |
| P0-1 | 长文流式布局 | **S** | **本轮实施**，且新建容器默认 `flow` | 所有互联网长文/文档/博客的基础排版方式；绝对定位保留为海报/局部破格选项。复用显式 `parentId` 做父子归属，不兼容旧的“纯包围盒自动认父”语义。 |
| P0-5 | 富文本编辑/预览高度一致 | **S** | **本轮实施** | 编辑器与预览所见即所得是所有组件的底线，通用性最高。 |
| P0-3 | 章节标题 + 目录/锚点 | **S** | **本轮实施**（新增 `sectionHeading`、`toc`） | 报告、专栏、文档、百科全都需要章节与目录；`h2/h3` 语义对 SEO 与无障碍同样通用。 |
| P0-4 | 引用与参考文献 | **S** | **本轮实施**（新增 `sourceList` + 富文本引用） | 新闻核查、财经研究、知识库、AI 引用均通用；隐藏类型/可信度字段后即可当普通“参考链接/延伸阅读列表”使用，不做成记者专属工具。 |
| P0-2 | 人物档案卡 | **A+（泛化为信息档案卡）** | **本轮实施**（`profileCard`，定位“主体档案卡”） | 不局限于人物：字段 + 标签 + 主图/Logo 的结构同样适合企业名片、产品参数摘要、项目档案、书籍/机构介绍。命名与文案通用化，验收用人物场景。 |
| P1-7 | 主题令牌 / 文章级配色 | **S** | **提前并入本轮实施核心** | 整站/整篇换肤是极高通用需求；实测 EventStream Tab、链接、关系图按钮硬编码蓝色问题一并解决。放在 `ContainerProps.theme`，通过 CSS 变量沿 DOM 树级联，天然支持嵌套容器换肤。 |
| P1-1 | StatGrid 数字看板 | **S** | **批次 2 第一项**（新增 `statGrid`） | 财报、增长复盘、产品发布、电商战报极通用。替换富文本手写数字 grid。 |
| P1-2 | QuoteCard 引文卡 | **S** | **批次 2**（新增 `quoteCard`） | 名言、用户证言、媒体评价、观点摘录通用。混排需显式接入富文本嵌入白名单三处。 |
| P1-3 | 表格增强 | **S（部分）/ B（部分）** | **批次 2 做高通用子集**；合并单元格延后 | 高通用：列宽比例、列对齐、数字格式化、千分位、斑马纹、密度、单元格来源/备注、窄屏横向滚动。`mergeCells` 与响应式/属性编辑耦合重且非所有表格需要，放延后池。`stickyHeader` 仅在显式设置 `maxBodyHeight` 时提供。 |
| P1-5 | 事件流增强 | **A** | **批次 2** | `accentColor` 随本轮主题令牌一起做掉；批次 2 补 `item.detail` 展开、来源可点击 `sourceUrl`、条目锚点、URL query 分类状态。 |
| P1-8 | 关系图只读态与可读性 | **S（控件与放大）/ B（列表降级）** | **批次 2 做只读隐藏控件 + 大图弹窗 + `maxFitScale` + aria/键盘**；移动端列表降级延后 | 阅读页不出现编辑控件、点击看大图对所有关系图/思维导图都通用；专门的“关系列表降级视图”受众窄，延后。 |
| P1-10 | 导出增强 | **S（PDF/清晰度/交互隐藏）/ B（按章节拆 PNG）** | **批次 2/3 做打印 PDF + 1x/2x/3x + WebP + `.export-hide` 统一隐藏 + 去 sticky/固定高裁剪**；超长单张 PNG 离屏分片拼装延后 | 打印 PDF（`window.print()`）矢量清晰、零新依赖、不受 16384px 画布上限限制，通用性远高于复杂分片拼 PNG。 |
| P2-1 | 图片图注/版权/来源 | **S** | **批次 2 提前做**（原列 P2，因通用性极高且工作量小而上调） | 新闻媒体/公众号/博客图注版权是标配。 |
| P2-5 | 撤销/重做 + 多选对齐 | **S（Undo/Redo）/ B（多选对齐分布）** | **拆分**：Undo/Redo 放**批次 3**（编辑器基础设施）；多选、等距分布放延后池 | Undo/Redo 对所有编辑通用；多选对齐只在 absolute 海报模式有意义，flow 文档用不上。 |
| P2-6 | 自动保存/版本历史 | **S（草稿自动保存）/ B（多版本快照与 diff）** | **拆分**：草稿自动保存与恢复放**批次 3**；多版本快照/差异对比延后 | 防刷新丢稿极通用；版本对比偏专业协同小众重功能。 |
| P2-3 | 二维码说明/中心 logo | **A** | **批次 3/按需**（工作量小） | 中文互联网引流场景常用，通用性中上但非核心排版瓶颈。 |
| P1-9 | 响应式移动端 | **S（流式与表格自适应）/ B（关系图列表降级）** | 核心随本轮 flow 一起做（横向分栏窄屏自动堆叠、ProfileCard 窄屏单列、属性面板恢复自适应）；**批次 3 做表格横滚、终端宽度统一**；关系图列表降级延后 | 370px 无横向滚动是底线；专项“关系图转列表”属于小众交互。 |
| P2-2 | 图标聚合形状与文字标签 | **A** | **批次 3/按需** | 圆角/方角、名称常显在品牌矩阵展示中通用，但不紧急。 |
| P2-4 | 社媒卡引文变体 | **A-** | **批次 3 小项** | 现有 `showMetrics` 已能隐藏互动数据；补 `variant:'post'|'quote'` 隐藏平台栏/媒体区即可。 |
| P1-6 | 对照板多栏与来源 | **A（行来源/高亮/列宽比）/ B（复杂自由列宽与高级合并）** | **批次 3** 直接重构为 `columns[]`（2–4 列）模型（**不做 left/right 兼容镜像**） | 电商 SKU/方案 A/B/C 对比 3–4 栏也常见；因无需兼容旧文档，直接改类型与测试数据，省去双模型转换成本。 |
| P1-4 | 时间线多平行轨道 | **B（多轨泳道）/ A（节点状态/来源/折叠）** | **拆分延后**：`tracks[]` 多平行泳道与甘特化放入**延后观察池**；节点来源 `sourceId`、状态虚线 `status`、详情折叠 `detail` 放入批次 3 | 多平行时间轴仅服务复杂双主体编年对照等少数场景，强改单轴复杂分支成本高；节点级来源与可信度标注所有时间线都通用。 |

**延后观察池汇总（本轮及近期均不开发，留待后续统一评估）**：
多轨时间线泳道 `tracks[]`、表格 `mergeCells` 复杂合并、多选/对齐/等距分布、多版本快照与差异对比、关系图移动端列表降级视图、超长 PNG 离屏分片拼装/按章节拆多张图、对照板超复杂自由网格。

---

## 2. 现状核查关键证据（代码实读）

1. **固定 `height` 优先于 `autoHeight`**：`src/utils/layout.ts:33-37` 与 `ComponentRenderer.vue:168-173, 377` 都在 `height > 0` 时忽略 `autoHeight`。俞浩 JSON 大量组件被脚本写死 `height`（150/407/615/1207 等），这是内容修改后重叠或裁剪的直接原因。
2. **富文本把工具栏算进 `autoHeight`**：`RichTextComponent.vue:275-291` 测 `rootRef`（含流内工具栏约 44px），预览态无工具栏；`is-fixed-height`（`1417-1442`）又把正文压进剩余高度并开启 `overflow-y:auto`，导致内部滚动。
3. **父子归属靠空间包围盒**：`layout.ts:55-178` 在每次渲染计算时按 `x/y/width` 包含关系推导父级。流式排布、容器缩高、通栏偏移都会让子项“失去父级”。
4. **容器内层是滚动容器**：`ContainerComponent.vue:23-28` 设 `overflow-x:hidden; overflow-y:auto`，导致 `position:sticky` 不相对窗口吸顶。
5. **`containerConfig` 是脏快照**：`ArticleEditor.vue:314-317` 初始化后不再更新，`961` 原样保存；`ArticlePreview.vue:26-52` 却用它算 `previewWidth/minHeight`（俞浩数据里 `containerConfig.minWidth=1140` 而实际容器宽 `1100`）。
6. **关系图缩放控件两套实现**：`RelationGraphCanvas.vue:376-400`（+/-，未判断 readonly）与 `RelationLayoutCanvas.vue:306-338`（+/-/重置，未接收 readonly）。长图导出其实已在 `ArticlePreview.vue:73` 忽略 `.relation-zoom-controls`，只是屏幕预览仍显示。
7. **主题硬编码与既有属性**：EventStream Tab 选中色 `#2f6bff`（`EventStreamComponent.vue:336-360`）；社媒卡已有 `showMetrics`（`article.ts:435`）；`Table` 的 `#2f6bff` 多为编辑态选中框（属编辑器外观，不纳入文章主题）。
8. **画布与拖拽耦合**：`ArticleEditor.vue:775-808` `onDrop` 用整体包围盒找父级；`727-753` 拖拽直接改 `x/y` 并靠 `getContainedComponents` 空间包含做 `moveBatch`；`.canvas` 固定 `height:100%`（`1697`）。

---

## 3. 本轮核心架构决策（基于“免老数据兼容”简化）

### 3.1 统一显式父子归属：`parentId` 成为所有容器的唯一归属口径

不再区分“flow 用 parentId、absolute 用空间包含”两套规则，**所有容器（flow 与 absolute）统一改为显式 `parentId` 归属**：

- `BaseComponentProps` 新增 `parentId?: string`（指向父容器组件 `id`；顶层组件不设或为空）。
- 渲染树判定（`src/utils/layout.ts`）：
  - `findContainerParent(component, all)`：仅按 `component.parentId` 查对应 `Container`（沿父链做 visited 集合检测，防自引用/循环引用），**不再根据 x/y 猜测父级**。
  - `getDirectContainerChildren(container, all)`：`all.filter(c => c.id !== container.id && c.parentId === container.id && 不成环)`，保持数组原始顺序（flow 流序即数组顺序，不另设 `order` 字段）。
  - `getTopLevelComponents(all)`：排除存在合法 `parentId` 父容器的组件。
  - `getContainedComponents(component, all)`：对容器按 `parentId` 链递归收集全部后代（拖拽确认与删除确认使用，不再因组件悬出容器一半而漏判子级）。
- 空间包含只用于**交互瞬间的落点命中**（新建函数 `findContainerAtPoint(point, all)`，按 DOM 实测 rect 或容器几何找鼠标点所在的最内层/面积最小容器，排除被拖组件及其后代）：
  - `onDrop` 从左侧拖入：根据鼠标落点容器设 `newComponent.parentId`（找不到则顶层）。
  - 拖拽移动 absolute 子组件：因子组件 `x/y` 仍是全局画布坐标、渲染用 `left = x - originX`，跨容器移动只需在 `handleDragEnd` 按鼠标落点更新 `parentId` 与 `zIndex`（新父 zIndex+1），`x/y` 不变则视觉位置不动；拖动过程中不再中途切换渲染父级导致闪烁/丢失拖拽。
  - 拖动 absolute 父容器：继续用 `moveBatch` 同步移动 `parentId` 后代（精确按归属而非空间猜测）。
- **旧测试文章适配**：旧的 localStorage 测试数据没有 `parentId`，在渲染树新规下子项会平铺到顶层——按用户授权**不做兼容补丁**，测试时清除 localStorage 中的 `next_event_show_articles` 与 `next_event_show_builtin_seeded_ids` 重新种子；两个内置预置 JSON 用脚本回填好正确的 `parentId`。
- 非容器组件的 `parentId` 一律不设（只有容器能当父级；现有非容器“空间四角包含父级”仅用于旧 `findParentComponent` 的逻辑删除，拖拽只以容器为父）。

### 3.2 流式布局（Flow）设计

`ContainerProps` 新增：
- `layoutMode: 'absolute' | 'flow'`（**默认 `'flow'`**；海报需求在属性面板切 `'absolute'`）
- `flowDirection?: 'vertical' | 'horizontal'`（默认 `'vertical'`；横向分栏行用 `'horizontal'`）
- `flowGap?: number`（默认 `24`，flow 容器 flex `gap`）
- `flowStackOnNarrow?: boolean`（默认 `true`；horizontal 容器实测内容宽 <640px 时改纵向堆叠）
- `theme?: ContainerThemeTokens`（见 3.4）

`BaseComponentProps` 新增 flow 子项配置（默认均有回退，纯数据）：
- `flowPlacement?: 'flow' | 'absolute'`（默认 `'flow'`；`'absolute'` 为局部绝对定位破格块，不占文档流）
- `flowFullBleed?: boolean`（默认 `false`；抵消所属 flow 容器左右 `padding + borderWidth` 至容器内边缘，负 margin 由 CSS 变量 `--flow-inset-x` 实现，不突破到 `100vw`）
- `flowSticky?: boolean`（默认 `false`；`position: sticky` 保留流内占位，适合吸顶紧凑目录）
- `flowStickyTop?: number`（默认 `16`）

`ComponentRenderer.vue` / `ContainerComponent.vue` 渲染规则：
- 新增 props `parentLayoutMode?: 'absolute' | 'flow'`、`parentFlowDirection?: 'vertical' | 'horizontal'`。根级顶层组件传 `'absolute'`（根页面 flow 容器自身仍摆放在 `x/y`，常规为 0,0，宽 `width`）。
- 容器是 flow 时，递归子组件传 `parentLayoutMode="flow"`、`parentFlowDirection` 与 `origin={x:0,y:0}`。
- **flow 流内子项**样式：
  - `position`: `flowSticky ? 'sticky' : 'relative'`，`top`: `flowSticky ? flowStickyTop+'px' : 'auto'`，`left: 'auto'`；
  - 纵向父容器：`width: component.width > 0 ? component.width+'px' : '100%'`、`maxWidth: 'calc(100% - marginLeft - marginRight)'`（普通长文块默认工厂宽 100% 或按容器宽设 px，可用 `width:100%` 自适应——实现上纵向流内子项默认 `width:'100%'` 配合 `alignSelf` 拉伸，`flowFullBleed` 时 `marginLeft/Right` 减 `var(--flow-inset-x)` 并 `width:'auto'; alignSelf:'stretch'`）；
  - 横向父容器：子项 `flex: ${Math.max(1, component.width)} 1 0px`、`width:'auto'`、`minWidth: 0`（按像素宽基数比例分配栏宽，如 620:376），父容器窄屏 `.is-narrow-stacked` 时子项强制 `flex:none; width:100%`；
  - **高度**：属于 `AUTO_HEIGHT_COMPONENT_TYPES` 的类型恒 `height:'auto'`（忽略固定 height，正文永不内部滚动）；非自动高度组件（图片/视频/二维码/图标/连接线/关系图）尊重显式 `height`（`0` 则 `'auto'`）。`margin` 保留，转换脚本把旧绝对定位数据垂直 margin 归 0 统一由 `flowGap` 控制间距。
- **flow 内局部绝对定位子项**（`flowPlacement==='absolute'`）：`position:'absolute'; left: child.x+'px'; top: child.y+'px'`（因传 `origin={0,0}`，即相对该 flow 容器内容盒左上角的局部坐标）。
- **absolute 子项**：维持现有 `left: component.x - originX; top: component.y - originY` 不变，保证与根画布坐标一致、跨容器拖拽 `x/y` 不用换算。
- flow 容器自身 wrapper：`height:'auto'`、`minHeight: container.minHeight+'px'`；`ContainerComponent` 加 flow 模式样式 `height:auto; overflow:visible`（消除内层滚动容器，让 `sticky` 生效），内部渲染 `<div class="flow-content">`（`display:flex; flex-direction:...; gap:${flowGap}px`，设置 `--flow-inset-x` CSS 变量）。用 ResizeObserver 监测容器内容宽度切换 `.is-narrow-stacked`，并在编辑态测内容高度 emit `autoHeight` 回写容器 `autoHeight`。
- flow 内**不再嵌套 absolute 模式子容器**：转换 absolute 容器为 flow 时其嵌套子容器一并转 flow；属性面板在 flow 父容器内将“布局模式”切换为 absolute 的按钮替换为提示或嵌套分栏行工具（保持规则简单）。若确需悬浮装饰块，用子项的 `flowPlacement:'absolute'`。
- 画布尺寸：`.canvas` 在存在顶层 flow 容器时设 `height:auto; min-height:100%`（加 `has-flow-root` class，根 flow 容器以普通流参与画布高度撑开，`x` 作为左 margin 或居中处理——统一根 flow 容器在顶层用 `position:relative` 自然流式定位，`margin-left: component.x` 或直接 0，保证内容盒干净）。预览页 `.preview-content` 对根 flow 容器同样让其自然撑开高度，`contentMinHeight` 仅累加非 flow 顶层组件底部。

### 3.3 高度模型统一（P0-5）

1. 统一导出 `AUTO_HEIGHT_COMPONENT_TYPES`（`layout.ts` 改为 `export` 并加入 4 个新类型），`ArticleEditor` 直接引用它，删掉重复的 `AUTO_HEIGHT_TYPES` 硬编码数组。
2. `RichTextComponent.vue`：
   - `.rich-text-toolbar` 改 `position:absolute; top:0; left:0; right:0; z-index:40`，脱离文档流；仅当前组件被选中（`selectedId === component.id`）或 `:focus-within` 时显示，控件单行不换行（`flex-wrap:nowrap`、溢出横向滚动），避免多行工具栏高度不一。
   - `scheduleAutoHeight` 改测 `bodyRef.value.getBoundingClientRect().height`（纯 `.rich-text-body` 高度，不含浮层 overlay 和工具栏），编辑与只读都测量 emit。
   - `is-fixed-height` 仍只在 `!readonly && component.height > 0` 生效（供 absolute 海报模式下用户主动固定高使用）；flow 下 wrapper 已强制 `height:auto`，不会再触发内部滚动。
3. `handleAutoHeight` 回写 `autoHeight` 与 flow 无关（flow 靠 CSS 自然排），absolute 模式保留原逻辑；absolute 下 `PropertyPanel` 对 `AUTO_HEIGHT_COMPONENT_TYPES` 且 `height>0` 的组件显示提示与“恢复自适应高度”按钮（设 `height=0`）。`computeAutoHeightUpdates` 跳过 flow 容器（不再只增不减 +50px）。
4. 修复 `containerConfig` 脏快照：`handleSave` 时用实际根页面容器组件深拷贝覆盖 `containerConfig`；`ArticlePreview` 的 `previewWidth/minHeight` 优先读实际根容器组件（宽取 `container.width`、`minWidth`、`terminal`），`containerConfig` 仅作无容器兜底。

### 3.4 主题令牌（P1-7 核心，提前本轮）

1. `ContainerProps` 新增 `theme?: ContainerThemeTokens`：
   ```ts
   interface ContainerThemeTokens {
     ink: string;      // 主文字色（默认 #1F2937）
     paper: string;    // 页面底色（默认 #FFFFFF，应用时可同步容器 backgroundColor 或仅作变量）
     accent: string;   // 品牌强调色（链接/Tab/引用编号/按钮，默认 #2F6BFF）
     muted: string;    // 次要文字（默认 #6B7280）
     line: string;     // 分隔线（默认 #E5E7EB）
     success: string;  // 已确认/正向（默认 #15803D）
     warning: string;  // 争议/提醒（默认 #B45309）
     danger: string;   // 断链/否定（默认 #DC2626）
   }
   ```
2. `ComponentRenderer` 渲染**容器**时把 `containerProps.theme` 转成内联 CSS 变量 `--article-ink`、`--article-paper`、`--article-accent` 等写到容器 wrapper `style` 上——CSS 变量天然沿 DOM 级联到所有嵌套子组件（包括富文本 `v-html` 内容、关系图画布），编辑与预览共用，无需改动 `Article` 顶层结构或复杂 provide。
3. `PropertyPanel` 在“容器属性”新增“主题配色（Theme Tokens）”：8 个取色器 + 4 套预设一键应用（如 经典蓝、俞浩金墨砖红、杂志墨绿、暗色）；选“应用到背景”复选或按钮时把 `paper` 同步到容器 `backgroundColor`、`ink` 联动提示。
4. 阅读态硬编码色改为 CSS 变量回退（**只改阅读态，不动编辑器的蓝色选中框/拖拽虚线**）：
   - `EventStreamComponent.vue`：`accentColor`（新增可选属性，未设则用 `var(--article-accent, #2f6bff)`）替换 `336-360` 的 Tab 激活文字色与下划线色；组件根内联 `--es-accent`。
   - `RichTextComponent.vue`：`:deep(a)` 链接颜色 `var(--article-accent, #2563eb)`；引用上标 `.rich-text-cite` 用 `var(--article-accent)`。
   - `RelationGraphCanvas.vue` / `RelationLayoutCanvas.vue`：缩放按钮 hover 色改 `var(--article-accent, #409eff)`，并用 `var(--article-line, #dcdfe6)` 做边框。
   - 本轮 4 个新组件所有强调色均优先 `props.accentColor` → `var(--article-accent, 默认主题色)`，成功/警告/危险色读取 `var(--article-success/warning/danger)`，杜绝新组件自带另一套蓝。
   - 颜色透明叠加继续用现有 `withColorAlpha()` 工具函数，**禁用 `color-mix()`、`oklch()`、`@container`**（避免 html2canvas CSS 解析兼容问题）；窄屏判断统一用 ResizeObserver 加 class。

---

## 4. 四个新组件与引用/目录契约

### 4.1 类型定义（`src/types/article.ts`）

- `ComponentType` 新增：`ProfileCard:'profileCard'`、`SectionHeading:'sectionHeading'`、`Toc:'toc'`、`SourceList:'sourceList'`，同步加入 `ComponentProps` 联合类型，并新增 4 个 `createDefault*Props(id)` 工厂。
- `ProfileCardProps`（通用主体档案卡，可用于人物/机构/产品）：
  - `avatar: string`（图片/Logo URL，空则首字占位）、`name: string`（主体名称）、`latinName?: string`、`title: string`（身份/定位副标）、`subtitle?: string`（一句话简介）、`fields: Array<{ id: string; label: string; value: string; icon?: string }>`、`tags?: string[]`、`accentColor: string`、`theme: 'light' | 'dark' | 'paper'`、`layout: 'horizontal' | 'vertical' | 'compact'`、`sourceNote?: string`、`fieldColumns?: 'auto' | 2 | 3`（默认 `'auto'`，auto 在 ≥860px 时 3 列、560–860px 时 2 列、<560px 时 1 列；ResizeObserver 测根宽切换 class，不用 `@container`）。
- `SectionHeadingProps`：`index?: string`、`title: string`、`englishLabel?: string`、`intro?: string`、`level: 2 | 3`（默认 2，输出 `<h2>`/`<h3>`）、`anchorId: string`（默认 `sec-xxxxxxxx`，面板输入过滤 `[A-Za-z0-9_-]`）、`divider?: boolean`、`accentColor?: string`、`autoHeight?: number`。
- `TocProps`：`title?: string`、`maxLevel?: 2 | 3`（默认 3）、`showProgress?: boolean`（默认 false）、`sticky?: boolean`（默认 false，组件列表自身吸顶）、`accentColor?: string`、`autoHeight?: number`。
- 信源类型：
  - `SourceType = 'media' | 'official' | 'registry' | 'financial' | 'other'`
  - `VerificationStatus = 'confirmed' | 'reported' | 'disputed' | 'unverified'`
  - `SourceItem { id: string; title: string; publisher: string; date?: string; url?: string; type: SourceType; verificationStatus: VerificationStatus; note?: string }`（`source_${uuidv4()}`）
  - `SourceListProps`：`title?: string`、`items: SourceItem[]`、`showType?: boolean`（默认 true）、`showPublisher?: boolean`（默认 true）、`showVerificationStatus?: boolean`（默认 true——若用户想做普通“参考链接列表”，关掉这三个开关即可）、`accentColor?: string`、`autoHeight?: number`。工厂默认示例数据明确写“示例来源”字样。

### 4.2 四个组件实现要点（放 `src/components/bases/`）

均接收 `component`、`readonly?`（TOC/SourceList 额外接收 `allComponents?: ComponentProps[]`），通过 ResizeObserver 测高 `emit('autoHeight', h)`（只读态也测）。所有交互按钮/提示加 `.export-hide` class。

1. `ProfileCardComponent.vue`：横向（左头像右信息）/纵向/紧凑三布局；标签用 `withColorAlpha(accentColor, 0.12)` 浅底 + accent 描边；无头像时取 `name.trim().charAt(0)`（支持中英文首字，英文取首字母大写）配 accent 底色；字段 label/value 排版清晰，`value` 长文本正常折行不溢出。
2. `SectionHeadingComponent.vue`：根 `<section :id="component.anchorId" class="section-heading">`（加 `scroll-margin-top: 80px` 防吸顶遮挡），序号徽标 + 英文小标 + `<h2/h3>`（`margin:0`）+ 导语 + 可选分隔线（accent 色）。
3. `TocComponent.vue`：
   - `headings` 用 `layout.ts` 新增的 `collectSectionHeadings(allComponents, maxLevel)`：按文档流渲染顺序递归遍历（容器按 `getDirectContainerChildren` 顺序递归其直接子项，absolute 容器/顶层子项按 `y,x` 排序后遍历，保证双栏/分节下顺序符合阅读直觉）。
   - 点击条目：`rootElement`（由 inject 的预览/编辑器根 DOM 获取）内 `querySelector('#'+CSS.escape(anchorId))`，`scrollIntoView({behavior:'smooth', block:'start'})` 并 `history.replaceState(null, '', '#'+anchorId)`（不用 router.push 避免整页路由重载与滚动重置）。
   - 当前章节与进度：监听 window scroll/resize + 祖先滚动容器 capture scroll，rAF 节流计算当前阅读线与进度百分比；`IntersectionObserver` 可选但纯 rect 计算对嵌套容器更稳定，采用 rect 计算。
   - 首屏带 hash：`ArticlePreview` `onMounted` 后 `nextTick` + 约 100ms 读取 `route.hash` 滚动到目标。
4. `SourceListComponent.vue`：
   - 用 `collectArticleSources(allComponents)` 计算每项**跨 SourceList 全局编号**（多个 SourceList 组件时分段展示编号仍连续唯一，不重置）；若 `allComponents` 未传则本组件 index+1。
   - 每条根属性 `:data-source-id="item.id"`；显示编号 `[n]`、标题（有 `url` 时包 `<a target="_blank" rel="noopener noreferrer">`）、机构/日期（受 `showPublisher` 控制）、类型标签（`showType`）、可信度标签（`showVerificationStatus`，confirmed→success 变量、reported→accent 变量、disputed→warning 变量、unverified→muted 虚线框）、备注、`“正文定位”`按钮（`.export-hide`，正文存在引用时可点）。

### 4.3 引用编号、双向跳转与断链（`src/utils/citations.ts` 新建）

1. HTML 格式：`<sup class="rich-text-cite" data-cite-id="source_UUID" contenteditable="false">[n]</sup>`，断链时文本 `[!]` 且加 `is-dangling`（颜色取 `var(--article-danger, #DC2626)`，`title="对应信源已删除"`）。**绝不在 HTML 里固化不变的编号**。
2. 工具函数：
   - `collectArticleSources(components)`：按 `components` 数组顺序收集所有 `sourceList.items` 并按 `id` 去重，返回 `{ source, componentId }[]`。
   - `getSourceNumberMap(components)`：按收集顺序编号 `1..N` 的 Map。
   - `normalizeCitationHtml(html, numberMap, validIds)`：离屏 DOM 解析统一刷新所有 `sup[data-cite-id]` 文本与类名，返回序列化 HTML。
   - `syncCitationDom(root, numberMap, validIds)`：在已渲染根 DOM 上同步 `sup` 文本与 `is-dangling` 类（程序写 `textContent` 不触发 `input` 事件，不会引起 RichText 回写循环）。
   - `CitationHost` 注入接口与 InjectionKey（`provide` 在 `ArticleEditor` 设置）：
     `getSources(): SourceItem[]`、`ensureSource(draft: Omit<SourceItem,'id'>): string`（若草稿 id 已存在则复用；否则新建 item 追加到文章中第一个 `sourceList.items`，若无 SourceList 则在主 flow 容器末尾或顶层创建一个 `sourceList` 并写好 `parentId`；同步更新 `components.value` 后返回 id）。
3. 插入引用（`RichTextComponent` 工具栏“引用”按钮，`rich-text-no-drag`）：
   - 点击保存当前选区 `savedRange` 并打开 `el-dialog`：可选已有信源（来自 `CitationHost.getSources()`，无 host 时回退从 props `allComponents` 提取）或表单新建信源（标题/机构/日期/URL/类型/可信度）。
   - 确认后：新建则调 `citationHost.ensureSource` 得 id，已有直接用 id；恢复 `savedRange`（光标若折叠则在光标处插，非折叠则在选中文本末尾插），插入 `<sup ...>[n]</sup>` 并调用 `emitUpdate()` 写回 `content`。
4. 点击跳转与同步：
   - `ArticleEditor` 与 `ArticlePreview` 根容器 `@click` 事件委托：命中 `.rich-text-cite[data-cite-id]` 时 `preventDefault/stopPropagation`，在根元素内找 `[data-source-id="<id>"]`，`scrollAndFlash`（`scrollIntoView` + 1.5s 高亮 class）；在编辑态点击上标也可直接触发跳转（富文本 `mousedown` 冒泡不影响点击 click）。
   - SourceList 的“正文定位”按钮由组件内 emit 或直接 DOM 事件委托统一处理：在根元素找 `sup[data-cite-id="<id>"]` 第一个匹配项 `scrollAndFlash`。
   - 断链与编号重排时机：`ArticleEditor` 在 `handleComponentUpdate`、`handleDeleteComponent`、`ensureSource` 后 `nextTick` 执行 `syncCitationDom`；`handleSave` 前对所有 RichText `content` 执行 `normalizeCitationHtml` 确保落库 HTML 与当前信源顺序一致；`ArticlePreview` `onMounted` 及 `watch(() => article.components, deep)` 后 `nextTick` 同步。

---

## 5. 编辑器与属性面板交互适配

### 5.1 `PropertyPanel.vue`
- 新增 prop `allComponents?: ComponentProps[]`（`ArticleEditor` 传 `:all-components="components"`）。
- 新增 emits：`reorder: [id: string, action: 'up'|'down'|'top'|'bottom']`、`convertLayout: [containerId: string, mode: 'absolute'|'flow']`。
- `基础属性`：
  - 若父容器为 flow 且 `flowPlacement !== 'absolute'`：隐藏 X/Y，显示“流式顺序”按钮组（上移/下移/置顶/置底）与 `flowPlacement`（流内排列 / 局部悬浮）、`flowFullBleed` 开关、`flowSticky` 与 `flowStickyTop`；若 `flowPlacement === 'absolute'` 显示局部 X/Y。
  - 若处于 `AUTO_HEIGHT_COMPONENT_TYPES` 且 `height > 0`：显示提示 + “恢复自适应高度”按钮（提交 `height:0`）。
- `容器属性`：
  - 顶部“布局模式”单选：流式长文（默认）/ 绝对定位海报；切换 emit `convertLayout`。
  - flow 时展示 `flowDirection`（纵向文档流 / 横向分栏行）、`flowGap`、`flowStackOnNarrow`（横向时），并显示两个快捷按钮（或输入操作区）：“在此容器末尾添加章节标题”（emit 新事件 `insertSectionHeading: [containerId]` 或在父组件处理）、“插入横向分栏行容器”（emit `insertFlowRow: [containerId]`）。实现上合并为一个 emit `appendFlowPreset: [containerId: string, preset: 'sectionHeading'|'flowRow']`，由编辑器统一构造。
  - “主题配色”分组/子区块编辑 `theme` 8 令牌与预设。
- 新增 4 个手风琴属性分组：`档案卡属性`、`章节标题属性`、`目录属性`、`信源列表属性`（含 `fields` 与 `items` 的增删改/排序、头像与 icon 复用 `MediaUrlPicker`；颜色用 `el-color-picker`，多值不要按半角逗号拆 DataURL）。

### 5.2 `ArticleEditor.vue`
- 组件库与工厂：`componentLibrary` 基础组件加入 4 项（基础组件 13→17），`componentFactories` 注册 4 工厂；左侧新文章自动生成的页面容器改为 `layoutMode:'flow', height:0`（默认长文流式，海报可切）。
- 删除逻辑 `handleDeleteComponent`：对容器一次性删除自身 + `getContainedComponents`（按 `parentId` 后代）的全部 id（单次 filter），清除悬空选中态，随后 `nextTick` 做引用同步。`ComponentRenderer.handleDelete` 不再逐个循环 emit 造成多次中间态重渲染（改为编辑器一次处理，可保留确认弹窗逻辑由编辑器或子组件先确认一次）。
- 重排 `reorderFlowChild(id, action)`：找到 `parentId` 父容器及同父兄弟 id 列表，计算目标顺序后，把这些兄弟 id 在全局 `components.value` 中的原槽位按新顺序填回（`components.value` 拷贝重排触发响应式），保持其它无关组件索引稳定。
- 拖拽：
  - `dragSession` 增加 `kind: 'absolute' | 'flowReorder'`。当拖拽目标直接父容器为 flow 且 `flowPlacement !== 'absolute'` → `'flowReorder'`：`handleDragMove` 只计算鼠标 Y 在流内兄弟中的插入目标 id/位置并设置 `flowInsertIndicator`（在目标位置渲染一条主题色插入指示线，不修改数据、不触发兄弟反复位移），`handleDragEnd` 一次性按目标下标重排数组并清除指示线。
  - absolute 组件拖拽：`handleDragEnd` 用鼠标坐标 `findContainerAtPoint`（排除被拖组件及其 `parentId` 后代）确定新的 `parentId`（顶层则删除 `parentId`），更新 `zIndex`（新父 zIndex+1，无父为 1）；`x/y` 沿用全局增量结果，视觉不跳。
  - `onDrop` 用鼠标落点 `findContainerAtPoint` 直接确定 `parentId`：若目标为 flow 容器，按鼠标 `clientY` 与各流内兄弟 rect 中线对比计算插入数组槽位，写入 `parentId`、自动高度类 `height=0`、垂直 margin 默认 0；否则写 `parentId` 后按原逻辑定位。
- `convertContainerLayout(containerId, mode)`（用于测试文章一键适配）：
  - 转 `flow`：先在改字段前按 `getDirectContainerChildren` 取直接子项并按当前 `y,x` 排好顺序，设子项 `parentId=container.id`、`flowPlacement='flow'`、自动高度类 `height=0`；容器设 `layoutMode='flow', flowDirection='vertical', flowGap=24, height=0`；递归把嵌套子容器也转为 flow 并明确其直接子项 `parentId`。
  - 转 `absolute`：先从 DOM 读取每个直接子 wrapper（`[data-component-id]`）的 `getBoundingClientRect`，换算相对容器内容盒的全局画布坐标写回 `x/y`，`autoHeight` 写回实测高度，删 `parentId/flowPlacement`（若切回 absolute 想全局坐标：原 x 为全局时直接保持实测全局 `rect.left - canvasRect.left` 口径与编辑器画布一致——统一写回“相对画布左上角的 x/y”，因 `origin` 机制会自动换算为容器内 left）；再设 `container.layoutMode='absolute'`，若 `height<=0` 则设为实测内容高度。
- 给 ComponentRenderer wrapper 统一加 `data-component-id` 与 `data-container-flow` 标记便于 DOM 定位。

---

## 6. 俞浩与 Dreame 预置测试文章适配（无 localStorage 迁移代码）

1. **不改 `storage.ts` 的 seed 兼容逻辑**（不写 `updatedAt` 比对、不写版本号迁移）。验证前在浏览器 DevTools 执行 `localStorage.removeItem('next_event_show_articles'); localStorage.removeItem('next_event_show_builtin_seeded_ids')`（或直接删测试文章）让新预置干净注入。
2. 用一次性 Node 脚本（放临时目录，生成验证后**删除**）处理 `src/data/presetArticles/dreameJdArticle.json`：保持其 absolute 排版不变，给每个直接/间接子组件回填准确的 `parentId`（按当前包围盒父子关系一次性计算），并将 `containerConfig` 同步为根容器副本（修正 width/minWidth 不一致）。
3. 同样用临时脚本把 `yuHaoDreameArticle.json` 升级为 flow v2（所有事实、数字、URL 原样保留）：
   - 根容器：`layoutMode:'flow'`、`flowDirection:'vertical'`、`flowGap:24`、`height:0`、`width:1100`、`minWidth:1100`，`theme` 设为契合原稿的“金墨纸色”令牌（`accent:'#8A6A24'`、`ink:'#1F2937'`、`paper:'#F7F4ED'`、`line:'#E6DFD2'` 等），`containerConfig` 同步为根容器副本。
   - `hero`、`verifyNote` 保留为 richText（`height:0`、`parentId` 根容器）；紧跟其后放 `toc`（`title:'本文目录'`、`showProgress:true`、`width:1020`、`height:0`）。
   - 原 9 个章节富文本替换为 9 个 `sectionHeading`（解析原 HTML 得到序号 `01–09`、英文标签、中文标题、导语，`anchorId:'sec-01'..'sec-09'`，`level:2`）。
   - 第一章下保留左右分栏结构：建一个横向 flow 子容器（`flowDirection:'horizontal'`、`flowGap:24`、`flowStackOnNarrow:true`、透明无边框、padding 0、`height:0`、`parentId` 根容器）：左放 `profileCard`（由 `profileTable` 行数据转换：姓名俞浩 / Yu Hao、身份追觅创始人兼 CEO、字段取原表 9 行主副信息、标签取座右铭或关键词、头像用原表非空 iconUrl 或首字“俞”占位、宽基数 620、`theme:'paper'`、`accentColor:'#8A6A24'`）；右放一个纵向 flow 子容器（宽基数 376、gap 16、透明、padding 0）装原 `quoteCard/openCard/navCard` 三个富文本（全部 `height:0`）。
   - 其他内容组件（timeline、eventStream、comparisonBoard、mindMap、eventOpinionGraph、financeTable 等）按原章节归属作为根容器流内子项；timeline/eventStream/comparisonBoard/financeTable `height` 设 `0`；关系图保留画布高（620/470 等）；两张社媒卡放横向 flow 容器并排（各宽基数 498，`height:0`）。
   - `sourcesLeft`/`sourcesRight` 两个手写富文本替换为**一个 `sourceList` 组件**（解析出全部 12 条标题、机构、日期与真实 URL；`type` 按原文与域名保守归类，`verificationStatus` 默认 `'reported'`，工商类可标 `'reported'` 不擅自升 `confirmed`，用户可自行改）。
   - 正文引用 `<sup>` **只在现有正文 `<a href>` 的 `href` 与 12 条信源 URL 完全一致时**在其后插入对应 `data-cite-id`，不做任何主观事实配对；跑 `normalizeCitationHtml` 同步编号。底部图标聚合/二维码/扫码说明放横向 flow 容器，页脚文本 `height:0` 自然收尾。

---

## 7. 标准接入清单与文档同步

1. `src/types/article.ts`：4 类型、`ComponentProps` 联合、`ContainerProps` flow/theme、`BaseComponentProps` parentId/flow 字段、4 工厂、`createDefaultContainerProps` 默认 flow。
2. `src/utils/layout.ts`：显式 `parentId` 归属、防环、`getContainedComponents` 递归、`findContainerAtPoint`、`collectSectionHeadings`、导出统一 `AUTO_HEIGHT_COMPONENT_TYPES`（含 4 新类型）。
3. `src/utils/citations.ts`（新建）：SourceItem 辅助、`CitationHost` InjectionKey、编号/断链/HTML 同步/DOM 同步/滚动高亮。
4. 新建 4 业务组件：`ProfileCardComponent.vue`、`SectionHeadingComponent.vue`、`TocComponent.vue`、`SourceListComponent.vue`。
5. `ComponentRenderer.vue`：导入与 computed 断言、4 个分支、容器 theme CSS 变量注入、flow 定位与流内 ResizeObserver、RichText 传 `allComponents`、TOC/SourceList 传 `allComponents`、`data-component-id`。
6. `ContainerComponent.vue`：flow 时 `height:auto; overflow:visible`，渲染带 flex/gap/`--flow-inset-x` 的 `.flow-content` 容器层（也可将 `.flow-content` 直接写在 ComponentRenderer 的 slot 包装层——选择在 `ComponentRenderer` 内渲染 `.flow-content` 包裹 `ComponentRenderer` 列表最简单，这样 `ContainerComponent` 只负责外层容器盒子与 overflow 调整）。
7. `RichTextComponent.vue`：浮层工具栏、`bodyRef` 测量、“插入引用”弹窗与 `CitationHost`、阅读态链接主题色变量。
8. `EventStreamComponent.vue`、`RelationGraphCanvas.vue`、`RelationLayoutCanvas.vue`：阅读态主题色 CSS 变量替换（EventStream 加 `accentColor?: string` 并同步 `article.ts` 与 PropertyPanel 可选输入；关系图主题令牌本轮先做 CSS 变量，缩放按钮 `showControls` 开关放批次 2）。
9. `PropertyPanel.vue`、`ArticleEditor.vue`、`ArticlePreview.vue`：按第 5、6 节接入；`ArticlePreview` 导出加 `onclone` 处理（`.export-hide` 隐藏、`position:sticky` 还原 relative、去掉 `overflow` 裁剪）与导出前交互 class。
10. `src/config/componentPreviews.ts` + 4 张预览图：`public/component-previews/profile-card.svg`、`section-heading.svg`、`toc.svg`、`source-list.svg`（连字符命名与现有 23 张一致）。
11. 更新既有文档 `AGENTS.md`（组件数 27、parentId 单一归属口径、flow/theme 契约、目录树与新接口说明）与 `.trae/documents/component-guide.md`（新增 4 组件说明，修正原“23 种”数量）。

---

## 8. 实施顺序（确认后按 Todo 执行）

1. 类型与工具：`article.ts` → `layout.ts`（显式 `parentId`）→ 新建 `citations.ts`。
2. 渲染底座：`ContainerComponent.vue` + `ComponentRenderer.vue`（flow 布局、theme 变量、分发、事件转发）→ `RichTextComponent.vue`（浮层工具栏、body 测高、插入引用）→ 现有组件主题色替换（EventStream / 两个关系图画布）。
3. 4 个新业务组件实现。
4. 编辑器与属性面板：`ArticleEditor.vue`（`CitationHost`、拖拽/落库 `parentId`、flow 重排指示线、互转函数、删除与高度修复、画布 flow 高度、`containerConfig` 同步）+ `PropertyPanel.vue`（4 属性分组、容器 flow/theme、基础流式控件）。
5. 预览页 `ArticlePreview.vue`：真实根容器宽度、`preview-content` 自然高度、hash 首屏定位、引用点击委托与编号同步、导出 `onclone` 清理。
6. 组件库入口、4 张 SVG 预览图、映射表；更新 `AGENTS.md` 与 `component-guide.md`。
7. 临时脚本转换两个预置 JSON 并运行 `normalizeCitationHtml` 等价同步 → **删除临时脚本**。
8. 验证与临时文件清理。

---

## 9. 验证方案

1. **编译构建**：`npx vue-tsc -b --force` 通过（无 `enum`、无未使用导入/变量）；`npm run build` 通过。
2. **环境与预置加载**：清除 localStorage 的 `next_event_show_articles` 与 `next_event_show_builtin_seeded_ids` 后刷新，确认两篇内置预置正常加载：
   - `dreameJdArticle` 保持 absolute 海报布局不变、父子嵌套与层级正确（验证 `parentId` 回填准确）。
   - 俞浩文章为 flow 长文、根容器宽 1100、预览宽度与容器一致（不再出现 1140 vs 1100），档案卡+右侧三卡分栏、双社媒卡、底部三件套保留合理比例。
3. **流式通用能力**：
   - 新建文章默认生成 flow 容器；修改任意富文本正文（多打几行/删几行），后续组件自动推移、无重叠、间距由 `flowGap` 决定，编辑态与预览态对应组件相对位置差 ≤1px，富文本无内部滚动条。
   - 删除中间组件后容器底部高度立即回收；`flowDirection:'horizontal'` 分栏行把宽度拖窄至 <640px 自动堆叠为单列；`flowFullBleed` 块左右贴合容器内边缘。
4. **主题令牌**：在根容器属性面板切换“经典蓝/金墨纸色/墨绿/暗色”预设，EventStream 分类选中 Tab、富文本链接、引用上标编号、新组件强调色同步联动，无默认蓝残留（编辑态蓝色选中框保留属正常）。
5. **档案卡/章节/目录/信源**：
   - 档案卡 6–9 字段在 1020px 与 510px 宽下分别 3/2 列与 1 列正常显示，空头像显示首字占位。
   - 增删或改名 `sectionHeading` 后 TOC 实时更新；点击目录滚动定位并更新 URL hash；新窗口直接开 `/preview/yuhao-dreame-profile-20261223#sec-05` 能自动滚到第 5 节。
   - 富文本插入已有信源引用与新建信源引用：编号连续；点击正文 `sup` 滚动并高亮对应信源；点信源“正文定位”滚回正文引用；属性面板删除某条信源后对应 `sup` 变红 `[!]` 提示、其余编号自动重排；保存后预览编号一致。
6. **转换工具**：在 absolute 与 flow 之间用属性面板互转，子项 `parentId` 正确重挂、无丢失、视觉位置不大幅跳动。
7. 检查仓库与系统临时目录，确认一次性转换脚本与临时文件已删除。
