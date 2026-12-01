"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import type { Message, User } from "@/services/contract";
import { Drawer } from "../common/Drawer";
import { ChatHeader } from "./ChatHeader";
import { Composer } from "./Composer";
import { MemberPanel } from "./MemberPanel";
import { MessageList } from "./MessageList";
import { TypingIndicator } from "./TypingIndicator";

type ChatViewProps = {
  conversationId: string;
};

export function ChatView({ conversationId }: ChatViewProps) {
  const {
    user,
    conversations,
    conversationsLoading,
    friends,
    typingByConv,
    setActiveConversationId,
    loadMessages,
    loadOlderMessages,
    retryMessage,
    dismissFailedMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    markRead,
    setDraftReply,
    getBucket,
  } = useChat();

  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const conversation = useMemo(
    () => conversations.find((c) => c.id === conversationId) ?? null,
    [conversations, conversationId]
  );

  const bucket = getBucket(conversationId);

  useEffect(() => {
    setActiveConversationId(conversationId);
    setMobileDrawerOpen(false);
    return () => {
      setActiveConversationId(null);
    };
  }, [conversationId, setActiveConversationId]);

  useEffect(() => {
    if (!conversation) {
      return;
    }
    void loadMessages(conversationId);
  }, [conversation, conversationId, loadMessages]);

  useEffect(() => {
    if (!conversation || conversation.unreadCount === 0) {
      return;
    }
    const lastSent = [...bucket.items]
      .reverse()
      .find((m) => (m.localStatus ?? "sent") === "sent");
    if (lastSent) {
      void markRead(conversationId, lastSent.id);
    }
  }, [conversation, conversationId, bucket.items, markRead]);

  const knownUsers = useMemo<User[]>(() => {
    const map = new Map<string, User>();
    if (user) {
      map.set(user.id, user);
    }
    friends.forEach((f) => map.set(f.id, f));
    conversation?.members.forEach((m) => map.set(m.id, m));
    return Array.from(map.values());
  }, [user, friends, conversation]);

  const typingUsers = useMemo<User[]>(() => {
    const ids = typingByConv[conversationId] ?? [];
    return ids
      .map((id) => knownUsers.find((u) => u.id === id))
      .filter((u): u is User => Boolean(u));
  }, [typingByConv, conversationId, knownUsers]);

  const handleLoadOlder = useCallback(
    () => loadOlderMessages(conversationId),
    [loadOlderMessages, conversationId]
  );

  const handleReply = useCallback(
    (message: Message) => {
      setDraftReply(conversationId, message);
    },
    [setDraftReply, conversationId]
  );

  const handleRetryMessage = useCallback(
    (clientId: string) => retryMessage(conversationId, clientId),
    [retryMessage, conversationId]
  );

  const handleDismissFailed = useCallback(
    (clientId: string) => dismissFailedMessage(conversationId, clientId),
    [dismissFailedMessage, conversationId]
  );

  if (!user) {
    return null;
  }

  if (!conversation && conversationsLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm text-ink-secondary">Memuat percakapan...</p>
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-canvas p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-ui bg-status-dnd/15 text-status-dnd">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="text-base font-bold text-ink-primary">
          Percakapan tidak ditemukan
        </h1>
        <p className="mt-1 max-w-sm text-sm text-ink-secondary">
          Chat ini tidak tersedia atau kamu tidak memiliki akses untuk
          membukanya.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-surface px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface/80 md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Daftar Chat</span>
          </Link>
          <Link
            href="/app/friends"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            <span>Kembali ke Teman</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <ChatHeader
          conversation={conversation}
          currentUserId={user.id}
          desktopPanelOpen={desktopPanelOpen}
          onToggleDesktopPanel={() => setDesktopPanelOpen((prev) => !prev)}
          onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
        />

        <MessageList
          conversationId={conversationId}
          messages={bucket.items}
          knownUsers={knownUsers}
          currentUserId={user.id}
          canSend={conversation.canSend}
          loading={bucket.loading}
          loadingMore={bucket.loadingMore}
          error={bucket.error}
          hasMore={Boolean(bucket.nextCursor)}
          onRetryLoad={() => void loadMessages(conversationId, true)}
          onLoadOlder={handleLoadOlder}
          onReply={handleReply}
          onEdit={editMessage}
          onDelete={deleteMessage}
          onToggleReaction={toggleReaction}
          onRetryMessage={handleRetryMessage}
          onDismissFailed={handleDismissFailed}
        />

        <TypingIndicator typingUsers={typingUsers} />

        <Composer
          conversationId={conversationId}
          canSend={conversation.canSend}
          knownUsers={knownUsers}
        />
      </section>

      {desktopPanelOpen && (
        <aside className="hidden h-full w-[320px] shrink-0 overflow-y-auto border-l border-white/10 bg-sidebar min-[1200px]:block">
          <MemberPanel conversation={conversation} currentUserId={user.id} />
        </aside>
      )}

      <Drawer
        open={mobileDrawerOpen}
        title={
          conversation.type === "group" ? "Info & Anggota Grup" : "Profil Teman"
        }
        onClose={() => setMobileDrawerOpen(false)}
      >
        <MemberPanel
          conversation={conversation}
          currentUserId={user.id}
          onCloseDrawer={() => setMobileDrawerOpen(false)}
        />
      </Drawer>
    </div>
  );
}