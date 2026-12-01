"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Camera, RotateCcw } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { validateImageFile } from "@/lib/validation";
import { Avatar } from "../common/Avatar";

export function ProfileForm() {
  const { user, updateProfile } = useChat();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [statusText, setStatusText] = useState(user?.statusText ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) {
      return;
    }
    setDisplayName(user.displayName);
    setStatusText(user.statusText);
  }, [user]);

  useEffect(() => {
    if (!avatarFile) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(avatarFile);
    setPreviewUrl(nextUrl);
    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [avatarFile]);

  if (!user) {
    return null;
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) {
      return;
    }
    const validationErr = validateImageFile(file);
    if (validationErr) {
      setError(validationErr);
      setSuccess(null);
      return;
    }
    setError(null);
    setSuccess(null);
    setAvatarFile(file);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const cleanName = displayName.trim();
    const cleanStatus = statusText.trim();

    if (cleanName.length < 2 || cleanName.length > 50) {
      setError("Nama tampilan harus 2–50 karakter.");
      setSuccess(null);
      return;
    }
    if (cleanStatus.length > 100) {
      setError("Teks status maksimal 100 karakter.");
      setSuccess(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await updateProfile({
        displayName: cleanName,
        statusText: cleanStatus,
        avatar: avatarFile,
      });
      setAvatarFile(null);
      setSuccess("Profil berhasil diperbarui.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui profil."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const shownAvatar = previewUrl ?? user.avatarUrl;

  return (
    <section className="rounded-ui border border-white/10 bg-sidebar p-4 md:p-5">
      <h2 className="text-base font-bold text-ink-primary">Profil Saya</h2>
      <p className="mt-1 text-xs text-ink-secondary">
        Ubah nama tampilan, foto avatar, dan teks status yang tampil ke teman.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            name={displayName || user.displayName}
            src={shownAvatar}
            status={user.status}
            size="xl"
          />

          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Pilih foto avatar"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary hover:bg-accent hover:text-white md:min-h-[36px]"
              >
                <Camera className="h-4 w-4" />
                <span>Pilih Avatar</span>
              </button>

              {avatarFile && (
                <button
                  type="button"
                  onClick={() => setAvatarFile(null)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui border border-white/10 px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[36px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Batalkan Pilihan</span>
                </button>
              )}
            </div>
            <p className="text-xs text-ink-secondary">
              Format JPG, PNG, WebP, atau GIF maksimal 5 MB.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-username"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            Username
          </label>
          <input
            id="profile-username"
            type="text"
            value={`@${user.username}`}
            disabled
            className="min-h-[44px] w-full rounded-ui border border-white/10 bg-canvas/60 px-3 py-2 text-sm text-ink-secondary"
          />
        </div>

        <div>
          <label
            htmlFor="profile-display-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            Nama Tampilan
          </label>
          <input
            id="profile-display-name"
            type="text"
            maxLength={50}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Nama tampilan kamu"
            className="min-h-[44px] w-full rounded-ui border border-white/10 bg-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="profile-status-text"
              className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
            >
              Teks Status
            </label>
            <span className="text-xs text-ink-secondary">
              {statusText.length}/100
            </span>
          </div>
          <input
            id="profile-status-text"
            type="text"
            maxLength={100}
            value={statusText}
            onChange={(e) => setStatusText(e.target.value)}
            placeholder="Tulis status singkatmu..."
            className="min-h-[44px] w-full rounded-ui border border-white/10 bg-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="rounded-ui border border-status-online/40 bg-status-online/15 px-3 py-2 text-xs text-ink-primary"
          >
            {success}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-ui bg-accent px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </section>
  );
}