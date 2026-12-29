import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { settle } from "./layout.mjs";
import { lookup, narrowFriends, requests, switchViews } from "./tide-friends.mjs";
import { cycle, reduced } from "./tide-harbor.mjs";

const button=(page,name)=>page.getByRole("button",{name,exact:true});
const preview=fileURLToPath(new URL("../previews/",import.meta.url));

async function resize(page) {
  // 测试目标：验证实际命中拖动区、键盘微调、双击复位以及侧栏打开时的尺寸约束。
  // 构造方法：沿主栏、列表和输入区三条边拖动，使用 Shift 及 Home/End，再重新设定窗口大小。
  // 输入数据：主栏 +72，列表 +60，输入区上拖 50，放大后输入 a，主窗缩到 680×560，再还原。
  // 预期行为：分隔条的实际尺寸随指针改变，单行草稿复位后恢复原高度，聊天宽度始终至少 360px。
  const handle=name=>page.getByRole("separator",{name,exact:true});
  for(const [name,delta,original] of [["调整功能栏宽度",72,56],["调整列表宽度",60,280],["调整输入区高度",50,60]]) {
    const horizontal=name.endsWith("高度");
    const rowHeight=async()=> (await page.locator(".input-row").boundingBox()).height;
    const initial=await rowHeight();
    const grip=handle(name);
    const value=async()=>Number(await grip.getAttribute("aria-valuenow"));
    const pos=async()=>{
      const {x,y,width,height}=await grip.boundingBox();
      return [x+width/2, y+height/2-(horizontal?5:0)];
    };
    const [x,y]=await pos();
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(horizontal?x:x+delta,horizontal?y-delta:y,{steps:5});
    await page.mouse.up();
    assert.equal(await value(),original+delta,name);
    if(name.startsWith("调整功能"))assert(await button(page,"消息").getByText("消息").isVisible());
    await grip.press(horizontal?"Shift+ArrowUp":"Shift+ArrowRight");
    assert.equal(await value(),original+delta+24);
    await page.mouse.dblclick(...await pos());
    assert.equal(await value(),original,name+"双击复位");
    await grip.press("End");assert.equal(await value(),Number(await grip.getAttribute("aria-valuemax")));
    if(horizontal)await page.getByRole("textbox",{name:"输入消息"}).fill("a");
    await grip.press("Home");assert.equal(await value(),Number(await grip.getAttribute("aria-valuemin")));
    if(horizontal)assert.equal(await rowHeight(),initial,"单行草稿不能撑住已复位的输入区");
    await page.mouse.dblclick(...await pos());
  }
  await button(page,"会话详情").click();
  await handle("调整功能栏宽度").press("End");
  await handle("调整列表宽度").press("End");
  for(const width of [1120,680,1120]){
    await page.setViewportSize({width,height:560});
    await settle(page);
    assert((await page.locator(".conversation").boundingBox()).width>=360);
  }
}

async function receipts(page) {
  // 测试目标：核对真实气泡里的时间呈现和私聊、群聊回执。
  // 构造方法：悬停、移开、聚焦，再发送私聊并等待两种明确的回执，最后切到群聊。
  // 输入数据：林夏的 14:26 消息、文字“带上胶卷”和周末散步社。
  // 预期行为：无常驻气泡时间，键盘可读到秒，私聊先送达再已读，群聊没有个人已读圆圈。
  const row=page.locator('[data-message-id="xia-23"]');
  assert.equal(await row.locator(".bubble time").count(),0);
  await row.locator(".bubble").hover();
  const time=row.getByText(/^14:26:\d{2}$/);
  await time.waitFor();
  await page.mouse.move(20,30);
  await time.waitFor({state:"hidden"});
  await row.getByRole("group").focus();
  await time.waitFor();
  const edit=page.getByRole("textbox",{name:"输入消息"});
  await edit.fill("带上胶卷");await edit.press("Enter");
  const out=page.locator(".msg.own").filter({hasText:"带上胶卷"});
  await out.getByRole("img",{name:"已送达"}).waitFor();
  await out.getByRole("img",{name:"已读"}).waitFor();
  await button(page,"周末散步社").click();
  await page.locator('[data-message-id="walk-11"]').waitFor();
  assert.equal(await page.locator(".tide-receipt").count(),0);
}

const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true,args:["--disable-background-networking","--disable-component-update","--disable-sync"]
});
const cases=[
  ["chat",resize],["chat",switchViews],["chat",receipts],["chat",narrowFriends],
  ["contacts",lookup],["contacts",lookup,"dark"],["requests",requests],
  ["login",reduced],["login",cycle,"light"],["login",cycle,"dark"]
];
const filters=process.argv.slice(2);
let failures=0, checks=0;
try{
  for(const [screen,fn,theme="light"] of cases){
    if(filters.length&&!filters.includes(fn.name))continue;
    const label=fn.name+" / "+theme;
    const problems=[];
    const viewport=fn===narrowFriends?{width:320,height:560}:{width:1120,height:720};
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport,
      reducedMotion:fn===reduced?"reduce":"no-preference"});
    try {
      const page=await ctx.newPage();
      page.setDefaultTimeout(7000);
      page.on("pageerror",error=>problems.push(error.message));
      page.on("console",m=>{if(m.type()==="error")problems.push(m.text())});
      const url=new URL("../index.html",import.meta.url);
      url.searchParams.set("theme",theme);url.hash="tide/"+screen;
      await page.goto(url.href);await settle(page);
      await fn(page,async name=>{
        if(fn!==cycle)await settle(page);
        await page.screenshot({path:preview+"tide-"+name+"-"+theme+".jpg",quality:93,caret:"hide"});
      },theme);
    }catch(error){problems.push(error.stack||String(error))}
    finally{await ctx.close()}
    checks++;
    if(problems.length){console.error("✗ "+label,problems);failures++}
    else console.log("✓ "+label);
  }
}finally{await browser.close()}
console.log("潮汐专项共 "+checks+" 组，失败 "+failures+" 组。");
if(!checks||failures)process.exitCode=1;
