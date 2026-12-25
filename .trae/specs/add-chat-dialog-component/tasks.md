# Tasks（轻量版）

> 共同约束：纯静态展示组件（无音频播放、无链接跳转、无发送交互）；禁 `enum`；注意 `noUnusedLocals`/`noUnusedParameters`；属性均为纯 JSON 数据。字段与默认值以同目录 `spec.md` 为准。

- [ ] Task 1: 类型定义、默认数据与基础注册接线
  - [ ] `src/types/article.ts`：新增 `ComponentType.ChatDialog = 'chatDialog'`、`ChatRole`、`ChatMessageKind`（8 种）、`ChatMessage`、`ChatDialogProps`，加入 `ComponentProps` 联合；导出 `CHAT_DIALOG_PRESETS`（4 套皮肤预设）与 `createDefaultChatDialogProps(id)`（外壳参数与默认字段按 spec，内置约 10 条吃瓜小剧场示例 `messages`）
  - [ ] `src/utils/articlePages.ts` 的 `componentDefaultFactories`、`src/utils/layout.ts` 的 `AUTO_HEIGHT_COMPONENT_TYPES` 补上 `ChatDialog`
  - [ ] `src/views/ArticleEditor.vue`：`componentLibrary` 在 `SocialPostCard` 后加「聊天对话」（图标 `ChatDotRound`），`componentFactories` 补工厂
  - [ ] `src/config/componentPreviews.ts` 补映射并新建 `public/component-previews/chat-dialog.svg`（120×72 左右气泡简图）

- [ ] Task 2: 实现纯展示组件 `ChatDialogComponent.vue` 并接入分发与高度估算（依赖 Task 1，可与 Task 3 并行）
  - 专属文件（并行期间不要改其他文件）：`src/components/bases/ChatDialogComponent.vue`（新建）、`src/components/bases/ComponentRenderer.vue`、`src/utils/paperPagination.ts`。
  - [ ] 新建 `ChatDialogComponent.vue`：实现顶栏/底栏装饰、背景色与背景图层、左右头像（失败回首字色块）与昵称、双方气泡色/字色/圆角/小尾巴与宽度百分比（`fit-content` + `max-width`）、8 种 `kind` 静态渲染（`imageUrl` 复用图片/贴纸/缩略图，`voice` 显示秒数与转文字块，`card` 分享卡，`redPacket` 红包，`replyTo` 引用条）；全部用真实 DOM/内联 SVG（不用伪元素做尾巴），文本禁 `v-html`，不绑定任何播放/跳转点击逻辑；`ResizeObserver` 差值去重发 `autoHeight`
  - [ ] `src/components/bases/ComponentRenderer.vue`：加 `chatDialogProps` 与分发分支（转发 `@autoHeight`）
  - [ ] `src/utils/paperPagination.ts`：加简短 `case ComponentType.ChatDialog` 高度估算（不读 `comp.height`，返回有限正数）

- [ ] Task 3: 属性面板与导入、AI 任务包接入（依赖 Task 1，可与 Task 2 并行）
  - 专属文件（并行期间不要改其他文件）：`src/components/bases/PropertyPanel.vue`、`src/utils/articleValidation.ts`、`src/utils/aiTaskPackage.ts`。
  - [ ] `PropertyPanel.vue`：只加 1 个 `name="chatDialog"` 的「聊天对话属性」折叠分组（预设与背景字体 / 角色与头像 / 气泡与宽度 / 窗口装饰 / 消息列表 5 个小标题分区），消息支持按 8 种类型添加、编辑对应字段、上移/下移、删除、确认后清空/恢复示例，全部走 `commit`
  - [ ] `articleValidation.ts`：`hydrateComponentDefaults` 与 `normalizeComponentTree` 中对 `ChatDialog` 简单保证 `messages` 为对象数组且每项有非空 `id`（其余字段渲染层兜底）
  - [ ] `aiTaskPackage.ts`：基础与内容组件改 27 种并加第 27 条 `chatDialog` 简短选型说明（含娱乐虚构标注提醒）与第八节简短字段示例；Schema 补 `messages` 说明

- [ ] Task 4: 类型检查、构建、浏览器快速验证与文档计数同步（依赖 Task 2、3）
  - [ ] 跑通 `npx vue-tsc -b --force` 与 `npm run build`
  - [ ] 启动 dev 服务用浏览器快速验证：左侧拖入「聊天对话」看默认示例；改头像圆角/昵称/气泡色/字体字号/宽度百分比/背景图与切换预设；增删改消息；预览页效果一致并导出 PNG 确认气泡尾巴/背景完整无裂图；含 `chatDialog` 的 JSON 导入与导出再导入正常
  - [ ] `AGENTS.md`、`readme.md`、`.trae/documents/component-guide.md` 组件总数 46→47、基础与内容组件 26→27 同步，`component-guide.md` 补第 27 节简短条目

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 1]
- [Task 4] depends on [Task 2]
- [Task 4] depends on [Task 3]
- 执行顺序：Task 1 先做；Task 2、Task 3 文件互斥可并行；最后 Task 4 收尾。
