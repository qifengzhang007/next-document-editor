# 聊天对话组件 Spec（轻量版）

## Why
为文档创作系统新增「聊天对话」组件，用于在文章/海报中以微信式对话截图的形式展示内容（娱乐圈吃瓜、角色互动小剧场、粉丝群聊段子、虚构台词演绎等）。

**定位明确**：纯静态视觉展示组件，不是网页聊天功能——不做消息发送、不做音频播放、不做链接跳转、不做动画；所有内容只为在编辑器、预览页和长图导出中一致好看地呈现。

## What Changes
- 新增 `ComponentType.ChatDialog = 'chatDialog'`，显示名「聊天对话」，放入左侧「基础组件」库（排在「社媒帖子卡片」后），组件总数 46 → 47（基础与内容组件 26 → 27）。
- 新建纯展示组件 `src/components/bases/ChatDialogComponent.vue`，默认 `height: 0` 随内容自适应。
- 右侧属性面板新增 1 个「聊天对话属性」折叠分组（对齐 `SocialPostCard`、`ProfileCard` 等现有单分组惯例）。
- 完成既有组件标准接线：`ComponentRenderer` 分发、`AUTO_HEIGHT_COMPONENT_TYPES`、页面组件工厂映射、`ArticleEditor` 组件库与工厂、组件库预览 SVG、`articleValidation` 简单数组兜底、`paperPagination` 简单高度估算、`aiTaskPackage` 提示词与 Schema 计数/说明、项目文档组件计数。
- **不做**富文本嵌入（不改 `richText.ts` 与 `RichTextComponent.vue`）、不新建独立工具 ts 文件、不加第三方依赖、不改 `schemaVersion: 2`。

## 数据契约（`src/types/article.ts`）

遵循 `erasableSyntaxOnly`（用常量对象/联合类型，**禁止 `enum`**），字段全部纯 JSON 可序列化。

### `ChatMessage`（8 种条目类型）
```ts
export type ChatRole = 'sender' | 'receiver'; // sender 右侧发送者 / receiver 左侧接收者
export type ChatMessageKind =
  | 'text' | 'image' | 'sticker' | 'voice'
  | 'card' | 'redPacket' | 'time' | 'system';
```

| 字段 | 类型 | 默认 | 说明（全部静态展示） |
| --- | --- | --- | --- |
| `id` | `string` | `msg_${uuidv4()}` | 列表 key，组件内唯一即可，不参与全篇组件 ID 查重 |
| `role` | `ChatRole` | `'receiver'` | 左右方位与默认配色（`time`/`system` 忽略） |
| `kind` | `ChatMessageKind` | `'text'` | 上述 8 种类型 |
| `content` | `string` | `''` | 统一主文本：文字正文（`\n` 换行）/ 图片图注(可空) / 贴纸下方配字(可空) / **语音转文字文本**(可空) / 分享卡标题 / 红包祝福语(默认“恭喜发财，大吉大利”) / 时间文字 / 系统提示文字 |
| `imageUrl?` | `string` | `''` | `image` 图片 / `sticker` 自定义贴纸图 / `card` 右侧缩略图（已在导入 `URL_FIELD_NAMES` 中，自动清洗危险链接） |
| `duration?` | `number` | `3` | 仅 `voice`：语音秒数（1–60），决定语音条宽度与显示 `8"` |
| `emoji?` | `string` | `'🍉'` | 仅 `sticker`：`imageUrl` 为空时显示的大号表情 |
| `tag?` | `string` | `'分享'` | 仅 `card`：底部来源标签（如“微博热搜”“哔哩哔哩”） |
| `amount?` | `string` | `''` | 仅 `redPacket`：金额文本（如 `18.88`），留空主行直接显示祝福语 |
| `nickname?` | `string` | `''` | 本条昵称覆盖（用于左侧多人群演），留空用角色昵称 |
| `avatar?` | `string` | `''` | 本条头像覆盖，留空用角色头像 |
| `replyTo?` | `string` | `''` | 引用回复摘要，非空在气泡内顶部显示灰底引用小条 |

### `ChatDialogProps extends BaseComponentProps`
外壳默认：`width: 420`、`height: 0`、`autoHeight: 0`、`padding` 四向 0、`borderWidth: 1`、`borderColor: '#e5e7eb'`、`boxBorderRadius: 12`、`backgroundColor: 'transparent'`、`content: ''`。

