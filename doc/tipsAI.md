Kontrak di contract.ts sudah sangat rapi dan jelas. Agar komunikasi antar-device aktif, kita perlu membuat implementasi ChatService yang terhubung ke backend bersama (REST/HTTP + WebSocket/SSE) serta menukar ekspor di index.ts.

Berikut cetak biru implementasi yang langsung selaras dengan tipe data di contract.ts:

1. Arsitektur Backend & Real-Time (ChatEvent)
Kontrak mendefinisikan 5 event utama pada subscribe(listener):

message.changed — pesan baru dikirim, diedit, dihapus, atau reaction berubah (message: Message).

conversations.changed — daftar percakapan/grup berubah, anggota ditambah/keluar, atau unread count berubah.

friends.changed — permintaan teman masuk/diterima/ditolak atau teman dihapus.

typing — indikator mengetik (conversationId, userId).

reconnected — koneksi real-time tersambung kembali setelah terputus.

Untuk upload gambar (NewMessage dengan kind: "image" dan file: File) serta avatar (avatar: File | null), kirimkan menggunakan FormData (multipart/form-data) ke endpoint upload backend lalu kembalikan URL publik/relatif yang bisa diakses semua device.

2. Contoh Implementasi ApiChatService (src/services/api.ts)
TypeScript
import type {
  ChatEvent,
  ChatService,
  Conversation,
  FriendRequest,
  Message,
  NewMessage,
  Status,
  User,
} from "./contract";

