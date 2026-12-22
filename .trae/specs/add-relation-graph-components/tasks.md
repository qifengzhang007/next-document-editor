# 任务清单

- [ ] Task 1: 安装并验证 `@relation-graph/vue@3.1.2` 依赖
  - [ ] 执行 `npm install --save @relation-graph/vue@3.1.2`，确认 `package.json` / `package-lock.json` 更新
  - [ ] 查阅实际导出 API（Provider / Graph 组件、Hooks、插槽、节点 / 线形 / 连接点 / 布局常量）与 TypeScript 类型定义
  - [ ] 用最小临时渲染验证库可在当前 Vue 3 + Vite 8 + TS 工程中正常渲染，验证后删除临时文件
  - [ ] 运行 `npx vue-tsc -b --force` 确认依赖接入无类型错误

- [ ] Task 2: 扩展关系图数据类型与默认示例数据
  - [ ] `src/types/article.ts`：`ComponentType` 新增 `personRelationGraph`（人物关系图）、`personMultiRelation`（人物多重关系）、`orgRelationGraph`（企业组织关系）、`horizontalHierarchy`（水平层次关系）、`treeRelation`（树形关系）
  - [ ] 定义共享类型：`RelationGraphNode`（id/text/color/borderColor/icon/description/level/groupId/data）、`RelationGraphLine`（id/from/to/text/color/fontColor/data）、`RelationGraphGroup`（id/title/rootNodeId/color）及共享样式配置字段
  - [ ] 定义 5 个组件属性接口（均继承 `BaseComponentProps`），覆盖各自布局与样式配置项
  - [ ] 实现 5 个 `createDefaultXxxProps(id)` 工厂，内置与参考示例对应的示例节点 / 连线 / 分组数据（离线可用，头像为空时使用首字占位）
  - [ ] 将 5 个接口加入 `ComponentProps` 联合类型

- [ ] Task 3: 实现通用关系图运行时与工具函数
  - [ ] `src/utils/relationGraph.ts`：提供嵌套树 → `{ nodes, lines }` 拍平、示例数据构建、节点 / 连线数据校验与默认值补齐等纯函数
  - [ ] `src/components/relations/RelationGraphCanvas.vue`：封装 relation-graph 实例创建、`setJsonData` 加载、`moveToCenter` / `zoomToFit`、空状态占位、卸载清理
  - [ ] 支持样式类配置热更新（`updateOptions` / `getLines()` + `updateLine()`），数据或布局变化时重新加载
  - [ ] 使用 `ResizeObserver` 响应容器尺寸变化并刷新布局 / 适配
  - [ ] 编辑器（非 readonly）下通过 `relation-no-drag` 区域避免触发外层画布组件拖拽，预览（readonly）下保留图内缩放 / 平移 / 展开收起交互
  - [ ] 支持节点插槽与视图插槽（用于头像节点、卡片节点、文件夹节点、缩略图）

- [ ] Task 4: 实现「人物关系图」组件
  - [ ] 在 `src/components/relations/` 下新建业务组件，复用通用运行时与头像节点插槽，力导向布局，存在重复连线
  - [ ] 实现连线形状（直线 / 曲线）与曲线连接点（boundary / ltrb / lr / tb）切换，直线模式强制边界连接点
  - [ ] 实现标签位置切换（节点旁独立标签 / 沿路径标签）与重复连线间距配置
  - [ ] 保证修改样式不重置节点位置，修改数据 / 布局时重新布局并适配

- [ ] Task 5: 实现「人物多重关系」组件
  - [ ] 在 `src/components/relations/` 下新建业务组件，树形布局（水平 / 垂直节点间距默认 200），边界连接点 + 多线间距（默认 50）
  - [ ] 内置 3+ 人物节点与同一对人物的多条不同关系连线示例
  - [ ] 实现重复连线间距、直线 / 曲线、标签是否沿路径的实时更新

- [ ] Task 6: 实现「企业组织关系」组件
  - [ ] 在 `src/components/relations/` 下新建业务组件，自上而下树形布局，曲线（tb 连接点）连线，卡片式节点（层级配色头部、正文、底部展开控制点）
  - [ ] 内置多层级组织示例数据，按 `node.level` 应用层级颜色与层级标题
  - [ ] 实现展开层级控制（1-4 层）并按层级更新节点展开状态、重新布局
  - [ ] 实现缩略图（MiniView）开关与树节点间距、卡片宽度、连线样式等配置

