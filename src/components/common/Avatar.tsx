"use client";

import { getInitials } from "@/lib/validation";
import type { Status } from "@/services/contract";
import { StatusIndicator } from "./StatusIndicator";

type AvatarProps = {
  name: string;
  src?: string | null;
  status?: Status;
  size?: "sm" | "md" | "lg" | "xl";
  isGroup?: boolean;
};

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-20 w-20 text-2xl",
};

export function Avatar({
  name,
  src = null,
  status,
  size = "md",
  isGroup = false,
}: AvatarProps) {
  const initials = getInitials(name);

  return (
    <div className={`relative inline-flex shrink-0 ${SIZE_CLASSES[size]}`}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={`h-full w-full object-cover ${
            isGroup ? "rounded-ui" : "rounded-full"
          }`}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`flex h-full w-full items-center justify-center font-semibold text-ink-primary ${
            isGroup
              ? "rounded-ui bg-accent"
              : "rounded-full bg-surface border border-white/10"
          }`}
        >
          {initials}
        </div>
      )}
      {status && (
        <span className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-sidebar p-[2px]">
          <StatusIndicator status={status} size="sm" />
        </span>
      )}
    </div>
  );
}