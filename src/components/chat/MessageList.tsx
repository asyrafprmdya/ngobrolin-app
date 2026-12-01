"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowDown, Loader2, MessageSquare, RefreshCw } from "lucide-react";
import type { UIMessage } from "@/context/ChatContext";
import { formatMessageDay } from "@/lib/validation";
import type { Message, User } from "@/services/contract";
import { MessageItem } from "./MessageItem";

type MessageListProps = {
  conversationId: string;
  messages: UIMessage[];
  knownUsers: User[];
  currentUserId: string;
  canSend: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  onRetryLoad: () => void;
  onLoadOlder: () => Promise<boolean>;
  onReply: (message: Message) => void;
  onEdit: (messageId: string, text: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>;
  onRetryMessage: (clientId: string) => Promise<void>;
  onDismissFailed: (clientId: string) => void;
};

export function MessageList({
  conversationId,
  messages,
  knownUsers,
  currentUserId,
  canSend,
  loading,
  loadingMore,
  error,
  hasMore,
  onRetryLoad,
  onLoadOlder,
  onReply,
  onEdit,
  onDelete,
  onToggleReaction,
  onRetryMessage,
  onDismissFailed,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef(true);
  const didInitialScrollRef = useRef<string | null>(null);
  const prevLastKeyRef = useRef<string | null>(null);
  const pendingScrollRestoreRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const loadingOlderLockRef = useRef(false);

  const [hasNewMessages, setHasNewMessages] = useState(false);

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    knownUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [knownUsers]);

  useEffect(() => {
    didInitialScrollRef.current = null;
    prevLastKeyRef.current = null;
    pendingScrollRestoreRef.current = null;
    loadingOlderLockRef.current = false;
    isAtBottomRef.current = true;
    setHasNewMessages(false);
  }, [conversationId]);

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    el.scrollTop = el.scrollHeight;
    isAtBottomRef.current = true;
    setHasNewMessages(false);
  }, []);

  const triggerLoadOlder = useCallback(async () => {
    if (!hasMore || loadingMore || loadingOlderLockRef.current) {
      return;
    }
    const el = containerRef.current;
    if (!el) {
      return;
    }
    loadingOlderLockRef.current = true;
    pendingScrollRestoreRef.current = {
      scrollHeight: el.scrollHeight,
      scrollTop: el.scrollTop,
    };
    const added = await onLoadOlder();
    if (!added) {
      pendingScrollRestoreRef.current = null;
    }
    loadingOlderLockRef.current = false;
  }, [hasMore, loadingMore, onLoadOlder]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    if (pendingScrollRestoreRef.current) {
      const { scrollHeight, scrollTop } = pendingScrollRestoreRef.current;
      const diff = el.scrollHeight - scrollHeight;
      el.scrollTop = scrollTop + diff;
      pendingScrollRestoreRef.current = null;
      return;
    }

    if (
      !loading &&
      didInitialScrollRef.current !== conversationId &&
      messages.length > 0
    ) {
      el.scrollTop = el.scrollHeight;
      isAtBottomRef.current = true;
      didInitialScrollRef.current = conversationId;
      const last = messages[messages.length - 1];
      prevLastKeyRef.current = last ? `${last.id}:${last.clientId}` : null;
      return;
    }

    if (didInitialScrollRef.current === conversationId) {
      const last = messages[messages.length - 1];
      const nextLastKey = last ? `${last.id}:${last.clientId}` : null;
      if (nextLastKey && nextLastKey !== prevLastKeyRef.current) {
        prevLastKeyRef.current = nextLastKey;
        if (isAtBottomRef.current || last?.senderId === currentUserId) {
          el.scrollTop = el.scrollHeight;
          isAtBottomRef.current = true;
          setHasNewMessages(false);
        } else {
          setHasNewMessages(true);
        }
      }
    }
  }, [conversationId, loading, messages, currentUserId]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 80;
    isAtBottomRef.current = atBottom;
    if (atBottom) {
      setHasNewMessages(false);
    }

    if (
      el.scrollTop <= 48 &&
      hasMore &&
      !loadingMore &&
      didInitialScrollRef.current === conversationId
    ) {
      void triggerLoadOlder();
    }
  };

  if (loading && messages.length === 0) {
    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {[1, 2, 3, 4, 5].map((idx) => (
          <div key={idx} className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-surface" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-32 animate-pulse rounded bg-surface" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-surface" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <p className="max-w-sm text-sm text-ink-primary">{error}</p>
        <button
          type="button"
          onClick={onRetryLoad}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-surface px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-accent hover:text-white"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Coba lagi</span>
        </button>
      </div>
    );
  }

  if (!loading && messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-ui bg-surface text-ink-secondary">
          <MessageSquare className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-ink-primary">
          Belum ada pesan di percakapan ini.
        </p>
        <p className="mt-1 max-w-xs text-xs text-ink-secondary">
          Kirim pesan teks, gambar, atau stiker untuk mulai mengobrol.
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto px-2 py-3 md:px-4"
      >
        {hasMore && (
          <div className="mb-3 flex justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void triggerLoadOlder()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-primary hover:bg-accent hover:text-white disabled:opacity-50 md:min-h-[34px]"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {loadingMore ? "Memuat pesan lama..." : "Muat pesan lebih lama"}
              </span>
            </button>
          </div>
        )}

        <div className="space-y-1">
          {messages.map((message, index) => {
            const currentDay = formatMessageDay(message.createdAt);
            const prevDay =
              index > 0
                ? formatMessageDay(messages[index - 1]?.createdAt ?? "")
                : "";
            const showDayDivider = currentDay && currentDay !== prevDay;

            return (
              <div key={message.id}>
                {showDayDivider && (
                  <div className="my-3 flex items-center gap-3">
                    <div className="h-px flex-1 bg-white/10" />
                    <span className="shrink-0 text-[11px] font-semibold text-ink-secondary">
                      {currentDay}
                    </span>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>
                )}

                <MessageItem
                  message={message}
                  sender={userMap.get(message.senderId)}
                  isOwn={message.senderId === currentUserId}
                  canSend={canSend}
                  currentUserId={currentUserId}
                  onReply={onReply}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onToggleReaction={onToggleReaction}
                  onRetry={onRetryMessage}
                  onDismissFailed={onDismissFailed}
                />
              </div>
            );
          })}
        </div>
      </div>

      {hasNewMessages && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
          <button
            type="button"
            onClick={scrollToBottom}
            className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white shadow-lg hover:opacity-90 md:min-h-[36px]"
          >
            <ArrowDown className="h-4 w-4" />
            <span>Pesan baru</span>
          </button>
        </div>
      )}
    </div>
  );
}