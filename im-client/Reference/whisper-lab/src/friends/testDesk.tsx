import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { useChat } from "../chat/model";
import { Friends, useFriends } from "./Friends";

export function button(name: string) {
  return screen.getByRole("button", { name });
}

export function renderFriends({ narrow = false, empty = false } = {}) {
  const user = userEvent.setup();
  const chat = vi.fn();
  const image = vi.fn();
  function Desk() {
    const data = useChat();
    const friends = useFriends(empty ? [] : data.rooms, data.addRoom);
    const [requests, setRequests] = useState(false);
    const [show, setShow] = useState(!narrow);
    return <Friends friends={friends} requests={requests} narrow={narrow} showDetail={show}
      onDetail={setShow} onRequests={setRequests} onChat={chat} onImage={image} divider={null} />;
  }
  const view = render(<Desk />);
  return { user, chat, image, unmount: view.unmount };
}
