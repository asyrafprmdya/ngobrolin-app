"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { parseMessageMentions } from "@/lib/validation";
import { chatService } from "@/services";
import type {
  ChatEvent,
  Conversation,
  FriendRequest,
  Message,
  NewMessage,
  Status,
  User,
} from "@/services/contract";

type TimerHandle = ReturnType<typeof setTimeout>;
type TimerMap = Map<string, TimerHandle>;

const PRESENCE_SYNC_INTERVAL_MS = 15_000;

export type LocalMessageStatus = "sending" | "sent" | "failed";

export type UIMessage = Message & {
  localStatus?: LocalMessageStatus;
  errorMessage?: string;
  retryPayload?: NewMessage;
  localPreviewUrl?: string | null;
};

export type ToastMentionKind = "none" | "user" | "everyone";

export type IncomingToast = {
  id: string;
  conversationId: string;
  conversationName: string;
  isGroup: boolean;
  senderName: string;
  senderAvatarUrl: string | null;
  preview: string;
  mentionKind: ToastMentionKind;
};

export type ConversationDraft = {
  text: string;
  file: File | null;
  previewUrl: string | null;
  replyTo: Message | null;
};

export type MessageBucket = {
  items: UIMessage[];
  nextCursor: string | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  initialized: boolean;
};

const EMPTY_BUCKET: MessageBucket = {
  items: [],
  nextCursor: null,
  loading: false,
  loadingMore: false,
  error: null,
  initialized: false,
};

const EMPTY_DRAFT: ConversationDraft = {
  text: "",
  file: null,
  previewUrl: null,
  replyTo: null,
};

function mergeServerMessage(
  items: UIMessage[],
  incoming: Message
): { nextItems: UIMessage[]; revokedUrl: string | null } {
  let revokedUrl: string | null = null;
  const byIdIdx = items.findIndex((item) => item.id === incoming.id);
  if (byIdIdx !== -1) {
    const prev = items[byIdIdx]!;
    if (prev.localPreviewUrl && prev.localPreviewUrl !== incoming.imageUrl) {
      revokedUrl = prev.localPreviewUrl;
    }
    const next = [...items];
    next[byIdIdx] = {
      ...incoming,
      localStatus: "sent",
    };
    return { nextItems: next, revokedUrl };
  }

  const byClientIdx = items.findIndex(
    (item) =>
      item.clientId === incoming.clientId && item.senderId === incoming.senderId
  );
  if (byClientIdx !== -1) {
    const prev = items[byClientIdx]!;
    if (prev.localPreviewUrl && prev.localPreviewUrl !== incoming.imageUrl) {
      revokedUrl = prev.localPreviewUrl;
    }
    const next = [...items];
    next[byClientIdx] = {
      ...incoming,
      localStatus: "sent",
    };
    return { nextItems: next, revokedUrl };
  }

  const next = [...items, { ...incoming, localStatus: "sent" as const }];
  next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { nextItems: next, revokedUrl };
}

