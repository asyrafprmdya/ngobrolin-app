import type { Conversation, User } from "@/services/contract";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_MESSAGE_LENGTH,
  STICKERS,
  type StickerItem,
} from "./constants";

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