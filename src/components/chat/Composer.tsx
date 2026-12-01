"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ImagePlus, Lock, SendHorizontal, Smile } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { MAX_MESSAGE_LENGTH } from "@/lib/constants";
import {
  createClientId,
  validateImageFile,
  validateMessageText,
} from "@/lib/validation";
import type { Message, NewMessage, User } from "@/services/contract";
import { ImagePreview } from "./ImagePreview";
import { ReplyBar } from "./ReplyBar";
import { StickerPicker } from "./StickerPicker";

type ComposerProps = {
  conversationId: string;
  canSend: boolean;
  knownUsers: User[];
};

export function Composer({
  conversationId,
  canSend,
  knownUsers,
}: ComposerProps) {
  const {
    getDraft,
    setDraftText,
    setDraftFile,
    setDraftReply,
    clearDraft,
    sendMessage,
    sendTyping,
  } = useChat();

  const draft = getDraft(conversationId);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sendingConvIds, setSendingConvIds] = useState<Record<string, boolean>>(
    {}
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isComposingRef = useRef(false);
  const sendingLockRef = useRef<Set<string>>(new Set());
  const lastTypingAtRef = useRef<number>(0);

  const isSending = Boolean(sendingConvIds[conversationId]);

  useEffect(() => {
    setStickerOpen(false);
    setValidationError(null);
  }, [conversationId]);

  const replySenderName = draft.replyTo
    ? knownUsers.find((u) => u.id === draft.replyTo?.senderId)?.displayName ??
      "Pengguna"
    : "";

  const buildReplyPreview = (replyMsg: Message | null): Message["replyTo"] => {
    if (!replyMsg) {
      return null;
    }
    const isDeleted = Boolean(replyMsg.deletedAt);
    const preview = isDeleted
      ? "Pesan dihapus"
      : replyMsg.kind === "image"
        ? replyMsg.text || "[Gambar]"
        : replyMsg.kind === "sticker"
          ? "[Stiker]"
          : (replyMsg.text ?? "").slice(0, 120);

    return {
      id: replyMsg.id,
      senderName: replySenderName || "Pengguna",
      preview,
      deleted: isDeleted,
    };
  };

  const lockConversationSend = (convId: string, locked: boolean) => {
    if (locked) {
      sendingLockRef.current.add(convId);
    } else {
      sendingLockRef.current.delete(convId);
    }
    setSendingConvIds((prev) => ({
      ...prev,
      [convId]: locked,
    }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) {
      return;
    }
    const err = validateImageFile(file);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setDraftFile(conversationId, file);
  };

  const handleTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    setDraftText(conversationId, value);
    if (validationError) {
      setValidationError(null);
    }
    const now = Date.now();
    if (value.trim().length > 0 && now - lastTypingAtRef.current > 2000) {
      lastTypingAtRef.current = now;
      void sendTyping(conversationId);
    }
  };

  const submitCurrentDraft = async () => {
    const targetConvId = conversationId;
    if (!canSend || sendingLockRef.current.has(targetConvId)) {
      return;
    }

    const currentDraft = getDraft(targetConvId);
    let payload: NewMessage;

    if (currentDraft.file) {
      const fileErr = validateImageFile(currentDraft.file);
      if (fileErr) {
        setValidationError(fileErr);
        return;
      }
      if (currentDraft.text.length > MAX_MESSAGE_LENGTH) {
        setValidationError(
          `Caption maksimal ${MAX_MESSAGE_LENGTH} karakter.`
        );
        return;
      }
      payload = {
        clientId: createClientId(),
        conversationId: targetConvId,
        replyToId: currentDraft.replyTo?.id ?? null,
        kind: "image",
        file: currentDraft.file,
        caption: currentDraft.text,
      };
    } else {
      const textErr = validateMessageText(currentDraft.text);
      if (textErr) {
        setValidationError(textErr);
        return;
      }
      payload = {
        clientId: createClientId(),
        conversationId: targetConvId,
        replyToId: currentDraft.replyTo?.id ?? null,
        kind: "text",
        text: currentDraft.text,
      };
    }

    const replyPreview = buildReplyPreview(currentDraft.replyTo);
    setValidationError(null);
    lockConversationSend(targetConvId, true);

    try {
      const ok = await sendMessage(payload, replyPreview);
      if (ok) {
        clearDraft(targetConvId);
      }
    } finally {
      lockConversationSend(targetConvId, false);
    }
  };

  const handleSelectSticker = async (stickerId: string) => {
    const targetConvId = conversationId;
    if (!canSend || sendingLockRef.current.has(targetConvId)) {
      return;
    }

    const currentDraft = getDraft(targetConvId);
    const payload: NewMessage = {
      clientId: createClientId(),
      conversationId: targetConvId,
      replyToId: currentDraft.replyTo?.id ?? null,
      kind: "sticker",
      stickerId,
    };

    const replyPreview = buildReplyPreview(currentDraft.replyTo);
    setValidationError(null);
    setStickerOpen(false);
    lockConversationSend(targetConvId, true);

    try {
      const ok = await sendMessage(payload, replyPreview);
      if (ok && currentDraft.replyTo) {
        setDraftReply(targetConvId, null);
      }
    } finally {
      lockConversationSend(targetConvId, false);
    }
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitCurrentDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter") {
      return;
    }
    if (
      event.nativeEvent.isComposing ||
      isComposingRef.current ||
      event.keyCode === 229
    ) {
      return;
    }

    const isMobileViewport =
      typeof window !== "undefined" &&
      (window.innerWidth < 768 ||
        window.matchMedia("(pointer: coarse)").matches);

    if (isMobileViewport || event.shiftKey) {
      return;
    }

    event.preventDefault();
    void submitCurrentDraft();
  };

  if (!canSend) {
    return (
      <div className="shrink-0 border-t border-white/10 bg-canvas px-3 py-3 md:px-4">
        <div className="flex items-center gap-2.5 rounded-ui border border-white/10 bg-sidebar px-3 py-3 text-xs text-ink-secondary">
          <Lock className="h-4 w-4 shrink-0 text-status-dnd" />
          <p>
            Kamu tidak lagi berteman dengan pengguna ini. Riwayat pesan tetap
            dapat dibaca, tetapi composer dan reaction dinonaktifkan.
          </p>
        </div>
      </div>
    );
  }

  const charCount = draft.text.length;
  const overLimit = charCount > MAX_MESSAGE_LENGTH;

  return (
    <div className="shrink-0 border-t border-white/10 bg-canvas px-3 py-2.5 md:px-4 md:py-3">
      {draft.replyTo && (
        <ReplyBar
          message={draft.replyTo}
          senderName={replySenderName}
          onCancel={() => setDraftReply(conversationId, null)}
        />
      )}

      {draft.file && draft.previewUrl && (
        <ImagePreview
          file={draft.file}
          previewUrl={draft.previewUrl}
          onRemove={() => setDraftFile(conversationId, null)}
        />
      )}

      <StickerPicker
        open={stickerOpen}
        disabled={isSending}
        onSelect={(id) => void handleSelectSticker(id)}
        onClose={() => setStickerOpen(false)}
      />

      {validationError && (
        <p
          role="alert"
          className="mb-2 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-1.5 text-xs text-ink-primary"
        >
          {validationError}
        </p>
      )}

      <form
        onSubmit={handleFormSubmit}
        className="flex items-end gap-1.5 rounded-ui border border-white/10 bg-sidebar p-1.5 focus-within:border-accent"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Unggah gambar"
        />

        <button
          type="button"
          disabled={isSending}
          onClick={() => fileInputRef.current?.click()}
          title="Unggah Gambar (JPG, PNG, WebP, GIF maks 5 MB)"
          aria-label="Unggah gambar"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-50 md:min-h-[38px] md:min-w-[38px]"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <button
          type="button"
          disabled={isSending}
          onClick={() => setStickerOpen((prev) => !prev)}
          title="Pilih Stiker"
          aria-label="Buka pemilih stiker"
          aria-expanded={stickerOpen}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui transition disabled:opacity-50 md:min-h-[38px] md:min-w-[38px] ${
            stickerOpen
              ? "bg-surface text-accent"
              : "text-ink-secondary hover:bg-surface hover:text-ink-primary"
          }`}
        >
          <Smile className="h-5 w-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={draft.text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          placeholder={
            draft.file
              ? "Tulis caption opsional..."
              : "Tulis pesan... (ketik /gagal untuk tes retry)"
          }
          aria-label="Tulis pesan"
          className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary focus:outline-none md:min-h-[38px] md:py-2"
        />

        <button
          type="submit"
          disabled={isSending}
          aria-label="Kirim pesan"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui bg-accent text-white transition hover:opacity-90 disabled:opacity-50 md:min-h-[38px] md:min-w-[38px]"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </form>

      <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-ink-secondary">
        <span className="hidden md:inline">
          Enter untuk kirim · Shift+Enter baris baru
        </span>
        <span className="md:hidden">Tekan tombol kirim untuk mengirim</span>
        <span className={overLimit ? "font-semibold text-status-dnd" : ""}>
          {charCount}/{MAX_MESSAGE_LENGTH}
        </span>
      </div>
    </div>
  );
}