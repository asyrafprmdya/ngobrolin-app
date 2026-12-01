import type { Status } from "@/services/contract";

export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_GROUP_MEMBERS = 20;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const FIXED_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;

export type StickerItem = {
  id: string;
  label: string;
  src: string;
};

export const STICKERS: readonly StickerItem[] = [
  { id: "s01-halo", label: "Halo", src: "/stickers/s01-halo.svg" },
  { id: "s02-ngakak", label: "Ngakak", src: "/stickers/s02-ngakak.svg" },
  { id: "s03-jempol", label: "Mantap", src: "/stickers/s03-jempol.svg" },
  { id: "s04-kopi", label: "Ngopi", src: "/stickers/s04-kopi.svg" },
  { id: "s05-semangat", label: "Semangat", src: "/stickers/s05-semangat.svg" },
  { id: "s06-kaget", label: "Kaget", src: "/stickers/s06-kaget.svg" },
  { id: "s07-senyum", label: "Aman", src: "/stickers/s07-senyum.svg" },
  { id: "s08-tidur", label: "Ngantuk", src: "/stickers/s08-tidur.svg" },
  { id: "s09-hati", label: "Makasih", src: "/stickers/s09-hati.svg" },
  { id: "s10-oke", label: "Siap Oke", src: "/stickers/s10-oke.svg" },
  { id: "s11-mikir", label: "Mikir", src: "/stickers/s11-mikir.svg" },
  { id: "s12-pesta", label: "Selamat", src: "/stickers/s12-pesta.svg" },
];

export const SELECTABLE_STATUSES: readonly Exclude<Status, "offline">[] = [
  "online",
  "idle",
  "dnd",
  "invisible",
];

export const STATUS_META: Record<
  Status,
  { label: string; colorClass: string; description: string }
> = {
  online: {
    label: "Online",
    colorClass: "text-status-online",
    description: "Tampil aktif untuk semua teman",
  },
  idle: {
    label: "Idle",
    colorClass: "text-status-idle",
    description: "Sedang jauh dari perangkat",
  },
  dnd: {
    label: "Jangan Ganggu",
    colorClass: "text-status-dnd",
    description: "Fokus, jangan diganggu dulu",
  },
  invisible: {
    label: "Tak Terlihat",
    colorClass: "text-status-offline",
    description: "Terlihat offline oleh pengguna lain",
  },
  offline: {
    label: "Offline",
    colorClass: "text-status-offline",
    description: "Sedang tidak aktif",
  },
};

export const DEMO_ACCOUNT = {
  email: "demo@ngobrol.app",
  username: "rafi_demo",
  password: "demo1234",
};