| 字段 | 类型 / 默认值 | 说明 |
| --- | --- | --- |
| `senderName` / `receiverName` | `'我'` / `'吃瓜搭子'` | 双方昵称 |
| `senderAvatar` / `receiverAvatar` | `''` / `''` | 双方头像 URL/DataURL（空或加载失败回退昵称首字色块头像） |
| `avatarSize` | `38`（24–64） | 头像边长 px |
| `avatarRadius` | `20`（0–100 %） | **头像圆角度百分比**（0 直角、50 正圆，CSS 直接用 `${avatarRadius}%`） |
| `nicknameDisplay` | `'receiver'`（`'receiver'\|'all'\|'none'`） | 昵称显示：仅接收者（默认）/ 双方 / 隐藏 |
| `senderBubbleBg` / `receiverBubbleBg` | `'#95ec69'` / `'#ffffff'` | **双方气泡背景色** |
| `senderTextColor` / `receiverTextColor` | `'#111111'` / `'#111111'` | **双方聊天气泡文字颜色** |
| `senderWidthPercent` / `receiverWidthPercent` | `65` / `65`（20–90 %） | **发送者、接收者气泡列最大宽度占聊天区宽度的百分比**（不含头像列） |
| `bubbleRadius` | `8`（0–24 px） | 气泡圆角 |
| `showBubbleTail` | `true` | 气泡小尾巴开关 |
| `fontFamily` | `'Microsoft YaHei, sans-serif'` | 聊天内容字体 |
| `fontSize` | `15`（10–32 px） | 聊天内容字号 |
| `chatBackgroundColor` | `'#ededed'` | **聊天框背景色**（铺在外壳/底层） |
| `backgroundImage` | `''` | **整个组件背景图** URL/DataURL（固定 `cover center no-repeat` 铺在聊天区底层） |
| `showHeader` / `chatTitle` | `true` / `'吃瓜小分队 (99+)'` | 顶部聊天标题栏开关与标题（左 `<`、中间标题、右 `···`） |
| `showInputBar` | `true` | 底部仿真输入栏装饰开关（纯静态图标+横条，不可输入，正常参与导出） |
| `footerNote` | `'* 内容纯属虚构演绎，仅供娱乐'` | 底部小字备注，留空不显示 |
| `messages` | 内置 10 条吃瓜小剧场示例 | 消息列表，顺序即从上到下顺序 |
| `autoHeight?` | `0` | `height=0` 实测高度 |

另在 `article.ts` 导出轻量常量 `CHAT_DIALOG_PRESETS`（4 套皮肤预设，仅含皮肤字段，应用时保留 `messages`、昵称头像和宽度占比）：
1. 微信经典（默认色值）
2. iMessage 蓝白：底 `#ffffff`、右 `#0a84ff` 白字、左 `#e9e9eb` 深字、圆角 18、无尾巴
3. 暗夜模式：底 `#15161e`、右 `#2b5cff` 白字、左 `#262936` 浅字 `#e6e8f0`、圆角 10、无尾巴
4. 元气粉甜：底 `#fff0f5`、右 `#ff85b3` 白字、左 `#ffffff` 深字 `#5c3746`、圆角 16、有尾巴

默认工厂 `createDefaultChatDialogProps(id)` 内置约 10 条连贯吃瓜小剧场示例：`time` → 左爆料文字 → 🍉贴纸配字 → 右追问 → 左 `card` 热搜卡 → 左 `voice` 带转文字 → 右 `replyTo` 引用回复 → 右 `redPacket` 红包 → `system`「撤回了一条消息」→ `system`「消息已发出，但被对方拒收了」。

## ADDED Requirements

