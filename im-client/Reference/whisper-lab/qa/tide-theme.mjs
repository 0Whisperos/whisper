import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readPaint } from "./contrast.mjs";
import { settle } from "./layout.mjs";

const paper="#191a1d", panel="#212327", wash="#2b2d32", selected="#303d4b", accent="#72ced1";
const placeholder={pseudo:"::placeholder"}, border={property:"borderTopColor"};
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const bottomLine={property:"borderBottomColor"};
const frame=(selector,focused=false)=>["Top","Right","Bottom","Left"].map(side=>
  [selector,3,null,{property:"border"+side+"Color"},focused?accent:null]);

// Measure the rendered elements after CSS transitions, without saving screenshots.
async function verify(page, checks) {
  await settle(page);
  const errors=[];
  for (const [selector, minimum, expectedBg, options, expectedFg] of checks) {
    const element=page.locator(selector).first();
    assert(await element.isVisible(), "找不到可见的 "+selector);
    const {background,foreground,ratio}=await readPaint(element, options??{});
    const label=selector+(options?.pseudo??"")+" "+(options?.property??"color");
    if (expectedBg && background!==expectedBg) errors.push(label+" 背景 "+background+"，预期 "+expectedBg);
    if (expectedFg && foreground!==expectedFg) errors.push(label+" 前景 "+foreground+"，预期 "+expectedFg);
    if (ratio<minimum) errors.push(label+" "+foreground+" / "+background+" 对比度 "+ratio.toFixed(2)+" < "+minimum);
  }
  assert(!errors.length,errors.join("\n"));
}

async function chat(page) {
  // 测试目标：验证聊天各层级、选中项、私聊气泡、引用和回执在实际底色上的对比度。
  // 构造方法：打开林夏的对话，读取末尾两条消息及其祖先合成色，聚焦搜索和输入区后复测。
  // 输入数据：14:26 带引用的回复、14:28 收到的文字、两种未读角标、草稿“看日出”。
  // 预期行为：背景符合石墨灰方案，正文至少 7:1，小字至少 4.5:1，图标和焦点边框至少 3:1。
  const mine='[data-message-id="xia-23"]', theirs='[data-message-id="xia-24"]';
  const row='.room-row[aria-current=true]';
  await verify(page,[
    [".conversation",7,paper],[".conversation-head .identity b",7,paper],
    [".directory .brand",7,panel],[".tide-rail .rail-tail button",3,"#1c1d21"],
    [".rail-destination[aria-current=page]",3,null,null,accent],
    [".rail-destination b",4.5],[".rail-destination+.rail-destination b",4.5],
    [".room-row .badge:not(.muted)",4.5],[".room-row .badge.muted",4.5],
    [row+" strong",7,selected],[row+" .room-bottom>span",4.5,selected],[row+" time",4.5,selected],
    [theirs+" .body-text",7,"#303238"],[mine+" .body-text",7,"#30485f"],
    [mine+" .quotation span",4.5],[mine+" .tide-receipt",3,paper],
    ['.date-line[data-day="14:21"] button',4.5,paper],
    [".searchbar input",4.5,wash,placeholder],[".write textarea",4.5,wash,placeholder],
    [".write .emoji-btn",3,wash],[".write",3,wash,bottomLine],[".searchbar",3,wash,bottomLine]
  ]);
  await page.getByRole("searchbox",{name:"搜索会话"}).focus();
  await verify(page,frame(".searchbar",true));
  await page.getByRole("textbox",{name:"输入消息"}).fill("看日出");
  await verify(page,[...frame(".write",true),[".write textarea",7],[".send",3,accent]]);
}

async function login(page) {
  // 测试目标：验证登录、表单校验和注册在深色模式下都可辨识。
  // 构造方法：先测未聚焦表单，输入无效账号后提交，再从错误状态切换到注册。
  // 输入数据：账号 12、空密码、登录按钮、注册账号。
  // 预期行为：面板为石墨灰，常规和焦点边框至少 3:1，提示、错误和主要操作文字至少 4.5:1。
  await verify(page,[
    [".log-access h1",7,panel],[".log-options label",4.5,panel],[".log-demo-text",4.5,panel],
    [".log-primary",4.5,accent],[".log-eye",3],[".log-field-inner input",4.5,null,placeholder],
    ...frame(".log-field-inner"),...frame(".log-field-inner:has(#log-pass)")
  ]);
  await page.getByPlaceholder("8–12 位数字账号").fill("12");
  await verify(page,[...frame(".log-field-inner:focus-within",true),[".log-field-inner input",7]]);
  await button(page,"登录").click();
  await page.getByRole("alert").waitFor();
  await verify(page,[[".log-error",4.5,panel]]);
  await button(page,"注册账号").click();
  await verify(page,[['.log-sheet[data-page="register"] h1',7,panel],[".log-primary",4.5,accent]]);
}