- [ ] Task 7: 实现「水平层次关系」组件
  - [ ] 在 `src/components/relations/` 下新建业务组件，folder 布局（from left），正交圆角连线，父节点文件夹图标 + 浅灰圆角背景，叶子节点保留图标占位
  - [ ] 内置嵌套树示例（拍平为 nodes / lines），连线标准化为源节点底部引出、目标节点左侧进入
  - [ ] 实现「连线起始偏移」通过 `getLines()` + `updateLine()` 实时更新
  - [ ] 实现节点宽高、水平 / 垂直间距、连线颜色 / 粗细 / 圆角、文件夹图标开关配置，展开 / 收起后自动重排

- [ ] Task 8: 实现「树形关系」组件
  - [ ] 在 `src/components/relations/` 下新建业务组件，共享根节点置顶，一级子树按分组横向排列，组内使用 folder 布局
  - [ ] 添加根节点到各分组根节点的展示用正交连接线，并按所有分组合并边界重新居中
  - [ ] 实现分组间距、组内间距、节点尺寸、连线样式配置
  - [ ] 实现分支展开 / 收起后分组重排与根节点展示连线同步更新

- [ ] Task 9: 接入渲染分发、左侧组件库与预览图资源
  - [ ] `src/components/ComponentRenderer.vue`：从 `./relations/` 导入 5 个新组件并新增模板分发分支（不触碰旧 `PersonRelationComponent` 分支）
  - [ ] `src/views/ArticleEditor.vue`：`componentCategories` 新增「关系图组件」分类；该分类下渲染 5 个可拖拽组件卡片；`componentFactories` 注册 5 个默认工厂；保留「基础组件」中的旧「关系图」
  - [ ] `src/config/componentPreviews.ts`：补齐 5 个新类型的预览图映射
  - [ ] `public/component-previews/`：新增 5 个关系图组件预览 SVG

- [ ] Task 10: 实现关系图属性面板
  - [ ] `src/components/PropertyPanel.vue`：导入 5 个新类型与默认工厂，新增类型断言计算属性
  - [ ] 为 5 个新类型增加通用「关系图属性」分组：节点列表（新增 / 删除 / 文本 / 颜色 / 头像 / 层级 / 分组）、连线列表（新增 / 删除 / 起点 / 终点 / 标签 / 颜色）、「恢复示例数据」按钮
  - [ ] 按组件类型条件渲染特有样式与布局配置项（连线形状 / 连接点 / 标签位置 / 多线间距 / 展开层级 / 缩略图 / 连线起始偏移 / 分组间距 / 节点尺寸 / 层级配色等）
  - [ ] 所有修改通过既有 `commit()` 回写机制实时同步到画布

- [ ] Task 11: 预览导出与兼容性适配
  - [ ] 验证 `ArticlePreview.vue` 中 5 个关系图组件的只读渲染效果与编排器一致
  - [ ] 验证 `html2canvas` 导出长图包含关系图图形；若 SVG / 插槽渲染导致导出空白，补充导出前静态化或库自带截图能力的适配方案
  - [ ] 验证包含旧 `PersonRelation` 组件的历史文章可正常打开、编辑、预览，富文本嵌入白名单不受影响

- [ ] Task 12: 类型检查与端到端验证
  - [ ] 执行 `npx vue-tsc -b --force` 并修复全部类型错误
  - [ ] 启动 `npm run dev`，在浏览器逐一验证：切换「关系图组件」分类、5 个组件拖入画布显示示例效果、属性面板编辑实时生效、恢复示例数据、调整组件尺寸自适应
  - [ ] 验证保存 → 重新打开编辑页 → 预览页 → 导出长图完整流程
  - [ ] 清理本次产生的全部临时文件 / 临时目录

# 任务依赖
- Task 2 依赖 Task 1
- Task 3 依赖 Task 2
- Task 4、Task 5、Task 6、Task 7、Task 8 均依赖 Task 3，可并行开发
- Task 9 依赖 Task 2（模板分发与组件接入需在 Task 4-8 完成后做最终联调）
- Task 10 依赖 Task 2、Task 3
- Task 11 依赖 Task 9
- Task 12 依赖所有前置任务完成
