import type { Message } from "./types";

const GROUP_SECONDS = 10 * 60;

export interface TideTiming {
  grouped: boolean;
  separator?: string;
  preciseTime?: string;
}

function timeOfDay(message: Message) {
  const second = message.second ?? 0;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(message.time)
    || !Number.isInteger(second) || second < 0 || second > 59) return null;
  const [hour, minute] = message.time.split(":").map(Number);
  return { seconds: (hour * 60 + minute) * 60 + second, text: message.time + ":" + String(second).padStart(2, "0") };
}

// A day label only appears on its first message in the shared demo history.
export function tideTimeline(messages: Message[]): TideTiming[] {
  let day = "今天";
  let previousSeconds: number | undefined;
  return messages.map((message, index) => {
    const previous = messages[index - 1];
    const newDay = !!message.day && message.day !== day;
    day = message.day ?? day;
    const today = day === "今天";
    const clock = timeOfDay(message);
    const elapsed = clock && previousSeconds !== undefined ? clock.seconds - previousSeconds : null;
    previousSeconds = clock?.seconds;
    if (!clock) return { grouped: false };
    const split = newDay || elapsed === null || (today && (elapsed < 0 || elapsed >= GROUP_SECONDS));
    const grouped = !split && previous.author === message.author && previous.status !== "recalled";
    return {
      grouped,
      separator: split ? (today ? message.time : day) : undefined,
      preciseTime: today || grouped ? clock.text : day + " " + clock.text,
    };
  });
}

export function tideStatus(message: Message, group: boolean) {
  if (message.author !== "me") return undefined;
  switch (message.status) {
    case "failed": return "发送失败";
    case "sending": return "发送中";
    case "sent": return "已发送";
    case "delivered": return group ? "已发送" : "已送达";
    case "read": return group ? "已发送" : "已读";
  }
}
