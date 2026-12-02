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

// Gunakan URL publik/tunnel backend atau proxy /api agar bisa diakses dari device lain.
// Default "/api" akan diteruskan oleh rewrites() di next.config.ts ke backend lokal.
const API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim() || "/api";

function resolveWsUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (fromEnv) {
    return fromEnv;
  }

  if (typeof window === "undefined") {
    return "ws://localhost:4000/ws";
  }

  // Saat dev di laptop, backend berjalan terpisah di port 4000.
  if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
    return "ws://localhost:4000/ws";
  }

  // Saat diakses lewat tunnel, isi NEXT_PUBLIC_WS_URL dengan URL tunnel backend.
  return `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;
}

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
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const ws = new WebSocket(resolveWsUrl());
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
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
      }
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

  updateProfile(input: {
    displayName: string;
    statusText: string;
    avatar: File | null;
  }): Promise<User> {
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
  searchUsers(query: string): Promise<User[]> {
    const clean = query.trim().replace(/^@/, "");
    if (!clean) {
      return Promise.resolve([]);
    }
    return this.request(`/users/search?q=${encodeURIComponent(clean)}`);
  }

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
    return this.request(
      `/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(userId)}`,
      { method: "DELETE" }
    );
  }

  leaveGroup(conversationId: string): Promise<void> {
    return this.request(`/conversations/${encodeURIComponent(conversationId)}/leave`, {
      method: "POST",
    });
  }

  // --- Pesan ---
  getMessages(
    conversationId: string,
    cursor: string | null
  ): Promise<{ items: Message[]; nextCursor: string | null }> {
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
