export type Status = "online" | "idle" | "dnd" | "invisible" | "offline";

export type User = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  statusText: string;
  status: Status;
};

export type FriendRequest = {
  id: string;
  user: User;
  direction: "incoming" | "outgoing";
};

export type Conversation = {
  id: string;
  type: "dm" | "group";
  name: string;
  ownerId: string | null;
  members: User[];
  unreadCount: number;
  canSend: boolean;
};

export type Message = {
  id: string;
  clientId: string;
  conversationId: string;
  senderId: string;
  kind: "text" | "image" | "sticker";
  text: string | null;
  imageUrl: string | null;
  stickerId: string | null;
  replyTo: { id: string; senderName: string; preview: string; deleted: boolean } | null;
  reactions: { emoji: string; userIds: string[] }[];
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
};

export type NewMessage = {
  clientId: string;
  conversationId: string;
  replyToId: string | null;
} & (
  | { kind: "text"; text: string }
  | { kind: "image"; file: File; caption: string }
  | { kind: "sticker"; stickerId: string }
);

export type ChatEvent =
  | { type: "message.changed"; message: Message }
  | { type: "conversations.changed" }
  | { type: "friends.changed" }
  | { type: "typing"; conversationId: string; userId: string }
  | { type: "reconnected" };

export interface ChatService {
  register(email: string, username: string, password: string): Promise<User>;
  login(email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  getMe(): Promise<User | null>;
  updateProfile(input: { displayName: string; statusText: string; avatar: File | null }): Promise<User>;
  setStatus(status: Exclude<Status, "offline">): Promise<void>;

  searchUsers(query: string): Promise<User[]>;
  getFriends(): Promise<User[]>;
  getFriendRequests(): Promise<FriendRequest[]>;
  sendFriendRequest(username: string): Promise<void>;
  respondFriendRequest(requestId: string, accept: boolean): Promise<void>;
  cancelFriendRequest(requestId: string): Promise<void>;
  removeFriend(userId: string): Promise<void>;

  getConversations(): Promise<Conversation[]>;
  openDm(userId: string): Promise<Conversation>;
  createGroup(name: string, memberIds: string[]): Promise<Conversation>;
  renameGroup(conversationId: string, name: string): Promise<void>;
  addMember(conversationId: string, userId: string): Promise<void>;
  removeMember(conversationId: string, userId: string): Promise<void>;
  leaveGroup(conversationId: string): Promise<void>;

  getMessages(conversationId: string, cursor: string | null): Promise<{ items: Message[]; nextCursor: string | null }>;
  sendMessage(input: NewMessage): Promise<Message>;
  editMessage(messageId: string, text: string): Promise<Message>;
  deleteMessage(messageId: string): Promise<Message>;
  toggleReaction(messageId: string, emoji: string): Promise<Message>;
  markRead(conversationId: string, messageId: string): Promise<void>;
  sendTyping(conversationId: string): Promise<void>;

  subscribe(listener: (event: ChatEvent) => void): () => void;
}