"use client";

import { STATUS_META } from "@/lib/constants";
import type { Status } from "@/services/contract";

type StatusIndicatorProps = {
  status: Status;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
};

export function StatusIndicator({
  status,
  size = "sm",
  showLabel = false,
  className = "",
}: StatusIndicatorProps) {
  const meta = STATUS_META[status];
  const dim = size === "sm" ? 12 : 14;

  const renderShape = () => {
    if (status === "online") {
      return (
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="8" cy="8" r="6" fill="#23A55A" />
        </svg>
      );
    }

    if (status === "idle") {
      return (
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M11.8 10.6A5.5 5.5 0 0 1 5.4 4.2a5.5 5.5 0 1 0 6.4 6.4Z"
            fill="#F0B232"
          />
        </svg>
      );
    }

    if (status === "dnd") {
      return (
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="8" cy="8" r="6" fill="#F23F43" />
          <rect x="4.5" y="6.8" width="7" height="2.4" rx="1.2" fill="#111214" />
        </svg>
      );
    }

    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="8"
          cy="8"
          r="4.75"
          fill="none"
          stroke="#80848E"
          strokeWidth="2.5"
        />
      </svg>
    );
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${className}`}
      title={meta.label}
      aria-label={`Status: ${meta.label}`}
    >
      {renderShape()}
      {showLabel && (
        <span className="text-xs text-ink-secondary">{meta.label}</span>
      )}
    </span>
  );
}