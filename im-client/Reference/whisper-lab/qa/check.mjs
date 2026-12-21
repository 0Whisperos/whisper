import { access, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { auditLayout, settle } from "./layout.mjs";
import { exercise } from "./flows.mjs";

const lab = fileURLToPath(new URL("../", import.meta.url));
const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const variants = ["tide", "folio", "relay"];
const sizes = [[1120, 720], [320, 560], [768, 640], [1440, 900], [1920, 1080]];
const captureAll = process.argv.includes("--all");
const failures = [];
let checks = 0;
let captures = 0;

function entry(variant, screen, theme) {
  const url = new URL("../index.html", import.meta.url);
  url.searchParams.set("theme", theme);
  url.hash = `${variant}/${screen}`;
  return url.href;
}

async function isolatedCase(browser, label, viewport, run) {
  const errors = new Set();
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, locale: "zh-CN",
    offline: true, serviceWorkers: "block",
  });
  try {
    await context.route("**/*", async route => {
      const url = route.request().url();
      if (/^(file|blob|data):/.test(url)) return route.continue();
      errors.add(`禁止访问外部资源 ${url}`);
      await route.abort("blockedbyclient");
    });
    await context.routeWebSocket("**/*", async socket => {
      errors.add(`禁止连接 WebSocket ${socket.url()}`);
      await socket.close();
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(30000);
    page.setDefaultTimeout(15000);
    page.on("pageerror", error => errors.add(error.stack || error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.add(message.text());
    });
    page.on("requestfailed", request => {
      errors.add(`${request.failure()?.errorText} ${request.url().slice(0, 180)}`);
    });
    await run(page);
  } catch (error) {
    errors.add(error.stack || String(error));
  } finally {
    await context.close();
  }
  checks++;
  if (errors.size) {
    failures.push(label);
    console.error(`✗ ${label}\n${[...errors].join("\n")}`);
  }
}

async function layouts(browser) {
  // 测试目标：检查三款原型在独立离线启动时的主题、视口、内容、资源和可操作性。
  // 构造方法：逐组新建无网络浏览器上下文，打开本地入口，等待字体和图片就绪，截图并核对几何边界。
  // 输入数据：三版登录与聊天、潮汐好友及申请、深浅两色，以及从 320×560 到 1920×1080 的五档尺寸。
  // 预期行为：80 组均无脚本错误、外网请求、缺图及页面越界，默认保存 16 张 1120×720 实际界面。
  for (const variant of variants) {
    for (const screen of variant==="tide" ? ["login","chat","contacts","requests"] : ["login","chat"]) {
      for (const theme of ["light", "dark"]) {
        const name = `${variant}-${screen}-${theme}`;
        for (const [width, height] of sizes) {
          const size = `${width}x${height}`;
          await isolatedCase(browser, `${name} ${size}`, { width, height }, async page => {
            await page.goto(entry(variant, screen, theme));
            await page.locator(`[data-variant="${variant}"][data-theme="${theme}"]`).waitFor();
            await settle(page);
            if (width === 1120 || captureAll) {
              const path = width === 1120
                ? join(lab, "previews", name + ".jpg")
                : join(lab, ".tmp", "shots", `${name}-${size}.jpg`);
              await page.screenshot({ path, quality: 92, animations: "disabled", caret: "hide" });
              captures++;
            }
            await auditLayout(page, screen);
          });
        }
        console.log(`已检查 ${name} 的 ${sizes.length} 个窗口尺寸`);
      }
    }
  }
}

for (const file of [chrome, join(lab, "offline", "whisper.js"), join(lab, "offline", "whisper.css")]) {
  await access(file).catch(() => { throw new Error(`找不到 ${file}，请先构建原型并检查 CHROME_PATH。`); });
}
await mkdir(join(lab, "previews"), { recursive: true });
if (captureAll) await mkdir(join(lab, ".tmp", "shots"), { recursive: true });

// launch creates a throwaway user data directory. Never attach to a user's Chrome session.
const browser = await chromium.launch({
  executablePath: chrome, headless: true,
  args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND"],
});
try {
  if (!process.argv.includes("--flows-only")) await layouts(browser);
  if (!process.argv.includes("--screens-only")) {
    for (const variant of variants) {
      await isolatedCase(browser, `${variant} 操作流程`, { width: 1120, height: 720 },
        page => exercise(page, entry(variant, "login", "light"), variant));
    }
  }
} finally {
  await browser.close();
}
console.log(`检查 ${checks} 组，保存 ${captures} 张截图，失败 ${failures.length} 组。`);
if (failures.length) process.exitCode = 1;