// Gunakan URL publik/tunnel backend atau proxy /api agar bisa diakses dari device lain
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api";
const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ??
  (typeof window !== "undefined"
    ? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`
    : "ws://localhost:4000/ws");

export class ApiChatService implements ChatService {
  private listeners = new Set<(event: ChatEvent) => void>();
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private hasConnectedOnce = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.connectSocket();
    }
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const isFormData = init?.body instanceof FormData;
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(init?.headers ?? {}),
      },
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(errText || `HTTP ${res.status}`);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return res.json() as Promise<T>;
  }

  private connectSocket() {
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const ws = new WebSocket(WS_URL);
    this.socket = ws;

    ws.onopen = () => {
      if (this.hasConnectedOnce) {
        this.emit({ type: "reconnected" });
      }
      this.hasConnectedOnce = true;
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ChatEvent;
        this.emit(parsed);
      } catch {
        // Abaikan payload non-JSON
      }
    };

    ws.onclose = () => {
      this.socket = null;
      this.reconnectTimer = setTimeout(() => this.connectSocket(), 2000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private emit(event: ChatEvent) {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  subscribe(listener: (event: ChatEvent) => void): () => void {
    this.listeners.add(listener);
    if (typeof window !== "undefined") {
      this.connectSocket();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
      }
    };
  }

  // --- Auth & Profil ---
  register(email: string, username: string, password: string): Promise<User> {
    return this.request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, username, password }),
    });
  }

  login(email: string, password: string): Promise<User> {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }

  logout(): Promise<void> {
    return this.request("/auth/logout", { method: "POST" });
  }

  async getMe(): Promise<User | null> {
    const res = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error("Gagal mengambil sesi pengguna");
    return res.json() as Promise<User>;
  }

  updateProfile(input: { displayName: string; statusText: string; avatar: File | null }): Promise<User> {
    const form = new FormData();
    form.append("displayName", input.displayName);
    form.append("statusText", input.statusText);
    if (input.avatar) {
      form.append("avatar", input.avatar);
    }
    return this.request("/profile", { method: "PATCH", body: form });
  }

  setStatus(status: Exclude<Status, "offline">): Promise<void> {
    return this.request("/profile/status", {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  }

  // --- Teman ---
  getFriends(): Promise<User[]> {
    return this.request("/friends");
  }

  getFriendRequests(): Promise<FriendRequest[]> {
    return this.request("/friends/requests");
  }

  sendFriendRequest(username: string): Promise<void> {
    return this.request("/friends/requests", {
      method: "POST",
      body: JSON.stringify({ username }),
    });
  }

  respondFriendRequest(requestId: string, accept: boolean): Promise<void> {
    return this.request(`/friends/requests/${encodeURIComponent(requestId)}/respond`, {
      method: "POST",
      body: JSON.stringify({ accept }),
    });
  }

  cancelFriendRequest(requestId: string): Promise<void> {
    return this.request(`/friends/requests/${encodeURIComponent(requestId)}`, {
      method: "DELETE",
    });
  }

  removeFriend(userId: string): Promise<void> {
    return this.request(`/friends/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  }

  // --- Percakapan & Grup ---
  getConversations(): Promise<Conversation[]> {
    return this.request("/conversations");
  }

  openDm(userId: string): Promise<Conversation> {
    return this.request("/conversations/dm", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  }

  createGroup(name: string, memberIds: string[]): Promise<Conversation> {
    return this.request("/conversations/groups", {
      method: "POST",
      body: JSON.stringify({ name, memberIds }),
    });
  }

  renameGroup(conversationId: string, name: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/rename`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
  }

  addMember(conversationId: string, userId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/members`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  }

  removeMember(conversationId: string, userId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  }

  leaveGroup(conversationId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/leave`, {
      method: "POST",
    });
  }

  // --- Pesan ---
  getMessages(conversationId: string, cursor: string | null): Promise<{ items: Message[]; nextCursor: string | null }> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/messages${query}`);
  }

  sendMessage(input: NewMessage): Promise<Message> {
    if (input.kind === "image") {
      const form = new FormData();
      form.append("clientId", input.clientId);
      form.append("conversationId", input.conversationId);
      if (input.replyToId) form.append("replyToId", input.replyToId);
      form.append("kind", "image");
      form.append("caption", input.caption);
      form.append("file", input.file);

      return this.request(`/conversations/${encodeURIComponent(input.conversationId)}/messages`, {
        method: "POST",
        body: form,
      });
    }

    return this.request(`/conversations/${encodeURIComponent(input.conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  editMessage(messageId: string, text: string): Promise<Message> {
    return this.request(`/messages/${encodeURIComponent(messageId)}`, {
      method: "PATCH",
      body: JSON.stringify({ text }),
    });
  }

  deleteMessage(messageId: string): Promise<Message> {
    return this.request(`/messages/${encodeURIComponent(messageId)}`, {
      method: "DELETE",
    });
  }

  toggleReaction(messageId: string, emoji: string): Promise<Message> {
    return this.request(`/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: "POST",
      body: JSON.stringify({ emoji }),
    });
  }

  markRead(conversationId: string, messageId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: "POST",
      body: JSON.stringify({ messageId }),
    });
  }

  sendTyping(conversationId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/typing`, {
      method: "POST",
    });
  }
}
3. Ganti Ekspor di src/services/index.ts
TypeScript
import type { ChatService } from "./contract";
import { ApiChatService } from "./api";
// import { MockChatService } from "./mock";

export const chatService: ChatService = new ApiChatService();
4. Hal Wajib Diperhatikan Saat Mengakses dari Device Lain via Tunnel
Jangan arahkan NEXT_PUBLIC_API_URL ke http://localhost:...: Jika Anda membuka URL .trycloudflare.com dari HP, localhost di HP akan mengarah ke HP itu sendiri. Solusi paling rapi:

Gunakan URL tunnel/publik terpisah untuk backend & WebSocket, atau

Tambahkan rewrites() di next.config.ts / next.config.mjs agar /api/* di domain tunnel diteruskan ke server backend di laptop Anda (untuk WebSocket, gunakan URL wss://... dari tunnel backend atau proxy yang mendukung WebSocket).

Simpan sesi dengan cookie atau token yang aman: Karena credentials: "include" dipakai, jika frontend dan backend berada di origin/domain berbeda via HTTPS (https://...), cookie sesi perlu disetel dengan SameSite=None; Secure (atau pakai token auth pada header/query WS).

Pastikan server backend menyala: ApiChatService hanya klien—Anda tetap perlu menjalankan server backend (misalnya Node.js/Express + ws atau Socket.IO) yang melayani endpoint di atas dan menyiarkan ChatEvent ke semua klien yang terhubung.

Apakah Anda ingin saya buatkan contoh kode server backend (Node.js/Express + WebSocket) yang langsung cocok dengan endpoint di atas?

Yes

import {

FIXED_REACTIONS,

MAX_GROUP_MEMBERS,

STICKERS,

} from "@/lib/constants";

import { validateImageFile, validateMessageText } from "@/lib/validation";

import { createInitialSeed, type MockSeed } from "@/mocks/data";

import type {

ChatEvent,

ChatService,

Conversation,

FriendRequest,

Message,

NewMessage,

Status,

User,

} from "./contract";



const DELAY_MS = 500;

const PAGE_SIZE = 15;



const AUTO_REPLIES = [

"Sip, pesannya sudah masuk!",

"Oke banget, lanjutkan!",

"Siap, aku cek sekarang ya.",

"Mantap, tampilannya rapi sekali.",

"Noted! Nanti kita bahas bareng lagi.",

];



function delay(ms: number): Promise<void> {

return new Promise((resolve) => {

setTimeout(resolve, ms);

});

}



function cloneMessage(message: Message): Message {

return {

...message,

replyTo: message.replyTo ? { ...message.replyTo } : null,

reactions: message.reactions.map((r) => ({

emoji: r.emoji,

userIds: [...r.userIds],

})),

};

}



export class MockChatService implements ChatService {

private seed: MockSeed = createInitialSeed();

private currentUserId: string | null = null;

private listeners: Set<(event: ChatEvent) => void> = new Set();

private timers: Set<ReturnType<typeof setTimeout>> = new Set();

private replyTimersByConv: Map<string, ReturnType<typeof setTimeout>[]> = new Map();

private retriedGagalClientIds: Set<string> = new Set();

private messageObjectUrls: Map<string, string> = new Map();

private userAvatarObjectUrls: Map<string, string> = new Map();

private idCounter = 1000;



private nextId(prefix: string): string {

this.idCounter += 1;

return `${prefix}-${Date.now()}-${this.idCounter}`;

}



private emit(event: ChatEvent): void {

this.listeners.forEach((listener) => {

listener(event);

});

}



private clearAllTimers(): void {

this.timers.forEach((timer) => {

clearTimeout(timer);

});

this.timers.clear();

this.replyTimersByConv.clear();

}



private clearConversationTimers(conversationId: string): void {

const existing = this.replyTimersByConv.get(conversationId);

if (!existing) {

return;

}

existing.forEach((timer) => {

clearTimeout(timer);

this.timers.delete(timer);

});

this.replyTimersByConv.delete(conversationId);

}



private scheduleTimer(

conversationId: string,

fn: () => void,

ms: number

): void {

const timer = setTimeout(() => {

this.timers.delete(timer);

const list = this.replyTimersByConv.get(conversationId);

if (list) {

this.replyTimersByConv.set(

conversationId,

list.filter((item) => item !== timer)

);

}

fn();

}, ms);



this.timers.add(timer);

const list = this.replyTimersByConv.get(conversationId) ?? [];

list.push(timer);

this.replyTimersByConv.set(conversationId, list);

}



private requireCurrentUser(): User {

if (!this.currentUserId) {

throw new Error("Sesi kamu telah berakhir. Silakan login kembali.");

}

const user = this.seed.users.find((u) => u.id === this.currentUserId);

if (!user) {

throw new Error("Akun tidak ditemukan. Silakan login kembali.");

}

return user;

}



private sanitizeUser(user: User, viewerId: string | null): User {

const visibleStatus: Status =

user.id !== viewerId && user.status === "invisible"

? "offline"

: user.status;

return {

...user,

status: visibleStatus,

};

}



private formatConversation(conv: Conversation, viewerId: string): Conversation {

const freshMembers = conv.members

.map((member) => this.seed.users.find((u) => u.id === member.id) ?? member)

.map((member) => this.sanitizeUser(member, viewerId));



return {

...conv,

members: freshMembers,

};

}



private getFriendIds(userId: string): string[] {

if (!this.seed.friendIdsByUser[userId]) {

this.seed.friendIdsByUser[userId] = [];

}

return this.seed.friendIdsByUser[userId];

}



async register(

email: string,

username: string,

password: string

): Promise<User> {

await delay(DELAY_MS);

const cleanEmail = email.trim().toLowerCase();

const cleanUsername = username.trim().toLowerCase();



if (!cleanEmail || !cleanEmail.includes("@")) {

throw new Error("Masukkan alamat email yang valid.");

}

if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {

throw new Error(

"Username harus 3–20 karakter huruf kecil, angka, atau garis bawah."

);

}

if (password.trim().length < 6) {

throw new Error("Kata sandi demo minimal 6 karakter.");

}

if (this.seed.accounts.some((a) => a.email === cleanEmail)) {

throw new Error("Email tersebut sudah terdaftar.");

}

if (

this.seed.users.some((u) => u.username.toLowerCase() === cleanUsername)

) {

throw new Error("Username tersebut sudah digunakan.");

}



const newUser: User = {

id: this.nextId("u"),

username: cleanUsername,

displayName: username.trim(),

avatarUrl: null,

statusText: "Baru bergabung di Ngobrol",

status: "online",

};



this.seed.users.push(newUser);

this.seed.accounts.push({ email: cleanEmail, userId: newUser.id });

this.seed.friendIdsByUser[newUser.id] = ["u-nadia", "u-bima"];

this.currentUserId = newUser.id;



const welcomeDmId = this.nextId("conv-dm");

const nadia = this.seed.users.find((u) => u.id === "u-nadia")!;

this.seed.conversations.unshift({

id: welcomeDmId,

type: "dm",

name: nadia.displayName,

ownerId: null,

members: [newUser, nadia],

unreadCount: 1,

canSend: true,

});

this.seed.messagesByConversation[welcomeDmId] = [

{

id: this.nextId("m"),

clientId: this.nextId("cid"),

conversationId: welcomeDmId,

senderId: nadia.id,

kind: "text",

text: `Halo ${newUser.displayName}, selamat datang di Ngobrol!`,

imageUrl: null,

stickerId: null,

replyTo: null,

reactions: [],

createdAt: new Date().toISOString(),

editedAt: null,

deletedAt: null,

},

];



this.emit({ type: "conversations.changed" });

this.emit({ type: "friends.changed" });

return { ...newUser };

}



async login(email: string, password: string): Promise<User> {

await delay(DELAY_MS);

const cleanEmail = email.trim().toLowerCase();



if (!cleanEmail || !cleanEmail.includes("@")) {

throw new Error("Masukkan alamat email yang valid.");

}

if (password.trim().length === 0) {

throw new Error("Kata sandi demo tidak boleh kosong.");

}



const account = this.seed.accounts.find((a) => a.email === cleanEmail);

if (!account) {

throw new Error(

"Akun demo tidak ditemukan. Gunakan demo@ngobrol.app atau daftar akun baru."

);

}



const user = this.seed.users.find((u) => u.id === account.userId);

if (!user) {

throw new Error("Data akun tidak ditemukan.");

}



this.currentUserId = user.id;

return { ...user };

}



async logout(): Promise<void> {

await delay(250);

this.clearAllTimers();

this.currentUserId = null;

}



async getMe(): Promise<User | null> {

await delay(250);

if (!this.currentUserId) {

return null;

}

const user = this.seed.users.find((u) => u.id === this.currentUserId);

return user ? { ...user } : null;

}



async updateProfile(input: {

displayName: string;

statusText: string;

avatar: File | null;

}): Promise<User> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const displayName = input.displayName.trim();

const statusText = input.statusText.trim();



if (displayName.length < 2 || displayName.length > 50) {

throw new Error("Nama tampilan harus 2–50 karakter.");

}

if (statusText.length > 100) {

throw new Error("Teks status maksimal 100 karakter.");

}



if (input.avatar) {

const imageErr = validateImageFile(input.avatar);

if (imageErr) {

throw new Error(imageErr);

}

const prevUrl = this.userAvatarObjectUrls.get(me.id);

const nextUrl = URL.createObjectURL(input.avatar);

me.avatarUrl = nextUrl;

this.userAvatarObjectUrls.set(me.id, nextUrl);

if (prevUrl) {

URL.revokeObjectURL(prevUrl);

}

}



me.displayName = displayName;

me.statusText = statusText;

this.emit({ type: "conversations.changed" });

this.emit({ type: "friends.changed" });

return { ...me };

}



async setStatus(status: Exclude<Status, "offline">): Promise<void> {

await delay(250);

const me = this.requireCurrentUser();

me.status = status;

this.emit({ type: "conversations.changed" });

this.emit({ type: "friends.changed" });

}



async getFriends(): Promise<User[]> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const friendIds = this.getFriendIds(me.id);

return friendIds

.map((id) => this.seed.users.find((u) => u.id === id))

.filter((u): u is User => Boolean(u))

.map((u) => this.sanitizeUser(u, me.id));

}



async getFriendRequests(): Promise<FriendRequest[]> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

if (me.id !== "u-demo") {

return [];

}

return this.seed.friendRequests.map((req) => ({

...req,

user: this.sanitizeUser(

this.seed.users.find((u) => u.id === req.user.id) ?? req.user,

me.id

),

}));

}



async sendFriendRequest(username: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const targetUsername = username.trim().toLowerCase();



if (!targetUsername) {

throw new Error("Masukkan username yang ingin ditambahkan.");

}

if (targetUsername === me.username.toLowerCase()) {

throw new Error("Kamu tidak bisa menambahkan dirimu sendiri.");

}



const target = this.seed.users.find(

(u) => u.username.toLowerCase() === targetUsername

);

if (!target) {

throw new Error(

`Pengguna "${username.trim()}" tidak ditemukan. Coba username: wahyu_b`

);

}



const friendIds = this.getFriendIds(me.id);

if (friendIds.includes(target.id)) {

throw new Error(`${target.displayName} sudah menjadi temanmu.`);

}



const existingReq = this.seed.friendRequests.find(

(r) => r.user.id === target.id

);

if (existingReq) {

throw new Error(

existingReq.direction === "incoming"

? `${target.displayName} sudah mengirim permintaan pertemanan kepadamu.`

: `Permintaan pertemanan ke ${target.displayName} sudah terkirim.`

);

}



this.seed.friendRequests.unshift({

id: this.nextId("fr"),

user: target,

direction: "outgoing",

});

this.emit({ type: "friends.changed" });

}



async respondFriendRequest(requestId: string, accept: boolean): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const idx = this.seed.friendRequests.findIndex(

(r) => r.id === requestId && r.direction === "incoming"

);

if (idx === -1) {

throw new Error("Permintaan pertemanan tidak ditemukan.");

}



const req = this.seed.friendRequests[idx]!;

this.seed.friendRequests.splice(idx, 1);



if (accept) {

const friendIds = this.getFriendIds(me.id);

if (!friendIds.includes(req.user.id)) {

friendIds.push(req.user.id);

}

const existingDm = this.seed.conversations.find(

(c) =>

c.type === "dm" &&

c.members.some((m) => m.id === me.id) &&

c.members.some((m) => m.id === req.user.id)

);

if (existingDm) {

existingDm.canSend = true;

this.emit({ type: "conversations.changed" });

}

}



this.emit({ type: "friends.changed" });

}



async cancelFriendRequest(requestId: string): Promise<void> {

await delay(DELAY_MS);

this.requireCurrentUser();

const idx = this.seed.friendRequests.findIndex(

(r) => r.id === requestId && r.direction === "outgoing"

);

if (idx === -1) {

throw new Error("Permintaan pertemanan tidak ditemukan.");

}

this.seed.friendRequests.splice(idx, 1);

this.emit({ type: "friends.changed" });

}



async removeFriend(userId: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const friendIds = this.getFriendIds(me.id);

const idx = friendIds.indexOf(userId);

if (idx === -1) {

throw new Error("Pengguna tersebut tidak ada di daftar temanmu.");

}

friendIds.splice(idx, 1);



const dm = this.seed.conversations.find(

(c) =>

c.type === "dm" &&

c.members.some((m) => m.id === me.id) &&

c.members.some((m) => m.id === userId)

);

if (dm) {

dm.canSend = false;

}



this.emit({ type: "friends.changed" });

this.emit({ type: "conversations.changed" });

}



async getConversations(): Promise<Conversation[]> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

return this.seed.conversations

.filter((c) => c.members.some((m) => m.id === me.id))

.map((c) => this.formatConversation(c, me.id));

}



async openDm(userId: string): Promise<Conversation> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

if (userId === me.id) {

throw new Error("Tidak dapat membuka DM dengan diri sendiri.");

}



const target = this.seed.users.find((u) => u.id === userId);

if (!target) {

throw new Error("Pengguna tidak ditemukan.");

}



const existing = this.seed.conversations.find(

(c) =>

c.type === "dm" &&

c.members.some((m) => m.id === me.id) &&

c.members.some((m) => m.id === userId)

);

if (existing) {

return this.formatConversation(existing, me.id);

}



const friendIds = this.getFriendIds(me.id);

const isFriend = friendIds.includes(userId);



const created: Conversation = {

id: this.nextId("conv-dm"),

type: "dm",

name: target.displayName,

ownerId: null,

members: [me, target],

unreadCount: 0,

canSend: isFriend,

};



this.seed.conversations.unshift(created);

this.seed.messagesByConversation[created.id] = [];

this.emit({ type: "conversations.changed" });

return this.formatConversation(created, me.id);

}



async createGroup(name: string, memberIds: string[]): Promise<Conversation> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const cleanName = name.trim();



if (cleanName.length < 2 || cleanName.length > 60) {

throw new Error("Nama grup harus 2–60 karakter.");

}



const uniqueIds = Array.from(

new Set([me.id, ...memberIds.filter((id) => id !== me.id)])

);

if (uniqueIds.length < 2) {

throw new Error("Pilih minimal 1 teman untuk membuat grup.");

}

if (uniqueIds.length > MAX_GROUP_MEMBERS) {

throw new Error(`Jumlah anggota grup maksimal ${MAX_GROUP_MEMBERS} orang.`);

}



const members = uniqueIds

.map((id) => this.seed.users.find((u) => u.id === id))

.filter((u): u is User => Boolean(u));



const created: Conversation = {

id: this.nextId("conv-grp"),

type: "group",

name: cleanName,

ownerId: me.id,

members,

unreadCount: 0,

canSend: true,

};



this.seed.conversations.unshift(created);

this.seed.messagesByConversation[created.id] = [];

this.emit({ type: "conversations.changed" });

return this.formatConversation(created, me.id);

}



async renameGroup(conversationId: string, name: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const cleanName = name.trim();



if (cleanName.length < 2 || cleanName.length > 60) {

throw new Error("Nama grup harus 2–60 karakter.");

}



const conv = this.seed.conversations.find((c) => c.id === conversationId);

if (!conv || conv.type !== "group") {

throw new Error("Grup tidak ditemukan.");

}

if (conv.ownerId !== me.id) {

throw new Error("Hanya pemilik grup yang dapat mengganti nama grup.");

}



conv.name = cleanName;

this.emit({ type: "conversations.changed" });

}



async addMember(conversationId: string, userId: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const conv = this.seed.conversations.find((c) => c.id === conversationId);



if (!conv || conv.type !== "group") {

throw new Error("Grup tidak ditemukan.");

}

if (!conv.members.some((m) => m.id === me.id)) {

throw new Error("Kamu bukan anggota grup ini.");

}

if (conv.members.length >= MAX_GROUP_MEMBERS) {

throw new Error(

`Grup sudah penuh (maksimal ${MAX_GROUP_MEMBERS} orang).`

);

}

if (conv.members.some((m) => m.id === userId)) {

throw new Error("Pengguna sudah tergabung di grup ini.");

}



const target = this.seed.users.find((u) => u.id === userId);

if (!target) {

throw new Error("Pengguna tidak ditemukan.");

}



conv.members.push(target);

this.emit({ type: "conversations.changed" });

}



async removeMember(conversationId: string, userId: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const conv = this.seed.conversations.find((c) => c.id === conversationId);



if (!conv || conv.type !== "group") {

throw new Error("Grup tidak ditemukan.");

}

if (conv.ownerId !== me.id) {

throw new Error("Hanya pemilik grup yang dapat mengeluarkan anggota.");

}

if (userId === me.id) {

throw new Error("Gunakan tombol keluar grup untuk meninggalkan grup.");

}



const idx = conv.members.findIndex((m) => m.id === userId);

if (idx === -1) {

throw new Error("Anggota tidak ditemukan di grup ini.");

}



conv.members.splice(idx, 1);

this.emit({ type: "conversations.changed" });

}



async leaveGroup(conversationId: string): Promise<void> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const convIdx = this.seed.conversations.findIndex(

(c) => c.id === conversationId

);

if (convIdx === -1) {

throw new Error("Grup tidak ditemukan.");

}



const conv = this.seed.conversations[convIdx]!;

if (conv.type !== "group") {

throw new Error("Hanya percakapan grup yang dapat ditinggalkan.");

}



conv.members = conv.members.filter((m) => m.id !== me.id);

if (conv.members.length === 0) {

this.seed.conversations.splice(convIdx, 1);

} else if (conv.ownerId === me.id) {

conv.ownerId = conv.members[0]?.id ?? null;

}



this.clearConversationTimers(conversationId);

this.emit({ type: "conversations.changed" });

}



async getMessages(

conversationId: string,

cursor: string | null

): Promise<{ items: Message[]; nextCursor: string | null }> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const conv = this.seed.conversations.find((c) => c.id === conversationId);



if (!conv || !conv.members.some((m) => m.id === me.id)) {

throw new Error("Percakapan tidak ditemukan atau tidak boleh diakses.");

}



const all = this.seed.messagesByConversation[conversationId] ?? [];

const endIndex = cursor !== null ? Number(cursor) : all.length;

const safeEnd = Number.isFinite(endIndex)

? Math.max(0, Math.min(all.length, endIndex))

: all.length;

const startIndex = Math.max(0, safeEnd - PAGE_SIZE);



const items = all.slice(startIndex, safeEnd).map(cloneMessage);

const nextCursor = startIndex > 0 ? String(startIndex) : null;



return { items, nextCursor };

}



async sendMessage(input: NewMessage): Promise<Message> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const conv = this.seed.conversations.find(

(c) => c.id === input.conversationId

);



if (!conv || !conv.members.some((m) => m.id === me.id)) {

throw new Error("Percakapan tidak ditemukan atau tidak boleh diakses.");

}

if (!conv.canSend) {

throw new Error(

"Kamu tidak lagi berteman dengan pengguna ini sehingga tidak dapat mengirim pesan."

);

}



const list = this.seed.messagesByConversation[conv.id] ?? [];

this.seed.messagesByConversation[conv.id] = list;



const existing = list.find(

(m) => m.clientId === input.clientId && m.senderId === me.id

);

if (existing) {

return cloneMessage(existing);

}



let text: string | null = null;

let imageUrl: string | null = null;

let stickerId: string | null = null;



if (input.kind === "text") {

const err = validateMessageText(input.text);

if (err) {

throw new Error(err);

}

if (

input.text.trim() === "/gagal" &&

!this.retriedGagalClientIds.has(input.clientId)

) {

this.retriedGagalClientIds.add(input.clientId);

throw new Error(

"Simulasi gagal kirim pesan /gagal. Tekan Coba lagi untuk mengirim ulang."

);

}

text = input.text;

} else if (input.kind === "image") {

const fileErr = validateImageFile(input.file);

if (fileErr) {

throw new Error(fileErr);

}

if (input.caption.length > 2000) {

throw new Error("Caption maksimal 2.000 karakter.");

}

imageUrl = URL.createObjectURL(input.file);

text = input.caption.trim().length > 0 ? input.caption : null;

} else if (input.kind === "sticker") {

const validSticker = STICKERS.some((s) => s.id === input.stickerId);

if (!validSticker) {

throw new Error("Stiker tidak ditemukan.");

}

stickerId = input.stickerId;

}



let replyTo: Message["replyTo"] = null;

if (input.replyToId) {

const targetMsg = list.find((m) => m.id === input.replyToId);

if (targetMsg) {

const sender = this.seed.users.find((u) => u.id === targetMsg.senderId);

const isDeleted = Boolean(targetMsg.deletedAt);

const preview = isDeleted

? "Pesan dihapus"

: targetMsg.kind === "image"

? targetMsg.text || "[Gambar]"

: targetMsg.kind === "sticker"

? "[Stiker]"

: (targetMsg.text ?? "").slice(0, 120);



replyTo = {

id: targetMsg.id,

senderName: sender?.displayName ?? "Pengguna",

preview,

deleted: isDeleted,

};

}

}



const message: Message = {

id: this.nextId("m"),

clientId: input.clientId,

conversationId: conv.id,

senderId: me.id,

kind: input.kind,

text,

imageUrl,

stickerId,

replyTo,

reactions: [],

createdAt: new Date().toISOString(),

editedAt: null,

deletedAt: null,

};



if (imageUrl) {

this.messageObjectUrls.set(message.id, imageUrl);

}



list.push(message);

const cloned = cloneMessage(message);

this.emit({ type: "message.changed", message: cloned });

this.emit({ type: "conversations.changed" });



this.scheduleSimulatedReply(conv.id, me.id);

return cloned;

}



private scheduleSimulatedReply(

conversationId: string,

senderId: string

): void {

this.clearConversationTimers(conversationId);



const conv = this.seed.conversations.find((c) => c.id === conversationId);

if (!conv || !conv.canSend) {

return;

}



const responder = conv.members.find((m) => m.id !== senderId);

if (!responder) {

return;

}



this.scheduleTimer(

conversationId,

() => {

if (this.currentUserId !== senderId) {

return;

}

this.emit({

type: "typing",

conversationId,

userId: responder.id,

});

},

650

);



this.scheduleTimer(

conversationId,

() => {

if (this.currentUserId !== senderId) {

return;

}

const liveConv = this.seed.conversations.find(

(c) => c.id === conversationId

);

if (!liveConv || !liveConv.canSend) {

return;

}

if (!liveConv.members.some((m) => m.id === responder.id)) {

return;

}



const list = this.seed.messagesByConversation[conversationId] ?? [];

this.seed.messagesByConversation[conversationId] = list;

const replyText =

AUTO_REPLIES[list.length % AUTO_REPLIES.length] ??

"Sip, pesannya sudah masuk!";



const replyMessage: Message = {

id: this.nextId("m"),

clientId: this.nextId("cid"),

conversationId,

senderId: responder.id,

kind: "text",

text: replyText,

imageUrl: null,

stickerId: null,

replyTo: null,

reactions: [],

createdAt: new Date().toISOString(),

editedAt: null,

deletedAt: null,

};



list.push(replyMessage);

liveConv.unreadCount += 1;

this.emit({

type: "message.changed",

message: cloneMessage(replyMessage),

});

this.emit({ type: "conversations.changed" });

},

2100

);

}



private findMessageById(

messageId: string

): { conversation: Conversation; message: Message; list: Message[] } | null {

for (const conv of this.seed.conversations) {

const list = this.seed.messagesByConversation[conv.id] ?? [];

const found = list.find((m) => m.id === messageId);

if (found) {

return { conversation: conv, message: found, list };

}

}

return null;

}



async editMessage(messageId: string, text: string): Promise<Message> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const err = validateMessageText(text);

if (err) {

throw new Error(err);

}



const found = this.findMessageById(messageId);

if (!found) {

throw new Error("Pesan tidak ditemukan.");

}

if (found.message.senderId !== me.id) {

throw new Error("Kamu hanya dapat mengedit pesan milikmu sendiri.");

}

if (found.message.deletedAt) {

throw new Error("Pesan yang sudah dihapus tidak dapat diedit.");

}

if (found.message.kind !== "text") {

throw new Error("Hanya pesan teks yang dapat diedit.");

}



found.message.text = text;

found.message.editedAt = new Date().toISOString();



for (const item of found.list) {

if (item.replyTo && item.replyTo.id === messageId) {

item.replyTo = {

...item.replyTo,

preview: text.slice(0, 120),

};

this.emit({ type: "message.changed", message: cloneMessage(item) });

}

}



const cloned = cloneMessage(found.message);

this.emit({ type: "message.changed", message: cloned });

return cloned;

}



async deleteMessage(messageId: string): Promise<Message> {

await delay(DELAY_MS);

const me = this.requireCurrentUser();

const found = this.findMessageById(messageId);



if (!found) {

throw new Error("Pesan tidak ditemukan.");

}

if (found.message.senderId !== me.id) {

throw new Error("Kamu hanya dapat menghapus pesan milikmu sendiri.");

}



const ownedUrl = this.messageObjectUrls.get(messageId);

if (ownedUrl) {

URL.revokeObjectURL(ownedUrl);

this.messageObjectUrls.delete(messageId);

}



found.message.deletedAt = new Date().toISOString();

found.message.text = null;

found.message.imageUrl = null;

found.message.stickerId = null;

found.message.reactions = [];



for (const item of found.list) {

if (item.replyTo && item.replyTo.id === messageId) {

item.replyTo = {

...item.replyTo,

preview: "Pesan dihapus",

deleted: true,

};

this.emit({ type: "message.changed", message: cloneMessage(item) });

}

}



const cloned = cloneMessage(found.message);

this.emit({ type: "message.changed", message: cloned });

return cloned;

}



async toggleReaction(messageId: string, emoji: string): Promise<Message> {

await delay(200);

const me = this.requireCurrentUser();

const allowed: readonly string[] = FIXED_REACTIONS;

if (!allowed.includes(emoji)) {

throw new Error("Emoji reaction tidak didukung.");

}



const found = this.findMessageById(messageId);

if (!found) {

throw new Error("Pesan tidak ditemukan.");

}

if (!found.conversation.canSend) {

throw new Error("Reaction dinonaktifkan karena tidak lagi berteman.");

}

if (found.message.deletedAt) {

throw new Error("Tidak dapat memberi reaction pada pesan yang dihapus.");

}



const existing = found.message.reactions.find((r) => r.emoji === emoji);

if (existing) {

const userIdx = existing.userIds.indexOf(me.id);

if (userIdx >= 0) {

existing.userIds.splice(userIdx, 1);

} else {

existing.userIds.push(me.id);

}

found.message.reactions = found.message.reactions.filter(

(r) => r.userIds.length > 0

);

} else {

found.message.reactions.push({ emoji, userIds: [me.id] });

}



const cloned = cloneMessage(found.message);

this.emit({ type: "message.changed", message: cloned });

return cloned;

}



async markRead(conversationId: string, messageId: string): Promise<void> {

if (!this.currentUserId || !messageId) {

return;

}

const conv = this.seed.conversations.find((c) => c.id === conversationId);

if (!conv || conv.unreadCount === 0) {

return;

}

conv.unreadCount = 0;

this.emit({ type: "conversations.changed" });

}



async sendTyping(conversationId: string): Promise<void> {

if (!this.currentUserId || !conversationId) {

return;

}

}



subscribe(listener: (event: ChatEvent) => void): () => void {

this.listeners.add(listener);

return () => {

this.listeners.delete(listener);

if (this.listeners.size === 0) {

this.clearAllTimers();

}

};

}

}

ini untuk mock

Melihat mock.ts, kita punya gambaran lengkap perilaku yang diharapkan UI Ngobrol-in! Di versi mock saat ini:

Data tersimpan di this.seed pada memori browser masing-masing klien.

URL.createObjectURL(...) dipakai untuk avatar dan gambar (hanya terbaca di browser yang mengunggah).

Balasan lawan bicara dan indikator typing masih disimulasikan lewat scheduleSimulatedReply, serta ada fitur simulasi /gagal pada percobaan pertama dengan clientId tertentu.

Agar komunikasi antar-device benar-benar berjalan, kita buat server Node.js/Express + WebSocket yang menyimpan state bersama di memori server (atau mudah dikembangkan ke database) dan menyiarkan ChatEvent ke semua device yang terhubung.

1. Siapkan Server Backend (server/index.js)
Buat folder server di akar proyek, lalu pasang dependensi:

Bash
mkdir server && cd server
npm init -y
npm install express cors multer ws
Buat file server/index.js berikut (sudah mendukung demo@ngobrol.app / password apa pun yang tidak kosong, registrasi akun baru, teman, DM/grup, pesan teks/gambar/stiker, reply, edit, delete, reaction, typing, dan broadcast WebSocket antar-device):

JavaScript
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const http = require("http");
const path = require("path");
const fs = require("fs");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 4000;
const UPLOAD_DIR = path.join(__dirname, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".png";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// --- State Bersama Antar-Device ---
let seq = 1000;
const nextId = (prefix) => `${prefix}-${Date.now()}-${++seq}`;

const state = {
  users: [
    {
      id: "u-demo",
      username: "demo_user",
      displayName: "Demo User",
      avatarUrl: null,
      statusText: "Siap ngobrol",
      status: "online",
    },
    {
      id: "u-nadia",
      username: "nadia_k",
      displayName: "Nadia Kusuma",
      avatarUrl: null,
      statusText: "Lagi nugas",
      status: "online",
    },
    {
      id: "u-bima",
      username: "bima_s",
      displayName: "Bima Saputra",
      avatarUrl: null,
      statusText: "Main game dulu",
      status: "idle",
    },
    {
      id: "u-wahyu",
      username: "wahyu_b",
      displayName: "Wahyu Budi",
      avatarUrl: null,
      statusText: "Fokus",
      status: "dnd",
    },
  ],
  accounts: [
    { email: "demo@ngobrol.app", userId: "u-demo" },
    { email: "nadia@ngobrol.app", userId: "u-nadia" },
    { email: "bima@ngobrol.app", userId: "u-bima" },
    { email: "wahyu@ngobrol.app", userId: "u-wahyu" },
  ],
  friendIdsByUser: {
    "u-demo": ["u-nadia", "u-bima"],
    "u-nadia": ["u-demo", "u-bima"],
    "u-bima": ["u-demo", "u-nadia"],
    "u-wahyu": [],
  },
  friendRequests: [],
  conversations: [
    {
      id: "conv-dm-demo-nadia",
      type: "dm",
      name: "Nadia Kusuma",
      ownerId: null,
      memberIds: ["u-demo", "u-nadia"],
      unreadByUser: { "u-demo": 0, "u-nadia": 0 },
      canSend: true,
    },
  ],
  messagesByConversation: {
    "conv-dm-demo-nadia": [
      {
        id: "m-initial-1",
        clientId: "cid-initial-1",
        conversationId: "conv-dm-demo-nadia",
        senderId: "u-nadia",
        kind: "text",
        text: "Halo! Coba kirim pesan dari device lain.",
        imageUrl: null,
        stickerId: null,
        replyTo: null,
        reactions: [],
        createdAt: new Date().toISOString(),
        editedAt: null,
        deletedAt: null,
      },
    ],
  },
  sessions: new Map(), // token -> userId
};

const retriedGagal = new Set();
const wsClients = new Set(); // { ws, userId }

function broadcast(event) {
  const payload = JSON.stringify(event);
  for (const client of wsClients) {
    if (client.ws.readyState === 1) {
      client.ws.send(payload);
    }
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  return Object.fromEntries(
    raw
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf("=");
        return [part.slice(0, idx), decodeURIComponent(part.slice(idx + 1))];
      })
  );
}

function getAuthUser(req) {
  const cookies = parseCookies(req);
  const authHeader = req.headers.authorization || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const token = cookies.ngobrol_session || bearer;
  if (!token) return null;
  const userId = state.sessions.get(token);
  if (!userId) return null;
  return state.users.find((u) => u.id === userId) || null;
}

function requireAuth(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: "Sesi belum login." });
  req.user = user;
  next();
}

function sanitizeUser(user, viewerId) {
  const status =
    user.id !== viewerId && user.status === "invisible" ? "offline" : user.status;
  return { ...user, status };
}

function formatConversation(conv, viewerId) {
  const members = conv.memberIds
    .map((id) => state.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => sanitizeUser(u, viewerId));

  let name = conv.name;
  if (conv.type === "dm") {
    const other = members.find((m) => m.id !== viewerId);
    if (other) name = other.displayName;
  }

  return {
    id: conv.id,
    type: conv.type,
    name,
    ownerId: conv.ownerId,
    members,
    unreadCount: conv.unreadByUser[viewerId] || 0,
    canSend: conv.canSend,
  };
}

function findMessage(messageId) {
  for (const conv of state.conversations) {
    const list = state.messagesByConversation[conv.id] || [];
    const message = list.find((m) => m.id === messageId);
    if (message) return { conv, list, message };
  }
  return null;
}

// --- Auth ---
app.post("/auth/register", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const username = String(req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email.includes("@")) return res.status(400).json({ error: "Email tidak valid." });
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: "Username 3–20 karakter (huruf kecil/angka/_)." });
  }
  if (password.trim().length < 6) {
    return res.status(400).json({ error: "Kata sandi minimal 6 karakter." });
  }
  if (state.accounts.some((a) => a.email === email)) {
    return res.status(400).json({ error: "Email sudah terdaftar." });
  }
  if (state.users.some((u) => u.username === username)) {
    return res.status(400).json({ error: "Username sudah digunakan." });
  }

  const user = {
    id: nextId("u"),
    username,
    displayName: String(req.body.username || "").trim(),
    avatarUrl: null,
    statusText: "Baru bergabung di Ngobrol",
    status: "online",
  };
  state.users.push(user);
  state.accounts.push({ email, userId: user.id });
  state.friendIdsByUser[user.id] = [];

  const token = nextId("sess");
  state.sessions.set(token, user.id);
  res.cookie("ngobrol_session", token, { httpOnly: true, sameSite: "lax", path: "/" });
  res.json(user);
});

app.post("/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@")) return res.status(400).json({ error: "Email tidak valid." });
  if (!password.trim()) return res.status(400).json({ error: "Password tidak boleh kosong." });

  const acc = state.accounts.find((a) => a.email === email);
  if (!acc) return res.status(401).json({ error: "Akun tidak ditemukan." });
  const user = state.users.find((u) => u.id === acc.userId);
  if (!user) return res.status(404).json({ error: "Data pengguna tidak ditemukan." });

  const token = nextId("sess");
  state.sessions.set(token, user.id);
  res.cookie("ngobrol_session", token, { httpOnly: true, sameSite: "lax", path: "/" });
  res.json(user);
});

app.post("/auth/logout", requireAuth, (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.ngobrol_session) state.sessions.delete(cookies.ngobrol_session);
  res.clearCookie("ngobrol_session", { path: "/" });
  res.status(204).send();
});

app.get("/auth/me", (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: "Belum login" });
  res.json(user);
});

// --- Profil ---
app.patch("/profile", requireAuth, upload.single("avatar"), (req, res) => {
  const displayName = String(req.body.displayName || "").trim();
  const statusText = String(req.body.statusText || "").trim();
  if (displayName.length < 2 || displayName.length > 50) {
    return res.status(400).json({ error: "Nama tampilan harus 2–50 karakter." });
  }
  if (statusText.length > 100) {
    return res.status(400).json({ error: "Teks status maksimal 100 karakter." });
  }

  req.user.displayName = displayName;
  req.user.statusText = statusText;
  if (req.file) {
    req.user.avatarUrl = `/api/uploads/${req.file.filename}`;
  }
  broadcast({ type: "conversations.changed" });
  broadcast({ type: "friends.changed" });
  res.json(req.user);
});

app.patch("/profile/status", requireAuth, (req, res) => {
  const status = req.body.status;
  if (!["online", "idle", "dnd", "invisible"].includes(status)) {
    return res.status(400).json({ error: "Status tidak valid." });
  }
  req.user.status = status;
  broadcast({ type: "conversations.changed" });
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

// --- Teman ---
app.get("/friends", requireAuth, (req, res) => {
  const ids = state.friendIdsByUser[req.user.id] || [];
  const friends = ids
    .map((id) => state.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => sanitizeUser(u, req.user.id));
  res.json(friends);
});

app.get("/friends/requests", requireAuth, (req, res) => {
  const list = state.friendRequests
    .filter((r) => r.fromUserId === req.user.id || r.toUserId === req.user.id)
    .map((r) => {
      const isIncoming = r.toUserId === req.user.id;
      const otherId = isIncoming ? r.fromUserId : r.toUserId;
      const otherUser = state.users.find((u) => u.id === otherId);
      return {
        id: r.id,
        user: sanitizeUser(otherUser, req.user.id),
        direction: isIncoming ? "incoming" : "outgoing",
      };
    });
  res.json(list);
});

app.post("/friends/requests", requireAuth, (req, res) => {
  const targetUsername = String(req.body.username || "").trim().toLowerCase();
  if (!targetUsername) return res.status(400).json({ error: "Masukkan username." });
  if (targetUsername === req.user.username.toLowerCase()) {
    return res.status(400).json({ error: "Tidak bisa menambahkan diri sendiri." });
  }

  const target = state.users.find((u) => u.username.toLowerCase() === targetUsername);
  if (!target) return res.status(404).json({ error: `Pengguna "${targetUsername}" tidak ditemukan.` });

  const myFriends = state.friendIdsByUser[req.user.id] || [];
  if (myFriends.includes(target.id)) {
    return res.status(400).json({ error: "Sudah menjadi teman." });
  }

  const dup = state.friendRequests.find(
    (r) =>
      (r.fromUserId === req.user.id && r.toUserId === target.id) ||
      (r.fromUserId === target.id && r.toUserId === req.user.id)
  );
  if (dup) return res.status(400).json({ error: "Permintaan pertemanan sudah ada." });

  state.friendRequests.unshift({
    id: nextId("fr"),
    fromUserId: req.user.id,
    toUserId: target.id,
  });
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.post("/friends/requests/:id/respond", requireAuth, (req, res) => {
  const idx = state.friendRequests.findIndex(
    (r) => r.id === req.params.id && r.toUserId === req.user.id
  );
  if (idx === -1) return res.status(404).json({ error: "Permintaan tidak ditemukan." });

  const [item] = state.friendRequests.splice(idx, 1);
  if (req.body.accept) {
    state.friendIdsByUser[req.user.id] = state.friendIdsByUser[req.user.id] || [];
    state.friendIdsByUser[item.fromUserId] = state.friendIdsByUser[item.fromUserId] || [];
    if (!state.friendIdsByUser[req.user.id].includes(item.fromUserId)) {
      state.friendIdsByUser[req.user.id].push(item.fromUserId);
    }
    if (!state.friendIdsByUser[item.fromUserId].includes(req.user.id)) {
      state.friendIdsByUser[item.fromUserId].push(req.user.id);
    }

    const dm = state.conversations.find(
      (c) =>
        c.type === "dm" &&
        c.memberIds.includes(req.user.id) &&
        c.memberIds.includes(item.fromUserId)
    );
    if (dm) dm.canSend = true;
    broadcast({ type: "conversations.changed" });
  }

  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.delete("/friends/requests/:id", requireAuth, (req, res) => {
  const idx = state.friendRequests.findIndex(
    (r) => r.id === req.params.id && r.fromUserId === req.user.id
  );
  if (idx === -1) return res.status(404).json({ error: "Permintaan tidak ditemukan." });
  state.friendRequests.splice(idx, 1);
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.delete("/friends/:userId", requireAuth, (req, res) => {
  const targetId = req.params.userId;
  state.friendIdsByUser[req.user.id] = (state.friendIdsByUser[req.user.id] || []).filter(
    (id) => id !== targetId
  );
  state.friendIdsByUser[targetId] = (state.friendIdsByUser[targetId] || []).filter(
    (id) => id !== req.user.id
  );

  const dm = state.conversations.find(
    (c) =>
      c.type === "dm" &&
      c.memberIds.includes(req.user.id) &&
      c.memberIds.includes(targetId)
  );
  if (dm) dm.canSend = false;

  broadcast({ type: "friends.changed" });
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

// --- Percakapan & Grup ---
app.get("/conversations", requireAuth, (req, res) => {
  const list = state.conversations
    .filter((c) => c.memberIds.includes(req.user.id))
    .map((c) => formatConversation(c, req.user.id));
  res.json(list);
});

app.post("/conversations/dm", requireAuth, (req, res) => {
  const userId = String(req.body.userId || "");
  if (userId === req.user.id) return res.status(400).json({ error: "Tidak bisa DM ke diri sendiri." });
  const target = state.users.find((u) => u.id === userId);
  if (!target) return res.status(404).json({ error: "Pengguna tidak ditemukan." });

  let conv = state.conversations.find(
    (c) => c.type === "dm" && c.memberIds.includes(req.user.id) && c.memberIds.includes(userId)
  );
  if (!conv) {
    const isFriend = (state.friendIdsByUser[req.user.id] || []).includes(userId);
    conv = {
      id: nextId("conv-dm"),
      type: "dm",
      name: target.displayName,
      ownerId: null,
      memberIds: [req.user.id, userId],
      unreadByUser: { [req.user.id]: 0, [userId]: 0 },
      canSend: isFriend,
    };
    state.conversations.unshift(conv);
    state.messagesByConversation[conv.id] = [];
    broadcast({ type: "conversations.changed" });
  }
  res.json(formatConversation(conv, req.user.id));
});

app.post("/conversations/groups", requireAuth, (req, res) => {
  const name = String(req.body.name || "").trim();
  const memberIds = Array.isArray(req.body.memberIds) ? req.body.memberIds : [];
  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ error: "Nama grup harus 2–60 karakter." });
  }
  const uniqueIds = Array.from(new Set([req.user.id, ...memberIds]));
  if (uniqueIds.length < 2) return res.status(400).json({ error: "Pilih minimal 1 teman." });
  if (uniqueIds.length > 20) return res.status(400).json({ error: "Maksimal 20 anggota." });

  const conv = {
    id: nextId("conv-grp"),
    type: "group",
    name,
    ownerId: req.user.id,
    memberIds: uniqueIds,
    unreadByUser: Object.fromEntries(uniqueIds.map((id) => [id, 0])),
    canSend: true,
  };
  state.conversations.unshift(conv);
  state.messagesByConversation[conv.id] = [];
  broadcast({ type: "conversations.changed" });
  res.json(formatConversation(conv, req.user.id));
});

app.patch("/conversations/:id/rename", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (conv.ownerId !== req.user.id) return res.status(403).json({ error: "Hanya owner." });
  const name = String(req.body.name || "").trim();
  if (name.length < 2 || name.length > 60) return res.status(400).json({ error: "Nama 2–60 karakter." });
  conv.name = name;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/members", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (!conv.memberIds.includes(req.user.id)) return res.status(403).json({ error: "Bukan anggota." });
  if (conv.memberIds.length >= 20) return res.status(400).json({ error: "Grup penuh." });
  const userId = String(req.body.userId || "");
  if (conv.memberIds.includes(userId)) return res.status(400).json({ error: "Sudah bergabung." });
  conv.memberIds.push(userId);
  conv.unreadByUser[userId] = 0;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.delete("/conversations/:id/members/:userId", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (conv.ownerId !== req.user.id) return res.status(403).json({ error: "Hanya owner." });
  conv.memberIds = conv.memberIds.filter((id) => id !== req.params.userId);
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/leave", requireAuth, (req, res) => {
  const idx = state.conversations.findIndex((c) => c.id === req.params.id && c.type === "group");
  if (idx === -1) return res.status(404).json({ error: "Grup tidak ditemukan." });
  const conv = state.conversations[idx];
  conv.memberIds = conv.memberIds.filter((id) => id !== req.user.id);
  if (conv.memberIds.length === 0) {
    state.conversations.splice(idx, 1);
  } else if (conv.ownerId === req.user.id) {
    conv.ownerId = conv.memberIds[0];
  }
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

// --- Pesan ---
app.get("/conversations/:id/messages", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv || !conv.memberIds.includes(req.user.id)) {
    return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  }
  const all = state.messagesByConversation[conv.id] || [];
  const end = req.query.cursor !== undefined ? Number(req.query.cursor) : all.length;
  const safeEnd = Number.isFinite(end) ? Math.max(0, Math.min(all.length, end)) : all.length;
  const start = Math.max(0, safeEnd - 15);
  res.json({
    items: all.slice(start, safeEnd),
    nextCursor: start > 0 ? String(start) : null,
  });
});

app.post("/conversations/:id/messages", requireAuth, upload.single("file"), (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv || !conv.memberIds.includes(req.user.id)) {
    return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  }
  if (!conv.canSend) {
    return res.status(403).json({ error: "Tidak dapat mengirim pesan." });
  }

  const list = state.messagesByConversation[conv.id] || [];
  state.messagesByConversation[conv.id] = list;

  const clientId = String(req.body.clientId || nextId("cid"));
  const existing = list.find((m) => m.clientId === clientId && m.senderId === req.user.id);
  if (existing) return res.json(existing);

  const kind = req.file ? "image" : req.body.kind;
  let text = null;
  let imageUrl = null;
  let stickerId = null;

  if (kind === "text") {
    const rawText = String(req.body.text || "");
    if (!rawText.trim() || rawText.length > 2000) {
      return res.status(400).json({ error: "Pesan teks 1–2000 karakter." });
    }
    if (rawText.trim() === "/gagal" && !retriedGagal.has(clientId)) {
      retriedGagal.add(clientId);
      return res.status(500).json({ error: "Simulasi gagal /gagal. Tekan Coba lagi." });
    }
    text = rawText;
  } else if (kind === "image") {
    if (!req.file) return res.status(400).json({ error: "File gambar wajib ada." });
    imageUrl = `/api/uploads/${req.file.filename}`;
    const caption = String(req.body.caption || "");
    text = caption.trim() ? caption : null;
  } else if (kind === "sticker") {
    stickerId = String(req.body.stickerId || "");
  } else {
    return res.status(400).json({ error: "Jenis pesan tidak valid." });
  }

  let replyTo = null;
  if (req.body.replyToId) {
    const target = list.find((m) => m.id === req.body.replyToId);
    if (target) {
      const sender = state.users.find((u) => u.id === target.senderId);
      const deleted = Boolean(target.deletedAt);
      replyTo = {
        id: target.id,
        senderName: sender ? sender.displayName : "Pengguna",
        preview: deleted
          ? "Pesan dihapus"
          : target.kind === "image"
            ? target.text || "[Gambar]"
            : target.kind === "sticker"
              ? "[Stiker]"
              : (target.text || "").slice(0, 120),
        deleted,
      };
    }
  }

  const message = {
    id: nextId("m"),
    clientId,
    conversationId: conv.id,
    senderId: req.user.id,
    kind,
    text,
    imageUrl,
    stickerId,
    replyTo,
    reactions: [],
    createdAt: new Date().toISOString(),
    editedAt: null,
    deletedAt: null,
  };

  list.push(message);
  for (const memberId of conv.memberIds) {
    if (memberId !== req.user.id) {
      conv.unreadByUser[memberId] = (conv.unreadByUser[memberId] || 0) + 1;
    }
  }

  broadcast({ type: "message.changed", message });
  broadcast({ type: "conversations.changed" });
  res.status(201).json(message);
});

app.patch("/messages/:id", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (found.message.senderId !== req.user.id) return res.status(403).json({ error: "Bukan pesan Anda." });
  if (found.message.deletedAt || found.message.kind !== "text") {
    return res.status(400).json({ error: "Pesan tidak dapat diedit." });
  }
  const text = String(req.body.text || "");
  if (!text.trim() || text.length > 2000) return res.status(400).json({ error: "Teks tidak valid." });

  found.message.text = text;
  found.message.editedAt = new Date().toISOString();

  for (const item of found.list) {
    if (item.replyTo && item.replyTo.id === found.message.id) {
      item.replyTo = { ...item.replyTo, preview: text.slice(0, 120) };
      broadcast({ type: "message.changed", message: item });
    }
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.delete("/messages/:id", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (found.message.senderId !== req.user.id) return res.status(403).json({ error: "Bukan pesan Anda." });

  found.message.deletedAt = new Date().toISOString();
  found.message.text = null;
  found.message.imageUrl = null;
  found.message.stickerId = null;
  found.message.reactions = [];

  for (const item of found.list) {
    if (item.replyTo && item.replyTo.id === found.message.id) {
      item.replyTo = { ...item.replyTo, preview: "Pesan dihapus", deleted: true };
      broadcast({ type: "message.changed", message: item });
    }
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.post("/messages/:id/reactions", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (!found.conv.canSend || found.message.deletedAt) {
    return res.status(400).json({ error: "Reaction tidak tersedia." });
  }
  const emoji = String(req.body.emoji || "");
  const existing = found.message.reactions.find((r) => r.emoji === emoji);
  if (existing) {
    const idx = existing.userIds.indexOf(req.user.id);
    if (idx >= 0) existing.userIds.splice(idx, 1);
    else existing.userIds.push(req.user.id);
    found.message.reactions = found.message.reactions.filter((r) => r.userIds.length > 0);
  } else {
    found.message.reactions.push({ emoji, userIds: [req.user.id] });
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.post("/conversations/:id/read", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv) return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  conv.unreadByUser[req.user.id] = 0;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/typing", requireAuth, (req, res) => {
  broadcast({
    type: "typing",
    conversationId: req.params.id,
    userId: req.user.id,
  });
  res.status(204).send();
});

// --- HTTP + WebSocket Server ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws, req) => {
  const user = getAuthUser(req);
  const client = { ws, userId: user ? user.id : null };
  wsClients.add(client);
  ws.on("close", () => wsClients.delete(client));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Ngobrol API & WS aktif di http://0.0.0.0:${PORT}`);
});
2. Hubungkan Frontend Next.js ke Backend
Buat file src/services/api.ts menggunakan implementasi ApiChatService dari balasan sebelumnya (atau sesuaikan API_BASE dan WS_URL agar mengarah ke backend Anda).

