# 聊天对话组件验收清单（轻量版）

- [ ] `ComponentType.ChatDialog === 'chatDialog'`，类型、默认工厂与 `CHAT_DIALOG_PRESETS` 定义在 `article.ts`，无 `enum` 语法
- [ ] 默认拖入「聊天对话」立即显示微信风格左右气泡小剧场（头像、昵称、尾巴、贴纸、语音转文字、分享卡、引用、红包、撤回/拒收系统提示、顶底栏）
- [ ] 支持设置双方头像（空/裂图回首字色块）、头像圆角度（0–100%，50 正圆）、昵称与昵称显示范围
- [ ] 支持设置双方气泡背景色与文字颜色、气泡圆角与小尾巴、字体/字号、聊天框背景色 `chatBackgroundColor` 与整个组件背景图 `backgroundImage`
- [ ] `senderWidthPercent` / `receiverWidthPercent`（20–90%）控制双方气泡列最大宽度占比，短消息紧凑、长消息按百分比换行不横向溢出
- [ ] 8 种 `kind`（`text/image/sticker/voice/card/redPacket/time/system`）静态视觉正常，文本纯插值无 `v-html`
- [ ] 纯静态无交互：代码中无音频播放、无 `window.open` 跳转逻辑，底部输入栏为纯装饰且正常参与导出
- [ ] 单条 `nickname`/`avatar` 覆盖可实现左侧多人群演，`replyTo` 非空显示引用条，`footerNote` 可显示/隐藏
- [ ] 4 套预设一键换肤只改皮肤字段，不覆盖 `messages` 和角色昵称头像
- [ ] 属性面板只有 1 个「聊天对话属性」分组，消息增删改、上移/下移、确认清空/恢复示例可用且可撤销重做
- [ ] `AUTO_HEIGHT_COMPONENT_TYPES`、3 个 `Record<ComponentType, ...>` 工厂/预览图映射、`ComponentRenderer` 分发均已补齐（不加入富文本嵌入白名单）
- [ ] 导入含 `chatDialog` 的 JSON 不报未知类型、损坏 `messages` 不白屏，导出再导入 0 错误；纸高估算幂等
- [ ] AI 任务包提示词基础与内容组件为 27 种且含 `chatDialog` 说明，Schema 含 `chatDialog` 与 `messages`
- [ ] `npx vue-tsc -b --force` 与 `npm run build` 通过
- [ ] 浏览器实测编辑器/预览一致，导出 PNG 长图气泡尾巴与背景完整、无破图与工具栏残留
- [ ] `AGENTS.md`、`readme.md`、`component-guide.md` 组件计数更新为 47（基础与内容 27），富文本白名单仍为 10 种不变
