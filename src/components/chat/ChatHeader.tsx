"use client";

import Link from "next/link";
import { ArrowLeft, PanelRight, Users } from "lucide-react";
import { getConversationTitle, getDmPartner } from "@/lib/validation";
import type { Conversation } from "@/services/contract";
import { Avatar } from "../common/Avatar";
import { StatusIndicator } from "../common/StatusIndicator";

type ChatHeaderProps = {
  conversation: Conversation;
  currentUserId: string;
  desktopPanelOpen: boolean;
  onToggleDesktopPanel: () => void;
  onOpenMobileDrawer: () => void;
};

export function ChatHeader({
  conversation,
  currentUserId,
  desktopPanelOpen,
  onToggleDesktopPanel,
  onOpenMobileDrawer,
}: ChatHeaderProps) {
  const title = getConversationTitle(conversation, currentUserId);
  const partner = getDmPartner(conversation, currentUserId);

  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-canvas px-3 py-2.5 md:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Link
          href="/app"
          aria-label="Kembali ke daftar percakapan"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>

        <Avatar
          name={title}
          src={partner?.avatarUrl ?? null}
          status={partner?.status}
          size="sm"
          isGroup={conversation.type === "group"}
        />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-ink-primary md:text-base">
            {title}
          </h1>
          <div className="flex items-center gap-1.5">
            {conversation.type === "group" ? (
              <span className="truncate text-xs text-ink-secondary">
                {conversation.members.length} anggota
              </span>
            ) : partner ? (
              <>
                <StatusIndicator status={partner.status} showLabel />
                {partner.statusText && (
                  <span className="hidden truncate text-xs text-ink-secondary sm:inline">
                    · {partner.statusText}
                  </span>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenMobileDrawer}
        aria-label={
          conversation.type === "group"
            ? "Buka daftar anggota grup"
            : "Buka profil lawan bicara"
        }
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary min-[1200px]:hidden"
      >
        {conversation.type === "group" ? (
          <Users className="h-5 w-5" />
        ) : (
          <PanelRight className="h-5 w-5" />
        )}
      </button>

      <button
        type="button"
        onClick={onToggleDesktopPanel}
        aria-label={
          desktopPanelOpen ? "Sembunyikan panel kanan" : "Tampilkan panel kanan"
        }
        aria-pressed={desktopPanelOpen}
        className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-ui transition min-[1200px]:flex ${
          desktopPanelOpen
            ? "bg-surface text-ink-primary"
            : "text-ink-secondary hover:bg-surface hover:text-ink-primary"
        }`}
      >
        {conversation.type === "group" ? (
          <Users className="h-5 w-5" />
        ) : (
          <PanelRight className="h-5 w-5" />
        )}
      </button>
    </header>
  );
}