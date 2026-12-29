# 消息与回执协议规范

本文档定义 WebSocket 上的客户端心跳、消息发送、服务端确认、实时推送、送达回执和已读回执协议。本文档只描述线协议和语义边界；Redis 路由与在线状态见 `docs/redis-routing-presence.md`，MySQL 表结构见 `docs/database-schema.md`。

文字与图片组成同一条消息的完整上传、发送、下载和接口扩展设计见 [聊天图片消息流程](chat-image-message-flow.md)。

消息撤回请求、响应、事件及批量状态校准见 [消息撤回](message-recall.md)。撤回保留正文和原序号，由 `recalled_at` 控制客户端显示，不新增消息送达或已读 ACK。

## 总体原则

- 业务消息只能在 WebSocket 认证成功后处理。认证握手本身不在本文档主体中定义。
- 所有客户端请求都必须携带 `request_id`，服务端响应必须原样返回对应的 `request_id`。
- 服务端主动推送可以不携带 `request_id`，因为它不是对某个客户端请求的直接响应。
- 所有时间文本使用 GB/T 7408 扩展格式，包含日期、时间和时区偏移，例如 `2026-08-16T12:00:01.123+08:00`。
- 客户端认证成功后应每 10s 发送 `heartbeat`。`heartbeat` 只用于维护 WebSocket 连接活性，不表示消息送达或已读。
- 第一阶段只支持 `message_type = "text"`，消息内容使用 `{ "text": "..." }`。
- `server_accepted` 只表示消息已经成功写入 MySQL，不表示 Kafka 已发布、对方已送达或用户已读。
- `message_created` 表示服务端正式时间线出现该消息。发送方也会收到该推送，用于合并本地临时消息。
- 送达和已读回执都采用单调推进语义。重复或较旧的游标不会回退服务端状态。

## 通用 WebSocket Envelope

所有 WebSocket JSON 帧都使用统一 envelope。

