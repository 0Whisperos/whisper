import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readRoute } from "../../routes";
import { measure, useTideLayout } from "./Layout";

afterEach(cleanup);

it("只对潮汐开放好友资料和申请的离线入口", () => {
  // 测试目标：保证新增深链不会改变另外两款原型的入口语义。
  // 构造方法：分别解析有效页面、未定义页面和离线总览的 hash。
  // 输入数据：潮汐 contacts/requests，页间 contacts，接力 chat，#gallery。
  // 预期行为：潮汐识别两个新页面，其他方案按原有逻辑打开登录与聊天，总览不选方案。
  expect(readRoute("#tide/contacts")).toEqual({variant:"tide",page:"contacts"});
  expect(readRoute("#tide/requests").page).toBe("requests");
  expect(readRoute("#folio/contacts").page).toBe("login");
  expect(readRoute("#relay/chat").page).toBe("chat");
  expect(readRoute("#gallery").variant).toBeUndefined();
});

it("在窗口缩窄或打开详情时保护聊天可用空间", () => {
  // 测试目标：验证尺寸极限和详情侧栏的动态占位。
  // 构造方法：在桌面下放大所有区域，模拟缩小和再次放大窗口。
  // 输入数据：1120×720、680×560、768×640，用户首选全部为 500。
  // 预期行为：按上限截断，至少留下 360 像素聊天宽度，普通窄窗采用 240 像素列表。
  const chosen = { rail:500, list:500, editor:500 };
  const wide = measure(1120,720,chosen,true);
  expect(wide.rail.value).toBe(184);
  expect(wide.editor.value).toBe(320);
  expect(1120-238-wide.rail.value-wide.list.value).toBeGreaterThanOrEqual(360);
  const small=measure(680,560,chosen,false);
  expect(small.rail.value+small.list.value).toBe(320);
  expect(measure(768,640,{},false).list.value).toBe(240);
  expect(measure(1120,720,chosen,false).list.value).toBe(420);
});

function Handles() {
  const {divider, expanded}=useTideLayout(false);
  return <>{divider("rail")}{divider("list")}{divider("editor")}{expanded&&"已展开"}</>;
}

it("键盘和双击可独立调整三条分隔线", async () => {
  // 测试目标：验证键盘步长、展开阈值、上下限和复位。
  // 构造方法：聚焦各分隔线，先调整主栏再改变列表和编辑框，最后双击主栏。
  // 输入数据：Shift+两次右键、Home、上键、双击。
  // 预期行为：104px 主栏显示标签，列表为 220px，编辑框为 68px，复位只更改主栏。
  const user=userEvent.setup();
  render(<Handles/>);
  const [rail,list,editor]=screen.getAllByRole("separator");
  rail.focus();
  await user.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
  expect(rail).toHaveAttribute("aria-valuenow","104");
  expect(screen.getByText("已展开")).toBeVisible();
  list.focus(); await user.keyboard("{Home}");
  editor.focus(); await user.keyboard("{ArrowUp}");
  await user.dblClick(rail);
  expect(rail).toHaveAttribute("aria-valuenow","56");
  expect(list).toHaveAttribute("aria-valuenow","220");
  expect(editor).toHaveAttribute("aria-valuenow","68");
});
