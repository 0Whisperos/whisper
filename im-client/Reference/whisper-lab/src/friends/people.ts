import type { Room } from "../chat/types";

export interface Person {
  id: string;
  name: string;
  account: string;
  avatar: string;
  about: string;
  region: string;
  signature: string;
  note: string;
}

export type Direction = "incoming" | "outgoing";
export interface Application {
  person: Person;
  direction: Direction;
  status: "pending" | "accepted" | "rejected";
  verification: string;
  time: string;
}

// Conversation ordering changes when the user sends or pins a message.
// Enrich only direct conversations, always by their stable room ID.
const profiles: Record<string, [account: string, region: string, signature: string, note: string]> = {
  xia: ["10240001", "福建 · 厦门", "多拍一张，留给明天。", "林夏"],
  ran: ["10240002", "上海 · 徐汇", "正在寻找下一家好喝的咖啡店。", "周然"],
  he: ["10240003", "浙江 · 杭州", "球场见。", "何川"],
  yu: ["10240004", "江苏 · 苏州", "偶尔也可以穿两只不同的袜子。", "陈雨"],
  qiao: ["10240005", "四川 · 成都", "轻装上山，满载下山。", "乔安"],
  zhou: ["10240006", "福建 · 厦门", "散步是件正经事。", "阿舟"],
  tang: ["10240007", "福建 · 泉州", "薄荷又冒新芽了。", "唐宁"],
  lu: ["10240008", "福建 · 泉州", "今晚记得看月亮。", "陆一"],
  wen: ["10240009", "广东 · 广州", "收集春天的颜色。", "温禾"],
};

export const self: Person = {
  id: "me", name: "陈屿", account: "10242026", avatar: "media/a0.jpg",
  about: "在线", region: "福建 · 厦门", signature: "走走停停，拍拍看看。", note: "",
};

const visitors: Person[] = [
  { id: "song", account: "00100002", name: "宋遥", avatar: "media/sea.jpg", region: "浙江 · 舟山", signature: "在海边等风来。", about: "在线", note: "宋遥" },
  { id: "an", account: "00100003", name: "许安", avatar: "media/mountain.jpg", region: "云南 · 大理", signature: "慢慢走，天会亮。", about: "昨天在线", note: "许安" },
  { id: "gu", account: "10240021", name: "顾远", avatar: "media/walk.jpg", region: "福建 · 厦门", signature: "周末进山。", about: "在线", note: "顾远" },
  { id: "bai", account: "10240022", name: "白露", avatar: "media/cafe.jpg", region: "广东 · 深圳", signature: "今天也在开店。", about: "今天 12:31 在线", note: "白露" },
  { id: "he-shu", account: "10240023", name: "贺舒", avatar: "media/a7.jpg", region: "重庆 · 渝中", signature: "书里见。", about: "昨天在线", note: "贺舒" },
  { id: "jing", account: "10240024", name: "景行", avatar: "media/a2.jpg", region: "四川 · 雅安", signature: "", about: "状态未知", note: "景行" },
];

export const sample = visitors[0];
export const retryExample = visitors[1];

export function contactFor(room: Room): Person {
  const visitor = visitors.find(person => person.id === room.id);
  if (visitor) return visitor;
  const [account, region, signature, note] = profiles[room.id] ?? ["", "未提供", "", room.name];
  return { id: room.id, name: room.name, about: room.about, avatar: room.avatar, account, region, signature, note };
}

export function directRoom(person: Person): Room {
  return {
    id: person.id, name: person.name, about: person.about, avatar: person.avatar,
    messages: [], unread: 0, pinned: false, muted: false,
  };
}

export function findPerson(account: string, contacts: Person[]) {
  return [self, ...contacts, ...visitors].find(person => person.account === account);
}

export function initialApplications(contacts: Person[]): Application[] {
  const [, , gu, bai, shu, jing] = visitors;
  const records: Application[] = [
    { person: gu, direction: "incoming", status: "pending", verification: "我是周末徒步的顾远，听阿舟说你也去拍日出？", time: "今天 13:42" },
    { person: bai, direction: "incoming", status: "pending", verification: "你好，我是白露，上次在慢半拍见过。", time: "昨天 18:26" },
    { person: shu, direction: "outgoing", status: "pending", verification: "你好，想和你交换那本摄影集。", time: "昨天 10:05" },
    { person: jing, direction: "incoming", status: "rejected", verification: "", time: "昨天 08:44" },
  ];
  for (const [id, verification, time, direction] of [
    ["wen", "我是温禾，周日在花市认识的。", "周三 16:20", "incoming"],
    ["ran", "我是陈屿，照片洗好发给你。", "周二 19:33", "outgoing"],
    ["zhou", "下次散步一起吧！", "12 月 3 日", "incoming"],
    ["yu", "我是昨天坐你旁边的陈屿。", "12 月 2 日", "outgoing"],
    ["qiao", "书店见。", "11 月 28 日", "outgoing"],
  ] as const) {
    const person = contacts.find(contact => contact.id === id);
    if (person) records.push({ person, direction, status: "accepted", verification, time });
  }
  return records;
}
