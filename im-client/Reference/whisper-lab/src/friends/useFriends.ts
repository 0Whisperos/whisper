import { useMemo, useRef, useState } from "react";
import type { Room } from "../chat/types";
import { contactFor, directRoom, initialApplications, retryExample, self, type Application, type Direction, type Person } from "./people";

export function useFriends(rooms: Room[], addRoom: (room: Room) => void) {
  const contacts = useMemo(() => rooms.filter(room => !room.group).map(contactFor)
    .sort((a, b) => a.name.localeCompare(b.name, "zh-CN")), [rooms]);
  const [selected, select] = useState("xia");
  const [query, search] = useState("");
  const [direction, setDirection] = useState<Direction>("incoming");
  const [requests, setRequests] = useState(() => initialApplications(contacts));
  const latest = useRef(requests);
  const failedOnce = useRef(false);
  const listPosition = useRef(0);
  const active = contacts.find(contact => contact.id === selected) ?? contacts[0];
  const activeRoom = rooms.find(room => room.id === active?.id);
  const pendingCount = requests.filter(request => request.direction === "incoming" && request.status === "pending").length;
  const term = query.trim().toLowerCase();
  const results = contacts.filter(person => [person.name, person.note, person.account].some(text => text.toLowerCase().includes(term)));

  function openContact(id: string) {
    if (!contacts.some(contact => contact.id === id)) return;
    if (!results.some(contact => contact.id === id)) search("");
    select(id);
  }

  function relationship(person: Person) {
    if (person.id === self.id) return "self";
    if (contacts.some(contact => contact.id === person.id)) return "friend";
    return latest.current.find(request => request.person.id === person.id && request.status === "pending")?.direction ?? "new";
  }

  function commit(next: Application[]) {
    latest.current = next;
    setRequests(next);
  }

  function submit(person: Person, text: string) {
    if (relationship(person) !== "new") return "unavailable";
    if (person.id === retryExample.id && !failedOnce.current) {
      failedOnce.current = true;
      return "failed";
    }
    commit([{
      person, direction: "outgoing", status: "pending", time: "刚刚",
      verification: Array.from(text).slice(0, 200).join("").trim(),
    }, ...latest.current]);
    setDirection("outgoing");
    return "sent";
  }

  function respond(target: Application, status: "accepted" | "rejected") {
    if (target.direction !== "incoming" || target.status !== "pending" || !latest.current.includes(target)) return;
    commit(latest.current.map(record => record === target ? { ...record, status } : record));
    if (status === "accepted") addRoom(directRoom(target.person));
  }

  return {
    contacts, active, activeRoom, selected, openContact, query, search, results, listPosition,
    pendingCount, direction, setDirection, requests, relationship, submit, respond,
  };
}

export type FriendState = ReturnType<typeof useFriends>;
