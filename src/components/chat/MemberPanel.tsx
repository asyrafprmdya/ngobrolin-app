"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Crown,
  LogOut,
  Pencil,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { MAX_GROUP_MEMBERS } from "@/lib/constants";
import { getDmPartner } from "@/lib/validation";
import type { Conversation, User } from "@/services/contract";
import { Avatar } from "../common/Avatar";
import { Modal } from "../common/Modal";
import { StatusIndicator } from "../common/StatusIndicator";

type MemberPanelProps = {
  conversation: Conversation;
  currentUserId: string;
  onCloseDrawer?: () => void;
};

export function MemberPanel({
  conversation,
  currentUserId,
  onCloseDrawer,
}: MemberPanelProps) {
  const router = useRouter();
  const {
    friends,
    renameGroup,
    addMember,
    removeMember,
    leaveGroup,
    removeFriend,
  } = useChat();

  const [renameOpen, setRenameOpen] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState(conversation.name);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [confirmKickMember, setConfirmKickMember] = useState<User | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [confirmUnfriendOpen, setConfirmUnfriendOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (conversation.type === "dm") {
    const partner = getDmPartner(conversation, currentUserId);
    const isStillFriend = partner
      ? friends.some((f) => f.id === partner.id)
      : false;

    const handleConfirmUnfriend = async () => {
      if (!partner || busy) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await removeFriend(partner.id);
        setConfirmUnfriendOpen(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal menghapus teman."
        );
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="flex h-full flex-col p-4">
        {partner ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-ui border border-white/10 bg-canvas p-5 text-center">
              <Avatar
                name={partner.displayName}
                src={partner.avatarUrl}
                status={partner.status}
                size="xl"
              />
              <h2 className="mt-3 max-w-full break-words text-base font-bold text-ink-primary [overflow-wrap:anywhere]">
                {partner.displayName}
              </h2>
              <p className="max-w-full truncate text-xs text-ink-secondary">
                @{partner.username}
              </p>
              <div className="mt-2">
                <StatusIndicator status={partner.status} size="md" showLabel />
              </div>
            </div>

            <div className="rounded-ui border border-white/10 bg-canvas p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                Teks Status
              </p>
              <p className="mt-1 break-words text-sm text-ink-primary [overflow-wrap:anywhere]">
                {partner.statusText || "Tidak ada teks status."}
              </p>
            </div>

            {!conversation.canSend && (
              <div className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 p-3 text-xs text-ink-primary">
                Bukan teman lagi. Riwayat obrolan tetap tersimpan, tetapi
                pengiriman pesan dan reaction dinonaktifkan.
              </div>
            )}

            {error && (
              <p className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 p-2.5 text-xs text-ink-primary">
                {error}
              </p>
            )}

            {isStillFriend && (
              <button
                type="button"
                onClick={() => setConfirmUnfriendOpen(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-sm font-semibold text-status-dnd hover:bg-status-dnd hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus Teman</span>
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">
            Data profil tidak tersedia.
          </p>
        )}

        <Modal
          open={confirmUnfriendOpen}
          title="Hapus Teman"
          onClose={() => setConfirmUnfriendOpen(false)}
        >
          <p className="text-sm text-ink-secondary">
            Yakin ingin menghapus{" "}
            <span className="font-semibold text-ink-primary">
              {partner?.displayName}
            </span>{" "}
            dari daftar teman? Setelah dihapus, kamu tidak bisa mengirim pesan
            atau reaction di DM ini.
          </p>
          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmUnfriendOpen(false)}
              className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirmUnfriend()}
              className="min-h-[44px] rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Menghapus..." : "Hapus Teman"}
            </button>
          </div>
        </Modal>
      </div>
    );
  }

  const isOwner = conversation.ownerId === currentUserId;
  const isFull = conversation.members.length >= MAX_GROUP_MEMBERS;
  const memberIdSet = new Set(conversation.members.map((m) => m.id));
  const addableFriends = friends.filter((f) => !memberIdSet.has(f.id));

  const handleRenameSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    const clean = groupNameInput.trim();
    if (clean.length < 2 || clean.length > 60) {
      setError("Nama grup harus 2–60 karakter.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await renameGroup(conversation.id, clean);
      setRenameOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengganti nama grup."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (userId: string) => {
    if (busy || isFull) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addMember(conversation.id, userId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menambahkan anggota."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmKick = async () => {
    if (!confirmKickMember || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await removeMember(conversation.id, confirmKickMember.id);
      setConfirmKickMember(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengeluarkan anggota."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmLeave = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await leaveGroup(conversation.id);
      setConfirmLeaveOpen(false);
      onCloseDrawer?.();
      router.replace("/app/friends");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal keluar dari grup.");
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col p-4">
      <div className="rounded-ui border border-white/10 bg-canvas p-4">
        <div className="flex items-center gap-3">
          <Avatar name={conversation.name} size="lg" isGroup />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-sm font-bold text-ink-primary [overflow-wrap:anywhere]">
              {conversation.name}
            </h2>
            <p className="text-xs text-ink-secondary">
              {conversation.members.length}/{MAX_GROUP_MEMBERS} anggota
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setGroupNameInput(conversation.name);
                setError(null);
                setRenameOpen(true);
              }}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-ui bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-accent hover:text-white md:min-h-[36px]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Ganti Nama</span>
            </button>
          )}

          <button
            type="button"
            disabled={isFull}
            onClick={() => {
              setError(null);
              setAddModalOpen(true);
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-ui bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 md:min-h-[36px]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{isFull ? "Grup Penuh" : "Tambah Anggota"}</span>
          </button>
        </div>

        {isFull && (
          <p className="mt-2 text-xs text-status-idle">
            Grup sudah mencapai batas maksimal {MAX_GROUP_MEMBERS} orang.
          </p>
        )}
      </div>

      {error && (
        <p className="mt-3 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary">
          {error}
        </p>
      )}

      <div className="mt-4 flex-1 overflow-y-auto">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
          Daftar Anggota ({conversation.members.length})
        </h3>
        <div className="space-y-1.5">
          {conversation.members.map((member) => {
            const memberIsOwner = member.id === conversation.ownerId;
            const memberIsMe = member.id === currentUserId;
            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 rounded-ui bg-canvas px-2.5 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    status={member.status}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {member.displayName}
                        {memberIsMe ? " (Kamu)" : ""}
                      </p>
                      {memberIsOwner && (
                        <span
                          title="Pemilik Grup"
                          className="inline-flex shrink-0 items-center gap-0.5 rounded bg-status-idle/20 px-1.5 py-0.5 text-[10px] font-semibold text-status-idle"
                        >
                          <Crown className="h-3 w-3" />
                          <span>Owner</span>
                        </span>
                      )}
                    </div>
                    <StatusIndicator status={member.status} showLabel />
                  </div>
                </div>

                {isOwner && !memberIsMe && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmKickMember(member)}
                    title={`Keluarkan ${member.displayName}`}
                    aria-label={`Keluarkan ${member.displayName} dari grup`}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-status-dnd hover:text-white disabled:opacity-50 md:min-h-[32px] md:min-w-[32px]"
                  >
                    <UserMinus className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => setConfirmLeaveOpen(true)}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-sm font-semibold text-status-dnd hover:bg-status-dnd hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar Grup</span>
        </button>
      </div>

      <Modal
        open={renameOpen}
        title="Ganti Nama Grup"
        onClose={() => setRenameOpen(false)}
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="rename-group-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
            >
              Nama Grup Baru
            </label>
            <input
              id="rename-group-input"
              type="text"
              maxLength={60}
              value={groupNameInput}
              onChange={(e) => setGroupNameInput(e.target.value)}
              className="min-h-[44px] w-full rounded-ui border border-white/10 bg-sidebar px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setRenameOpen(false)}
              className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addModalOpen}
        title="Tambah Anggota Grup"
        onClose={() => setAddModalOpen(false)}
      >
        <div className="space-y-2">
          <p className="text-xs text-ink-secondary">
            Slot tersedia: {MAX_GROUP_MEMBERS - conversation.members.length}{" "}
            orang lagi (maksimal {MAX_GROUP_MEMBERS} orang).
          </p>
          {isFull ? (
            <p className="rounded-ui border border-status-idle/40 bg-status-idle/15 p-3 text-xs text-ink-primary">
              Grup sudah penuh (20/20 orang).
            </p>
          ) : addableFriends.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-secondary">
              Semua temanmu sudah bergabung di grup ini.
            </p>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {addableFriends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between gap-2 rounded-ui bg-sidebar p-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Avatar
                      name={friend.displayName}
                      src={friend.avatarUrl}
                      status={friend.status}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {friend.displayName}
                      </p>
                      <p className="truncate text-xs text-ink-secondary">
                        @{friend.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || isFull}
                    onClick={() => void handleAddMember(friend.id)}
                    className="min-h-[44px] shrink-0 rounded-ui bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 md:min-h-[34px]"
                  >
                    Tambah
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmKickMember)}
        title="Keluarkan Anggota"
        onClose={() => setConfirmKickMember(null)}
      >
        <p className="text-sm text-ink-secondary">
          Yakin ingin mengeluarkan{" "}
          <span className="font-semibold text-ink-primary">
            {confirmKickMember?.displayName}
          </span>{" "}
          dari grup ini?
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmKickMember(null)}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirmKick()}
            className="min-h-[44px] rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Mengeluarkan..." : "Keluarkan"}
          </button>
        </div>
      </Modal>

      <Modal
        open={confirmLeaveOpen}
        title="Keluar Grup"
        onClose={() => setConfirmLeaveOpen(false)}
      >
        <p className="text-sm text-ink-secondary">
          Yakin ingin keluar dari grup{" "}
          <span className="font-semibold text-ink-primary">
            {conversation.name}
          </span>
          ?
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmLeaveOpen(false)}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirmLeave()}
            className="min-h-[44px] rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Keluar..." : "Keluar Grup"}
          </button>
        </div>
      </Modal>
    </div>
  );
}