### Requirement: 微信式对话视觉渲染（纯展示）
`ChatDialogComponent.vue`（props `{ component: ChatDialogProps; readonly?: boolean }`，emit `autoHeight`）SHALL：
- **布局与背景**：根节点宽 100%，背景色 `chatBackgroundColor`（在内部根节点绘制，背景图层在其上、消息层 `z-index` 最高）；有 `backgroundImage` 时铺背景图层 `cover center no-repeat`。圆角贴合外壳 `boxBorderRadius`（`overflow: hidden` 防溢出）。
- **左右对齐与宽度百分比**：`receiver` 头像左气泡右（左对齐），`sender` 头像右气泡左（右对齐，可用 `row-reverse`），头像与气泡间距 10px；气泡列 `width: fit-content; max-width: ${对应方WidthPercent}%`（数值钳制 20–90），短消息紧凑包裹、长文字到百分比换行（`white-space: pre-line; overflow-wrap: anywhere`）。`card` 与 `redPacket` 内卡片宽 `220px` 且 `max-width: 100%`。
- **头像与昵称**：头像方形盒 `avatarSize` + `border-radius: ${avatarRadius}%`；`avatar` 为空或 `@error` 时显示首字色块占位（左粉底 `#f27ea4`、右蓝底 `#5b8def` 白字，用组件内 Set 记录失败 URL 避免裂图）；昵称按 `nicknameDisplay` 显示在气泡上方（灰色小字，取本条 `nickname` 覆盖或角色昵称）。
- **气泡外观**：字号 `fontSize`、字体 `fontFamily`、文字色取双方 `TextColor`、背景取双方 `BubbleBg`，圆角 `bubbleRadius`，内边距 `8px 12px`；`showBubbleTail` 为真时显示 CSS 三角小尾巴（指向头像侧，颜色同当前气泡背景）。**尾巴、声波、播放三角、返回箭头、`···` 等关键造型用真实 DOM 元素/内联 SVG，不用伪元素**，确保 html2canvas 导出完整。
- **各类型静态表现**：
  - `text`：`{{ content }}` 纯文本插值（**禁 `v-html`**）。
  - `image`：图片最大宽 200px 原比例显示，无图/破图显示浅灰占位块；`content` 非空显示下方小图注。
  - `sticker`：无气泡底色无尾巴——`imageUrl` 有图显示最大 120px 贴纸图，否则显示 `emoji`（约 60px）；`content` 非空在下方显示小配字。
  - `voice`：气泡内声波小图标（SVG）+ `formatDuration` 秒数 `N"`，宽度随 `duration` 增长（如 `80 + duration * 3` px，`max-width: 100%`）；`content` 非空在语音条下方显示浅灰圆角“转文字”文本块。**纯静态，不绑定任何音频播放**。
  - `card`：分享卡（标题 `content` 最多 2 行 + 右侧 56px 缩略图/占位块 + 底部分隔线与 `tag` 来源小字）。**纯静态，不可点击跳转**。
  - `redPacket`：橙色喜庆卡（如 `#f59a23` 白字），左侧圆形 `¥` 徽标，右侧金额 `¥{amount}`（有 `amount` 时）或祝福语 `content`（默认「恭喜发财，大吉大利」），底部窄条写「红包」。
  - `time`：整行居中小胶囊显示 `content`（浅灰底灰字/白字）。
  - `system`：整行居中灰字（12px）显示 `content`（撤回/拒收/入群提示等）。
- **窗口装饰与自适应**：`showHeader` 时顶栏高 44px（半透明浅灰底 `rgba(127,127,127,0.08)`，文字图标色用 `receiverTextColor` 自然适配深浅预设）；`showInputBar` 时底部渲染静态输入条装饰（背景透明/浅灰、输入框条用 `receiverBubbleBg`、图标用 `receiverTextColor`）；消息区 padding `16px 12px`、行间 flex `gap: 14px`；`height > 0` 时内部超高滚动、`height === 0` 自然撑高并用 `ResizeObserver` 差值去重 `emit('autoHeight', height)`。`messages` 为空时编辑器显示带 `.export-hide` 的提示文案，预览只显示干净背景。

#### Scenario: 定制外观实时生效
- **WHEN** 用户修改头像/头像圆角/昵称/气泡背景色/文字色/字体/字号/背景色/背景图/双方宽度百分比
- **THEN** 画布实时更新且与预览页一致，窄列长文本不溢出

#### Scenario: 静态展示无网页交互副作用
- **WHEN** 在编辑器或预览页点击语音条、分享卡片或底部输入栏
- **THEN** 不播放音频、不弹新窗口、不出现输入光标，编辑态仅正常选中/拖拽组件

### Requirement: 轻量属性面板（单分组）
`PropertyPanel.vue` 新增 **1 个** `<el-collapse-item title="聊天对话属性" name="chatDialog">`（内部用已有 `.table-sub-title` 小标题分区），所有修改走现有 `commit`：
1. **预设与背景字体**：4 个预设按钮（合并 `skin` 字段，不改消息和头像昵称）、`chatBackgroundColor`、`backgroundImage`（`MediaUrlPicker`）、`fontFamily`（可输入下拉）、`fontSize`。
2. **角色与头像**：`senderName`/`receiverName`、`senderAvatar`/`receiverAvatar`（`MediaUrlPicker`）、`avatarSize`、`avatarRadius`（滑块 0–100%）、`nicknameDisplay`（三选一 radio）。
3. **气泡与宽度**：`senderBubbleBg`/`receiverBubbleBg`、`senderTextColor`/`receiverTextColor`（取色器）、`senderWidthPercent`/`receiverWidthPercent`（20–90）、`bubbleRadius`、`showBubbleTail`。
4. **窗口装饰**：`showHeader`、`chatTitle`、`showInputBar`、`footerNote`。
5. **消息列表**：类型下拉（8 种中文标签）+「添加」按钮（生成带 `msg_${uuidv4()}` 与类型默认值的新消息追加）；「清空」「恢复示例」两个文字小按钮（`ElMessageBox.confirm` 确认后执行，`ElMessageBox` 合并进现有 `element-plus` import）；每条用 `.list-item` 卡片展示：头部序号+类型标签+「上移/下移/删除」按钮，正文只显示相关字段：
   - `kind`（下拉切换）、`content`（`time`/`system` 标签改为「文字」，textarea）；
   - 非 `time/system` 显示 `role`（右发送者/左接收者 radio）；
   - `image`/`card` 显示 `imageUrl`（`MediaUrlPicker`）；`sticker` 显示 `imageUrl`（可选贴纸图）+ `emoji` 输入；`voice` 显示 `duration`（1–60 数字输入）；`card` 显示 `tag`；`redPacket` 显示 `amount`；
   - 折叠或普通小项放 3 个常用可空覆盖：`nickname`、`avatar`（`MediaUrlPicker`）、`replyTo`（输入框）。

