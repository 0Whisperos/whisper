import assert from "node:assert/strict";

export async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled([...document.images].map(image => image.decode()));
    const transitions = document.getAnimations().filter(animation => {
      const duration = animation.effect?.getComputedTiming().endTime;
      return animation.playState === "running" && Number.isFinite(duration);
    });
    await Promise.allSettled(transitions.map(animation => animation.finished));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function visibleControl(locator, label) {
  await locator.waitFor({ state: "visible" });
  const result = await locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return {
      inside: rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
      usable: !!hit && element.contains(hit),
      box: [rect.x, rect.y, rect.width, rect.height].map(Math.round),
    };
  });
  assert(result.inside && result.usable, `${label} 越界或被遮挡，位置和大小 ${result.box}`);
}

export async function auditLayout(page, screen) {
  const problems = await page.evaluate(() => {
    const problems = [];
    for (const image of document.images) {
      if (!image.complete || !image.naturalWidth) problems.push("图片未加载 " + image.src.slice(0, 160));
    }
    for (const font of document.fonts) {
      if (font.status === "error") problems.push("字体未加载 " + font.family);
    }
    for (const element of document.querySelectorAll("html, body, #root, .lab, .log-page, .chat-view, .thread")) {
      if (!element.clientWidth) continue;
      const horizontal = element.scrollWidth - element.clientWidth;
      const vertical = element.scrollHeight - element.clientHeight;
      if (horizontal > 1) problems.push(`${element.className || element.tagName} 横向溢出 ${horizontal}px`);
      if (vertical > 1 && !element.matches(".thread") && !["auto", "scroll"].includes(getComputedStyle(element).overflowY)) {
        problems.push(`${element.className || element.tagName} 纵向溢出 ${vertical}px`);
      }
    }
    return problems;
  });
  assert.deepEqual(problems, [], problems.join("\n"));

  if (screen === "login") {
    await visibleControl(page.getByRole("button", { name: /小恐龙游戏/ }), "小恐龙游戏");
    await visibleControl(page.getByPlaceholder("8–12 位数字账号"), "账号");
    await visibleControl(page.getByRole("button", { name: "登录", exact: true }), "登录");
    await visibleControl(page.getByRole("button", { name: /使用演示账号/ }), "使用演示账号");
    if(await page.locator(".log-page.log-tide").count()){
      const {width,height}=page.viewportSize();
      const bounds=await page.locator(".harbor-scene").boundingBox();
      if(width>=900&&height>=720){
        const ratio=bounds.height/height;
        assert(ratio>.67&&ratio<.69,"桌面海港应占窗口高度的约 68%："+ratio);
        const art=await page.locator(".harbor-art").boundingBox();
        assert(art.height>height*.51,"应实际扩大海港插画");
      }
      if(width===320){
        await page.getByRole("button",{name:"登录",exact:true}).click();
        await page.getByRole("alert").waitFor();
        await visibleControl(page.getByRole("button",{name:/使用演示账号/}),"账号错误时的演示入口");
      }
    }
  } else if(screen==="contacts"||screen==="requests"){
    await visibleControl(page.getByRole("button",{name:"好友",exact:true}),"好友主导航");
    if(screen==="contacts"){
      await visibleControl(page.getByRole("button",{name:"添加好友",exact:true}),"添加好友");
      if(page.viewportSize().width<680)await page.getByRole("button",{name:"林夏",exact:true}).click();
      await visibleControl(page.getByRole("button",{name:"发消息",exact:true}),"资料页发消息");
    }else{
      await visibleControl(page.getByRole("button",{name:"收到的申请",exact:true}),"收到的申请");
      await visibleControl(page.getByRole("button",{name:"同意",exact:true}).first(),"同意申请");
    }
  } else {
    await page.locator(".chat-view").waitFor({ state: "visible" });
    const thread = page.locator(".thread");
    await thread.waitFor({ state: "visible" });
    await visibleControl(page.getByRole("textbox", { name: "输入消息", exact: true }), "输入消息");
    const photo = thread.locator('[data-message-id="xia-21"] img[src$="sea.jpg"]');
    assert(await photo.isVisible(), "林夏会话缺少海岸图");
    const last = thread.locator("[data-message-id]").last();
    const intersects = await last.evaluate(element => {
      const box = element.getBoundingClientRect();
      const viewport = element.closest(".thread").getBoundingClientRect();
      return box.bottom > viewport.top && box.top < viewport.bottom;
    });
    assert(intersects, "聊天初始位置没有显示最新一条消息");
  }
}
