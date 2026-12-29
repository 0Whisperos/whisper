import assert from "node:assert/strict";
import { settle } from "./layout.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const editor = page => page.getByRole("textbox", { name: "输入消息", exact: true });

async function login(page, url) {
  // 测试目标：检查登录校验、键盘小游戏、深浅外观和演示登录是否能串联使用。
  // 构造方法：提交无效账号，再将焦点移到恐龙，开始和暂停，换到深色并进入聊天。
  // 输入数据：账号 123、空格键、上方向键、Esc、深色、使用演示账号。
  // 预期行为：出现校验提示，游戏响应按键并暂停，演示登录后深色保持且输入框可用。
  await page.goto(url);
  await page.getByPlaceholder("8–12 位数字账号").fill("123");
  await button(page, "登录").click();
  await page.getByRole("alert").filter({ hasText: "账号" }).waitFor();
  await button(page, /小恐龙游戏，开始游戏/).focus();
  await page.keyboard.press("Space");
  await button(page, /小恐龙游戏，跳跃/).waitFor();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  await button(page, /小恐龙游戏，继续游戏/).waitFor();
  await button(page, "深色").click();
  await page.locator('[data-theme="dark"]').waitFor();
  await button(page, /使用演示账号/).click();
  await page.waitForURL(/\/chat$/);
  await editor(page).waitFor();
  await page.locator('[data-theme="dark"] .chat-view').waitFor();
  await settle(page);
  await button(page, "切换浅色").click();
  await page.locator('[data-theme="light"] .chat-view').waitFor();
}

async function conversation(page) {
  // 测试目标：验证鼠标回复、换行、跨会话草稿隔离与发送后清空。
  // 构造方法：右键引用林夏的一句话，输入两行，切到群聊再切回，按 Enter 发送。
  // 输入数据：日出原话、“船票买好了”、Shift+Enter、“我带三脚架。”、Alt+上下键。
  // 预期行为：群聊保持空编辑框，切回恢复两行原文与引用，发送后只新增一条消息且草稿为空。
  const thread = page.locator(".thread");
  const input = editor(page);
  const original = thread.locator('[data-message-id="xia-22"]');
  const count = await thread.locator("[data-message-id]").count();
  await original.getByText("对，从这边刚好能拍到日出", { exact: true }).click({ button: "right" });
  await button(page.getByRole("menu"), "回复").click();
  await button(page, "取消回复").waitFor();
  await input.fill("船票买好了");
  await input.press("Shift+Enter");
  await page.keyboard.insertText("我带三脚架。");
  const text = "船票买好了\n我带三脚架。";
  assert.equal(await input.inputValue(), text);
  await page.keyboard.press("Alt+ArrowDown");
  await thread.locator('[data-message-id="walk-1"]').waitFor();
  assert.equal(await input.inputValue(), "");
  await page.keyboard.press("Alt+ArrowUp");
  await original.waitFor();
  assert.equal(await input.inputValue(), text);
  await button(page, "取消回复").waitFor();
  await input.press("Enter");
  const sent = thread.locator("[data-message-id]").filter({ hasText: "我带三脚架。" });
  await sent.waitFor();
  assert.match(await sent.innerText(), /从这边刚好能拍到日出/);
  assert.equal(await thread.locator("[data-message-id]").count(), count + 1);
  assert.equal(await input.inputValue(), "");
}

async function photoAndRecall(page) {
  // 测试目标：验证照片查看、转发与本人撤回均能从真实的消息操作完成。
  // 构造方法：放大海岸图后退出，右键转发照片，等到前一轮回复已发送后撤回它。
  // 输入数据：林夏发来的海岸图、转发目标温禾、包含“我带三脚架。”的本人回复。
  // 预期行为：缩放显示 125%，Esc 关闭查看器，转发给指定好友，撤回后原消息替换为提示。
  const thread = page.locator(".thread");
  const photo = button(thread.locator('[data-message-id="xia-21"]'), "查看聊天图片");
  await photo.click();
  const viewer = page.getByRole("dialog", { name: "图片查看器" });
  await button(viewer, "放大").click();
  await viewer.getByText("125%", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "hidden" });
  await photo.click({ button: "right" });
  await button(page.getByRole("menu"), "转发").click();
  await button(page.getByRole("dialog", { name: "转发给" }), "温禾").click();
  await page.getByText("已转发给温禾", { exact: true }).waitFor();
  const own = thread.locator("[data-message-id]").filter({ hasText: "我带三脚架。" });
  await own.locator('[aria-label="已发送"], [aria-label="已送达"], [aria-label="已读"]').waitFor({ state: "attached" });
  await own.getByText(/我带三脚架。/).click({ button: "right" });
  await button(page.getByRole("menu"), "撤回").click();
  await thread.getByText("你撤回了一条消息", { exact: true }).waitFor();
}

async function distinctNavigation(page, variant) {
  // 测试目标：验证三种不同的导航方式确实能进入指定会话。
  // 构造方法：潮汐筛选未读，页间展开索引，接力通过已打开标签切换。
  // 输入数据：未读筛选与下一条未读、全部会话与周末散步社、周末散步社标签。
  // 预期行为：三种操作均打开同一个群聊，主区显示群里发来的照片和最后的集合时间。
  if (variant === "tide") {
    await button(page, /^未读/).click();
    await button(page, "下一条未读").click();
  } else if (variant === "folio") {
    await button(page, "全部会话").click();
    await button(page.getByRole("navigation", { name: "会话", exact: true }), "周末散步社").click();
  } else {
    await page.getByRole("tab", { name: "周末散步社" }).click();
  }
  const thread = page.locator(".thread");
  await thread.getByText("周日九点，钟楼底下集合？", { exact: true }).waitFor();
  await thread.locator('img[src$="walk.jpg"]').waitFor();
  if (variant === "tide") await button(page, "全部").click();
  await page.keyboard.press("Alt+ArrowUp");
  await thread.locator('[data-message-id="xia-22"]').waitFor();
}

async function searchAndRetry(page) {
  // 测试目标：检查聊天搜索跳转、全局快捷查找和失败重试。
  // 构造方法：在当前聊天定位较早的一条消息并返回，再用全局查找切到何川，重试原消息。
  // 输入数据：Ctrl+F 搜索“尾巴”、Ctrl+K 查找“何川”、点击“重试发送”。
  // 预期行为：找到唯一的旧消息，能返回原位置；失败项原地变为已读，未新增重复消息。
  const search = page.getByRole("searchbox", { name: "输入关键词" });
  await page.keyboard.press("Control+f");
  await search.fill("尾巴");
  await page.getByRole("dialog").getByText(/尾巴糊成了一道闪电/).waitFor();
  await search.press("Enter");
  await button(page, "返回原位置").click();
  await page.keyboard.press("Control+k");
  await search.fill("何川");
  await search.press("Enter");
  const failed = page.locator('[data-message-id="he-5"]');
  await button(failed, "重试发送").click();
  await failed.locator('[aria-label="已读"]').waitFor({ state: "attached" });
  assert.equal(await page.locator(".thread").getByText("我四点过去，顺手带给你", { exact: true }).count(), 1);
}

export async function exercise(page, url, variant) {
  await login(page, url);
  await distinctNavigation(page, variant);
  await conversation(page);
  await photoAndRecall(page);
  await searchAndRetry(page);
  await settle(page);
}
