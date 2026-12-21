import assert from "node:assert/strict";
import { contrast } from "./contrast.mjs";

const button=(page,name)=>page.getByRole("button",{name,exact:true});
const light=scene=>scene.evaluate(el=>Number(getComputedStyle(el).getPropertyValue("--h-light")));

async function checkDarkShore(page,phase) {
  // 测试目标：排除深色栈道回绿、与表单分层断开及游戏提示在渐变上难以阅读的问题。
  // 构造方法：在游戏提示与分数中间截取一列无文字的像素，取样栈道、雾色、末端与表单。
  // 输入数据：深色日出、白昼、日落和夜晚，1120×720 的登录页，游戏仍在等待起跑。
  // 预期行为：白昼栈道和雾色偏蓝灰，末端与表单色差每通道至多 2，提示、键帽、分数均达 4.5:1。
  const road=await page.locator(".log-road").boundingBox();
  const top=Math.ceil(road.y);
  const height=Math.round(road.y+road.height)-top;
  const png=await page.screenshot({clip:{x:Math.floor(road.x+road.width/2),y:top,width:1,height:height+3}});
  const {deck,mist,end,panel,labels}=await page.evaluate(async ({bytes,height})=>{
    const image=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:"image/png"}));
    const ctx=new OffscreenCanvas(image.width,image.height).getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    image.close();
    const pixel=y=>Array.from(ctx.getImageData(0,y,1,1).data.slice(0,3));
    const deck=pixel(1),mist=pixel(Math.round(height*.34)),end=pixel(height-1),panel=pixel(height+2);
    const labels=[".log-game-hint",".log-game-hint kbd",".log-score"].map(selector=>{
      ctx.fillStyle=getComputedStyle(document.querySelector(selector)).color;
      ctx.fillRect(0,0,1,1);
      return [selector,pixel(0)];
    });
    return {deck,mist,end,panel,labels};
  },{bytes:[...png],height});
  if(phase==="day")for(const [r,g,b] of [deck,mist])assert(b>g&&g>r,"深色白昼应保持蓝灰栈道");
  assert(end.every((v,i)=>Math.abs(v-panel[i])<=2),phase+" 栈道末端未融入表单");
  for(const [label,color] of labels){
    assert(Math.min(contrast(color,deck),contrast(color,mist))>=4.5,phase+" 低对比度 "+label);
  }
}

export async function cycle(page,capture,theme) {
  // 测试目标：确认真实浏览器在恐龙未起跑时也会完整交替，并审查两种表单外观下的过渡。
  // 构造方法：等待两次原定 8 秒换相，逐次观察连续的 CSS 插值和端点，保存对应的中间帧及终帧。
  // 输入数据：浅色从白昼开始，深色从夜间开始，表单中保存未提交的账号 10242026。
  // 预期行为：场景先日落或日出再恢复，表单不变，游戏未重开，深色栈道与表单衔接且提示可读。
  const scene=page.locator(".harbor-scene");
  const form=page.getByPlaceholder("8–12 位数字账号");
  await form.fill("10242026");
  const color=()=>form.evaluate(field=>getComputedStyle(field.parentElement).backgroundColor);
  const original=await color();
  const day=theme==="light";
  assert.equal(await light(scene),day?0:1);
  const sky=page.locator(".harbor-scene .log-landscape");
  assert.match(await sky.evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
  for(const night of [day,!day]){
    const phase=night?"night":"day";
    await page.locator('.harbor-scene[data-phase="'+phase+'"]').waitFor({timeout:11000});
    await page.waitForFunction(()=>{
      const el=document.querySelector(".harbor-scene");
      const light=Number(getComputedStyle(el).getPropertyValue("--h-light"));
      return light>.38&&light<.62;
    });
    await capture(night?"sunset":"sunrise");
    if(!day)await checkDarkShore(page,night?"sunset":"sunrise");
    await page.waitForFunction(target=>{
      const el=document.querySelector(".harbor-scene");
      return Number(getComputedStyle(el).getPropertyValue("--h-light"))===target;
    },night?1:0);
    await capture(phase);
    if(!day)await checkDarkShore(page,phase);
    assert.equal(await color(),original);
    assert.equal(await form.inputValue(),"10242026");
    assert.equal(await page.locator(".log-game").getAttribute("data-run"),"ready");
  }
  await button(page,"暂停昼夜变化").click();
  assert.equal(await scene.getAttribute("data-motion"),"paused");
  await button(page,"继续昼夜变化").click();
  assert.equal(await scene.getAttribute("data-motion"),"playing");
}

export async function reduced(page) {
  // 测试目标：验证减少动态时无自动换相，仍能手动看夜景。
  // 构造方法：以 reduce 媒体条件打开登录页，先从白天切到夜间，再返回。
  // 输入数据：浅色模式、切换至夜晚、切换至白天。
  // 预期行为：两次切换都直接到达终态，无场景动画或表单主题变化。
  const scene=page.locator(".harbor-scene");
  assert.equal(await scene.getAttribute("data-motion"),"reduced");
  await button(page,"切换至夜晚").click();
  assert.equal(await light(scene),1);
  await button(page,"切换至白天").click();
  assert.equal(await light(scene),0);
  assert.equal(await scene.evaluate(el=>el.getAnimations().length),0);
}
