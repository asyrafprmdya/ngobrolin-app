"use client";

import type { User } from "@/services/contract";
import { Avatar } from "../common/Avatar";

type TypingIndicatorProps = {
  typingUsers: User[];
};

export function TypingIndicator({ typingUsers }: TypingIndicatorProps) {
  if (typingUsers.length === 0) {
    return null;
  }

  const label =
    typingUsers.length === 1
      ? `${typingUsers[0]?.displayName ?? "Seseorang"} sedang mengetik`
      : typingUsers.length === 2
        ? `${typingUsers[0]?.displayName ?? "Pengguna"} dan ${typingUsers[1]?.displayName ?? "Pengguna"} sedang mengetik`
        : "Beberapa orang sedang mengetik";

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-typing-in flex shrink-0 items-center gap-2.5 px-3 py-2 md:px-4"
    >
      <div className="flex -space-x-2">
        {typingUsers.slice(0, 3).map((typingUser) => (
          <div
            key={typingUser.id}
            className="rounded-full ring-2 ring-canvas"
          >
            <Avatar
              name={typingUser.displayName}
              src={typingUser.avatarUrl}
              size="sm"
            />
          </div>
        ))}
      </div>

      <div className="inline-flex min-w-0 items-center gap-2.5 rounded-full border border-white/10 bg-surface px-3 py-1.5">
        <span
          className="inline-flex items-center gap-1 pt-0.5"
          aria-hidden="true"
        >
          <span className="typing-dot h-2 w-2 rounded-full bg-accent" />
          <span className="typing-dot typing-dot-2 h-2 w-2 rounded-full bg-accent" />
          <span className="typing-dot typing-dot-3 h-2 w-2 rounded-full bg-accent" />
        </span>
        <span className="truncate text-xs font-medium text-ink-primary">
          {label}...
        </span>
      </div>
    </div>
  );
}