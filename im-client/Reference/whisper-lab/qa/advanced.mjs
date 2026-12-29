import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { settle } from "./layout.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: typeof name === "string" });
const dialog = (page, name) => page.getByRole("dialog", { name, exact: true });
const input = page => page.getByRole("textbox", { name: "输入消息", exact: true });
const thread = page => page.locator(".thread");
const asset = name => fileURLToPath(new URL("../media/" + name, import.meta.url));
const photo = (await readFile(asset("a1.jpg"))).toString("base64");
const failures = [];
let runs = 0;

async function images(page) {
  // 测试目标：确保粘贴与文件选择均支持图片、文字、表情合并发送，不使用系统剪贴板。
  // 构造方法：先派发带测试图片的剪贴板事件，再通过文件选择器附图，分别编辑并发送。
  // 输入数据：a1.jpg、walk.jpg、两条图注和恐龙表情。
  // 预期行为：两次均出现预览，发出后图片可解码、图注含表情、草稿与附件都已清空。
  for (const text of ["刚才粘贴的照片", "选中的散步照"]) {
    const editor = input(page);
    if (text === "刚才粘贴的照片") {
      await editor.focus();
      await editor.evaluate((field, base64) => {
        const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
        const clipboardData = new DataTransfer();
        clipboardData.items.add(new File([bytes], "paste.jpg", { type: "image/jpeg" }));
        field.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
      }, photo);
    } else {
      const chooser = page.waitForEvent("filechooser");
      await button(page, "发送图片").click();
      await (await chooser).setFiles(asset("walk.jpg"));
    }
    await page.getByAltText("待发送的图片").waitFor();
    await editor.fill(text);
    await editor.press("End");
    await button(page, "表情").click();
    await button(dialog(page, "选择表情"), "🦖").click();
    assert.equal(await editor.inputValue(), text + "🦖");
    await button(page, "发送消息").click();
    const sent = thread(page).locator("[data-message-id]").filter({ hasText: text + "🦖" });
    await sent.getByAltText("聊天图片").evaluate(image => image.decode());
    assert.equal(await editor.inputValue(), "");
    assert.equal(await page.getByAltText("待发送的图片").count(), 0);
  }
}

async function ime(page) {
  // 测试目标：确认中文输入法尚在选词时 Enter 不触发发送。
  // 构造方法：在输入框编辑文字，派发两种合成键盘事件，结束合成后按一次普通回车。
  // 输入数据：“灯塔见”、isComposing=true 的 Enter 和 keyCode=229 的 Enter。
  // 预期行为：两次选词事件都保留草稿，普通回车仅发出一条。
  const field = input(page);
  await field.fill("灯塔见");
  await field.evaluate(el => {
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    for (const event of [{ isComposing: true, keyCode: 13 }, { isComposing: false, keyCode: 229 }]) {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true, ...event }));
    }
    el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "灯塔见" }));
  });
  const sent = thread(page).getByText("灯塔见", { exact: true });
  assert.equal(await sent.count(), 0);
  assert.equal(await field.inputValue(), "灯塔见");
  await field.press("Enter");
  await sent.waitFor();
  assert.equal(await sent.count(), 1);
}

async function narrow(page) {
  // 测试目标：检查最小窗口的会话单页或抽屉、空会话与草稿恢复。
  // 构造方法：在林夏对话写草稿，打开会话列表选温禾，再从列表切回林夏。
  // 输入数据：320×560 视口、“海边见”、空会话温禾、原会话林夏。
  // 预期行为：列表每次选中后关闭，空会话可主动问候，原会话草稿及发送按钮仍可用。
  await input(page).fill("海边见");
  for (const name of ["温禾", "林夏"]) {
    await button(page, "会话列表").click();
    const list = page.url().endsWith("#tide/chat")
      ? page.getByRole("navigation",{name:"会话",exact:true}) : dialog(page, "会话");
    await button(list, name).click();
    await list.waitFor({ state: "hidden" });
    if (name === "温禾") {
      await button(page, "写下第一句话").click();
      assert.equal(await input(page).inputValue(), "你好呀！");
    }
  }
  assert.equal(await input(page).inputValue(), "海边见");
  await button(page, "发送消息").click();
  await thread(page).getByText("海边见", { exact: true }).waitFor();
}

