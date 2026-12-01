"use client";

import { useRouter } from "next/navigation";
import { AtSign, MessageCircle, Users, X } from "lucide-react";
import { useChat, type ToastMentionKind } from "@/context/ChatContext";
import { Avatar } from "./Avatar";

const TOAST_THEME: Record<
  ToastMentionKind,
  {
    cardClass: string;
    badgeClass: string;
    label: string;
  }
> = {
  none: {
    cardClass: "border-accent/60 bg-sidebar",
    badgeClass: "text-accent",
    label: "Pesan Masuk",
  },
  user: {
    cardClass: "border-status-idle border-l-4 bg-[#262116]",
    badgeClass: "rounded bg-status-idle/20 px-1.5 py-0.5 text-status-idle",
    label: "Menyebut Kamu",
  },
  everyone: {
    cardClass: "border-status-dnd border-l-4 bg-[#26191C]",
    badgeClass: "rounded bg-status-dnd/20 px-1.5 py-0.5 text-status-dnd",
    label: "Mention @everyone",
  },
};

export function IncomingMessageToast() {
  const router = useRouter();
  const { incomingToasts, dismissIncomingToast } = useChat();

  if (incomingToasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notifikasi pesan masuk"
      className="pointer-events-none fixed right-3 top-3 z-50 flex w-[calc(100vw-24px)] max-w-sm flex-col gap-2"
    >
      {incomingToasts.map((toast) => {
        const theme = TOAST_THEME[toast.mentionKind];

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-toast-pop pointer-events-auto flex items-start gap-3 rounded-ui border p-3 shadow-2xl ${theme.cardClass}`}
          >
            <button
              type="button"
              onClick={() => {
                dismissIncomingToast(toast.id);
                router.push(`/app/chat/${toast.conversationId}`);
              }}
              className="flex min-w-0 flex-1 items-start gap-3 text-left"
            >
              <Avatar
                name={toast.senderName}
                src={toast.senderAvatarUrl}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide ${theme.badgeClass}`}
                  >
                    {toast.mentionKind === "user" ? (
                      <AtSign className="h-3.5 w-3.5 shrink-0" />
                    ) : toast.mentionKind === "everyone" ? (
                      <Users className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{theme.label}</span>
                  </span>
                  {toast.isGroup && (
                    <span className="truncate text-[11px] text-ink-secondary">
                      · {toast.conversationName}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-sm font-semibold text-ink-primary">
                  {toast.senderName}
                </p>
                <p className="mt-0.5 line-clamp-2 break-words text-xs text-ink-secondary [overflow-wrap:anywhere]">
                  {toast.preview}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => dismissIncomingToast(toast.id)}
              aria-label="Tutup notifikasi pesan masuk"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[28px] md:min-w-[28px]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}