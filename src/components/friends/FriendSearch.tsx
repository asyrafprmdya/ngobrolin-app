"use client";

import { Search, X } from "lucide-react";

type FriendSearchProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export function FriendSearch({
  value,
  onChange,
  placeholder = "Cari nama atau username...",
}: FriendSearchProps) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-[44px] w-full rounded-ui border border-white/10 bg-sidebar py-2 pl-9 pr-10 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}