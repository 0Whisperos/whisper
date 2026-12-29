import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const names = ["陈屿", "林夏", "周遥", "小满", "程野", "杜若", "林知远", "小北", "韩鹿", "陆一", "明月", "木子", "季风"];
const people = names.map((nickname, index) => ({
  user_id: index + 1, account: String(10240000 + index), nickname,
  signature: index === 1 ? "在路上，慢慢拍。" : "去看更远的地方。",
  avatar_object_key: "a" + index,
}));
const [me] = people;
const friends = people.slice(1, 10).map(person => ({
  ...person, friendship_state: "active", conversation_id: 40 + person.user_id,
}));

function messagePage(id) {
  const lines = [
    [id - 40, "周六去海边吗？"], [id - 40, "上次说的那座灯塔，旁边有条小路可以走到海边。"],
    [1, "好啊，光线好的话我想带上相机。"], [id - 40, null],
    [id - 40, "这是我上次拍的。"], [1, "好漂亮！我们几点出发？"], [id - 40, "四点半吧，正好赶上日落。"],
  ];
  const messages = lines.map(([sender_user_id, text], i) => ({
    message_id: randomUUID(), conversation_id: id, conversation_seq: i + 1, sender_user_id,
    client_message_id: randomUUID(), message_type: text ? "text" : "rich",
    content: text ? { text } : { blocks: [{ type: "image", attachment_id: randomUUID() }] },
    created_at: new Date(Date.now() - (10 - i) * 40_000).toISOString(),
  }));
  const n = messages.length;
  return { messages, has_more: false, last_seq: n, delivered_seq: n, read_seq: n - 2, peer_delivered_seq: n, peer_read_seq: n };
}

export async function installFixtures(page, origin) {
  const histories = [], frames = [], unexpected = [];
  const counts = new Map([[42, 1], [44, 3], [46, 12], [49, 1]]);
  const expires = new Date(Date.now() + 3_600_000).toISOString();
  const grant = object_key => ({ object_key, download_url: origin + "/qa-media/" + object_key + ".jpg", expires_at: expires });
  await page.addInitScript(() => {
    window.isTauri = true;
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback: () => 1, unregisterCallback() {}, convertFileSrc: path => path,
      async invoke(command, args) {
        if (command === "load_client_config") return { apiBaseUrl: location.origin + "/mock" };
        if (command === "list_saved_users") return [];
        if (command === "lookup_chat_image_cache") return args.attachmentIds.map(attachmentId =>
          ({ attachmentId, filePath: "/qa-media/sea.jpg" }));
        if (command === "plugin:event|listen") return 1;
      },
    };
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  });
  await page.route("**/qa-media/*", route => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    return route.fulfill({ path: resolve("Reference/whisper-lab/media", name) });
  });
  await page.route("**/mock/**", route => {
    const request = route.request(), url = new URL(request.url());
    const path = url.pathname.replace("/mock/v1", "");
    const ok = json => route.fulfill({ json });
    switch (path) {
      case "/auth/login": return ok({ user_id: me.user_id, access_token: "fixture", refresh_token: "fixture",
        access_token_expires_at: expires, im_chat_ws_url: origin.replace("http:", "ws:") + "/chat" });
      case "/me": return ok(me);
      case "/friends": return ok({ friends });
      case "/me/avatar-download-authorization": return ok(grant(me.avatar_object_key));
      case "/avatars/download-authorizations": return ok({ avatars: request.postDataJSON().avatars.map(
        ({ user_id, avatar_object_key }) => ({ user_id, ...grant(avatar_object_key) })) });
      case "/conversations/unread-counts": return ok({ conversations: friends.map(({ conversation_id }) =>
        ({ conversation_id, unread_count: counts.get(conversation_id) ?? 0 })) });
      case "/friend-requests": {
        const incoming = url.searchParams.get("direction") === "incoming";
        return ok({ pending_count: incoming ? 1 : 0, has_more: false, next_cursor: null,
          requests: incoming ? people.slice(10, 12).map((sender, i) => ({
            sender, recipient: me, status: i ? "rejected" : "pending", request_id: "req" + i,
            verification_message: "你好，我们在摄影展上见过。", created_at: new Date().toISOString(),
          })) : [] });
      }
      case "/users/by-account/10240012": return ok({ ...people[12], avatar_download_authorization: grant("a12") });
    }
    if (path.endsWith("/messages/statuses")) return ok({ statuses: [] });
    if (path.endsWith("/messages")) {
      const id = Number(path.split("/")[2]);
      histories.push(id);
      return ok(messagePage(id));
    }
    unexpected.push(path);
    return route.fulfill({ status: 404 });
  });
  await page.routeWebSocket("**/chat", socket => socket.onMessage(data => {
    const frame = JSON.parse(data);
    const reply = (type, payload) => socket.send(JSON.stringify({ type, request_id: frame.request_id, payload }));
    frames.push(frame);
    if (frame.type === "auth") reply("auth_ok", { user_id: 1, connection_id: "qa", access_token_expires_at: expires });
    if (frame.type === "read_ack") counts.set(frame.payload.conversation_id, 0);
    if (["read_ack", "delivered_ack"].includes(frame.type)) {
      reply(frame.type + "_accepted", { ...frame.payload, [frame.type.replace("ack", "at")]: new Date().toISOString() });
    }
    if (frame.type === "send_message") {
      reply("server_accepted", { client_message_id: frame.payload.client_message_id,
        message: { ...frame.payload, sender_user_id: 1, message_id: randomUUID(), conversation_seq: 8, created_at: new Date().toISOString() } });
    }
  }));
  return { histories, frames, unexpected };
}