```json
{
  "type": "send_message",
  "request_id": "req-uuid",
  "payload": {}
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `type` | `string` | 是 | 帧类型。客户端和服务端根据该字段选择对应 payload 结构。 |
| `request_id` | `string` | 客户端请求必填；服务端主动推送可省略 | 请求 ID。客户端请求携带后，服务端响应必须原样返回，用于客户端匹配请求和响应。 |
| `payload` | `object` | 是 | 帧业务内容。不同 `type` 对应不同 payload 结构。 |

## `heartbeat` 请求与响应

`heartbeat` 是客户端到 `im-chat` 的业务心跳。认证成功后，客户端应每 10s 发送一次；`im-chat` 超过 30s 未收到该连接的 `heartbeat` 时，会停止刷新 Redis presence 并清理连接。

### `heartbeat` 请求

```json
{
  "type": "heartbeat",
  "request_id": "req-uuid",
  "payload": {
    "sent_at": "2026-08-16T12:00:00.000+08:00"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `sent_at` | `string` | 是 | 客户端发送心跳的时间，使用 GB/T 7408 扩展格式。该字段用于排查和延迟观察，不作为服务端排序依据。 |

### `heartbeat_ok` 响应

```json
{
  "type": "heartbeat_ok",
  "request_id": "req-uuid",
  "payload": {
    "sent_at": "2026-08-16T12:00:00.100+08:00"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `sent_at` | `string` | 是 | `im-chat` 发送心跳响应的时间，使用 GB/T 7408 扩展格式。 |

`heartbeat_ok` 只表示 `im-chat` 收到了该次心跳并完成响应写入，不表示 Redis presence 已经刷新，也不表示任何聊天消息已送达或已读。

## 共享对象定义

### `Message`

`Message` 表示服务端正式消息对象。

```json
{
  "message_id": "550e8400-e29b-41d4-a716-446655440000",
  "conversation_id": 10001,
  "conversation_seq": 42,
  "sender_user_id": 20001,
  "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
  "message_type": "text",
  "content": {
    "text": "hello"
  },
  "created_at": "2026-08-16T12:00:01.123+08:00"
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `message_id` | `string` | 是 | 服务端正式消息 ID。客户端按该字段去重、定位、引用消息。 |
| `conversation_id` | `number` | 是 | 消息所属会话 ID。 |
| `conversation_seq` | `number` | 是 | 消息在单个会话内的递增序号。客户端按它排序、发现缺口、推进送达和已读游标。 |
| `sender_user_id` | `number` | 是 | 发送者用户 ID。客户端用它判断消息方向和展示发送者信息。 |
| `client_message_id` | `string` | 是 | 发送方客户端生成的幂等 ID。发送方客户端可用它把正式消息和本地临时消息合并。 |
| `message_type` | `string` | 是 | 消息类型。第一阶段只支持 `text`。 |
| `content` | `object` | 是 | 消息内容。结构由 `message_type` 决定。 |
| `reply_to_message_id` | `string \| null` | 新版本返回 | 被回复消息 ID；普通消息为空。旧消息响应缺失时客户端按空引用处理。 |
| `reply_to` | `object \| null` | 新版本返回 | 浅层引用目标，含 `message_id`、`sender_user_id`、`message_type`、`content`、`recalled_at`，不递归包含目标自身的引用；异常缺失时保留引用 ID 并返回空目标。 |
| `recalled_at` | `string \| null` | 新版本返回 | 首次撤回时间，空表示正常；旧响应缺字段按空处理。正文及引用结构继续保留，客户端显示撤回占位。 |
| `created_at` | `string` | 是 | 服务端创建正式消息的时间，使用 GB/T 7408 扩展格式。 |

引用正文由客户端生成单行摘要：第一段非空文字压缩空白并截取最多 80 个 Unicode 码点，按图片数量附加 `[图片]` 或 `[N张图片]`。昵称从当前成员资料解析。`server_accepted`、`message_created` 和消息历史均使用相同的引用结构；历史响应批量补齐页外目标，不要求先加载原消息所在历史页。

引用目标已撤回时显示“该消息已撤回”，仍保留目标正文和引用 ID，且允许继续发送该回复。撤回消息自身的正文、图片和回复元数据只在 UI 隐藏，接口字段维持原值。

### `TextMessageContent`

`TextMessageContent` 是 `message_type = "text"` 时的 `content` 结构。

```json
{
  "text": "hello"
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `text` | `string` | 是 | 文本消息正文。长度和内容限制由服务端业务校验定义。 |

### `ErrorPayload`

`ErrorPayload` 是所有 rejected 帧共用的错误结构。

```json
{
  "error_code": "not_conversation_member",
  "message": "current user is not an active member of the conversation"
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `error_code` | `string` | 是 | 稳定错误码。客户端应根据该字段处理错误分支。 |
| `message` | `string` | 是 | 面向调试的错误描述。客户端不应依赖该文本做业务判断。 |

## `send_message` 请求

客户端发送聊天消息时使用 `send_message`。

回复请求额外携带可选 `payload.reply_to_message_id`（UUID），普通消息省略，显式 `null` 等同省略。客户端不提交引用正文、昵称或摘要。服务端验证目标存在且属于本会话；不存在与跨会话统一返回 `reply_message_not_found`，格式错误返回 `invalid_reply_message_id`。

```json
{
  "type": "send_message",
  "request_id": "req-uuid",
  "payload": {
    "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
    "conversation_id": 10001,
    "message_type": "text",
    "content": {
      "text": "hello"
    },
    "client_sent_at": "2026-08-16T12:00:00.000+08:00"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `client_message_id` | `string` | 是 | 客户端生成的发送幂等 ID。服务端按 `(sender_user_id, client_message_id)` 处理重试。 |
| `conversation_id` | `number` | 是 | 目标会话 ID。 |
| `message_type` | `string` | 是 | 消息类型。第一阶段只允许 `text`。 |
| `content` | `object` | 是 | 消息内容。第一阶段使用 `TextMessageContent`。 |
| `client_sent_at` | `string` | 否 | 客户端发送时间，使用 GB/T 7408 扩展格式。该字段只用于客户端体验或排查，不作为服务端排序依据。 |

## `server_accepted` 响应

服务端成功写入 `messages` 和 `outbox_events` 后，向发送方返回 `server_accepted`。

```json
{
  "type": "server_accepted",
  "request_id": "req-uuid",
  "payload": {
    "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
    "message": {
      "message_id": "550e8400-e29b-41d4-a716-446655440000",
      "conversation_id": 10001,
      "conversation_seq": 42,
      "sender_user_id": 20001,
      "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
      "message_type": "text",
      "content": {
        "text": "hello"
      },
      "created_at": "2026-08-16T12:00:01.123+08:00"
    }
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `client_message_id` | `string` | 是 | 客户端发送幂等 ID。客户端用它找到本地“发送中”的临时消息。 |
| `message` | `Message` | 是 | 服务端正式消息对象。 |

幂等重试时，如果服务端发现 `(sender_user_id, client_message_id)` 已经处理过，且会话、消息类型、内容哈希和 `reply_to_message_id` 均一致，也返回同一个 `server_accepted` 结构。引用目标不同同样属于 `duplicate_client_message_conflict`。

## `send_message_rejected` 响应

服务端拒绝 `send_message` 时返回 `send_message_rejected`。

```json
{
  "type": "send_message_rejected",
  "request_id": "req-uuid",
  "payload": {
    "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
    "error_code": "duplicate_client_message_conflict",
    "message": "client_message_id was reused with different content"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `client_message_id` | `string` | 请求中存在时必填 | 被拒绝的客户端发送幂等 ID。客户端用它定位本地临时消息。 |
| `error_code` | `string` | 是 | 稳定错误码。 |
| `message` | `string` | 是 | 面向调试的错误描述。 |

## `message_created` 推送

`message_created` 是服务端正式时间线事件推送。它来自 Kafka `message_created` 事件的在线投递，不表示客户端已经写入本地，也不表示用户已读。

```json
{
  "type": "message_created",
  "payload": {
    "event_id": "event-uuid",
    "message": {
      "message_id": "550e8400-e29b-41d4-a716-446655440000",
      "conversation_id": 10001,
      "conversation_seq": 42,
      "sender_user_id": 20001,
      "client_message_id": "1b7f4d2a-7d5c-47af-92f8-3bd2df4a2ad5",
      "message_type": "text",
      "content": {
        "text": "hello"
      },
      "created_at": "2026-08-16T12:00:01.123+08:00"
    }
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `event_id` | `string` | 是 | 领域事件 ID。客户端和服务端可用它排查问题；服务端 Consumer 用它做事件幂等。 |
| `message` | `Message` | 是 | 服务端正式消息对象。 |

发送方也会收到自己发送消息对应的 `message_created`。客户端应按 `message_id` 去重；如果本地尚无 `message_id`，则按 `client_message_id` 合并本地临时消息。

## 历史消息分页中的会话游标

`GET /v1/conversations/{conversation_id}/messages` 的每页响应除 `messages`、分页字段外，还返回当前会话和成员的已有游标：

```json
{
  "last_seq": 42,
  "delivered_seq": 38,
  "read_seq": 35,
  "peer_delivered_seq": 40,
  "peer_read_seq": 37
}
```

| 字段名 | 含义 |
| --- | --- |
| `last_seq` | 会话当前最后一个消息序号。 |
| `delivered_seq` | 当前用户连续收到的最后一个消息序号。 |
| `read_seq` | 当前用户读到的最后一个消息序号。 |
| `peer_delivered_seq` | direct 会话对端连续收到的最后一个消息序号。 |
| `peer_read_seq` | direct 会话对端读到的最后一个消息序号。 |

这些字段读取 `conversations.last_seq` 和现有成员游标，不引入新的游标。客户端先展示最近历史，再从当前用户的 `delivered_seq + 1` 用现有 `from_seq` 分页补齐到连续位置；确认没有序号缺口后才发送 `delivered_ack`。接收实时消息时，客户端也只推进连续送达位置。发送方用 `peer_delivered_seq` 与 `peer_read_seq` 按 `conversation_seq` 渲染送达和已读状态。

## 查询私聊未读数量

`GET /v1/conversations/unread-counts` 使用 `Authorization: Bearer <access_token>` 查询当前用户的有效好友私聊。省略筛选参数时返回全部可见会话。定向查询可重复传入 `conversation_id`，例如 `GET /v1/conversations/unread-counts?conversation_id=4&conversation_id=5`。

```json
{
  "conversations": [
    { "conversation_id": 4, "unread_count": 2 },
    { "conversation_id": 5, "unread_count": 0 }
  ]
}
```

- 返回范围与好友列表一致。双方须为同一 `direct` 会话的有效成员，当前用户到对方的好友关系须为 `active`。同一对好友有多个有效私聊时，先取最小会话 ID，再应用筛选条件。
- 统计对方发送、`conversation_seq` 大于当前用户 `read_seq` 且 `recalled_at` 为空的消息条数。缺少游标时按 0 处理。本人消息和已撤回消息均不计入，因此不能用 `last_seq - read_seq` 代替。
- 有效会话即使未读为 0 也会返回。重复 ID 合并，不存在或不可见的会话直接省略。无匹配项时返回 HTTP 200 和 `{"conversations":[]}`。响应只含会话 ID 和未读数，不含会话摘要、正文、时间或游标，不推进送达和已读位置。
- `conversation_id` 必须为十进制正整数，范围为 `uint64`。空值、0、非法格式、溢出或错误的 URL 编码返回 HTTP 400 `invalid_request`，不会退回全量查询。缺少有效凭证或凭证过期返回 HTTP 401（`invalid_token` 或 `token_expired`）。成功响应带有 `Cache-Control: private, no-store`。

该接口由 `im-api` 按现有消息和成员游标实时计算，无需新增计数表或更改 WebSocket 回执协议。旧版 `im-api` 可能返回 HTTP 404，表示计数暂不可用，不能据此将未读数清零。原有历史分页和回执接口保持兼容。

## `delivered_ack` 请求与响应

`delivered_ack` 表示客户端已经连续收到某个会话的消息到哪里。它确认的是消息到达客户端，不表示用户已经阅读。

### `delivered_ack` 请求

```json
{
  "type": "delivered_ack",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "delivered_seq": 42
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 是 | 会话 ID。 |
| `delivered_seq` | `number` | 是 | 当前用户在该会话中已经连续收到的最大 `conversation_seq`。它不是用户自己发送的最后一条消息。 |

### `delivered_ack_accepted` 响应

服务端保存或确认送达游标后返回 `delivered_ack_accepted`。重复或较旧的 `delivered_seq` 也返回 accepted，并返回当前服务端保存后的游标值。

```json
{
  "type": "delivered_ack_accepted",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "delivered_seq": 42,
    "delivered_at": "2026-08-16T12:00:02.000+08:00"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 是 | 会话 ID。 |
| `delivered_seq` | `number` | 是 | 服务端保存后的送达游标。该值不会小于服务端处理该请求前已保存的值。 |
| `delivered_at` | `string` | 是 | 服务端确认当前送达游标的时间，使用 GB/T 7408 扩展格式。 |

### `delivered_ack_rejected` 响应

服务端拒绝 `delivered_ack` 时返回 `delivered_ack_rejected`。

```json
{
  "type": "delivered_ack_rejected",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "error_code": "cursor_out_of_range",
    "message": "delivered_seq is greater than the conversation last_seq"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 请求中存在时必填 | 被拒绝的会话 ID。 |
| `error_code` | `string` | 是 | 稳定错误码。 |
| `message` | `string` | 是 | 面向调试的错误描述。 |

## `read_ack` 请求与响应

`read_ack` 表示用户已经实际阅读到某个会话的哪个位置。它通常由客户端在用户打开会话、消息进入可视区域或停留满足产品规则后发送。

### `read_ack` 请求

```json
{
  "type": "read_ack",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "read_seq": 42
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 是 | 会话 ID。 |
| `read_seq` | `number` | 是 | 当前用户在该会话中实际阅读到的最大 `conversation_seq`。 |

### `read_ack_accepted` 响应

服务端保存或确认已读游标后返回 `read_ack_accepted`。重复或较旧的 `read_seq` 也返回 accepted，并返回当前服务端保存后的游标值。

```json
{
  "type": "read_ack_accepted",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "read_seq": 42,
    "read_at": "2026-08-16T12:00:03.000+08:00"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 是 | 会话 ID。 |
| `read_seq` | `number` | 是 | 服务端保存后的已读游标。该值不会小于服务端处理该请求前已保存的值。 |
| `read_at` | `string` | 是 | 服务端确认当前已读游标的时间，使用 GB/T 7408 扩展格式。 |

### `read_ack_rejected` 响应

服务端拒绝 `read_ack` 时返回 `read_ack_rejected`。

```json
{
  "type": "read_ack_rejected",
  "request_id": "req-uuid",
  "payload": {
    "conversation_id": 10001,
    "error_code": "cursor_out_of_range",
    "message": "read_seq is greater than the conversation last_seq"
  }
}
```

| 字段名 | 类型 | 是否必填 | 字段含义 |
| --- | --- | --- | --- |
| `conversation_id` | `number` | 请求中存在时必填 | 被拒绝的会话 ID。 |
| `error_code` | `string` | 是 | 稳定错误码。 |
| `message` | `string` | 是 | 面向调试的错误描述。 |

## `conversation_receipt_updated` 主动推送

会话成员的送达或已读游标保存到 MySQL 后，服务端向该会话的其他在线成员推送 `conversation_receipt_updated`，包括连接在其他 `im-chat` 节点的成员。它不是请求响应，不携带 `request_id`；发送方按 `user_id` 和游标更新对端状态。

```json
{
  "type": "conversation_receipt_updated",
  "payload": {
    "conversation_id": 10001,
    "user_id": 20002,
    "delivered_seq": 42,
    "read_seq": 40
  }
}
```

`user_id` 是推进游标的成员。接收端对 `delivered_seq` 和 `read_seq` 采用单调推进；当一条己方消息的 `conversation_seq <= peer_read_seq` 时显示已读，因此最新消息已读时，此前消息也自动显示已读。跨节点通知使用 `POST /internal/v1/cursors/notify`，接收节点只向其 WebSocket 连接入队，不写数据库。内部 HTTP 入队成功不表示客户端已经收到通知；通知丢失时以 MySQL 中保存的游标为准。

## 幂等、排序、缺口和本地合并规则

### 发送幂等

- `send_message` 的幂等键为 `(sender_user_id, client_message_id)`。
- 如果同一幂等键已经存在，且 `conversation_id` 和规范化内容哈希一致，服务端返回已存在消息对应的 `server_accepted`。
- 如果同一幂等键已经存在，但 `conversation_id` 或规范化内容哈希不一致，服务端返回 `send_message_rejected`，错误码为 `duplicate_client_message_conflict`。
- `client_message_id` 不是正式消息 ID。正式消息 ID 是 `message_id`。

### 排序与缺口

- 客户端在同一 `conversation_id` 内按 `conversation_seq` 升序展示消息。
- 客户端发现 `conversation_seq` 不连续时，不应推进连续送达游标。
- 客户端补齐缺失消息后，再按连续收到的最大 `conversation_seq` 上报 `delivered_ack`。

### 本地合并

- 收到 `server_accepted` 时，发送方客户端按 `client_message_id` 找到本地临时消息，并补齐 `message_id`、`conversation_seq`、`created_at` 等服务端字段。
- 收到 `message_created` 时，客户端先按 `message_id` 去重。
- 如果 `message_id` 不存在，但 `client_message_id` 命中本地临时消息，客户端应合并该本地消息，不新增重复气泡。
- 如果 `message_id` 和 `client_message_id` 都没有命中本地消息，客户端再插入新消息。

### 回执单调推进

- `delivered_seq` 更新语义为 `GREATEST(existing.delivered_seq, incoming.delivered_seq)`。
- `read_seq` 更新语义为 `GREATEST(existing.read_seq, incoming.read_seq)`。
- 服务端 accepted 响应返回当前保存后的游标值，客户端以响应值为准。

## 错误码清单

| 错误码 | 适用帧 | 含义 |
| --- | --- | --- |
| `unauthenticated` | 所有业务请求 | 当前 WebSocket 连接未认证或认证已失效。 |
| `invalid_message` | 所有业务请求 | 请求 JSON、`type`、`request_id`、`payload` 或业务字段格式非法。 |
| `conversation_not_found` | `send_message`、`delivered_ack`、`read_ack` | 会话不存在。 |
| `not_conversation_member` | `send_message`、`delivered_ack`、`read_ack` | 当前用户不是该会话的有效成员。 |
| `duplicate_client_message_conflict` | `send_message` | 同一 `client_message_id` 被复用于不同会话、消息类型、内容或引用目标。 |
| `invalid_reply_message_id` | `send_message` | 引用目标 ID 不是有效 UUID。 |
| `reply_message_not_found` | `send_message` | 引用目标不存在或不属于目标会话，不泄露其他会话消息是否存在。 |
| `cursor_out_of_range` | `delivered_ack`、`read_ack` | 上报游标超过服务端已知的会话最大序号，或不符合服务端游标规则。 |
| `internal_error` | 所有业务请求 | 服务端内部错误。 |

## 实现检查清单

- 所有客户端请求都携带 `request_id`。
- 所有请求响应都原样返回 `request_id`。
- `heartbeat` 成功返回 `heartbeat_ok`，且不承载消息送达或已读语义。
- `send_message` 成功返回 `server_accepted`，失败返回 `send_message_rejected`。
- `delivered_ack` 成功返回 `delivered_ack_accepted`，失败返回 `delivered_ack_rejected`。
- `read_ack` 成功返回 `read_ack_accepted`，失败返回 `read_ack_rejected`。
- `message_created` 是服务端主动推送，可以不携带 `request_id`。
- `recall_message` 成功返回 `recall_message_accepted`，失败返回 `recall_message_rejected`；原样返回请求 ID。
- `message_recalled` 是主动状态通知，重复到达不能重复插入消息，也不能推进消息或回执游标。
- 每次实际重新认证后校准已经加载消息及引用的撤回状态，已知撤回不能被旧创建或历史响应恢复。
- 发送方也会收到自己的 `message_created`，客户端必须合并而不是重复展示。
- `delivered_seq` 表示连续收到进度，不表示用户自己发送的最后一条消息。
- `read_seq` 表示实际阅读进度，不表示送达。
- 所有时间文本使用 GB/T 7408 扩展格式。
- 本文档不定义 Redis `presence`、`chat_nodes` 的 key 结构。