Ubah src/services/index.ts menjadi:

TypeScript
import type { ChatService } from "./contract";
import { ApiChatService } from "./api";

export const chatService: ChatService = new ApiChatService();
Gunakan proxy /api di next.config.ts / next.config.mjs agar saat HP membuka URL .trycloudflare.com, permintaan ke /api/* diteruskan ke http://localhost:4000/* di laptop Anda (tidak nyangkut di localhost HP):

TypeScript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:4000/:path*",
      },
    ];
  },
};

export default nextConfig;
Untuk WebSocket (ws/wss) saat akses lewat tunnel: Jalankan satu tunnel tambahan untuk backend (cloudflared tunnel --url http://localhost:4000), lalu isi NEXT_PUBLIC_WS_URL=wss://<url-tunnel-backend>/ws pada file .env.local di proyek Next.js.

3. Urutan Menjalankan di Laptop
Terminal 1 (Backend API + WS):

Bash
cd server && node index.js
Terminal 2 (Frontend Next.js):

Bash
npm run dev
Terminal 3 (Tunnel Frontend):

Bash
cloudflared tunnel --url http://localhost:3000
Terminal 4 (Tunnel Backend / WS):

Bash
cloudflared tunnel --url http://localhost:4000
Setelah itu, buka URL tunnel frontend dari dua browser/device berbeda (misalnya laptop dan HP), login dengan akun berbeda (demo@ngobrol.app dan nadia@ngobrol.app, atau daftar akun baru), lalu kirim pesan untuk menguji komunikasi real-time lintas perangkat.

Apakah ada bagian dari src/services/api.ts atau konfigurasi tunnel yang ingin Anda sesuaikan terlebih dahulu?