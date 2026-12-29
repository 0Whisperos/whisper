import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { settle } from "./layout.mjs";

const button=(root,name)=>root.getByRole("button",{name,exact:true});
const message=(page,id)=>page.locator('[data-message-id="'+id+'"]');

async function portrait(parent) {
  const avatar=parent.locator(".avatar");
  assert(await avatar.isVisible(),"缺少可见头像 "+parent);
  return avatar.evaluate(async el=>{
    const img=el.querySelector("img");
    await img.decode();
    const {width,height,left,right}=el.getBoundingClientRect();
    const radius=getComputedStyle(el).borderTopLeftRadius;
    const expected=el.closest(".peer,.fr-profile-head,.fr-request,.fr-person")?"11px":"6px";
    if(width!==height || radius!==expected || getComputedStyle(img).borderTopLeftRadius!==radius){
      throw new Error("头像及图片应为一致的圆角方形 "+[width,height,radius,img.src.slice(-20)]);
    }
    return {src:img.currentSrc,left,right};
  });
}

async function checkRow(row,self,mine) {
  const avatar=await portrait(row);
  const bubble=await row.locator(".bubble").boundingBox();
  assert.equal(avatar.src===self,mine,"消息头像与发送者不符");
  assert(mine?avatar.left>bubble.x+bubble.width:avatar.right<bubble.x,"头像应在气泡外侧");
}

async function messages(page,narrow) {
  // 测试目标：核对私聊、群聊头像归属和方向，检查连发、撤回后头像位置与悬停空间。
  // 构造方法：从登录进入私聊，连续发送长文，悬停检查操作区，撤回第一条，再切换到群聊。
  // 输入数据：陈屿、林夏的图片与引用、两段长文、周末散步社，1120×720、680×640 和 320×560 深浅两色。
  // 预期行为：常规头像圆角 6px，自己的头像与功能栏一致且在右侧，连续消息对齐且仅首条有头像，悬停控件不越界，撤回后下一条补回头像。
  const login=await portrait(page.locator(".log-demo"));
  await page.getByRole("button",{name:/使用演示账号/}).click();
  await page.locator(".thread").waitFor();
  await settle(page);
  const self=(await portrait(page.locator(".rail-self"))).src;
  assert.equal(self,login.src);
  await checkRow(message(page,"xia-21"),self,false);
  await checkRow(message(page,"xia-23"),self,true);
  assert.equal(await message(page,"xia-22").locator(".avatar:visible").count(),0);
  const editor=page.getByRole("textbox",{name:"输入消息"});
  for(const line of ["清晨出发一起去拍灯塔。","别忘了带上胶卷和相机。"]){
    await editor.fill(line.repeat(6));
    await editor.press("Enter");
  }
  const sent=page.locator('.msg[data-message-id^="out-"]');
  const first=sent.first(),second=sent.last();
  await second.locator(".tide-receipt").waitFor();
  assert.equal(await sent.count(),2);
  await checkRow(first,self,true);
  assert.equal(await second.locator(".avatar:visible").count(),0);
  const edge=row=>row.locator(".bubble").evaluate(el=>el.getBoundingClientRect().right);
  assert.equal(await edge(first),await edge(second),"连续消息气泡应保持右对齐");
  for(const row of [second,first]){
    await row.evaluate(el=>el.scrollIntoView({block:"center"}));
    await row.locator(".bubble").hover();
    await settle(page);
    for(const selector of [".tide-info",".tide-receipt",".msg-tools button:first-child",".msg-tools button:last-child"]){
      const item=row.locator(selector);
      assert(await item.isVisible(),selector+" 未显示");
      assert(await item.evaluate(el=>{
        const r=el.getBoundingClientRect(), thread=el.closest(".thread").getBoundingClientRect();
        return r.left>=thread.left && r.right<=thread.right && r.top>=thread.top && r.bottom<=thread.bottom;
      }),selector+" 被聊天区裁切");
    }
  }
  await button(first,"更多消息操作").click();
  await button(page.getByRole("menu"),"撤回").click();
  await first.getByText("你撤回了一条消息").waitFor();
  assert.equal(await first.locator(".avatar:visible").count(),0);
  await checkRow(second,self,true);
  if(narrow)await button(page,"会话列表").click();
  const group=button(page,"周末散步社");
  await portrait(group);
  await group.click();
  await message(page,"walk-11").waitFor();
  await checkRow(message(page,"walk-7"),self,true);
  await checkRow(message(page,"walk-11"),self,false);
}

async function friends(page,narrow) {
  // 测试目标：验证好友列表、资料、搜索结果和好友申请都使用圆角方形头像。
  // 构造方法：从聊天切换至好友，打开资料，返回列表搜索演示账号并查看收到的申请。
  // 输入数据：林夏、演示账号 00100002、顾远。
  // 预期行为：好友列表头像圆角 6px，资料、搜索结果及申请头像圆角 11px，图片继承圆角，资料与列表显示同一人的照片。
  await button(page,"好友").click();
  const contact=button(page.getByRole("navigation",{name:"好友列表"}),"林夏");
  await contact.waitFor();
  const peer=await portrait(contact);
  await contact.click();
  assert.equal((await portrait(page.locator(".fr-profile-head"))).src,peer.src);
  if(narrow)await button(page,"返回好友列表").click();
  await button(page,"添加好友").click();
  await page.getByRole("button",{name:/试试演示账号/}).click();
  await portrait(page.getByRole("dialog"));
  await page.keyboard.press("Escape");
  await button(page,"新的朋友").click();
  const request=page.getByRole("article",{name:"顾远"});
  await request.waitFor();
  await portrait(request);
}

const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true,args:["--disable-background-networking","--disable-component-update","--disable-sync"]
});
try {
  for(const theme of ["light","dark"])for(const [width,height] of [[1120,720],[680,640],[320,560]]){
    const context=await browser.newContext({offline:true,serviceWorkers:"block",locale:"zh-CN",
      reducedMotion:"reduce",viewport:{width,height}});
    try{
      const page=await context.newPage();
      page.setDefaultTimeout(5000);
      await page.goto(new URL("../index.html?theme="+theme+"#tide/login",import.meta.url).href);
      await messages(page,width<680);
      await friends(page,width<680);
      console.log("✓ 潮汐头像",theme,width);
    }catch(error){
      console.error("✗ 潮汐头像",theme,width,error);
      process.exitCode=1;
    }finally{await context.close()}
  }
}finally{await browser.close()}
