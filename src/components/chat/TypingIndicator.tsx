"use client";

import type { User } from "@/services/contract";

type TypingIndicatorProps = {
  typingUsers: User[];
};

export function TypingIndicator({ typingUsers }: TypingIndicatorProps) {
  if (typingUsers.length === 0) {
    return null;
  }

  const label =
    typingUsers.length === 1
      ? `${typingUsers[0]?.displayName ?? "Seseorang"} sedang mengetik...`
      : typingUsers.length === 2
        ? `${typingUsers[0]?.displayName ?? "Pengguna"} dan ${typingUsers[1]?.displayName ?? "Pengguna"} sedang mengetik...`
        : "Beberapa orang sedang mengetik...";

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center gap-2 px-4 py-1.5 text-xs text-ink-secondary"
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.2s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.1s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent" />
      </span>
      <span className="truncate">{label}</span>
    </div>
  );
}