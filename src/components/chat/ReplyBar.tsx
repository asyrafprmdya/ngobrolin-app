"use client";

import { CornerUpLeft, X } from "lucide-react";
import type { Message } from "@/services/contract";

type ReplyBarProps = {
  message: Message;
  senderName: string;
  onCancel: () => void;
};

export function ReplyBar({ message, senderName, onCancel }: ReplyBarProps) {
  const preview = message.deletedAt
    ? "Pesan dihapus"
    : message.kind === "image"
      ? message.text || "[Gambar]"
      : message.kind === "sticker"
        ? "[Stiker]"
        : message.text ?? "";

  return (
    <div className="mb-2 flex items-center justify-between gap-2 rounded-ui border-l-4 border-accent bg-sidebar px-3 py-2">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <CornerUpLeft className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-ink-primary">
            Membalas {senderName}
          </p>
          <p
            className={`truncate text-xs ${
              message.deletedAt
                ? "italic text-ink-secondary"
                : "text-ink-secondary"
            }`}
          >
            {preview}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onCancel}
        aria-label="Batalkan balasan"
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[32px] md:min-w-[32px]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}