#### Scenario: 编辑与增删消息
- **WHEN** 用户添加不同类型消息、修改内容、切换左右角色、上移/下移/删除消息
- **THEN** 实时更新且全部支持撤销/重做，保存重开数据不丢

### Requirement: 标准组件接线（不含富文本嵌入）
- `ComponentRenderer.vue`：导入分发，传 `:component`、`:readonly` 与 `@autoHeight="handleInnerAutoHeight"`。
- `src/utils/layout.ts`：`AUTO_HEIGHT_COMPONENT_TYPES` 加 `ComponentType.ChatDialog`。
- `src/utils/articlePages.ts` 的 `componentDefaultFactories`、`src/views/ArticleEditor.vue` 的 `componentFactories` 均补 `[ComponentType.ChatDialog]: createDefaultChatDialogProps`；`componentLibrary` 在 `SocialPostCard` 后加 `{ type: ComponentType.ChatDialog, label: '聊天对话', icon: ChatDotRound }`（从 `@element-plus/icons-vue` 现有 import 合并补 `ChatDotRound`）。
- `src/config/componentPreviews.ts` 补映射 `/component-previews/chat-dialog.svg`，新建同名 SVG 预览图（`viewBox="0 0 120 72"` 左右双色气泡简笔画）。
- `src/utils/articleValidation.ts`：在 `hydrateComponentDefaults` 与 `normalizeComponentTree` 中对 `ChatDialog` 各加 3–4 行简单兜底：确保 `messages` 为数组（非数组回退默认或 `[]`）、每项为普通对象且有非空 `id`（缺失补 `` `msg_${uuidv4()}` ``），不新增 `URL_FIELD_NAMES`（`imageUrl`/`avatar`/`backgroundImage` 已自动清洗）。
- `src/utils/paperPagination.ts`：`computeComponentInnerHeight` 加简短 `case ComponentType.ChatDialog`（约 8 行，不读 `comp.height`）：顶/底栏与内边距基础高 + 每条消息 `28`（time/system）或 `文字估算高 + 36`，加相邻 `14px` 间距，返回 `Math.max(48, contentH + padV)` 保证幂等。
- `src/utils/aiTaskPackage.ts`：
  - `'A. 通用与内容组件（26 种）：'` 改为 `27 种`，在第 26 条后补一条简短的 `27. chatDialog` 选型说明（用于娱乐对话演绎展示，内容写 `messages`，`height:0`、顶层 `content` 留空 `""`；虚构演绎建议保留 `footerNote` 标注，不要冒充真实名人私聊造谣）；第八节补一条简短 `8. chatDialog` JSON 字段示例（核心字段 + 3 条 `messages` 示例即可）。
  - `componentSchema.properties` 补 `messages: { type: 'array', description: 'chatDialog 的消息数组...' }`（`type.enum` 自动包含 `chatDialog`）。

#### Scenario: 导入导出闭环与构建通过
- **WHEN** 导入包含 `chatDialog` 的 v2 JSON（省略部分可选字段或 `messages` 有残缺），保存后导出 JSON 再导入
- **THEN** 无「未知组件类型」阻断错误、能正常渲染，`npx vue-tsc -b --force` 与 `npm run build` 通过，再导入 0 错误

## MODIFIED Requirements

### Requirement: 文档组件计数同步
`AGENTS.md`、`readme.md`、`.trae/documents/component-guide.md` 中组件总数 `46 → 47`、基础与内容组件 `26 → 27` 同步更新（`EMBEDDABLE_RICH_TEXT_TYPES` 仍为 10 种不变），并在 `component-guide.md` 第一节补一节简短的「27、聊天对话组件（ChatDialog）」条目（功能一句话 + 类型/组件/面板代码位置）。

#### Scenario: 文档与代码一致
- **WHEN** 完成开发
- **THEN** 文档组件计数与 `Object.values(ComponentType).length`（47）一致

## 明确不做（Non-goals）
- 不做音频播放、链接/视频跳转、图片灯箱、消息发送输入、已读/未读交互逻辑、动画。
- 不做富文本嵌入（不进 `EMBEDDABLE_RICH_TEXT_TYPES`）、不进对照板 `cell.embeds`。
- 不做剧本批量文本解析工具、不新建 `utils/chatDialog.ts`、不加单条气泡色/状态角标等细碎字段。