export type ChatContextValue = {
  user: User | null;
  authLoading: boolean;
  conversations: Conversation[];
  conversationsLoading: boolean;
  conversationsError: string | null;
  friends: User[];
  friendRequests: FriendRequest[];
  friendsLoading: boolean;
  friendsError: string | null;
  messagesByConv: Record<string, MessageBucket>;
  typingByConv: Record<string, string[]>;
  draftsByConv: Record<string, ConversationDraft>;
  incomingToasts: IncomingToast[];
  dismissIncomingToast: (id: string) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (input: {
    displayName: string;
    statusText: string;
    avatar: File | null;
  }) => Promise<User>;
  setStatus: (status: Exclude<Status, "offline">) => Promise<void>;
  refreshConversations: () => Promise<void>;
  refreshFriends: () => Promise<void>;
  searchUsers: (query: string) => Promise<User[]>;
  sendFriendRequest: (username: string) => Promise<void>;
  respondFriendRequest: (requestId: string, accept: boolean) => Promise<void>;
  cancelFriendRequest: (requestId: string) => Promise<void>;
  removeFriend: (userId: string) => Promise<void>;
  openDm: (userId: string) => Promise<Conversation>;
  createGroup: (name: string, memberIds: string[]) => Promise<Conversation>;
  renameGroup: (conversationId: string, name: string) => Promise<void>;
  addMember: (conversationId: string, userId: string) => Promise<void>;
  removeMember: (conversationId: string, userId: string) => Promise<void>;
  leaveGroup: (conversationId: string) => Promise<void>;
  loadMessages: (conversationId: string, force?: boolean) => Promise<void>;
  loadOlderMessages: (conversationId: string) => Promise<boolean>;
  sendMessage: (
    input: NewMessage,
    replyPreview: Message["replyTo"]
  ) => Promise<boolean>;
  retryMessage: (conversationId: string, clientId: string) => Promise<void>;
  dismissFailedMessage: (conversationId: string, clientId: string) => void;
  editMessage: (messageId: string, text: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  toggleReaction: (messageId: string, emoji: string) => Promise<void>;
  markRead: (conversationId: string, messageId: string) => Promise<void>;
  sendTyping: (conversationId: string) => Promise<void>;
  setDraftText: (conversationId: string, text: string) => void;
  setDraftFile: (conversationId: string, file: File | null) => void;
  setDraftReply: (conversationId: string, message: Message | null) => void;
  clearDraft: (conversationId: string) => void;
  getDraft: (conversationId: string) => ConversationDraft;
  getBucket: (conversationId: string) => MessageBucket;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [conversationsError, setConversationsError] = useState<string | null>(
    null
  );

  const [friends, setFriends] = useState<User[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState<string | null>(null);

  const [messagesByConv, setMessagesByConv] = useState<
    Record<string, MessageBucket>
  >({});
  const [typingByConv, setTypingByConv] = useState<Record<string, string[]>>({});
  const [draftsByConv, setDraftsByConv] = useState<
    Record<string, ConversationDraft>
  >({});
  const [incomingToasts, setIncomingToasts] = useState<IncomingToast[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;

  const friendsRef = useRef<User[]>(friends);
  friendsRef.current = friends;

  const activeConvRef = useRef<string | null>(null);
  activeConvRef.current = activeConversationId;

  const messagesByConvRef = useRef(messagesByConv);
  messagesByConvRef.current = messagesByConv;

  const draftsByConvRef = useRef(draftsByConv);
  draftsByConvRef.current = draftsByConv;

  const typingTimersRef = useRef<TimerMap>(new Map());
  const toastTimersRef = useRef<TimerMap>(new Map());
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const inFlightClientIdsRef = useRef<Set<string>>(new Set());
  const presenceSyncInFlightRef = useRef(false);

  const revokeAllClientUrls = useCallback(() => {
    Object.values(draftsByConvRef.current).forEach((draft) => {
      if (draft.previewUrl) {
        URL.revokeObjectURL(draft.previewUrl);
      }
    });
    Object.values(messagesByConvRef.current).forEach((bucket) => {
      bucket.items.forEach((item) => {
        if (item.localPreviewUrl) {
          URL.revokeObjectURL(item.localPreviewUrl);
        }
      });
    });
  }, []);

  const clearTypingTimers = useCallback(() => {
    typingTimersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    typingTimersRef.current.clear();
  }, []);

  const clearToastTimers = useCallback(() => {
    toastTimersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    toastTimersRef.current.clear();
  }, []);

  const dismissIncomingToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setIncomingToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!userRef.current) {
      return;
    }
    setConversationsLoading(true);
    setConversationsError(null);
    try {
      const list = await chatService.getConversations();
      setConversations(list);
    } catch (err) {
      setConversationsError(
        err instanceof Error ? err.message : "Gagal memuat daftar percakapan."
      );
    } finally {
      setConversationsLoading(false);
    }
  }, []);

  const refreshFriends = useCallback(async () => {
    if (!userRef.current) {
      return;
    }
    setFriendsLoading(true);
    setFriendsError(null);
    try {
      const [friendList, requestList] = await Promise.all([
        chatService.getFriends(),
        chatService.getFriendRequests(),
      ]);
      setFriends(friendList);
      setFriendRequests(requestList);
    } catch (err) {
      setFriendsError(
        err instanceof Error ? err.message : "Gagal memuat daftar teman."
      );
    } finally {
      setFriendsLoading(false);
    }
  }, []);

  const silentRefreshPresence = useCallback(async () => {
    if (!userRef.current || presenceSyncInFlightRef.current) {
      return;
    }
    presenceSyncInFlightRef.current = true;
    try {
      const [convList, friendList, requestList] = await Promise.all([
        chatService.getConversations(),
        chatService.getFriends(),
        chatService.getFriendRequests(),
      ]);
      if (!userRef.current) {
        return;
      }
      setConversations(convList);
      setFriends(friendList);
      setFriendRequests(requestList);
    } catch {
      return;
    } finally {
      presenceSyncInFlightRef.current = false;
    }
  }, []);

  const loadMessages = useCallback(
    async (conversationId: string, force = false) => {
      if (!userRef.current) {
        return;
      }
      const current = messagesByConvRef.current[conversationId];
      if (!force && current && (current.loading || current.initialized)) {
        return;
      }

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: {
          ...(prev[conversationId] ?? EMPTY_BUCKET),
          loading: true,
          error: null,
        },
      }));

      try {
        const res = await chatService.getMessages(conversationId, null);
        res.items.forEach((item) => {
          seenMessageIdsRef.current.add(item.id);
        });
        setMessagesByConv((prev) => {
          const existing = prev[conversationId] ?? EMPTY_BUCKET;
          const pendingOrFailed = existing.items.filter(
            (m) => m.localStatus === "sending" || m.localStatus === "failed"
          );
          let merged: UIMessage[] = res.items.map((item) => ({
            ...item,
            localStatus: "sent",
          }));
          for (const localMsg of pendingOrFailed) {
            const exists = merged.some(
              (m) =>
                m.clientId === localMsg.clientId &&
                m.senderId === localMsg.senderId
            );
            if (!exists) {
              merged = [...merged, localMsg];
            }
          }
          merged.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

          return {
            ...prev,
            [conversationId]: {
              items: merged,
              nextCursor: res.nextCursor,
              loading: false,
              loadingMore: false,
              error: null,
              initialized: true,
            },
          };
        });
      } catch (err) {
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: {
            ...(prev[conversationId] ?? EMPTY_BUCKET),
            loading: false,
            error:
              err instanceof Error ? err.message : "Gagal memuat pesan.",
            initialized: false,
          },
        }));
      }
    },
    []
  );

  const loadOlderMessages = useCallback(
    async (conversationId: string): Promise<boolean> => {
      const bucket = messagesByConvRef.current[conversationId];
      if (!bucket || bucket.loadingMore || !bucket.nextCursor) {
        return false;
      }

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: {
          ...(prev[conversationId] ?? EMPTY_BUCKET),
          loadingMore: true,
        },
      }));

      try {
        const res = await chatService.getMessages(
          conversationId,
          bucket.nextCursor
        );
        res.items.forEach((item) => {
          seenMessageIdsRef.current.add(item.id);
        });
        setMessagesByConv((prev) => {
          const current = prev[conversationId] ?? EMPTY_BUCKET;
          const existingIds = new Set(current.items.map((m) => m.id));
          const older: UIMessage[] = res.items
            .filter((item) => !existingIds.has(item.id))
            .map((item) => ({ ...item, localStatus: "sent" }));

          return {
            ...prev,
            [conversationId]: {
              ...current,
              items: [...older, ...current.items],
              nextCursor: res.nextCursor,
              loadingMore: false,
            },
          };
        });
        return res.items.length > 0;
      } catch {
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: {
            ...(prev[conversationId] ?? EMPTY_BUCKET),
            loadingMore: false,
          },
        }));
        return false;
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setAuthLoading(true);
      try {
        const me = await chatService.getMe();
        if (!cancelled) {
          setUser(me);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    void refreshConversations();
    void refreshFriends();
  }, [user, refreshConversations, refreshFriends]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const syncIfVisible = () => {
      if (document.visibilityState === "visible") {
        void silentRefreshPresence();
      }
    };

    const intervalId = setInterval(syncIfVisible, PRESENCE_SYNC_INTERVAL_MS);
    window.addEventListener("focus", syncIfVisible);
    window.addEventListener("online", syncIfVisible);
    document.addEventListener("visibilitychange", syncIfVisible);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", syncIfVisible);
      window.removeEventListener("online", syncIfVisible);
      document.removeEventListener("visibilitychange", syncIfVisible);
    };
  }, [user, silentRefreshPresence]);

  useEffect(() => {
    if (!user) {
      return;
    }
    const unsubscribe = chatService.subscribe((event: ChatEvent) => {
      if (event.type === "conversations.changed") {
        void silentRefreshPresence();
        return;
      }
      if (event.type === "friends.changed") {
        void silentRefreshPresence();
        return;
      }
      if (event.type === "typing") {
        const { conversationId, userId } = event;
        if (userId === userRef.current?.id) {
          return;
        }
        setTypingByConv((prev) => {
          const list = prev[conversationId] ?? [];
          if (list.includes(userId)) {
            return prev;
          }
          return { ...prev, [conversationId]: [...list, userId] };
        });

        const key = `${conversationId}:${userId}`;
        const existingTimer = typingTimersRef.current.get(key);
        if (existingTimer) {
          clearTimeout(existingTimer);
        }
        const timer = setTimeout(() => {
          typingTimersRef.current.delete(key);
          setTypingByConv((prev) => {
            const list = prev[conversationId] ?? [];
            const filtered = list.filter((id) => id !== userId);
            return { ...prev, [conversationId]: filtered };
          });
        }, 3000);
        typingTimersRef.current.set(key, timer);
        return;
      }
      if (event.type === "message.changed") {
        const incoming = event.message;
        const convId = incoming.conversationId;
        const typingKey = `${convId}:${incoming.senderId}`;
        const existingTypingTimer = typingTimersRef.current.get(typingKey);
        if (existingTypingTimer) {
          clearTimeout(existingTypingTimer);
          typingTimersRef.current.delete(typingKey);
        }
        setTypingByConv((prev) => {
          const list = prev[convId] ?? [];
          if (!list.includes(incoming.senderId)) {
            return prev;
          }
          return {
            ...prev,
            [convId]: list.filter((id) => id !== incoming.senderId),
          };
        });

        const isBrandNewIncoming =
          incoming.senderId !== userRef.current?.id &&
          !incoming.deletedAt &&
          !incoming.editedAt &&
          incoming.reactions.length === 0 &&
          !seenMessageIdsRef.current.has(incoming.id);

        seenMessageIdsRef.current.add(incoming.id);

        if (isBrandNewIncoming) {
          const conv = conversationsRef.current.find((c) => c.id === convId);
          const sender =
            conv?.members.find((m) => m.id === incoming.senderId) ??
            friendsRef.current.find((f) => f.id === incoming.senderId);
          const preview =
            incoming.kind === "image"
              ? incoming.text || "Mengirim gambar"
              : incoming.kind === "sticker"
                ? "Mengirim stiker"
                : incoming.text ?? "Pesan baru";

          let mentionKind: ToastMentionKind = "none";
          if (conv?.type === "group" && incoming.text && userRef.current) {
            const tokens = parseMessageMentions(
              incoming.text,
              conv.members,
              true
            );
            const hasDirectMention = tokens.some(
              (token) =>
                token.type === "user" && token.user.id === userRef.current?.id
            );
            const hasEveryoneMention = tokens.some(
              (token) => token.type === "everyone"
            );
            if (hasDirectMention) {
              mentionKind = "user";
            } else if (hasEveryoneMention) {
              mentionKind = "everyone";
            }
          }

          const toast: IncomingToast = {
            id: incoming.id,
            conversationId: convId,
            conversationName: conv?.name ?? sender?.displayName ?? "Percakapan",
            isGroup: conv?.type === "group",
            senderName: sender?.displayName ?? "Pengguna",
            senderAvatarUrl: sender?.avatarUrl ?? null,
            preview,
            mentionKind,
          };

          setIncomingToasts((prev) => {
            const filtered = prev.filter((item) => item.id !== toast.id);
            return [...filtered.slice(-2), toast];
          });

          const existingToastTimer = toastTimersRef.current.get(toast.id);
          if (existingToastTimer) {
            clearTimeout(existingToastTimer);
          }
          const durationMs = mentionKind === "none" ? 4500 : 6500;
          const toastTimer = setTimeout(() => {
            toastTimersRef.current.delete(toast.id);
            setIncomingToasts((prev) =>
              prev.filter((item) => item.id !== toast.id)
            );
          }, durationMs);
          toastTimersRef.current.set(toast.id, toastTimer);
        }

        let urlToRevoke: string | null = null;
        setMessagesByConv((prev) => {
          const bucket = prev[convId];
          if (!bucket || !bucket.initialized) {
            return prev;
          }
          const { nextItems, revokedUrl } = mergeServerMessage(
            bucket.items,
            incoming
          );
          urlToRevoke = revokedUrl;
          return {
            ...prev,
            [convId]: {
              ...bucket,
              items: nextItems,
            },
          };
        });
        if (urlToRevoke) {
          URL.revokeObjectURL(urlToRevoke);
        }
        return;
      }
      if (event.type === "reconnected") {
        void silentRefreshPresence();
        if (activeConvRef.current) {
          void loadMessages(activeConvRef.current, true);
        }
      }
    });

    return () => {
      unsubscribe();
      clearTypingTimers();
      clearToastTimers();
    };
  }, [
    user,
    silentRefreshPresence,
    loadMessages,
    clearTypingTimers,
    clearToastTimers,
  ]);

  useEffect(() => {
    return () => {
      clearTypingTimers();
      clearToastTimers();
      revokeAllClientUrls();
    };
  }, [clearTypingTimers, clearToastTimers, revokeAllClientUrls]);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await chatService.login(email, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(
    async (email: string, username: string, password: string) => {
      const created = await chatService.register(email, username, password);
      setUser(created);
      return created;
    },
    []
  );

  const logout = useCallback(async () => {
    await chatService.logout();
    clearTypingTimers();
    clearToastTimers();
    revokeAllClientUrls();
    seenMessageIdsRef.current.clear();
    inFlightClientIdsRef.current.clear();
    setUser(null);
    setConversations([]);
    setFriends([]);
    setFriendRequests([]);
    setMessagesByConv({});
    setTypingByConv({});
    setDraftsByConv({});
    setIncomingToasts([]);
    setActiveConversationId(null);
  }, [clearTypingTimers, clearToastTimers, revokeAllClientUrls]);

  const updateProfile = useCallback(
    async (input: {
      displayName: string;
      statusText: string;
      avatar: File | null;
    }) => {
      const updated = await chatService.updateProfile(input);
      setUser(updated);
      return updated;
    },
    []
  );

  const setStatus = useCallback(
    async (status: Exclude<Status, "offline">) => {
      await chatService.setStatus(status);
      setUser((prev) => (prev ? { ...prev, status } : null));
    },
    []
  );

  const searchUsers = useCallback(async (query: string) => {
    return chatService.searchUsers(query);
  }, []);

  const sendFriendRequest = useCallback(
    async (username: string) => {
      await chatService.sendFriendRequest(username);
      await silentRefreshPresence();
    },
    [silentRefreshPresence]
  );

  const respondFriendRequest = useCallback(
    async (requestId: string, accept: boolean) => {
      await chatService.respondFriendRequest(requestId, accept);
      await silentRefreshPresence();
    },
    [silentRefreshPresence]
  );

  const cancelFriendRequest = useCallback(
    async (requestId: string) => {
      await chatService.cancelFriendRequest(requestId);
      await silentRefreshPresence();
    },
    [silentRefreshPresence]
  );

  const removeFriend = useCallback(
    async (userId: string) => {
      await chatService.removeFriend(userId);
      await silentRefreshPresence();
    },
    [silentRefreshPresence]
  );

  const openDm = useCallback(async (userId: string) => {
    const conv = await chatService.openDm(userId);
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === conv.id);
      return exists
        ? prev.map((c) => (c.id === conv.id ? conv : c))
        : [conv, ...prev];
    });
    return conv;
  }, []);

  const createGroup = useCallback(
    async (name: string, memberIds: string[]) => {
      const conv = await chatService.createGroup(name, memberIds);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conv.id);
        return exists ? prev : [conv, ...prev];
      });
      return conv;
    },
    []
  );

  const renameGroup = useCallback(
    async (conversationId: string, name: string) => {
      await chatService.renameGroup(conversationId, name);
    },
    []
  );

  const addMember = useCallback(
    async (conversationId: string, userId: string) => {
      await chatService.addMember(conversationId, userId);
    },
    []
  );

  const removeMember = useCallback(
    async (conversationId: string, userId: string) => {
      await chatService.removeMember(conversationId, userId);
    },
    []
  );

  const leaveGroup = useCallback(async (conversationId: string) => {
    await chatService.leaveGroup(conversationId);
    setMessagesByConv((prev) => {
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
  }, []);

  const setDraftText = useCallback((conversationId: string, text: string) => {
    setDraftsByConv((prev) => ({
      ...prev,
      [conversationId]: {
        ...(prev[conversationId] ?? EMPTY_DRAFT),
        text,
      },
    }));
  }, []);

  const setDraftFile = useCallback(
    (conversationId: string, file: File | null) => {
      const prevDraft = draftsByConvRef.current[conversationId];
      if (prevDraft?.previewUrl) {
        URL.revokeObjectURL(prevDraft.previewUrl);
      }
      const nextUrl = file ? URL.createObjectURL(file) : null;
      setDraftsByConv((prev) => ({
        ...prev,
        [conversationId]: {
          ...(prev[conversationId] ?? EMPTY_DRAFT),
          file,
          previewUrl: nextUrl,
        },
      }));
    },
    []
  );

  const setDraftReply = useCallback(
    (conversationId: string, message: Message | null) => {
      setDraftsByConv((prev) => ({
        ...prev,
        [conversationId]: {
          ...(prev[conversationId] ?? EMPTY_DRAFT),
          replyTo: message,
        },
      }));
    },
    []
  );

  const clearDraft = useCallback((conversationId: string) => {
    const prevDraft = draftsByConvRef.current[conversationId];
    if (prevDraft?.previewUrl) {
      URL.revokeObjectURL(prevDraft.previewUrl);
    }
    setDraftsByConv((prev) => ({
      ...prev,
      [conversationId]: { ...EMPTY_DRAFT },
    }));
  }, []);

  const sendMessage = useCallback(
    async (
      input: NewMessage,
      replyPreview: Message["replyTo"]
    ): Promise<boolean> => {
      const currentUser = userRef.current;
      if (!currentUser) {
        return false;
      }
      if (inFlightClientIdsRef.current.has(input.clientId)) {
        return false;
      }
      inFlightClientIdsRef.current.add(input.clientId);

      const localPreviewUrl =
        input.kind === "image" ? URL.createObjectURL(input.file) : null;

      const optimistic: UIMessage = {
        id: `local-${input.clientId}`,
        clientId: input.clientId,
        conversationId: input.conversationId,
        senderId: currentUser.id,
        kind: input.kind,
        text:
          input.kind === "text"
            ? input.text
            : input.kind === "image"
              ? input.caption.trim() || null
              : null,
        imageUrl: localPreviewUrl,
        stickerId: input.kind === "sticker" ? input.stickerId : null,
        replyTo: replyPreview,
        reactions: [],
        createdAt: new Date().toISOString(),
        editedAt: null,
        deletedAt: null,
        localStatus: "sending",
        retryPayload: input,
        localPreviewUrl,
      };

      setMessagesByConv((prev) => {
        const bucket = prev[input.conversationId] ?? {
          ...EMPTY_BUCKET,
          initialized: true,
        };
        const exists = bucket.items.some(
          (m) =>
            m.clientId === optimistic.clientId &&
            m.senderId === optimistic.senderId
        );
        return {
          ...prev,
          [input.conversationId]: {
            ...bucket,
            items: exists ? bucket.items : [...bucket.items, optimistic],
          },
        };
      });

      try {
        const saved = await chatService.sendMessage(input);
        seenMessageIdsRef.current.add(saved.id);
        let urlToRevoke: string | null = null;
        setMessagesByConv((prev) => {
          const bucket = prev[input.conversationId] ?? {
            ...EMPTY_BUCKET,
            initialized: true,
          };
          const { nextItems, revokedUrl } = mergeServerMessage(
            bucket.items,
            saved
          );
          urlToRevoke = revokedUrl;
          return {
            ...prev,
            [input.conversationId]: {
              ...bucket,
              items: nextItems,
            },
          };
        });
        if (urlToRevoke) {
          URL.revokeObjectURL(urlToRevoke);
        }
        return true;
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Gagal mengirim pesan.";
        setMessagesByConv((prev) => {
          const bucket = prev[input.conversationId];
          if (!bucket) {
            return prev;
          }
          return {
            ...prev,
            [input.conversationId]: {
              ...bucket,
              items: bucket.items.map((item) =>
                item.clientId === input.clientId &&
                item.senderId === currentUser.id
                  ? {
                      ...item,
                      localStatus: "failed",
                      errorMessage,
                      retryPayload: input,
                    }
                  : item
              ),
            },
          };
        });
        return false;
      } finally {
        inFlightClientIdsRef.current.delete(input.clientId);
      }
    },
    []
  );

  const retryMessage = useCallback(
    async (conversationId: string, clientId: string) => {
      const currentUser = userRef.current;
      if (!currentUser) {
        return;
      }
      if (inFlightClientIdsRef.current.has(clientId)) {
        return;
      }

      const bucket = messagesByConvRef.current[conversationId];
      const failedMsg = bucket?.items.find(
        (m) =>
          m.clientId === clientId &&
          m.senderId === currentUser.id &&
          m.localStatus === "failed"
      );
      if (!failedMsg || !failedMsg.retryPayload) {
        return;
      }

      const payload = failedMsg.retryPayload;
      inFlightClientIdsRef.current.add(clientId);

      setMessagesByConv((prev) => {
        const current = prev[conversationId];
        if (!current) {
          return prev;
        }
        return {
          ...prev,
          [conversationId]: {
            ...current,
            items: current.items.map((item) =>
              item.clientId === clientId && item.senderId === currentUser.id
                ? { ...item, localStatus: "sending", errorMessage: undefined }
                : item
            ),
          },
        };
      });

      try {
        const saved = await chatService.sendMessage(payload);
        seenMessageIdsRef.current.add(saved.id);
        let urlToRevoke: string | null = null;
        setMessagesByConv((prev) => {
          const current = prev[conversationId];
          if (!current) {
            return prev;
          }
          const { nextItems, revokedUrl } = mergeServerMessage(
            current.items,
            saved
          );
          urlToRevoke = revokedUrl;
          return {
            ...prev,
            [conversationId]: {
              ...current,
              items: nextItems,
            },
          };
        });
        if (urlToRevoke) {
          URL.revokeObjectURL(urlToRevoke);
        }

        const draft = draftsByConvRef.current[conversationId];
        if (
          draft &&
          payload.kind === "text" &&
          draft.text === payload.text
        ) {
          clearDraft(conversationId);
        }
        if (
          draft &&
          payload.kind === "image" &&
          draft.file === payload.file
        ) {
          clearDraft(conversationId);
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Gagal mengirim ulang pesan.";
        setMessagesByConv((prev) => {
          const current = prev[conversationId];
          if (!current) {
            return prev;
          }
          return {
            ...prev,
            [conversationId]: {
              ...current,
              items: current.items.map((item) =>
                item.clientId === clientId && item.senderId === currentUser.id
                  ? { ...item, localStatus: "failed", errorMessage }
                  : item
              ),
            },
          };
        });
      } finally {
        inFlightClientIdsRef.current.delete(clientId);
      }
    },
    [clearDraft]
  );

  const dismissFailedMessage = useCallback(
    (conversationId: string, clientId: string) => {
      const bucket = messagesByConvRef.current[conversationId];
      const target = bucket?.items.find((m) => m.clientId === clientId);
      if (target?.localPreviewUrl) {
        URL.revokeObjectURL(target.localPreviewUrl);
      }
      setMessagesByConv((prev) => {
        const current = prev[conversationId];
        if (!current) {
          return prev;
        }
        return {
          ...prev,
          [conversationId]: {
            ...current,
            items: current.items.filter((m) => m.clientId !== clientId),
          },
        };
      });
    },
    []
  );

  const editMessage = useCallback(async (messageId: string, text: string) => {
    await chatService.editMessage(messageId, text);
  }, []);

  const deleteMessage = useCallback(async (messageId: string) => {
    await chatService.deleteMessage(messageId);
  }, []);

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      await chatService.toggleReaction(messageId, emoji);
    },
    []
  );

  const markRead = useCallback(
    async (conversationId: string, messageId: string) => {
      await chatService.markRead(conversationId, messageId);
    },
    []
  );

  const sendTyping = useCallback(async (conversationId: string) => {
    await chatService.sendTyping(conversationId);
  }, []);

  const getDraft = useCallback(
    (conversationId: string): ConversationDraft => {
      return draftsByConv[conversationId] ?? EMPTY_DRAFT;
    },
    [draftsByConv]
  );

  const getBucket = useCallback(
    (conversationId: string): MessageBucket => {
      return messagesByConv[conversationId] ?? EMPTY_BUCKET;
    },
    [messagesByConv]
  );

  return (
    <ChatContext.Provider
      value={{
        user,
        authLoading,
        conversations,
        conversationsLoading,
        conversationsError,
        friends,
        friendRequests,
        friendsLoading,
        friendsError,
        messagesByConv,
        typingByConv,
        draftsByConv,
        incomingToasts,
        dismissIncomingToast,
        activeConversationId,
        setActiveConversationId,
        login,
        register,
        logout,
        updateProfile,
        setStatus,
        refreshConversations,
        refreshFriends,
        searchUsers,
        sendFriendRequest,
        respondFriendRequest,
        cancelFriendRequest,
        removeFriend,
        openDm,
        createGroup,
        renameGroup,
        addMember,
        removeMember,
        leaveGroup,
        loadMessages,
        loadOlderMessages,
        sendMessage,
        retryMessage,
        dismissFailedMessage,
        editMessage,
        deleteMessage,
        toggleReaction,
        markRead,
        sendTyping,
        setDraftText,
        setDraftFile,
        setDraftReply,
        clearDraft,
        getDraft,
        getBucket,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat harus digunakan di dalam ChatProvider.");
  }
  return ctx;
}