"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  MessageSquare,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useChat } from "@/context/ChatContext";
import type { FriendRequest, User } from "@/services/contract";
import { Avatar } from "../common/Avatar";
import { Modal } from "../common/Modal";
import { StatusIndicator } from "../common/StatusIndicator";
import type { FriendTabKey } from "./FriendTabs";

type FriendListProps = {
  tab: Exclude<FriendTabKey, "add">;
  friends: User[];
  requests: FriendRequest[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
};

export function FriendList({
  tab,
  friends,
  requests,
  loading,
  error,
  onRetry,
}: FriendListProps) {
  const router = useRouter();
  const {
    openDm,
    removeFriend,
    respondFriendRequest,
    cancelFriendRequest,
  } = useChat();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<User | null>(null);

  const handleOpenDm = async (friendId: string) => {
    if (busyId) {
      return;
    }
    setBusyId(friendId);
    setActionError(null);
    try {
      const conv = await openDm(friendId);
      router.push(`/app/chat/${conv.id}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal membuka chat pribadi."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove || busyId) {
      return;
    }
    setBusyId(confirmRemove.id);
    setActionError(null);
    try {
      await removeFriend(confirmRemove.id);
      setConfirmRemove(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal menghapus teman."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (requestId: string, accept: boolean) => {
    if (busyId) {
      return;
    }
    setBusyId(requestId);
    setActionError(null);
    try {
      await respondFriendRequest(requestId, accept);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Gagal memproses permintaan pertemanan."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (requestId: string) => {
    if (busyId) {
      return;
    }
    setBusyId(requestId);
    setActionError(null);
    try {
      await cancelFriendRequest(requestId);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Gagal membatalkan permintaan pertemanan."
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loading && friends.length === 0 && requests.length === 0) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="flex items-center gap-3 rounded-ui bg-surface/40 p-3"
          >
            <div className="h-10 w-10 animate-pulse rounded-full bg-surface" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/3 animate-pulse rounded bg-surface" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-surface" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-ui border border-status-dnd/40 bg-status-dnd/10 p-6 text-center">
        <p className="text-sm text-ink-primary">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-surface px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Coba lagi</span>
        </button>
      </div>
    );
  }

  if (tab === "pending") {
    if (requests.length === 0) {
      return (
        <div className="rounded-ui border border-white/10 bg-sidebar p-8 text-center">
          <p className="text-sm font-medium text-ink-primary">
            Tidak ada permintaan pertemanan tertunda.
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Permintaan masuk dan keluar akan tampil di sini.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {actionError && (
          <p className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary">
            {actionError}
          </p>
        )}
        {requests.map((req) => {
          const isBusy = busyId === req.id;
          return (
            <div
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-ui border border-white/5 bg-sidebar p-3 hover:bg-surface/60"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar
                  name={req.user.displayName}
                  src={req.user.avatarUrl}
                  status={req.user.status}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {req.user.displayName}
                  </p>
                  <p className="truncate text-xs text-ink-secondary">
                    @{req.user.username} ·{" "}
                    {req.direction === "incoming"
                      ? "Permintaan masuk"
                      : "Permintaan terkirim"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {req.direction === "incoming" ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRespond(req.id, true)}
                      aria-label={`Terima ${req.user.displayName}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-status-online px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 md:min-h-[36px]"
                    >
                      <Check className="h-4 w-4" />
                      <span>Terima</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRespond(req.id, false)}
                      aria-label={`Tolak ${req.user.displayName}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 py-2 text-xs font-semibold text-ink-primary hover:bg-status-dnd hover:text-white disabled:opacity-50 md:min-h-[36px]"
                    >
                      <X className="h-4 w-4" />
                      <span>Tolak</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleCancel(req.id)}
                    aria-label={`Batalkan permintaan ke ${req.user.displayName}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 py-2 text-xs font-semibold text-ink-primary hover:bg-status-dnd hover:text-white disabled:opacity-50 md:min-h-[36px]"
                  >
                    <X className="h-4 w-4" />
                    <span>Batalkan</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (friends.length === 0) {
    return (
      <div className="rounded-ui border border-white/10 bg-sidebar p-8 text-center">
        <p className="text-sm font-medium text-ink-primary">
          {tab === "online"
            ? "Tidak ada teman yang sedang online."
            : "Daftar teman kosong."}
        </p>
        <p className="mt-1 text-xs text-ink-secondary">
          Gunakan tab Tambah Teman untuk mencari pengguna lain.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {actionError && (
          <p className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary">
            {actionError}
          </p>
        )}
        {friends.map((friend) => {
          const isBusy = busyId === friend.id;
          return (
            <div
              key={friend.id}
              className="flex items-center justify-between gap-3 rounded-ui border border-white/5 bg-sidebar p-3 hover:bg-surface/60"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar
                  name={friend.displayName}
                  src={friend.avatarUrl}
                  status={friend.status}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {friend.displayName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <StatusIndicator status={friend.status} showLabel />
                    {friend.statusText && (
                      <span className="truncate text-xs text-ink-secondary">
                        · {friend.statusText}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleOpenDm(friend.id)}
                  title="Kirim Pesan"
                  aria-label={`Buka DM dengan ${friend.displayName}`}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui bg-surface text-ink-primary hover:bg-accent hover:text-white disabled:opacity-50 md:min-h-[36px] md:min-w-[36px]"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmRemove(friend)}
                  title="Hapus Teman"
                  aria-label={`Hapus ${friend.displayName} dari teman`}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui bg-surface text-ink-secondary hover:bg-status-dnd hover:text-white disabled:opacity-50 md:min-h-[36px] md:min-w-[36px]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={Boolean(confirmRemove)}
        title="Hapus Teman"
        onClose={() => setConfirmRemove(null)}
      >
        <p className="text-sm text-ink-secondary">
          Yakin ingin menghapus{" "}
          <span className="font-semibold text-ink-primary">
            {confirmRemove?.displayName}
          </span>{" "}
          dari daftar teman? Riwayat DM tetap bisa dibaca, tetapi kamu tidak
          dapat mengirim pesan atau memberi reaction lagi.
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmRemove(null)}
            disabled={Boolean(busyId)}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmRemove()}
            disabled={Boolean(busyId)}
            className="min-h-[44px] rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busyId ? "Menghapus..." : "Hapus Teman"}
          </button>
        </div>
      </Modal>
    </>
  );
}