async function contacts(page) {
  // 测试目标：验证好友资料、收到的申请和添加好友对话框的层级及辅助文字。
  // 构造方法：打开资料页，切到新的朋友，核对待处理记录，再搜索和填写验证信息。
  // 输入数据：林夏资料、两条待处理申请、演示账号 00100002 和验证消息“你好”。
  // 预期行为：主区与列表层次和聊天一致，角标、验证信息、选中行、主按钮及控件有足够对比度。
  await verify(page,[
    [".fr-directory h1",7,panel],[".fr-profile-head h2",7,paper],[".fr-info dt",4.5,paper],
    [".fr-profile-head .action",4.5,accent],[".fr-inbox .badge",4.5],
    [".fr-row[aria-current=true] b",4.5,selected],[".fr-directory .searchbar input",4.5,wash,placeholder],
    [".fr-directory .searchbar",3,wash,bottomLine]
  ]);
  await button(page,"新的朋友").click();
  await page.locator(".fr-requests").waitFor();
  await verify(page,[
    [".fr-inbox",4.5,selected],[".fr-tabs input",3,null,border],
    [".fr-request-info time",4.5,paper],[".fr-request-info p",4.5,paper],[".fr-response .action",4.5,accent]
  ]);
  await button(page,"添加好友").click();
  await page.getByRole("dialog").waitFor();
  await verify(page,[[".fr-dialog h2",7,panel],[".fr-dialog .searchbar input",4.5,null,placeholder],
    [".fr-dialog form .action",4.5,accent],...frame(".fr-dialog .searchbar",true)]);
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("searchbox").fill("00100002");
  await button(dialog,"搜索").click();
  await button(dialog,"添加好友").click();
  const note=dialog.getByRole("textbox",{name:"验证信息"});
  await verify(page,[...frame("#verification",true),["#verification",4.5,null,placeholder]]);
  await note.fill("你好");
  await note.press("Tab");
  await verify(page,[...frame("#verification"),["#verification",7],[".fr-note-label span",4.5,panel]]);
}

async function themes(page) {
  // 测试目标：确认总览、跟随系统、切换外观和各方案独立配色。
  // 构造方法：在深色总览选跟随系统，将系统改为浅色再改回，依次进入三个聊天页切换外观。
  // 输入数据：潮汐、页间、接力，深色 → 浅色 → 深色。
  // 预期行为：深色总览与潮汐同步，浅色原样保留，页间和接力不继承潮汐的深色底。
  await verify(page,[[".gallery h1",7,panel],[".concept-tide p",4.5,panel],
    [".concept-tide .entry-links a",4.5,panel,null,accent]]);
  await button(page,"跟随系统").click();
  for(const [colorScheme,background] of [["light","#ffffff"],["dark",panel]]){
    await page.emulateMedia({colorScheme});
    await page.locator('[data-theme="'+colorScheme+'"] .gallery').waitFor();
    await verify(page,[[".gallery h1",7,background]]);
  }
  for(const [id,light,dark] of [["tide","#ffffff",paper],["folio","#fbf8f1","#272421"],["relay","#ffffff","#1c1e28"]]){
    await page.locator(".concept-"+id+' .entry-links a[href$="/chat"]').click();
    await page.locator(".conversation").waitFor();
    await verify(page,[[".conversation",7,dark]]);
    await button(page,"切换浅色").click();
    await verify(page,[[".conversation",7,light]]);
    await button(page,"切换深色").click();
    await verify(page,[[".conversation",7,dark]]);
    await button(page,"返回方案选择").click();
    await page.locator(".gallery").waitFor();
  }
}

const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true, args:["--disable-background-networking","--disable-component-update","--disable-sync"]
});
try {
  for(const [route,test] of [["tide/chat",chat],["tide/login",login],["tide/contacts",contacts],["gallery",themes]]) {
    const context=await browser.newContext({offline:true,serviceWorkers:"block",reducedMotion:"reduce",
      locale:"zh-CN",viewport:{width:1120,height:720},colorScheme:"dark"});
    const errors=[];
    try {
      const page=await context.newPage();
      page.setDefaultTimeout(5000);
      page.on("pageerror",error=>errors.push(error.message));
      page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
      await page.goto(new URL("../index.html?theme=dark#"+route,import.meta.url).href);
      await test(page);
    } catch(error) {errors.push(error.stack||String(error))}
    finally {await context.close()}
    if(errors.length){
      console.error("✗ "+route+"\n"+errors.join("\n"));
      process.exitCode=1;
    } else console.log("✓ "+route+" 深色主题与对比度");
  }
} finally {await browser.close()}
