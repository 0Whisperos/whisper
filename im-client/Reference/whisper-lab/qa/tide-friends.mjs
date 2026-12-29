import assert from "node:assert/strict";
import { settle } from "./layout.mjs";

const button = (root, name) => root.getByRole("button",{name,exact:true});
const query = (root, name) => root.getByRole("searchbox",{name,exact:true});
const region = (page, name) => page.getByRole("region",{name,exact:true});

export async function switchViews(page) {
  // 测试目标：查看好友资料和照片不能清除未读、草稿或原会话的阅读位置。
  // 构造方法：将周然标未读，在林夏填写草稿和搜索，滚动后查看周然资料与照片，再切回消息。
  // 输入数据：周然、林夏、海边的草稿、120px 阅读位置、Alt+Down、Ctrl+K、搜索何川。
  // 预期行为：浏览保留搜索、未读和草稿，明确发消息后才读掉未读并解除遮挡目标会话的筛选。
  const editor = page.getByRole("textbox",{name:"输入消息"});
  const thread = page.locator(".thread");
  const rail = page.getByRole("navigation",{name:"主导航"});
  await button(page,"周然").click({button:"right"});
  await button(page,"标为未读").click();
  await editor.fill("海边的草稿");
  await query(page,"搜索会话").fill("林夏");
  await thread.evaluate(e=>{e.scrollTop=120});
  await settle(page);
  await button(rail,"好友").click();
  await page.waitForURL(/#tide\/contacts$/);
  await page.keyboard.press("Control+k");
  await query(page,"搜索好友").fill("周然");
  await button(page,"周然").click();
  await page.keyboard.press("Alt+ArrowDown");
  await region(page,"好友资料").getByText("10240002").waitFor();
  await button(page,"查看共享图片 1").click();
  const viewer=page.getByRole("dialog",{name:"图片查看器"});
  assert.match(await viewer.locator("img").getAttribute("src"),/cafe.jpg$/);
  assert.equal(await button(viewer,"上一张").count(),0);
  await page.keyboard.press("Escape");
  await button(rail,"消息").click();
  await editor.waitFor();
  await settle(page);
  assert.equal(await editor.inputValue(),"海边的草稿");
  assert.equal(await query(page,"搜索会话").inputValue(),"林夏");
  assert.equal(await thread.evaluate(e=>e.scrollTop),120);
  await query(page,"搜索会话").clear();
  assert.match(await button(page,"周然").innerText(),/1$/);
  await query(page,"搜索会话").fill("何川");
  await page.getByRole("button",{name:/^未读/}).click();
  await button(rail,"好友").click();
  assert.equal(await query(page,"搜索好友").inputValue(),"周然");
  await button(page,"发消息").click();
  await page.waitForURL(/#tide\/chat$/);
  await thread.getByText(/喝起来像桃子/).waitFor();
  assert.equal(await query(page,"搜索会话").inputValue(),"");
  assert.equal(await button(page,"全部").getAttribute("aria-pressed"),"true");
  assert.equal(await button(page,"周然").getAttribute("aria-current"),"true");
  assert.equal(await button(page,"周然").locator(".badge").count(),0);
  await button(page,"会话详情").click();
  await button(page,"查看好友资料").click();
  await region(page,"好友资料").getByText("10240002").waitFor();
  await button(rail,"消息").click();
  await query(page,"搜索会话").fill("周然");
  await button(rail,"好友").click();
  await button(page,"发消息").click();
  await editor.waitFor();
  assert.equal(await query(page,"搜索会话").inputValue(),"周然");
}

export async function lookup(page, capture) {
  // 测试目标：核对搜索校验、五种好友关系和申请提交失败后的安全重试。
  // 构造方法：在添加好友弹窗逐次搜索，先触发一次模拟失败，再重试并核对发出记录。
  // 输入数据：无效账号、本人、现有好友、双向待处理、两个陌生账号和带表情的验证消息。
  // 预期行为：不允许重复申请，失败保留内容，提交成功后可在发出的申请中看到唯一记录。
  const dialog=page.getByRole("dialog");
  const search=async account=>{
    await query(dialog,"对方账号").fill(account);
    await button(dialog,"搜索").click();
  };
  await button(page,"添加好友").click();
  for(const [account,expected] of [
    ["239","请输入 8–12 位完整数字账号"],["99999999","没有找到该用户"],
    ["10242026","这是你的账号"],["10240001","发消息"],
    ["10240021","对方向你发来申请"],["10240023","申请已发送，等待对方处理"]
  ]){
    await search(account);
    await dialog.getByText(expected).waitFor();
  }
  await search("00100003");
  await button(dialog,"添加好友").click();
  const note=dialog.getByRole("textbox",{name:"验证信息"});
  await note.fill("海边见 🌊");
  await button(dialog,"发送申请").click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await note.inputValue(),"海边见 🌊");
  await button(dialog,"重试").click();
  const inbox=region(page,"好友申请");
  await inbox.getByText("海边见 🌊").waitFor();
  assert.equal(await inbox.getByText("许安").count(),1);
  await button(page,"添加好友").click();
  await search("00100003");
  await dialog.getByText(/等待对方处理/).waitFor();
  await search("00100002");
  await capture("add");
  await button(dialog,"添加好友").click();
  await note.fill("你好，我是陈屿。周六一起去拍灯塔吗？");
  await capture("verify");
  await button(dialog,"发送申请").click();
  await inbox.getByText("宋遥").waitFor();
  await capture("outgoing");
}

export async function requests(page) {
  // 测试目标：确认同意与拒绝分别联动好友数量、角标和可用会话。
  // 构造方法：查看历史，分别处理两条申请，切换只看待处理，点击新朋友资料发消息。
  // 输入数据：顾远同意，白露拒绝，给顾远发送“周末见”。
  // 预期行为：留在申请页，角标逐步归零，只有同意者进入通讯录，能向其发送消息。
  const inbox=region(page,"好友申请");
  const list=page.getByRole("navigation",{name:"好友列表"});
  const rail=button(page,"好友");
  assert.match(await rail.textContent(),/2$/);
  await button(inbox,"加载更早记录").click();
  await inbox.getByRole("article",{name:"阿舟",exact:true}).waitFor();
  const gu=inbox.getByRole("article",{name:"顾远"});
  await button(gu,"同意").click();
  await gu.getByText("已同意").waitFor();
  assert.match(await rail.textContent(),/1$/);
  await button(inbox.getByRole("article",{name:"白露"}),"拒绝").click();
  assert.equal(await rail.locator("b").count(),0);
  await inbox.getByRole("checkbox").check();
  await inbox.getByText("没有待处理的申请").waitFor();
  assert.equal(await button(list,"白露").count(),0);
  await button(list,"顾远").click();
  await button(page,"发消息").click();
  await button(page,"写下第一句话").click();
  const edit=page.getByRole("textbox",{name:"输入消息"});
  await edit.fill("周末见");await edit.press("Enter");
  await page.locator(".thread").getByText("周末见").waitFor();
  assert.equal(await page.locator("[data-room-id=gu]").count(),1);
}

export async function narrowFriends(page) {
  // 测试目标：验证最小窗的底栏、通讯录、资料与申请单页返回。
  // 构造方法：选择好友、返回、进入待处理列表，再从底栏返回消息。
  // 输入数据：320×560、林夏、返回好友列表、新的朋友、消息。
  // 预期行为：每次只展示当前页面，底栏始终可用，能重新进入林夏的聊天。
  await button(page,"好友").click();
  await button(page,"林夏").click();
  await region(page,"好友资料").waitFor();
  await button(page,"返回好友列表").click();
  await button(page,"新的朋友").click();
  await region(page,"好友申请").waitFor();
  await button(page,"返回好友列表").click();
  await button(page,"消息").click();
  await button(page,"林夏").click();
  await page.getByRole("textbox",{name:"输入消息"}).waitFor();
}
