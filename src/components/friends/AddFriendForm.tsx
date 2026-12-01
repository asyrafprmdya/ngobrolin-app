"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { useChat } from "@/context/ChatContext";

export function AddFriendForm() {
  const { sendFriendRequest } = useChat();
  const [username, setUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }

    const clean = username.trim();
    if (!clean) {
      setError("Masukkan username teman yang ingin ditambahkan.");
      setSuccess(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await sendFriendRequest(clean);
      setSuccess(
        `Permintaan pertemanan berhasil dikirim ke @${clean.toLowerCase()}.`
      );
      setUsername("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim permintaan pertemanan."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-ui border border-white/10 bg-sidebar p-4">
      <h2 className="text-base font-semibold text-ink-primary">
        Tambah Teman
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        Masukkan username pengguna Ngobrol. Untuk mencoba di mode demo, ketik{" "}
        <span className="font-mono font-semibold text-ink-primary">
          wahyu_b
        </span>
        .
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Masukkan username (contoh: wahyu_b)"
          aria-label="Username teman"
          className="min-h-[44px] flex-1 rounded-ui border border-white/10 bg-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" />
          <span>{submitting ? "Mengirim..." : "Kirim Permintaan"}</span>
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="mt-3 rounded-ui border border-status-online/40 bg-status-online/15 px-3 py-2 text-xs text-ink-primary"
        >
          {success}
        </p>
      )}
    </div>
  );
}