async function flags(page) {
  // 测试目标：验证右键会话菜单的置顶、免打扰和手动未读状态相互独立。
  // 构造方法：依次开启三项，重新打开菜单检查反向操作，再打开并阅读。
  // 输入数据：周然会话、“置顶聊天”“消息免打扰”“标为未读”。
  // 预期行为：列表位置提升，反向操作齐全，读后可再次标未读且不丢失其他状态。
  const row = button(page, "周然");
  const menu = page.getByRole("menu");
  for (const label of ["置顶聊天", "消息免打扰", "标为未读"]) {
    await row.click({ button: "right" });
    await button(menu, label).click();
  }
  assert.equal(await page.locator("[data-room-id]").nth(1).getAttribute("aria-label"), "周然");
  await row.click({ button: "right" });
  await button(menu, "取消置顶").waitFor();
  await button(menu, "开启提醒").waitFor();
  await button(menu, "打开并阅读").click();
  await thread(page).getByText(/喝起来像桃子/).waitFor();
  await row.click({ button: "right" });
  for (const name of ["标为未读", "取消置顶", "开启提醒"]) await button(menu, name).waitFor();
}

async function registration(page) {
  // 测试目标：确认本地注册的错误提示、成功反馈和账号回填。
  // 构造方法：输入两次不一致的虚构口令，修正后注册，从成功页返回登录。
  // 输入数据：昵称“小海盐”、两个不同的模拟密码、页面显示的八位账号。
  // 预期行为：错误不会提交，成功后显示的账号被准确回填，密码框始终清空。
  await button(page, "注册账号").click();
  await page.getByPlaceholder("最多 15 个字符").fill("小海盐");
  await page.getByPlaceholder("设置密码").fill("demo-only-42");
  const confirm = page.getByPlaceholder("请再次输入密码");
  await confirm.fill("typo");
  await button(page, "注册").click();
  await page.getByRole("alert").filter({ hasText: "不一致" }).waitFor();
  await confirm.fill("demo-only-42");
  await button(page, "注册").click();
  const account = await page.getByText(/^\d{8}$/).innerText();
  await button(page, "去登录").click();
  assert.equal(await page.getByPlaceholder("8–12 位数字账号").inputValue(), account);
  assert.equal(await page.getByPlaceholder("请输入密码").inputValue(), "");
}

async function focusAfterEscape(page, control, overlay, target = control) {
  await control.click();
  await overlay.waitFor();
  await page.keyboard.press("Escape");
  await overlay.waitFor({ state: "hidden" });
  await settle(page);
  assert(await target.evaluate(element => document.activeElement === element),
    `应归焦到 ${await target.getAttribute("aria-label")}，实际为 ${await page.evaluate(() => document.activeElement?.tagName)}`);
}

async function escape(page) {
  // 测试目标：确保键盘关闭搜索与表情面板后仍可继续聊天。
  // 构造方法：分别从标题栏和输入区打开浮层，用 Esc 关闭并检查当前焦点。
  // 输入数据：搜索聊天记录、表情、两次 Escape。
  // 预期行为：搜索归焦触发按钮，表情归焦文本编辑器。
  await focusAfterEscape(page, button(page, "搜索聊天记录"), dialog(page, "搜索聊天记录"));
  await focusAfterEscape(page, button(page, "表情"), dialog(page, "选择表情"), input(page));
}

async function viewerFocus(page) {
  // 测试目标：确保关闭图片查看器后键盘用户可以继续在原处操作。
  // 构造方法：先直接点击海岸图，再用同一图片的右键菜单打开；每次均按 Esc 退出并检查焦点。
  // 输入数据：林夏的海岸图、右键菜单中的“查看图片”和 Escape。
  // 预期行为：两次均归焦到原图片按钮，包括右键菜单已被销毁的情况。
  const trigger = button(thread(page).locator('[data-message-id="xia-21"]'), "查看聊天图片");
  const viewer = dialog(page, "图片查看器");
  await focusAfterEscape(page, trigger, viewer);
  await trigger.click({ button: "right" });
  await focusAfterEscape(page, button(page.getByRole("menu"), "查看图片"), viewer, trigger);
}

async function tabs(page) {
  // 测试目标：检查接力的标签重排与只读会话预览。
  // 构造方法：拖动第三个标签到首位，从快速查找里预览一个尚未打开的联系人，再退出预览。
  // 输入数据：周然、林夏、搜索何川、点击预览和 Escape。
  // 预期行为：标签顺序改变，预览展示目标原文，关闭后仍在林夏，标签数不增加。
  const tab = name => page.getByRole("tab", { name, exact: true });
  await tab("周然").dragTo(tab("林夏"));
  assert.deepEqual(await page.getByRole("tab").allTextContents(), ["周然", "林夏", "周末散步社"]);
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox", { name: "输入关键词" }).fill("何川");
  await button(dialog(page, "快速查找"), "预览").click();
  await dialog(page, "预览会话").getByText(/我四点过去/).waitFor();
  await page.keyboard.press("Escape");
  await dialog(page, "预览会话").waitFor({ state: "hidden" });
  assert.equal(await tab("林夏").getAttribute("aria-selected"), "true");
  assert.equal(await page.getByRole("tab").count(), 3);
}

