"use client";

import { useEffect, useRef, useState } from "react";
import {
  CornerUpLeft,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { UIMessage } from "@/context/ChatContext";
import { FIXED_REACTIONS, MAX_MESSAGE_LENGTH } from "@/lib/constants";
import {
  formatMessageTime,
  getStickerById,
  validateMessageText,
} from "@/lib/validation";
import type { Message, User } from "@/services/contract";
import { Avatar } from "../common/Avatar";
import { Modal } from "../common/Modal";

type MessageItemProps = {
  message: UIMessage;
  sender: User | undefined;
  isOwn: boolean;
  canSend: boolean;
  currentUserId: string;
  onReply: (message: Message) => void;
  onEdit: (messageId: string, text: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>;
  onRetry: (clientId: string) => Promise<void>;
  onDismissFailed: (clientId: string) => void;
};

export function MessageItem({
  message,
  sender,
  isOwn,
  canSend,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  onToggleReaction,
  onRetry,
  onDismissFailed,
}: MessageItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.text ?? "");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const senderName = sender?.displayName ?? "Pengguna";
  const isDeleted = Boolean(message.deletedAt);
  const status = message.localStatus ?? "sent";
  const isSent = status === "sent";
  const sticker = getStickerById(message.stickerId);

  const canShowMenu =
    !isDeleted &&
    isSent &&
    (canSend || isOwn);

  const handleStartEdit = () => {
    setEditText(message.text ?? "");
    setEditError(null);
    setMenuOpen(false);
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (savingEdit) {
      return;
    }
    const validationErr = validateMessageText(editText);
    if (validationErr) {
      setEditError(validationErr);
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      await onEdit(message.id, editText);
      setEditing(false);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleting) {
      return;
    }
    setDeleting(true);
    setActionError(null);
    try {
      await onDelete(message.id);
      setConfirmDeleteOpen(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal menghapus pesan."
      );
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleReactionClick = async (emoji: string) => {
    if (!canSend || !isSent || isDeleted) {
      return;
    }
    setMenuOpen(false);
    setActionError(null);
    try {
      await onToggleReaction(message.id, emoji);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal memperbarui reaction."
      );
    }
  };

  return (
    <>
      <article className="group relative flex items-start gap-3 rounded-ui px-2 py-1.5 transition hover:bg-surface/40">
        <Avatar
          name={senderName}
          src={sender?.avatarUrl ?? null}
          size="md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="max-w-full truncate text-sm font-semibold text-ink-primary">
              {senderName}
            </span>
            <time
              dateTime={message.createdAt}
              className="shrink-0 text-[11px] text-ink-secondary"
            >
              {formatMessageTime(message.createdAt)}
            </time>
            {message.editedAt && !isDeleted && (
              <span className="shrink-0 text-[11px] text-ink-secondary">
                (diedit)
              </span>
            )}
            {isOwn && !isDeleted && status === "sending" && (
              <span className="shrink-0 text-[11px] text-ink-secondary">
                · Mengirim...
              </span>
            )}
            {isOwn && !isDeleted && status === "sent" && (
              <span className="shrink-0 text-[11px] text-ink-secondary">
                · Terkirim
              </span>
            )}
            {isOwn && !isDeleted && status === "failed" && (
              <span className="shrink-0 text-[11px] font-semibold text-status-dnd">
                · Gagal
              </span>
            )}
          </div>

          {message.replyTo && !isDeleted && (
            <div className="mt-1 flex items-center gap-1.5 rounded-ui border-l-2 border-accent bg-sidebar/80 px-2.5 py-1 text-xs">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="shrink-0 font-semibold text-ink-primary">
                {message.replyTo.senderName}:
              </span>
              <span
                className={`min-w-0 truncate ${
                  message.replyTo.deleted
                    ? "italic text-ink-secondary"
                    : "text-ink-secondary"
                }`}
              >
                {message.replyTo.deleted
                  ? "Pesan dihapus"
                  : message.replyTo.preview}
              </span>
            </div>
          )}

          {isDeleted ? (
            <p className="mt-1 text-sm italic text-ink-secondary">
              Pesan telah dihapus
            </p>
          ) : editing ? (
            <div className="mt-1.5 space-y-2">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={3}
                aria-label="Edit pesan"
                className="w-full resize-none rounded-ui border border-accent bg-sidebar p-2.5 text-sm text-ink-primary focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-xs ${
                    editText.length > MAX_MESSAGE_LENGTH
                      ? "text-status-dnd"
                      : "text-ink-secondary"
                  }`}
                >
                  {editText.length}/{MAX_MESSAGE_LENGTH}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => {
                      setEditing(false);
                      setEditError(null);
                    }}
                    className="min-h-[44px] rounded-ui px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[32px]"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveEdit()}
                    className="min-h-[44px] rounded-ui bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 md:min-h-[32px]"
                  >
                    {savingEdit ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
              {editError && (
                <p className="text-xs text-status-dnd">{editError}</p>
              )}
            </div>
          ) : (
            <div className="mt-1 space-y-1.5">
              {message.kind === "text" && message.text !== null && (
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-primary [overflow-wrap:anywhere]">
                  {message.text}
                </p>
              )}

              {message.kind === "image" && (
                <div className="space-y-1.5">
                  {message.imageUrl ? (
                    <button
                      type="button"
                      onClick={() => setImageModalOpen(true)}
                      aria-label="Perbesar gambar"
                      className="block overflow-hidden rounded-ui border border-white/10 bg-sidebar"
                    >
                      <img
                        src={message.imageUrl}
                        alt={message.text || "Lampiran gambar"}
                        className="max-h-72 max-w-full object-contain"
                      />
                    </button>
                  ) : (
                    <p className="text-xs italic text-ink-secondary">
                      Gambar tidak tersedia
                    </p>
                  )}
                  {message.text && (
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-primary [overflow-wrap:anywhere]">
                      {message.text}
                    </p>
                  )}
                </div>
              )}

              {message.kind === "sticker" && sticker && (
                <img
                  src={sticker.src}
                  alt={`Stiker ${sticker.label}`}
                  className="h-28 w-28 object-contain"
                />
              )}
            </div>
          )}

          {status === "failed" && !isDeleted && (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2">
              <span className="min-w-0 flex-1 text-xs text-ink-primary">
                {message.errorMessage || "Pesan gagal dikirim."}
              </span>
              <button
                type="button"
                onClick={() => void onRetry(message.clientId)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-ui bg-accent px-3 py-1 text-xs font-semibold text-white hover:opacity-90 md:min-h-[30px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Coba lagi</span>
              </button>
              <button
                type="button"
                onClick={() => onDismissFailed(message.clientId)}
                aria-label="Hapus pesan gagal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui bg-surface text-ink-secondary hover:text-ink-primary md:min-h-[30px] md:min-w-[30px]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!isDeleted && message.reactions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {message.reactions.map((reaction) => {
                const reactedByMe = reaction.userIds.includes(currentUserId);
                return (
                  <button
                    key={reaction.emoji}
                    type="button"
                    disabled={!canSend || !isSent}
                    onClick={() => void handleReactionClick(reaction.emoji)}
                    aria-pressed={reactedByMe}
                    aria-label={`Reaction ${reaction.emoji}, ${reaction.userIds.length} orang`}
                    className={`inline-flex min-h-[32px] items-center gap-1 rounded-ui border px-2 py-0.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      reactedByMe
                        ? "border-accent bg-accent/25 text-ink-primary"
                        : "border-white/10 bg-sidebar text-ink-secondary hover:bg-surface hover:text-ink-primary"
                    }`}
                  >
                    <span>{reaction.emoji}</span>
                    <span className="font-medium">
                      {reaction.userIds.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {actionError && (
            <p className="mt-1.5 text-xs text-status-dnd">{actionError}</p>
          )}
        </div>

        {canShowMenu && (
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Menu aksi pesan"
              aria-expanded={menuOpen}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[32px] md:min-w-[32px]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1 w-56 rounded-ui border border-white/10 bg-sidebar p-2 shadow-2xl"
              >
                {canSend && (
                  <div className="mb-1.5 flex items-center justify-between gap-1 border-b border-white/10 pb-1.5">
                    {FIXED_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => void handleReactionClick(emoji)}
                        aria-label={`Beri reaction ${emoji}`}
                        className="flex h-8 w-8 items-center justify-center rounded-ui text-base hover:bg-surface"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-0.5">
                  {canSend && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onReply(message);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-ui px-2.5 py-1.5 text-left text-sm text-ink-primary hover:bg-surface"
                    >
                      <CornerUpLeft className="h-4 w-4 text-ink-secondary" />
                      <span>Balas</span>
                    </button>
                  )}

                  {isOwn && message.kind === "text" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleStartEdit}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-ui px-2.5 py-1.5 text-left text-sm text-ink-primary hover:bg-surface"
                    >
                      <Pencil className="h-4 w-4 text-ink-secondary" />
                      <span>Edit Pesan</span>
                    </button>
                  )}

                  {isOwn && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-ui px-2.5 py-1.5 text-left text-sm text-status-dnd hover:bg-status-dnd/15"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Hapus Pesan</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </article>

      <Modal
        open={confirmDeleteOpen}
        title="Hapus Pesan"
        onClose={() => setConfirmDeleteOpen(false)}
      >
        <p className="text-sm text-ink-secondary">
          Yakin ingin menghapus pesan ini? Pesan akan diganti dengan penanda
          pesan dihapus.
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={() => setConfirmDeleteOpen(false)}
            className="min-h-[44px] rounded-ui px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleConfirmDelete()}
            className="min-h-[44px] rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        </div>
      </Modal>

      {message.kind === "image" && message.imageUrl && (
        <Modal
          open={imageModalOpen}
          title={message.text || "Pratinjau Gambar"}
          onClose={() => setImageModalOpen(false)}
          maxWidthClass="max-w-3xl"
        >
          <div className="flex flex-col items-center gap-3">
            <img
              src={message.imageUrl}
              alt={message.text || "Lampiran gambar"}
              className="max-h-[65dvh] max-w-full rounded-ui object-contain"
            />
            {message.text && (
              <p className="w-full whitespace-pre-wrap break-words text-sm text-ink-primary [overflow-wrap:anywhere]">
                {message.text}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}