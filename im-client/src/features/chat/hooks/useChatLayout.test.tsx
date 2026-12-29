import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useChatLayout } from "./useChatLayout";

function Layout() {
  const { style, resizerProps } = useChatLayout();
  return <main style={style}>{(["rail", "sidebar", "composer"] as const).map(kind =>
    <div key={kind} aria-label={kind} {...resizerProps(kind)} />)}</main>;
}

function viewport(width: number) {
  vi.stubGlobal("innerWidth", width);
  fireEvent(window, new Event("resize"));
}

afterEach(() => vi.unstubAllGlobals());

describe("Tide desktop layout", () => {
  it("switches default widths on resize and restores compact composition after a manual resize", () => {
    // 测试目标：验证侧栏默认值、输入区键盘调节、上下限与重置。
    // 构造方法：渲染桌面布局，缩小窗口，分别按下组合键和边界键，最后双击分隔条。
    // 输入数据：1120 与 800 宽窗口，Shift+上、End、双击和 Home。
    // 预期行为：列表宽 280/240，输入区从 60 增至 84，最大 320，重置后最小为 60。
    viewport(1120);
    vi.stubGlobal("innerHeight", 720);
    render(<Layout/>);
    const composer = screen.getByLabelText("composer");
    expect(screen.getByLabelText("rail")).toHaveAttribute("aria-valuenow", "56");
    expect(screen.getByLabelText("sidebar")).toHaveAttribute("aria-valuenow", "280");
    viewport(800);
    expect(screen.getByLabelText("sidebar")).toHaveAttribute("aria-valuenow", "240");
    fireEvent.keyDown(composer, { key: "ArrowUp", shiftKey: true });
    expect(composer).toHaveAttribute("aria-valuenow", "84");
    fireEvent.keyDown(composer, { key: "End" });
    expect(composer).toHaveAttribute("aria-valuenow", "320");
    fireEvent.doubleClick(composer);
    expect(composer).toHaveAttribute("aria-valuenow", "60");
    fireEvent.keyDown(composer, { key: "Home" });
    expect(composer).toHaveAttribute("aria-valuenow", "60");
  });

  it("reports and resizes from the actual constrained width as the rail expands", () => {
    // 测试目标：窄桌面窗口下实际样式宽度、读屏数值和键盘拖动起点一致。
    // 构造方法：把会话栏和功能栏依次调到上限，再从被压缩的会话栏左移一步。
    // 输入数据：窗口宽 800，功能栏宽 184，会话列表上限 256，左移 8。
    // 预期行为：会话列表从 256 改至 248，至少为会话内容保留 360 像素。
    viewport(800);
    render(<Layout/>);
    const sidebar = screen.getByLabelText("sidebar");
    const style = screen.getByRole("main").style;
    fireEvent.keyDown(sidebar, { key: "End" });
    expect(sidebar).toHaveAttribute("aria-valuenow", "384");
    fireEvent.keyDown(screen.getByLabelText("rail"), { key: "End" });
    expect(sidebar).toHaveAttribute("aria-valuenow", "256");
    expect(sidebar).toHaveAttribute("aria-valuemax", "256");
    expect(style.getPropertyValue("--sidebar-width")).toBe("256px");
    fireEvent.keyDown(sidebar, { key: "ArrowLeft" });
    expect(style.getPropertyValue("--sidebar-width")).toBe("248px");
  });
});