async function compare(page) {
  // 测试目标：确认接力的对照阅读只允许主会话发送，反复交换不会覆盖任一方草稿。
  // 构造方法：在默认窗口填写林夏的草稿，选周然作对照，交换后写另一条草稿并来回交换。
  // 输入数据：1120×720、“相机带好了”、“给我留个靠窗的位置”、周然与林夏。
  // 预期行为：每次调换后主区、侧栏和输入框对应正确，只向主会话发送，另一边的草稿完整保留。
  const editor = input(page);
  await editor.fill("相机带好了");
  await button(page, "对照阅读").click();
  const reference = page.getByRole("combobox", { name: "选择对照会话" });
  await reference.selectOption({ label: "周然" });
  await page.getByRole("complementary").getByText(/喝起来像桃子/).waitFor();
  const swap = button(page, "交换主次会话");
  await swap.click();
  assert.equal(await reference.inputValue(), "xia");
  assert.equal(await editor.inputValue(), "");
  await editor.fill("给我留个靠窗的位置");
  await swap.click();
  assert.equal(await editor.inputValue(), "相机带好了");
  assert.equal(await reference.inputValue(), "ran");
  await swap.click();
  assert.equal(await editor.inputValue(), "给我留个靠窗的位置");
  await editor.press("Enter");
  await thread(page).getByText("给我留个靠窗的位置", { exact: true }).waitFor();
  await swap.click();
  assert.equal(await editor.inputValue(), "相机带好了");
  assert.equal(await thread(page).getByText("给我留个靠窗的位置", { exact: true }).count(), 0);
  await page.getByRole("complementary").getByText("给我留个靠窗的位置", { exact: true }).waitFor();
}

async function game(page) {
  // 测试目标：确认恐龙跑酷能计分、碰撞结束并重新开始。
  // 构造方法：点击开始后不跳跃，等待第一处障碍触发碰撞，读取最高分并重开暂停。
  // 输入数据：开始游戏、再跑一次、Escape。
  // 预期行为：首轮得到正分，重开后分数回落、最高分保留，Esc 可暂停。
  await button(page, /小恐龙游戏，开始游戏/).click();
  const restart = button(page, /小恐龙游戏，再跑一次/);
  await restart.waitFor();
  const score = page.locator(".log-score");
  const first = Number((await score.textContent()).slice(-5));
  assert(first > 0);
  await restart.click();
  await button(page, /小恐龙游戏，跳跃/).waitFor();
  await page.keyboard.press("Escape");
  await button(page, /小恐龙游戏，继续游戏/).waitFor();
  const result = await score.textContent();
  assert(result.includes("最高 " + first) && Number(result.slice(-5)) < first, result);
}

async function run(browser, variant, fn) {
  const name = variant + "/" + fn.name;
  const problems = new Set();
  const context = await browser.newContext({
    locale: "zh-CN", offline: true, serviceWorkers: "block",
    viewport: fn === narrow ? { width: 320, height: 560 } : { width: 1120, height: 720 },
  });
  try {
    await context.route(/^(?!file:|data:|blob:).+/, route => {
      problems.add("外部请求 " + route.request().url());
      return route.abort("blockedbyclient");
    });
    await context.routeWebSocket("**/*", socket => { problems.add("外部连接 " + socket.url()); return socket.close(); });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.setDefaultNavigationTimeout(30000);
    page.on("pageerror", error => problems.add(error.stack || error.message));
    page.on("console", msg => { if (msg.type() === "error") problems.add(msg.text()); });
    const url = new URL("../index.html?theme=light", import.meta.url);
    url.hash = variant + ([registration, game].includes(fn) ? "/login" : "/chat");
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    await settle(page);
    await fn(page);
  } catch (error) {
    problems.add(error.stack || String(error));
  } finally {
    await context.close();
  }
  runs++;
  if (problems.size) {
    failures.push(name);
    console.error(`✗ ${name}\n${[...problems].join("\n")}`);
  } else console.log("✓ " + name);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND"],
});
try {
  const filters = process.argv.slice(2);
  for (const variant of ["tide", "folio", "relay"]) {
    for (const fn of [viewerFocus, images, ime, narrow, flags, registration, escape, game, ...(variant === "relay" ? [tabs, compare] : [])]) {
      if (!filters.length || filters.includes(fn.name)) await run(browser, variant, fn);
    }
  }
} finally {
  await browser.close();
}
console.log(`共 ${runs} 组，通过 ${runs - failures.length} 组。失败项目 ${failures.join(", ") || "无"}`);
if (!runs || failures.length) process.exitCode = 1;
