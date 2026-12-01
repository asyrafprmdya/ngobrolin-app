"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { STICKERS } from "@/lib/constants";

type StickerPickerProps = {
  open: boolean;
  disabled?: boolean;
  onSelect: (stickerId: string) => void;
  onClose: () => void;
};

export function StickerPicker({
  open,
  disabled = false,
  onSelect,
  onClose,
}: StickerPickerProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Pilih stiker"
      className="mb-2 rounded-ui border border-white/10 bg-sidebar p-3 shadow-xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
          Stiker Ngobrol ({STICKERS.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemilih stiker"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[28px] md:min-w-[28px]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-6">
        {STICKERS.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(sticker.id)}
            title={sticker.label}
            aria-label={`Kirim stiker ${sticker.label}`}
            className="flex flex-col items-center justify-center gap-1 rounded-ui p-2 transition hover:bg-surface disabled:opacity-50"
          >
            <img
              src={sticker.src}
              alt={sticker.label}
              className="h-14 w-14 object-contain"
            />
            <span className="truncate text-[11px] text-ink-secondary">
              {sticker.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}