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

  async searchUsers(query: string): Promise<User[]> {
    await delay(250);
    const me = this.requireCurrentUser();
    const clean = query.trim().replace(/^@/, "").toLowerCase();
    if (!clean) {
      return [];
    }

    const scoreUser = (user: User): number => {
      const username = user.username.toLowerCase();
      const displayName = user.displayName.toLowerCase();
      if (username === clean) return 0;
      if (username.startsWith(clean)) return 1;
      if (username.includes(clean)) return 2;
      if (displayName.startsWith(clean)) return 3;
      if (displayName.includes(clean)) return 4;
      return -1;
    };

    return this.seed.users
      .filter((u) => u.id !== me.id)
      .map((u) => ({ user: u, score: scoreUser(u) }))
      .filter((entry) => entry.score >= 0)
      .sort(
        (a, b) =>
          a.score - b.score || a.user.username.localeCompare(b.user.username)
      )
      .slice(0, 20)
      .map((entry) => this.sanitizeUser(entry.user, me.id));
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