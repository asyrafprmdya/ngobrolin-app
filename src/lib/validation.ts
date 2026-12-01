import type { Conversation, User } from "@/services/contract";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_MESSAGE_LENGTH,
  STICKERS,
  type StickerItem,
} from "./constants";

export type ActiveMentionQuery = {
  query: string;
  start: number;
  end: number;
};

export type MentionToken =
  | { type: "text"; value: string }
  | { type: "everyone"; value: string }
  | { type: "user"; value: string; user: User };

export function validateImageFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".svg") || file.type === "image/svg+xml") {
    return "Format SVG tidak diperbolehkan untuk unggahan gambar.";
  }

  const allowedTypes: readonly string[] = ALLOWED_IMAGE_TYPES;
  if (!allowedTypes.includes(file.type)) {
    return "Format gambar harus JPG, PNG, WebP, atau GIF.";
  }

  if (file.size <= 0) {
    return "File gambar kosong atau rusak.";
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return "Ukuran gambar maksimal 5 MB.";
  }

  return null;
}

export function validateMessageText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return "Pesan tidak boleh kosong atau hanya spasi.";
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.`;
  }
  return null;
}

export function findActiveMentionQuery(
  text: string,
  cursorPos: number
): ActiveMentionQuery | null {
  const safeCursor = Math.max(0, Math.min(text.length, cursorPos));
  const beforeCursor = text.slice(0, safeCursor);
  const atIndex = beforeCursor.lastIndexOf("@");

  if (atIndex === -1) {
    return null;
  }

  if (atIndex > 0) {
    const prevChar = beforeCursor[atIndex - 1] ?? "";
    if (!/\s/.test(prevChar)) {
      return null;
    }
  }

  const query = beforeCursor.slice(atIndex + 1);
  if (!/^[a-zA-Z0-9_]*$/.test(query)) {
    return null;
  }

  return {
    query,
    start: atIndex,
    end: safeCursor,
  };
}

export function parseMessageMentions(
  text: string,
  members: User[],
  isGroup: boolean
): MentionToken[] {
  if (!isGroup || !text.includes("@")) {
    return [{ type: "text", value: text }];
  }

  const memberByUsername = new Map<string, User>();
  members.forEach((member) => {
    memberByUsername.set(member.username.toLowerCase(), member);
  });

  const tokens: MentionToken[] = [];
  const regex = /@[a-zA-Z0-9_]+/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(text);

  while (match !== null) {
    const raw = match[0];
    const startIndex = match.index;
    const prevChar = startIndex > 0 ? (text[startIndex - 1] ?? "") : "";
    const hasValidBoundary =
      startIndex === 0 || !/[a-zA-Z0-9_.]/.test(prevChar);

    if (hasValidBoundary) {
      const handle = raw.slice(1).toLowerCase();
      if (handle === "everyone") {
        if (startIndex > lastIndex) {
          tokens.push({
            type: "text",
            value: text.slice(lastIndex, startIndex),
          });
        }
        tokens.push({ type: "everyone", value: raw });
        lastIndex = startIndex + raw.length;
      } else {
        const matchedUser = memberByUsername.get(handle);
        if (matchedUser) {
          if (startIndex > lastIndex) {
            tokens.push({
              type: "text",
              value: text.slice(lastIndex, startIndex),
            });
          }
          tokens.push({ type: "user", value: raw, user: matchedUser });
          lastIndex = startIndex + raw.length;
        }
      }
    }

    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: "text", value: text }];
}

export function isMessageMentioningUser(
  text: string | null,
  members: User[],
  currentUserId: string,
  isGroup: boolean
): boolean {
  if (!isGroup || !text) {
    return false;
  }
  const tokens = parseMessageMentions(text, members, true);
  return tokens.some(
    (token) =>
      token.type === "everyone" ||
      (token.type === "user" && token.user.id === currentUserId)
  );
}

export function getStickerById(id: string | null): StickerItem | null {
  if (!id) {
    return null;
  }
  return STICKERS.find((item) => item.id === id) ?? null;
}

export function getDmPartner(
  conversation: Conversation,
  currentUserId: string
): User | null {
  if (conversation.type !== "dm") {
    return null;
  }
  return (
    conversation.members.find((member) => member.id !== currentUserId) ??
    conversation.members[0] ??
    null
  );
}

export function getConversationTitle(
  conversation: Conversation,
  currentUserId: string
): string {
  if (conversation.type === "dm") {
    const partner = getDmPartner(conversation, currentUserId);
    return partner ? partner.displayName : conversation.name;
  }
  return conversation.name;
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function formatMessageDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const day = date.getDate();
  const month = months[date.getMonth()] ?? "";
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  }
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function createClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}