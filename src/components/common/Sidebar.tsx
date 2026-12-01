"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MessageSquarePlus,
  RefreshCw,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { getConversationTitle, getDmPartner } from "@/lib/validation";
import { Avatar } from "./Avatar";
import { StatusIndicator } from "./StatusIndicator";

type SidebarProps = {
  onOpenCreateGroup: () => void;
};

export function Sidebar({ onOpenCreateGroup }: SidebarProps) {
  const pathname = usePathname();
  const {
    user,
    conversations,
    conversationsLoading,
    conversationsError,
    refreshConversations,
    friendRequests,
  } = useChat();
  const [searchQuery, setSearchQuery] = useState("");

  if (!user) {
    return null;
  }

  const pendingIncomingCount = friendRequests.filter(
    (req) => req.direction === "incoming"
  ).length;

  const filteredConversations = conversations.filter((conv) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return true;
    }
    const title = getConversationTitle(conv, user.id).toLowerCase();
    return title.includes(q);
  });

  const isFriendsActive =
    pathname === "/app/friends" || pathname === "/app";

  return (
    <aside className="flex h-full w-full flex-col border-r border-white/10 bg-sidebar md:w-[280px] md:shrink-0">
      <div className="border-b border-white/10 p-3">
        <div className="mb-2 flex items-center justify-between md:hidden">
          <span className="text-base font-bold tracking-tight text-ink-primary">
            Ngobrol
          </span>
          <button
            type="button"
            onClick={onOpenCreateGroup}
            aria-label="Buat grup baru"
            className="flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 text-xs font-semibold text-ink-primary hover:bg-accent"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>Grup baru</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari percakapan..."
            aria-label="Cari percakapan"
            className="min-h-[44px] w-full rounded-ui border border-white/10 bg-canvas py-2 pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none md:min-h-[36px]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <nav aria-label="Menu utama" className="space-y-1">
          <Link
            href="/app/friends"
            className={`flex min-h-[44px] items-center justify-between rounded-ui px-3 py-2 text-sm font-medium transition ${
              isFriendsActive
                ? "bg-surface text-ink-primary"
                : "text-ink-secondary hover:bg-surface/70 hover:text-ink-primary"
            }`}
          >
            <span className="flex items-center gap-3">
              <Users className="h-4 w-4 shrink-0" />
              <span>Teman</span>
            </span>
            {pendingIncomingCount > 0 && (
              <span className="rounded-full bg-status-dnd px-2 py-0.5 text-xs font-bold text-white">
                {pendingIncomingCount}
              </span>
            )}
          </Link>
        </nav>

        <div className="mt-4 flex items-center justify-between px-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            DM &amp; Grup
          </span>
          <button
            type="button"
            onClick={onOpenCreateGroup}
            title="Buat grup baru"
            aria-label="Buat grup baru"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[28px] md:min-w-[28px]"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-1 space-y-1">
          {conversationsLoading && conversations.length === 0 ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-ui bg-surface/40 p-2"
                >
                  <div className="h-9 w-9 animate-pulse rounded-full bg-surface" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-surface" />
                    <div className="h-2.5 w-1/2 animate-pulse rounded bg-surface" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversationsError ? (
            <div className="rounded-ui border border-status-dnd/40 bg-status-dnd/10 p-3 text-center">
              <p className="text-xs text-ink-primary">{conversationsError}</p>
              <button
                type="button"
                onClick={() => void refreshConversations()}
                className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-accent md:min-h-[32px]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Coba lagi</span>
              </button>
            </div>
          ) : filteredConversations.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-ink-secondary">
              {searchQuery.trim()
                ? "Percakapan tidak ditemukan."
                : "Belum ada percakapan. Mulai chat dari menu Teman."}
            </p>
          ) : (
            filteredConversations.map((conv) => {
              const href = `/app/chat/${conv.id}`;
              const active = pathname === href;
              const title = getConversationTitle(conv, user.id);
              const partner = getDmPartner(conv, user.id);

              return (
                <Link
                  key={conv.id}
                  href={href}
                  className={`flex min-h-[48px] items-center gap-3 rounded-ui px-2.5 py-2 transition ${
                    active
                      ? "bg-surface text-ink-primary"
                      : "text-ink-secondary hover:bg-surface/60 hover:text-ink-primary"
                  }`}
                >
                  <Avatar
                    name={title}
                    src={partner?.avatarUrl ?? null}
                    status={partner?.status}
                    size="sm"
                    isGroup={conv.type === "group"}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {title}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {conv.type === "group" ? (
                        <span className="truncate text-xs text-ink-secondary">
                          Grup · {conv.members.length} anggota
                        </span>
                      ) : partner ? (
                        <StatusIndicator status={partner.status} showLabel />
                      ) : null}
                    </div>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">
                      {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </div>

      <div className="border-t border-white/10 p-2">
        <Link
          href="/app/settings"
          className={`flex min-h-[48px] items-center gap-2.5 rounded-ui px-2 py-1.5 transition ${
            pathname === "/app/settings"
              ? "bg-surface text-ink-primary"
              : "hover:bg-surface/70"
          }`}
        >
          <Avatar
            name={user.displayName}
            src={user.avatarUrl}
            status={user.status}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-primary">
              {user.displayName}
            </p>
            <StatusIndicator status={user.status} showLabel />
          </div>
          <Settings className="h-4 w-4 shrink-0 text-ink-secondary" />
        </Link>
      </div>
    </aside>
  );
}