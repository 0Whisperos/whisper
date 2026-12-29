export type Variant = "tide" | "folio" | "relay";

export interface Draft {
  text: string;
  image?: string;
  quoteId?: string;
}

export interface Message extends Draft {
  id: string;
  author: string;
  time: string;
  second?: number;
  day?: string;
  status?: "sending" | "sent" | "delivered" | "read" | "failed" | "recalled";
  forwarded?: boolean;
}

export interface Room {
  id: string;
  name: string;
  avatar: string;
  about: string;
  group?: boolean;
  unread: number;
  pinned: boolean;
  muted: boolean;
  messages: Message[];
}
