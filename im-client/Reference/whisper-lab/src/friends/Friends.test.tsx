import { act, cleanup, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useChat } from "../chat/model";
import { useFriends } from "./Friends";
import { button, renderFriends } from "./testDesk";

afterEach(cleanup);

it("搜索或单击好友只展示资料，查看共享图片不会进入聊天", async () => {
  // 测试目标：好友区与会话入口分离，点击发消息才切换会话。
  // 构造方法：渲染通讯录，查看照片，快捷键搜索后按回车选中，再发消息。
  // 输入数据：林夏的灯塔图、Ctrl+K、何川账号 10240003。
  // 预期行为：不出现群聊，查看林夏图片不改会话，何川资料可见，仅发消息触发一次跳转。
  const { user, chat, image } = renderFriends();
  expect(screen.queryByRole("button", { name: "周末散步社" })).not.toBeInTheDocument();
  await user.click(button("查看共享图片 1"));
  expect(image).toHaveBeenCalledWith("media/sea.jpg", "xia");
  await user.keyboard("{Control>}k{/Control}");
  await waitFor(() => expect(screen.getByLabelText("搜索好友")).toHaveFocus());
  await user.keyboard("10240003{Enter}");
  expect(screen.getByRole("region", { name: "好友资料" })).toHaveTextContent("何川");
  expect(chat).not.toHaveBeenCalled();
  await user.click(button("发消息"));
  expect(chat).toHaveBeenCalledExactlyOnceWith("he");
});

it("双向申请可以翻页，处理申请同步联系人和待处理数", async () => {
  // 测试目标：同意只更新好友，拒绝不加人，两个方向的状态和待处理筛选正确。
  // 构造方法：打开新的朋友，处理两个待办，筛选待处理，加载更早，再看发出的申请。
  // 输入数据：同意顾远，拒绝白露，查看已发给贺舒的记录。
  // 预期行为：角标 2→1→消失，顾远可选，白露不在通讯录，仍停留在申请页，筛选可达空态。
  const { user, chat } = renderFriends();
  expect(screen.getByLabelText("2 个待处理申请")).toBeVisible();
  await user.click(button("新的朋友"));
  const gu = screen.getByRole("article", { name: "顾远" });
  await user.click(within(gu).getByRole("button", { name: "同意" }));
  expect(gu).toHaveTextContent("已同意");
  expect(button("顾远")).toBeVisible();
  expect(screen.getByLabelText("1 个待处理申请")).toBeVisible();
  await user.click(button("拒绝"));
  expect(screen.getByRole("article", { name: "白露" })).toHaveTextContent("已拒绝");
  expect(screen.queryByRole("button", { name: "白露" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/个待处理申请/)).not.toBeInTheDocument();
  const filter = screen.getByRole("checkbox", { name: "只看待处理" });
  await user.click(filter);
  expect(screen.getByText("没有待处理的申请")).toBeVisible();
  await user.click(filter);
  await user.click(button("加载更早记录"));
  expect(screen.getByRole("article", { name: "阿舟" })).toBeVisible();
  await user.click(button("发出的申请"));
  expect(screen.getByRole("article", { name: "贺舒" })).toHaveTextContent("未处理");
  expect(chat).not.toHaveBeenCalled();
});

it("重复同意、聊天重排和跨页搜索不会改动原有草稿与好友身份", () => {
  // 测试目标：接受申请后只创建一次对应私聊，联系人资料使用稳定 ID。
  // 构造方法：挂载聊天与好友模型，准备草稿，重复同意申请并置顶新会话，再从聊天直达另一位好友。
  // 输入数据：林夏的草稿“等我”、顾远的同一申请提交两次、周然的查询及何川的会话 ID。
  // 预期行为：聊天停在林夏，草稿保留，顾远会话唯一，原筛选项和选中项保留，外部定位不受旧筛选遮挡。
  const { result } = renderHook(() => {
    const chat = useChat();
    return { chat, friends: useFriends(chat.rooms, chat.addRoom) };
  });
  act(() => {
    result.current.chat.edit({ text: "等我" });
    result.current.friends.openContact("ran");
    result.current.friends.search("周然");
  });
  const request = result.current.friends.requests.find(item => item.person.id === "gu")!;
  act(() => {
    result.current.friends.respond(request, "accepted");
    result.current.friends.respond(request, "accepted");
    result.current.chat.pin("gu");
  });
  expect(result.current.chat.active.id).toBe("xia");
  expect(result.current.chat.draft.text).toBe("等我");
  expect(result.current.chat.rooms.filter(room => room.id === "gu")).toHaveLength(1);
  expect(result.current.friends.active?.id).toBe("ran");
  expect(result.current.friends.query).toBe("周然");
  act(() => result.current.friends.openContact("he"));
  expect(result.current.friends.query).toBe("");
  expect(result.current.friends.active?.account).toBe("10240003");
});

it("窄窗在好友、详情和申请页间逐级返回", async () => {
  // 测试目标：窄窗单栏切换遵循资料优先，不会误跳到聊天。
  // 构造方法：以窄窗模式选人，返回，再查看申请后按 Esc。
  // 输入数据：周然、返回好友列表、新的朋友、Esc。
  // 预期行为：资料与申请一次只显示一页，关闭后恢复联系人列表和选中状态。
  const { user, chat } = renderFriends({ narrow: true });
  await user.click(button("周然"));
  expect(screen.getByRole("region", { name: "好友资料" })).toHaveTextContent("周然");
  expect(screen.queryByRole("navigation", { name: "好友列表" })).not.toBeInTheDocument();
  await user.click(button("返回好友列表"));
  expect(button("周然")).toHaveAttribute("aria-current", "true");
  await user.click(button("新的朋友"));
  expect(screen.getByRole("region", { name: "好友申请" })).toBeVisible();
  await user.keyboard("{Escape}");
  expect(button("周然")).toBeVisible();
  expect(chat).not.toHaveBeenCalled();
});

it("空通讯录保留添加好友和新的朋友入口", () => {
  // 测试目标：没有好友时不虚构资料或聊天操作。
  // 构造方法：渲染无真实联系人数据的好友页并查找可用入口。
  // 输入数据：空会话数组。
  // 预期行为：展示“当前没有好友”，可添加好友和查看申请，不展示发消息按钮。
  renderFriends({ empty: true });
  expect(screen.getByText("当前没有好友")).toBeVisible();
  expect(button("添加好友")).toBeVisible();
  expect(button("新的朋友")).toBeVisible();
  expect(screen.queryByRole("button", { name: "发消息" })).not.toBeInTheDocument();
});
