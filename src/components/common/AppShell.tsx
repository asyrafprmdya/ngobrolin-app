"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageCircle, Plus, Settings } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { getInitials } from "@/lib/validation";
import { GroupForm } from "./GroupForm";
import { IncomingMessageToast } from "./IncomingMessageToast";
import { Sidebar } from "./Sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, authLoading, conversations } = useChat();
  const [groupModalOpen, setGroupModalOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-canvas px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm text-ink-secondary">
            Memeriksa sesi demo Ngobrol...
          </p>
        </div>
      </div>
    );
  }

  const groups = conversations.filter((c) => c.type === "group");
  const isMobileSidebarRoute = pathname === "/app";

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-canvas text-ink-primary">
      <nav
        aria-label="Navigasi grup"
        className="hidden h-full w-[72px] shrink-0 flex-col items-center gap-2 border-r border-white/10 bg-sidebar py-3 md:flex"
      >
        <Link
          href="/app/friends"
          title="Beranda Ngobrol & Teman"
          aria-label="Beranda Ngobrol & Teman"
          className={`flex h-12 w-12 items-center justify-center rounded-ui transition ${
            pathname === "/app/friends" || pathname === "/app"
              ? "bg-accent text-white"
              : "bg-surface text-ink-primary hover:bg-accent hover:text-white"
          }`}
        >
          <MessageCircle className="h-6 w-6" />
        </Link>

        <div className="my-1 h-px w-8 bg-white/10" />

        <button
          type="button"
          onClick={() => setGroupModalOpen(true)}
          title="Buat Grup Baru"
          aria-label="Buat Grup Baru"
          className="flex h-12 w-12 items-center justify-center rounded-ui bg-surface text-status-online transition hover:bg-status-online hover:text-white"
        >
          <Plus className="h-6 w-6" />
        </button>

        <div className="flex flex-1 flex-col items-center gap-2 overflow-y-auto py-1">
          {groups.map((group) => {
            const href = `/app/chat/${group.id}`;
            const active = pathname === href;
            return (
              <Link
                key={group.id}
                href={href}
                title={group.name}
                aria-label={`Grup ${group.name}`}
                className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-ui text-sm font-bold transition ${
                  active
                    ? "bg-accent text-white"
                    : "bg-surface text-ink-primary hover:bg-accent/80 hover:text-white"
                }`}
              >
                {getInitials(group.name)}
                {group.unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-status-dnd px-1 text-[10px] font-bold text-white">
                    {group.unreadCount > 9 ? "9+" : group.unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        <Link
          href="/app/settings"
          title="Pengaturan Profil"
          aria-label="Pengaturan Profil"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-ui transition ${
            pathname === "/app/settings"
              ? "bg-accent text-white"
              : "bg-surface text-ink-secondary hover:bg-surface/80 hover:text-ink-primary"
          }`}
        >
          <Settings className="h-5 w-5" />
        </Link>
      </nav>

      <div
        className={`${
          isMobileSidebarRoute ? "flex w-full" : "hidden"
        } h-full md:flex md:w-[280px] md:shrink-0`}
      >
        <Sidebar onOpenCreateGroup={() => setGroupModalOpen(true)} />
      </div>

      <main
        className={`${
          isMobileSidebarRoute ? "hidden md:flex" : "flex"
        } h-full min-w-0 flex-1 flex-col overflow-hidden bg-canvas`}
      >
        {children}
      </main>

      <IncomingMessageToast />

      <GroupForm
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
      />
    </div>
  );
}