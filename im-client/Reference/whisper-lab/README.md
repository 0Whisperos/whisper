# Whisper 交互设计实验室

**双击 [Whisper.html](Whisper.html) 即可体验。** 这个文件包含三套界面、插画、字体、照片和预览，单独复制到另一台电脑也能运行。建议使用桌面浏览器，先按 1120 × 720 比较，再放大窗口。

总览右上角切换浅色、深色或跟随系统。「登录与游戏」和「聊天」切换三张预览。点击预览进入相应界面，也可以直接点击每版下方的进入链接。应用里的四格图标可回到总览。窄窗下先点左上角返回按钮展开会话列表。

三个独立入口 [潮汐](tide.html)、[页间](folio.html)、[接力](relay.html) 都从登录页开始。它们使用本目录的 [index.html](index.html) 和离线资源，移动时请保留相对目录。只需要一个可带走的文件时请选择 Whisper.html。

## 第二轮 · 潮汐

[像素海港](Whisper.html#tide/login) · [消息](Whisper.html#tide/chat) · [好友资料](Whisper.html#tide/contacts) · [好友申请](Whisper.html#tide/requests)

直接体验微冷石墨灰外观，打开 [深色聊天](Whisper.html?theme=dark#tide/chat) 或 [深色登录](Whisper.html?theme=dark#tide/login)。在聊天左侧点太阳图标可以切回浅色。聊天区、功能栏和列表用不同明度的灰色区分，己方气泡和选中项使用灰蓝，青色用于品牌、主要操作、未读与已读提示。

潮汐沿用正式客户端的圆角方形头像。私聊和群聊中，自己的头像在气泡右侧，其他人的在左侧。同一人连续发言时只在第一条显示头像，后续气泡保持对齐。

海港占常规桌面窗口高度的约 68%。太阳沿海面落下，窗灯与灯塔依次亮起。等 8 秒就会开始第一次变化，过渡约 5.2 秒，恐龙不必起跑。场景初始时段跟随外观，之后独立变化。栈道下的沙色或海雾蓝逐渐融入表单，避免输入时整页忽明忽暗。右上角可暂停昼夜变化。启用系统「减少动态效果」时可手动切换白天与夜晚。

| 页面 | 浅色 | 深色 |
| --- | --- | --- |
| 海港与登录 | [白天](previews/tide-login-light.jpg) · [日落](previews/tide-sunset-light.jpg) · [夜晚](previews/tide-night-light.jpg) | [夜晚](previews/tide-login-dark.jpg) · [日出](previews/tide-sunrise-dark.jpg) · [白天](previews/tide-day-dark.jpg) |
| 消息 | [浅色](previews/tide-chat-light.jpg) | [深色](previews/tide-chat-dark.jpg) |
| 好友资料 | [浅色](previews/tide-contacts-light.jpg) | [深色](previews/tide-contacts-dark.jpg) |
| 搜索和验证 | [搜索](previews/tide-add-light.jpg) · [验证](previews/tide-verify-light.jpg) | [搜索](previews/tide-add-dark.jpg) · [验证](previews/tide-verify-dark.jpg) |
| 好友申请 | [收到](previews/tide-requests-light.jpg) · [发出](previews/tide-outgoing-light.jpg) | [收到](previews/tide-requests-dark.jpg) · [发出](previews/tide-outgoing-dark.jpg) |

### 推荐体验顺序

1. 通过「使用演示账号」进入消息。在林夏的对话里写半句草稿，向上滚动，再切到左侧「好友」。选择周然只会打开资料。返回「消息」可继续上次阅读和编辑，资料上的「发消息」才会切到对应聊天。
2. 在「好友」右上角点添加好友图标，点击演示账号 `00100002` 搜索宋遥。验证信息选填，最多 200 字。发送后在「发出的申请」中查看记录。试用 `00100003` 可体验首次发送失败、保留内容和重试。
3. 打开「新的朋友」，同意顾远、拒绝白露。待处理数字随之更新，仍停在申请页。点顾远的「查看资料」再点「发消息」即可开始新会话。刷新会恢复模拟数据。
4. 按住功能栏、列表的右边缘或输入区上沿拖动。功能栏宽度超过 96px 会显示文字标签。双击分隔线复位，聚焦后用方向键微调，Shift 加速，Home / End 调到最小或最大。小于 680px 时用底栏切换功能。
5. 在消息上悬停或用 Tab 聚焦，查看精确时间与中文状态。首条、跨日和今天间隔达到 10 分钟的位置会有时间分隔。私聊空心圆表示已送达，圆内单勾表示已读。试试给唐宁发消息，或在何川的对话里重试。群聊不会显示个人已读回执。

主栏「消息」角标统计未静音的未读消息条数，列表「未读」统计有未读的会话数，包含已静音的群聊。主栏「好友」的橙色角标仅统计待处理的收到申请。

## 同一段对话，三种取舍

主场景是林夏发来一张灯塔照片，约你周六清晨去拍日出。三版都用这段对话，便于比较找人、读图、回复和回到原位置的体验。

| 方向 | 登录与聊天 | 值得试的操作 | 取舍 |
| --- | --- | --- | --- |
| **潮汐 Tide** | [海岸 · 浅](previews/tide-login-light.jpg) / [夜色](previews/tide-login-dark.jpg) · [聊天 · 浅](previews/tide-chat-light.jpg) / [深](previews/tide-chat-dark.jpg) | 点「未读」旁的箭头，逐个处理消息。拖动列表分隔线，双击复位。 | 双向气泡适合快速判断谁在说话，列表一眼可见。多段长文要反复左右移动视线。 |
| **页间 Folio** | [山林 · 浅](previews/folio-login-light.jpg) / [夜色](previews/folio-login-dark.jpg) · [聊天 · 浅](previews/folio-chat-light.jpg) / [深](previews/folio-chat-dark.jpg) | 在页边选择「周三」再返回原位置。点击右上角的展开图标进入专注阅读，Esc 退出。 | 同一行起点、暖纸背景和居中版心适合阅读。头像索引节省空间，多个未读的预览需要展开查看。 |
| **接力 Relay** | [城市 · 浅](previews/relay-login-light.jpg) / [夜色](previews/relay-login-dark.jpg) · [聊天 · 浅](previews/relay-chat-light.jpg) / [深](previews/relay-chat-dark.jpg) | 拖动标签排序。在至少 1080px 宽的窗口打开右栏「对照阅读」，选另一段聊天，交换主次会话。 | 适合同时处理几段对话。对照区只读，输入区显示收件人。常驻标签、资料与快捷入口占用更多空间。 |

**首选潮汐。** 潮汐用海港和信使恐龙建立识别度，把聊天区域的色彩留给照片、头像和少量状态提示。功能栏将消息和好友分开，让浏览资料、处理申请和回复消息各自保留上下文。页间的日期索引和接力的对照阅读可以作为后续按需开启的能力。

## 建议体验路径

1. 点击恐龙插画或聚焦后按 Space 起跑。再次点击、Space 或 ↑ 跳跃，↓ 蹲伏或加快落地，Esc 暂停。切到表单也会暂停。碰撞后可重玩。
2. 点「使用演示账号」直接进入。也可输入 8–12 位模拟数字账号和任意非空演示密码，或试用注册回填。请勿输入真实凭据。
3. 点击灯塔图，尝试滚轮缩放、拖动、旋转、双击放大和左右键切图。按 Esc 回到图片。
4. 右键选择「回复」，输入一半切到其他会话再回来。点表情、粘贴或选择本地图片，Enter 发送，Shift+Enter 换行。点击引用可定位原消息。
5. 右键消息可转发、复制文字或撤回自己的消息。进入「何川」重试发送失败的消息。「温禾」是没有聊天记录的新朋友。
6. Windows / Linux 用 Ctrl+K 快速查找、Ctrl+F 搜索当前聊天。macOS 对应用 ⌘。Alt+↑ / ↓ 切换会话或标签。右键会话可置顶、静音或预览。

## 数据与运行边界

- 所有会话、群聊、好友关系、申请、账号、回执和注册结果均为模拟数据。选择图片只在当前浏览器文档中预览。没有后端连接、消息投递、真实注册或服务端持久化。
- 消息和草稿在当前方案内保留。刷新、退出或返回方案选择会重置会话。外观偏好在可用时写入本地存储。「记住账号」仅将数字账号保留在本次标签页会话中。
- 使用浏览器模拟桌面体验。独立图片查看器在原型中以窗口内浮层呈现。未改动正式客户端、Tauri 命令、后端或原有参考稿。
- 摄影素材与授权来源见 [素材清单](media/SOURCES.md)，单文件内也可通过 [素材与许可](Whisper.html#credits) 查看。插画、信使造型和场景使用本地 SVG 绘制。

## 开发和复验

源码采用独立 Vite 入口，复用 im-client 的 React、TypeScript 与 Vitest 环境。首次开发在 im-client 安装原有依赖，再在本目录运行 npm ci。离线成品无需 Node 或开发环境。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 在 dev.html 预览开发版本 |
| `npm test` | 验证登录、昼夜变化、游戏物理、布局、聊天时间与回执、好友及申请 |
| `npm run build` | 严格类型检查并生成 offline 中的 IIFE 与样式表 |
| `npm run check:ui -- --all` | 离线验证三版的登录与聊天、潮汐的好友与申请，覆盖 2 个主题、5 种窗口及 3 条端到端路径，刷新 16 张标准预览 |
| `npm run check:advanced` | 验证输入法、附件、标签拖动、对照阅读、注册、焦点与游戏重开等细节 |
| `npm run check:theme` | 实测深色正文、引用、角标、输入与焦点的对比度，检查跟随系统和三种方案的配色隔离 |
| `npm run check:avatars` | 在深浅两种主题和三种窗口宽度下检查头像、消息对齐、连续发送、撤回和悬停操作 |
| `npm run check:tide` | 验证昼夜动画、栈道渐变衔接、游戏提示可读性、减少动态、分隔条、资料跳转、回执和好友申请，保存过渡和弹窗截图 |
| `npm run pack:offline` | 根据最新构建与标准预览重建单文件及三个快捷入口 |
| `npm run check:offline` | 检查单文件内嵌资源、四格返回与三版主要交互，保存对照图 |

浏览器检查默认使用 Windows 本机安装的 Chrome 和隔离配置。其他安装路径可设置 CHROME_PATH。建议依次执行以上检查，避免多个浏览器测试争用资源。主验收窗口为 1120 × 720，另覆盖 320 × 560、768 × 640、1440 × 900 与 1920 × 1080。

设计调研参考 [Telegram 的消息引用](https://telegram.org/blog/reply-revolution)、[会话组织](https://telegram.org/blog/folders)、[MiniMax](https://www.minimax.io/)、[JetBrains New UI](https://www.jetbrains.com/help/idea/new-ui.html) 和 [Apple 侧栏指南](https://developer.apple.com/design/human-interface-guidelines/sidebars)。

第二轮的交互基准包括正式客户端的 [昼夜计时](../../src/features/login/game/useDinoGame.ts)、[桌面布局](../../src/features/chat/hooks/useChatLayout.ts)、[好友面板](../../src/features/chat/components/ContactsPanel.tsx)、[时间分组](../../src/features/chat/hooks/messageTimeline.ts) 和 [回执推进](../../src/features/chat/hooks/useChatMessaging.ts)。[Telegram 的单勾与双勾](https://telegram.org/faq#q-what-do-the-check-marks-mean) 仅用作第一版的设计参考。

深色主题的灰阶分层参考 [正式端配色](../../src/styles.css#L661)、[JetBrains New UI](https://www.jetbrains.com/help/idea/new-ui.html) 和 [Signal Desktop](https://github.com/signalapp/Signal-Desktop/blob/2ad75a9dd52da7ff64b042232400183c406ed4a3/packages/axo/src/_tailwind-theme/colors.css#L187-L193)。品牌强调色的使用参考 [Telegram Desktop Night Green](https://github.com/telegramdesktop/tdesktop/blob/00e0d90e6e80591aa371cc667f3fe1f580e6374e/Telegram/Resources/night-green.tdesktop-theme)。
