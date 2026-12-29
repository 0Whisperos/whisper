import { useEffect, useMemo, useRef, useState } from "react";
import { createRooms } from "./seed";
import type { Draft, Message, Room, Variant } from "./types";

export type { Draft, Message, Room, Variant } from "./types";

interface State {
  activeId: string;
  rooms: Room[];
  drafts: Record<string, Draft>;
}

function initialState(variant?: Variant): State {
  const rooms = createRooms(variant);
  const drafts = Object.fromEntries(rooms.map(room => [room.id, { text: "" }]));
  return { activeId: "xia", rooms, drafts };
}

function currentRoom(state: State) {
  return state.rooms.find(room => room.id === state.activeId)!;
}

// The demo clock continues from the last seeded message, regardless of the local time zone.
function displayTime(start: number) {
  const elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const minutes = (14 * 60 + 29 + Math.floor(elapsed / 60)) % 1440;
  const time = [Math.floor(minutes / 60), minutes % 60].map(value => String(value).padStart(2, "0")).join(":");
  return { time, second: elapsed % 60 };
}

function canShare(message: Message) {
  return message.status !== "failed" && message.status !== "sending" && message.status !== "recalled";
}

export function useChat(variant?: Variant) {
  const [state, setState] = useState(() => initialState(variant));
  const positions = useRef<Record<string, number>>({});
  const snapshot = useRef(state);
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(id => window.clearTimeout(id));
      pending.clear();
    };
  }, []);

  const actions = useMemo(() => {
    const start = Date.now();
    let sequence = 0;

    // A paste, edit and send can all occur before React paints the next frame.
    function commit(patch: Partial<State>) {
      snapshot.current = { ...snapshot.current, ...patch };
      setState(snapshot.current);
    }

    function changeRoom(id: string, update: (room: Room) => Room) {
      const rooms = snapshot.current.rooms;
      const room = rooms.find(item => item.id === id);
      if (!room) return;
      const next = update(room);
      if (next !== room) commit({ rooms: rooms.map(item => item === room ? next : item) });
    }

    function changeMessage(roomId: string, id: string, update: (message: Message) => Message) {
      changeRoom(roomId, room => {
        const message = room.messages.find(item => item.id === id);
        if (!message) return room;
        const next = update(message);
        return next === message ? room : { ...room, messages: room.messages.map(item => item === message ? next : item) };
      });
    }

    function deliver(room: Room, id: string) {
      function after(delay: number, update: () => void) {
        const timer = window.setTimeout(() => {
          timers.current.delete(timer);
          update();
        }, delay);
        timers.current.add(timer);
      }
      after(350, () => changeMessage(room.id, id, message =>
        message.status === "sending" ? { ...message, status: "sent" } : message));
      if (variant !== "tide") {
        after(1600, () => changeMessage(room.id, id, message =>
          message.status === "sent" ? { ...message, status: "read" } : message));
        return;
      }
      if (room.group) return;
      // A peer acknowledges all earlier accepted messages through the indicated message.
      function through(status: "delivered" | "read") {
        changeRoom(room.id, current => {
          const index = current.messages.findIndex(message => message.id === id);
          if (index < 0 || current.messages[index].status === "recalled") return current;
          const messages = current.messages.map((message, i) => {
            const advance = message.status === "sent" || (status === "read" && message.status === "delivered");
            return i <= index && message.author === "me" && advance ? { ...message, status } : message;
          });
          return { ...current, messages };
        });
      }
      after(1150, () => through("delivered"));
      after(3000, () => through("read"));
    }

    function append(roomId: string, draft: Draft, forwarded: boolean) {
      const { rooms, drafts } = snapshot.current;
      const room = rooms.find(item => item.id === roomId);
      if (!room || (!draft.text.trim() && !draft.image)) return false;
      const today = room.messages.some(item => item.day === "今天");
      const message: Message = {
        id: `out-${++sequence}`, author: "me", ...displayTime(start), status: "sending",
        text: draft.text.trim(), image: draft.image,
        ...(today ? {} : { day: "今天" }),
        ...(forwarded ? { forwarded: true } : { quoteId: draft.quoteId }),
      };
      const next = { ...room, messages: [...room.messages, message], unread: forwarded ? room.unread : 0 };
      commit({
        rooms: [next, ...rooms.filter(item => item !== room)],
        drafts: forwarded ? drafts : { ...drafts, [roomId]: { text: "" } },
      });
      deliver(room, message.id);
      return true;
    }

    return {
      addRoom(room: Room) {
        const { rooms, drafts } = snapshot.current;
        if (!room.id.trim() || rooms.some(item => item.id === room.id)) return;
        commit({ rooms: [room, ...rooms], drafts: { ...drafts, [room.id]: { text: "" } } });
      },
      select(roomId: string) {
        const { rooms } = snapshot.current;
        const room = rooms.find(item => item.id === roomId);
        if (!room) return;
        commit({ activeId: roomId, rooms: room.unread ? rooms.map(item => item === room ? { ...room, unread: 0 } : item) : rooms });
      },
      edit(partial: Partial<Draft>) {
        const { activeId, drafts } = snapshot.current;
        commit({ drafts: { ...drafts, [activeId]: { ...drafts[activeId], ...partial } } });
      },
      send() {
        const { activeId, drafts } = snapshot.current;
        return append(activeId, drafts[activeId], false);
      },
      retry(id: string) {
        const room = currentRoom(snapshot.current);
        const message = room.messages.find(item => item.id === id);
        if (message?.author !== "me" || message.status !== "failed") return;
        changeMessage(room.id, id, item => ({ ...item, status: "sending" }));
        deliver(room, id);
      },
      recall(id: string) {
        const { activeId } = snapshot.current;
        changeMessage(activeId, id, message => {
          if (message.author !== "me" || !canShare(message)) return message;
          return { id, time: message.time, second: message.second, day: message.day, author: "me", status: "recalled", text: "" };
        });
      },
      forward(id: string, toRoomId: string) {
        const message = currentRoom(snapshot.current).messages.find(item => item.id === id);
        if (message && canShare(message)) append(toRoomId, message, true);
      },
      pin(roomId: string) {
        changeRoom(roomId, room => ({ ...room, pinned: !room.pinned }));
      },
      mute(roomId: string) {
        changeRoom(roomId, room => ({ ...room, muted: !room.muted }));
      },
      unread(roomId: string) {
        changeRoom(roomId, room => ({ ...room, unread: Math.max(1, room.unread) }));
      },
    };
  }, [variant]);

  const rooms = useMemo(() => [...state.rooms].sort((a, b) => Number(b.pinned) - Number(a.pinned)), [state.rooms]);
  return { ...actions, rooms, active: currentRoom(state), draft: state.drafts[state.activeId], drafts: state.drafts, positions };
}

export type Chat = ReturnType<typeof useChat>;
