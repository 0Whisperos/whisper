import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { settle } from "./layout.mjs";

const variants = ["tide", "folio", "relay"];
const preview = fileURLToPath(new URL("../previews/", import.meta.url));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--disable-background-networking", "--disable-component-update", "--disable-sync"],
});
const results = new Set();
const context = await browser.newContext({ viewport: {width: 1440, height: 900}, offline: true, locale:"zh-CN", colorScheme:"light" });
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", error => results.add(error.message));
page.on("console", msg => { if(msg.type()==="error") results.add(msg.text()) });
const entry = new URL("../Whisper.html", import.meta.url);
await context.route("**/*",route=>{
  const url=route.request().url();
  if(url.startsWith(entry.href)||/^(blob:|data:)/.test(url))return route.continue();
  results.add("单文件额外请求 "+url);
  return route.abort();
});
const btn = name=>page.getByRole("button",{name,exact:true});
async function capture(name){
  await settle(page);
  const valid=await page.evaluate(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0&&i.src.startsWith("data:image/")));
  assert(valid,name+" 中有未内嵌或未完成加载的图片");
  await page.screenshot({path:preview+name+".jpg",quality:93,animations:"disabled",caret:"hide"});
}

async function gallery(){
  // 测试目标：验证三种方案的单文件入口以及内嵌预览和字体。
  // 构造方法：断网打开单文件，依次点选主界面和主题按钮，检查全部资源解码状态。
  // 输入数据：三款登录和聊天截图、浅色、深色、跟随系统。
  // 预期行为：两个视图各有三张可用预览，字体就绪，浏览器无单文件外请求。
  await page.goto(entry.href);
  await page.locator(".concepts").waitFor();
  await capture("gallery");
  assert.equal(await page.locator(".concepts .shot").count(),3);
  await page.locator(".concept-tide .harbor-scene").waitFor();
  // The thumbnail uses the same moving scene as the login, including the dusk tween.
  await page.locator('.concept-tide .harbor-scene[data-phase=night]').waitFor();
  await page.waitForFunction(()=>{
    const scene=document.querySelector(".concept-tide .harbor-scene");
    const progress=Number(getComputedStyle(scene).getPropertyValue("--h-light"));
    return progress>.12&&progress<.94;
  });
  await btn("聊天").click();
  await capture("gallery-chat");
  await btn("深色").click();
  await page.locator('[data-theme="dark"]').waitFor();
  await capture("gallery-dark");
  await btn("跟随系统").click();
  const assets=await page.evaluate(async()=>{
    const urls=Object.values(window.__WHISPER_ASSETS__);
    await Promise.all(urls.map(url=>{const image=new Image();image.src=url;return image.decode()}));
    await Promise.all([document.fonts.load("600 16px Manrope"),document.fonts.load("500 16px Fraunces")]);
    return [Object.keys(window.__WHISPER_ASSETS__),Array.from(document.fonts).filter(f=>f.status==="loaded").length];
  });
  assert(assets[1]>=2);
  for(const variant of variants)for(const view of ["chat","login"])for(const theme of ["light","dark"]){
    assert(assets[0].includes(`previews/${variant}-${view}-${theme}.jpg`));
  }
  assert(assets[0].includes("media/sea.jpg"));
}

async function contacts(){
  // 测试目标：验证独立文件中管理好友、浏览相册、处理申请及新会话首条消息的头像。
  // 构造方法：查看照片，接受顾远后进入空会话，发送首条消息并对比功能栏头像，再重新打开申请页。
  // 输入数据：林夏的相册、顾远的待处理申请、演示账号发出的「你好呀！」、#tide/requests。
  // 预期行为：新会话使用功能栏同一张内嵌圆角头像，位于气泡右侧，刷新后模拟申请恢复原状。
  await page.getByRole("link",{name:"好友管理"}).click();
  await btn("查看共享图片 1").click();
  await page.getByRole("dialog",{name:"图片查看器"}).getByRole("img").waitFor();
  await page.keyboard.press("Escape");
  await btn("新的朋友").click();
  const gu=page.getByRole("article",{name:"顾远"});
  await gu.getByRole("button",{name:"同意"}).click();
  await gu.getByRole("button",{name:"查看资料"}).click();
  await btn("发消息").click();
  await btn("写下第一句话").click();
  await btn("发送消息").click();
  await page.locator(".thread").getByText("你好呀！").waitFor();
  const avatar=page.locator(".thread .msg.own .avatar img");
  await avatar.waitFor();
  assert(await avatar.evaluate(async img=>{
    await img.decode();
    const bubble=img.closest(".msg").querySelector(".bubble");
    return img.currentSrc.startsWith("data:image/") &&
      img.currentSrc===document.querySelector(".rail-self .avatar img").currentSrc &&
      getComputedStyle(img).borderTopLeftRadius==="6px" &&
      img.getBoundingClientRect().left>bubble.getBoundingClientRect().right;
  }),"新会话首条消息应在右侧显示当前账号的内嵌圆角头像");
  await page.goto(entry.href+"#tide/requests");
  await page.reload();
  await gu.getByRole("button",{name:"同意"}).waitFor();
  await btn("返回方案选择").click();
  await page.locator(".concepts").waitFor();
}

async function journey(variant){
  // 测试目标：核对单文件中每个入口的交互，补充三版独有场景的实机截图。
  // 构造方法：从方案选择点击登录，取演示账号，操作未读、日期索引或并排阅读，返回重选。
  // 输入数据：散步社未读、林夏周三的聊天记录、另一会话的预览与切换。
  // 预期行为：每次导航到正确方案，界面可操作，单文件可独立承担完整演示。
  await page.locator(".concept-"+variant+" .entry-links").getByRole("link",{name:"体验登录"}).click();
  await page.getByRole("button",{name:/使用演示账号/}).click();
  await page.locator(".chat-view."+variant).waitFor();
  await settle(page);
  if(variant==="tide"){
    await page.getByRole("button",{name:/^未读/}).click();
    await btn("下一条未读").click();
    await page.locator('[data-message-id="walk-11"]').waitFor();
    await page.locator('[data-message-id="walk-11"] .bubble').click({button:"right"});
    await page.getByRole("menu").getByRole("button",{name:"回复",exact:true}).click();
    await page.locator("textarea").fill("我来带相机，钟楼见！");
    await capture("tide-reply");
  }else if(variant==="folio"){
    await page.getByRole("navigation",{name:"日期索引"}).getByText("周三",{exact:true}).click();
    await btn("返回原位置").waitFor();
    await btn("返回原位置").click();
    await btn("专注阅读").click();
    await btn("退出专注阅读").waitFor();
    await capture("folio-focus");
    await page.keyboard.press("Escape");
  }else{
    await btn("对照阅读").click();
    await btn("交换主次会话").waitFor();
    await btn("切换深色").click();
    await capture("relay-compare");
  }
  await btn("返回方案选择").first().click();
  await page.locator(".concepts").waitFor();
}

try{
  await mkdir(preview,{recursive:true});
  await gallery();
  await contacts();
  for(const variant of variants)await journey(variant);
  await page.goto(entry.href+"#credits");
  await page.getByRole("heading",{name:"素材来源与许可"}).waitFor();
  assert.deepEqual([...results],[]);
  console.log("通过单文件总览与三版操作，所有图片和字体均可离线使用。");
}finally{
  await browser.close();
}
