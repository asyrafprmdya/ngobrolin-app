"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { SELECTABLE_STATUSES, STATUS_META } from "@/lib/constants";
import type { Status } from "@/services/contract";
import { StatusIndicator } from "../common/StatusIndicator";

export function StatusPicker() {
  const { user, setStatus } = useChat();
  const [updating, setUpdating] = useState<Exclude<Status, "offline"> | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return null;
  }

  const handleSelect = async (nextStatus: Exclude<Status, "offline">) => {
    if (updating || user.status === nextStatus) {
      return;
    }
    setUpdating(nextStatus);
    setError(null);
    try {
      await setStatus(nextStatus);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengubah status."
      );
    } finally {
      setUpdating(null);
    }
  };

  return (
    <section className="rounded-ui border border-white/10 bg-sidebar p-4 md:p-5">
      <h2 className="text-base font-bold text-ink-primary">Status Kehadiran</h2>
      <p className="mt-1 text-xs text-ink-secondary">
        Status tampil dengan ikon bentuk dan label teks. Mode Tak Terlihat akan
        ditampilkan sebagai Offline ke pengguna lain.
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {SELECTABLE_STATUSES.map((statusOption) => {
          const meta = STATUS_META[statusOption];
          const selected = user.status === statusOption;
          const isLoadingThis = updating === statusOption;

          return (
            <button
              key={statusOption}
              type="button"
              disabled={Boolean(updating)}
              aria-pressed={selected}
              onClick={() => void handleSelect(statusOption)}
              className={`flex min-h-[60px] items-start justify-between gap-3 rounded-ui border p-3 text-left transition disabled:opacity-60 ${
                selected
                  ? "border-accent bg-accent/15"
                  : "border-white/10 bg-canvas hover:bg-surface"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <StatusIndicator status={statusOption} size="md" />
                  <span className="text-sm font-semibold text-ink-primary">
                    {meta.label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  {isLoadingThis ? "Memperbarui..." : meta.description}
                </p>
              </div>
              {selected && (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary"
        >
          {error}
        </p>
      )}
    </section>
  );
}