"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { Modal } from "../common/Modal";

export function AddFriendForm() {
  const { user, sendFriendRequest } = useChat();
  const [username, setUsername] = useState("");
  const [pendingUsername, setPendingUsername] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }

    const clean = username.trim().replace(/^@/, "");
    if (!clean) {
      setError("Masukkan username teman yang ingin ditambahkan.");
      setSuccess(null);
      return;
    }
    if (user && clean.toLowerCase() === user.username.toLowerCase()) {
      setError("Kamu tidak bisa menambahkan dirimu sendiri.");
      setSuccess(null);
      return;
    }

    setError(null);
    setSuccess(null);
    setPendingUsername(clean);
  };

  const handleConfirmAdd = async () => {
    if (!pendingUsername || submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await sendFriendRequest(pendingUsername);
      setSuccess(
        `Permintaan pertemanan berhasil dikirim ke @${pendingUsername.toLowerCase()}.`
      );
      setUsername("");
      setPendingUsername(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim permintaan pertemanan."
      );
      setPendingUsername(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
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
            <span>Kirim Permintaan</span>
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

      <Modal
        open={Boolean(pendingUsername)}
        title="Konfirmasi Tambah Teman"
        onClose={() => {
          if (!submitting) {
            setPendingUsername(null);
          }
        }}
      >
        <p className="text-sm text-ink-secondary">
          Yakin ingin menambahkan{" "}
          <span className="font-mono font-semibold text-ink-primary">
            @{pendingUsername?.toLowerCase()}
          </span>{" "}
          sebagai teman baru? Permintaan pertemanan akan langsung dikirim.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => setPendingUsername(null)}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirmAdd()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            <span>{submitting ? "Mengirim..." : "Ya, Tambahkan"}</span>
          </button>
        </div>
      </Modal>
    </>
  );
}