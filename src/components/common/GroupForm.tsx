"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Search } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { MAX_GROUP_MEMBERS } from "@/lib/constants";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";
import { StatusIndicator } from "./StatusIndicator";

type GroupFormProps = {
  open: boolean;
  onClose: () => void;
};

export function GroupForm({ open, onClose }: GroupFormProps) {
  const router = useRouter();
  const { friends, createGroup } = useChat();
  const [groupName, setGroupName] = useState("");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxSelectable = MAX_GROUP_MEMBERS - 1;

  const filteredFriends = friends.filter((friend) => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return true;
    }
    return (
      friend.displayName.toLowerCase().includes(q) ||
      friend.username.toLowerCase().includes(q)
    );
  });

  const handleClose = () => {
    if (submitting) {
      return;
    }
    setGroupName("");
    setQuery("");
    setSelectedIds([]);
    setError(null);
    onClose();
  };

  const toggleFriend = (friendId: string) => {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(friendId)) {
        return prev.filter((id) => id !== friendId);
      }
      if (prev.length >= maxSelectable) {
        setError(
          `Maksimal ${MAX_GROUP_MEMBERS} anggota dalam satu grup termasuk kamu.`
        );
        return prev;
      }
      return [...prev, friendId];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }
    const cleanName = groupName.trim();
    if (cleanName.length < 2) {
      setError("Nama grup minimal 2 karakter.");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Pilih minimal 1 teman untuk dimasukkan ke grup.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createGroup(cleanName, selectedIds);
      setGroupName("");
      setQuery("");
      setSelectedIds([]);
      onClose();
      router.push(`/app/chat/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat grup.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Buat Grup Baru" onClose={handleClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="group-name-input"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            Nama Grup
          </label>
          <input
            id="group-name-input"
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            maxLength={60}
            placeholder="Contoh: Tim Tugas Besar"
            className="w-full rounded-ui border border-white/10 bg-sidebar px-3 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              Pilih Anggota
            </span>
            <span className="text-xs text-ink-secondary">
              {selectedIds.length + 1}/{MAX_GROUP_MEMBERS} orang
            </span>
          </div>

          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari teman..."
              className="w-full rounded-ui border border-white/10 bg-sidebar py-2 pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto rounded-ui border border-white/10 bg-sidebar p-2">
            {friends.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-secondary">
                Belum ada teman untuk ditambahkan.
              </p>
            ) : filteredFriends.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-secondary">
                Tidak ada teman yang cocok.
              </p>
            ) : (
              filteredFriends.map((friend) => {
                const checked = selectedIds.includes(friend.id);
                return (
                  <button
                    key={friend.id}
                    type="button"
                    onClick={() => toggleFriend(friend.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-ui px-2.5 py-2 text-left transition ${
                      checked
                        ? "bg-accent/20 text-ink-primary"
                        : "hover:bg-surface text-ink-primary"
                    }`}
                  >
                    <Avatar
                      name={friend.displayName}
                      src={friend.avatarUrl}
                      status={friend.status}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {friend.displayName}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs text-ink-secondary">
                          @{friend.username}
                        </span>
                        <StatusIndicator status={friend.status} showLabel />
                      </div>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-accent bg-accent text-white"
                          : "border-white/25"
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {error && (
          <p className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Membuat..." : "Buat Grup"}
          </button>
        </div>
      </form>
    </Modal>
  );
}