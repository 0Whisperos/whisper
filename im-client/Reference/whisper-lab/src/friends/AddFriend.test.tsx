import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { button, renderFriends } from "./testDesk";

afterEach(cleanup);

async function start() {
  const view = renderFriends();
  await view.user.click(button("添加好友"));
  const dialog = within(screen.getByRole("dialog"));
  const account = dialog.getByLabelText("对方账号");
  async function lookup(value: string) {
    await view.user.clear(account);
    if (value) await view.user.paste(value);
    await view.user.click(dialog.getByRole("button", { name: "搜索" }));
  }
  return { ...view, dialog, account, lookup };
}

it("完整账号查找区分空白、错误格式、未知账号、本人和已有好友", async () => {
  // 测试目标：查找只接受 8–12 位数字，不能误向本人或好友发送申请。
  // 构造方法：在同一弹窗连续替换输入并查找，最后点击已有好友的发消息按钮。
  // 输入数据：空白、7 位、13 位、字母、未注册的 12 位数字、本人 10242026 和林夏 10240001。
  // 预期行为：分别提示输入或未找到，本人无添加动作，已有好友可直接进入聊天。
  const { user, lookup, dialog, chat } = await start();
  await lookup("   ");
  expect(dialog.getByRole("alert")).toHaveTextContent("请输入账号");
  for (const invalid of ["1234567", "1234567890123", "1234567a"]) {
    await lookup(invalid);
    expect(dialog.getByRole("alert")).toHaveTextContent("8–12 位完整数字账号");
  }
  await lookup("123456789012");
  expect(dialog.getByRole("alert")).toHaveTextContent("没有找到该用户");
  await lookup("10242026");
  expect(dialog.getByText("这是你的账号")).toBeVisible();
  expect(dialog.queryByRole("button", { name: "添加好友" })).not.toBeInTheDocument();
  await lookup(" 10240001 ");
  await user.click(dialog.getByRole("button", { name: "发消息" }));
  expect(chat).toHaveBeenCalledExactlyOnceWith("xia");
});

it("待收与待发搜索结果不会产生重复申请", async () => {
  // 测试目标：查找已存在的申请，能前往正确方向的处理列表。
  // 构造方法：按账号查找待发及待收用户，在两次查询间更改输入，点击待收结果。
  // 输入数据：贺舒的 10240023，顾远的 10240021。
  // 预期行为：待发提示等待，待收可定位收到的申请，搜索弹窗关闭且待办数保持 2。
  const { user, lookup, dialog } = await start();
  await lookup("10240023");
  expect(dialog.getByRole("button", { name: /申请已发送/ })).toBeVisible();
  await lookup("10240021");
  await user.click(dialog.getByRole("button", { name: "对方向你发来申请" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button("收到的申请")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("2 个待处理申请")).toBeVisible();
});

it("校验前导零和 Unicode 字数，发出后仅新增一条待处理申请", async () => {
  // 测试目标：示例账号和验证文本都能完整保留，发送中的按钮防重复。
  // 构造方法：点击示例，粘贴超长信息，双击发送，等待自动跳转，再从搜索入口核对关系。
  // 输入数据：00100002、连续 200 个浪花 emoji 和一个多余汉字。
  // 预期行为：仅保留 200 个完整字符，发出的申请只有一条宋遥，收到的申请数不变。
  const { user, account, dialog } = await start();
  await user.click(dialog.getByRole("button", { name: /00100002/ }));
  expect(account).toHaveValue("00100002");
  await user.click(dialog.getByRole("button", { name: "添加好友" }));
  const message = "🌊".repeat(200);
  await user.paste(message + "多");
  expect(dialog.getByLabelText("验证信息")).toHaveValue(message);
  expect(dialog.getByText("200/200")).toBeVisible();
  await user.dblClick(dialog.getByRole("button", { name: "发送申请" }));
  expect(dialog.getByRole("button", { name: "发送中…" })).toBeDisabled();
  expect(await screen.findByRole("article", { name: "宋遥" })).toHaveTextContent(message);
  expect(button("发出的申请")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("2 个待处理申请")).toBeVisible();
  await user.click(button("添加好友"));
  await user.click(button("试试演示账号 00100002"));
  expect(screen.getByRole("button", { name: /申请已发送/ })).toBeVisible();
});

it("模拟发送失败保留验证信息，允许原地重试", async () => {
  // 测试目标：失败状态可以恢复，离开错误页前不创建申请。
  // 构造方法：搜索预设失败账号，在验证页首次发送，观察错误提示后重试。
  // 输入数据：许安 00100003，验证信息“上周在书店见过”。
  // 预期行为：首次失败仍保留输入，重试后出现唯一记录且关闭对话框。
  const { user, lookup, dialog } = await start();
  await lookup("00100003");
  await user.click(dialog.getByRole("button", { name: "添加好友" }));
  await user.paste("上周在书店见过");
  await user.click(button("发送申请"));
  expect(await dialog.findByRole("alert")).toHaveTextContent("申请未发出");
  expect(dialog.getByLabelText("验证信息")).toHaveValue("上周在书店见过");
  await user.click(button("重试"));
  expect(await screen.findByRole("article", { name: "许安" })).toHaveTextContent("上周在书店见过");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("Esc 逐层返回，重新打开不会暴露上一份申请草稿", async () => {
  // 测试目标：验证弹窗后退、焦点恢复和取消后的输入隔离。
  // 构造方法：输入验证内容，连续按两次 Esc，重新打开后不填验证直接发送。
  // 输入数据：宋遥 00100002，取消的草稿“旧内容”，重开后留空。
  // 预期行为：首次退回搜索，二次恢复添加按钮焦点，最终申请展示未填写验证信息。
  const { user, lookup, dialog } = await start();
  await lookup("00100002");
  await user.click(dialog.getByRole("button", { name: "添加好友" }));
  await user.paste("旧内容");
  await user.keyboard("{Escape}");
  expect(dialog.getByLabelText("对方账号")).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(button("添加好友")).toHaveFocus();
  await user.click(button("添加好友"));
  await user.click(button("试试演示账号 00100002"));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "添加好友" }));
  expect(screen.getByLabelText("验证信息")).toHaveValue("");
  await user.click(button("发送申请"));
  expect(await screen.findByRole("article", { name: "宋遥" })).toHaveTextContent("未填写验证信息");
});
