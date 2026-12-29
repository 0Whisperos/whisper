import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { installFixtures } from "./tide-fixtures.mjs";

// 测试目标：验证构建后的正式入口、桌面/窄窗布局、主题、可见已读、头像和好友资料。
// 构造方法：启动本地预览，隔离 IPC、WebSocket 和 HTTP，使用真实组件点击、搜索、编辑和切换页面。
// 输入数据：一名本机用户、九个私聊、四条未读会话、收发双方、图片及待处理和已拒绝申请。
// 预期行为：无默认历史请求，切换页面时正确显示头像/计数，不误读，发出单条模拟消息且无脚本异常。
const output = ".tmp/tide";
await mkdir(output, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
const server = await preview({ preview: { host: "127.0.0.1", port: 0, open: false } });
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
const page = await browser.newPage({ viewport: { width: 1120, height: 720 }, colorScheme: "light" });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.setDefaultTimeout(5000);
const { frames, histories, unexpected } = await installFixtures(page, origin);
const button = name => page.getByRole("button", { name, exact: true });
const row = name => page.locator(".auth-session-row").filter({ hasText: name });
async function capture(name) {
  await page.mouse.move(2, 2);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled", caret: "hide" });
  const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, name + " overflows by " + overflow);
}
try {
  await page.goto(origin);
  await page.locator("#account").fill("10240000");
  await page.locator('input[type="password"]').fill("TestFixture2026");
  await capture("login");
  await page.locator("form[data-login-form] button[type=submit]").click();
  await row("林夏").locator("img").waitFor();
  await page.locator(".auth-session-meta b").first().waitFor();
  await capture("start");
  assert.deepEqual(histories, []);
  assert.ok(!frames.some(frame => frame.type === "read_ack"));
  await page.getByRole("button", { name: /^未读/ }).click();
  assert.equal(await row("").count(), 4);
  await button("全部").click();
  await page.keyboard.press("Control+k");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "搜索会话");
  await page.keyboard.insertText("林夏");
  assert.equal(await row("").count(), 1);
  await page.keyboard.press("Enter");
  await page.locator(".auth-message-row.self .auth-message-avatar img").first().waitFor();
  await page.locator(".auth-message-row:not(.self) .auth-message-avatar img").first().waitFor();
  await page.locator(".auth-message-row img:not(.auth-person-avatar img)").first().waitFor();
  await row("林夏").locator("b").waitFor({ state: "hidden" });
  assert.deepEqual([...new Set(histories)], [42]);
  await capture("chat");
  await button("切换深色").click();
  await capture("chat-dark");
  const last = page.locator(".auth-message-row").last();
  await last.locator(".auth-message-bubble").hover();
  await last.locator(".auth-message-hover-time").waitFor();
  await last.getByRole("button", { name: "回复消息" }).click();
  await capture("reply");
  await button("取消回复").click();
  await last.locator(".auth-message-bubble").click({ button: "right" });
  await page.getByRole("menuitem", { name: "转发" }).click();
  await page.locator(".auth-forward-target img").first().waitFor();
  assert.equal(await page.locator(".auth-forward-target img").first().getAttribute("src"), await row("林夏").locator("img").getAttribute("src"));
  await capture("forward");
  await button("关闭转发").click();
  await button("设置").click();
  await capture("account");
  await button("编辑").click();
  await capture("edit");
  await button("关闭编辑资料").click();
  await button("会话详情").click();
  await capture("details");
  await page.keyboard.press("Escape");
  await button("切换浅色").click();
  await button("好友").click();
  await page.locator(".fr-row").filter({ hasText: "林夏" }).click();
  await page.locator(".fr-photos img").waitFor();
  await capture("profile");
  await button("新的朋友").click();
  await page.getByText("已拒绝", { exact: true }).first().waitFor();
  await capture("requests");
  await button("添加好友").click();
  await page.getByLabel("对方账号").fill("10240012");
  await page.keyboard.press("Enter");
  await page.locator("dialog .auth-person-avatar img").waitFor();
  await capture("search");
  await page.keyboard.press("Escape");
  await page.locator(".fr-row").filter({ hasText: "林夏" }).click();
  await button("发消息").click();
  const editor = page.locator(".ProseMirror");
  await editor.click();
  await page.keyboard.insertText("好，就这么定了。");
  await page.keyboard.press("Enter");
  await page.getByText("好，就这么定了。", { exact: true }).last().waitFor();
  await button("收起会话列表").click();
  await capture("fold");
  await button("展开会话列表").click();
  const sidebar = page.getByRole("separator", { name: "调整会话或联系人列表宽度" });
  await sidebar.press("ArrowRight");
  assert.equal(await sidebar.getAttribute("aria-valuenow"), "288");
  await sidebar.dblclick();
  assert.equal(await sidebar.getAttribute("aria-valuenow"), "280");
  const resizer = page.getByRole("separator", { name: "调整消息输入区高度" });
  await resizer.press("Shift+ArrowUp");
  assert.equal(await resizer.getAttribute("aria-valuenow"), "84");
  await resizer.dblclick();
  await editor.click();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.insertText("这是第" + (i + 1) + "行");
    await page.keyboard.press("Shift+Enter");
  }
  assert.ok((await page.locator(".auth-composer").boundingBox()).height > 100);
  await capture("multiline");
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Backspace");
  for (const [width, height] of [[1440, 900], [1920, 1080], [680, 640], [320, 560]]) {
    await page.setViewportSize({ width, height });
    await page.locator(".auth-chat-head").waitFor();
    await capture("chat-" + width);
    await button("切换深色").click();
    await capture("dark-" + width);
    await button("切换浅色").click();
  }
  await button("表情").click();
  await page.locator(".auth-emoji-picker-surface").waitFor();
  await capture("mobile-emoji");
  await page.keyboard.press("Escape");
  await button("返回会话").click();
  await capture("mobile-list");
  await button("好友").click();
  await page.locator(".fr-row").filter({ hasText: "程野" }).click();
  await capture("mobile-profile");
  assert.equal(frames.filter(frame => frame.type === "send_message").length, 1);
  assert.deepEqual([...new Set(histories)], [42]);
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  console.log("Tide QA passed. Screenshots in " + output);
} catch (error) {
  console.log(errors, unexpected, frames.map(frame => frame.type), (await page.locator("body").innerText()).slice(0, 440));
  await capture("error");
  throw error;
} finally {
  await browser.close();
  await server.close();
}
