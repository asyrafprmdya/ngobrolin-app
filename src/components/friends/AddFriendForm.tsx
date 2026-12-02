"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  MessageSquare,
  Search,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useChat } from "@/context/ChatContext";
import type { User } from "@/services/contract";
import { Avatar } from "../common/Avatar";
import { StatusIndicator } from "../common/StatusIndicator";

export function AddFriendForm() {
  const router = useRouter();
  const {
    user,
    friends,
    friendRequests,
    searchUsers,
    sendFriendRequest,
    respondFriendRequest,
    cancelFriendRequest,
    openDm,
  } = useChat();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const clean = rawQuery.trim().replace(/^@/, "");
      const seq = ++requestSeqRef.current;

      if (!clean) {
        setResults([]);
        setSearching(false);
        setHasSearched(false);
        setSearchError(null);
        return;
      }

      setSearching(true);
      setSearchError(null);
      try {
        const users = await searchUsers(clean);
        if (seq !== requestSeqRef.current) {
          return;
        }
        setResults(users);
        setHasSearched(true);
      } catch (err) {
        if (seq !== requestSeqRef.current) {
          return;
        }
        setResults([]);
        setHasSearched(true);
        setSearchError(
          err instanceof Error ? err.message : "Gagal mencari pengguna."
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setSearching(false);
        }
      }
    },
    [searchUsers]
  );

  useEffect(() => {
    const clean = query.trim().replace(/^@/, "");
    if (!clean) {
      requestSeqRef.current += 1;
      setResults([]);
      setSearching(false);
      setHasSearched(false);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(() => {
      void runSearch(clean);
    }, 250);

    return () => {
      clearTimeout(timer);
    };
  }, [query, runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    void runSearch(query);
  };

  const handleSendRequest = async (target: User) => {
    if (busyUserId) {
      return;
    }
    setBusyUserId(target.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await sendFriendRequest(target.username);
      setActionSuccess(
        `Permintaan pertemanan berhasil dikirim ke @${target.username}.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim permintaan pertemanan."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCancelRequest = async (target: User, requestId: string) => {
    if (busyUserId) {
      return;
    }
    setBusyUserId(target.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await cancelFriendRequest(requestId);
      setActionSuccess(
        `Permintaan pertemanan ke @${target.username} dibatalkan.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Gagal membatalkan permintaan pertemanan."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRespondRequest = async (
    target: User,
    requestId: string,
    accept: boolean
  ) => {
    if (busyUserId) {
      return;
    }
    setBusyUserId(target.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await respondFriendRequest(requestId, accept);
      setActionSuccess(
        accept
          ? `@${target.username} sekarang menjadi temanmu.`
          : `Permintaan dari @${target.username} ditolak.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Gagal memproses permintaan pertemanan."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleOpenDm = async (target: User) => {
    if (busyUserId) {
      return;
    }
    setBusyUserId(target.id);
    setActionError(null);
    try {
      const conv = await openDm(target.id);
      router.push(`/app/chat/${conv.id}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal membuka chat pribadi."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const cleanQuery = query.trim().replace(/^@/, "");
  const isSearchingSelfOnly =
    Boolean(user) &&
    cleanQuery.toLowerCase() === user?.username.toLowerCase() &&
    results.length === 0;

  return (
    <div className="space-y-4">
      <div className="rounded-ui border border-white/10 bg-sidebar p-4">
        <h2 className="text-base font-semibold text-ink-primary">
          Tambah Teman
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Cari username pengguna Ngobrol untuk melihat profilnya lalu pilih yang
          ingin ditambahkan. Untuk mencoba di mode demo, ketik{" "}
          <span className="font-mono font-semibold text-ink-primary">
            wahyu_b
          </span>
          .
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActionError(null);
                setActionSuccess(null);
              }}
              placeholder="Cari username (contoh: wahyu_b)"
              aria-label="Cari username teman"
              className="min-h-[44px] w-full rounded-ui border border-white/10 bg-canvas py-2 pl-9 pr-10 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActionError(null);
                  setActionSuccess(null);
                }}
                aria-label="Hapus pencarian username"
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching || !cleanQuery}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-ui bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>{searching ? "Mencari..." : "Cari"}</span>
          </button>
        </form>

        {actionError && (
          <p
            role="alert"
            className="mt-3 rounded-ui border border-status-dnd/40 bg-status-dnd/15 px-3 py-2 text-xs text-ink-primary"
          >
            {actionError}
          </p>
        )}
        {actionSuccess && (
          <p
            role="status"
            className="mt-3 rounded-ui border border-status-online/40 bg-status-online/15 px-3 py-2 text-xs text-ink-primary"
          >
            {actionSuccess}
          </p>
        )}
      </div>

      {!cleanQuery ? (
        <div className="rounded-ui border border-white/10 bg-sidebar p-8 text-center">
          <p className="text-sm font-medium text-ink-primary">
            Ketik username untuk menampilkan profil pengguna
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Daftar profil yang cocok akan tampil di sini supaya kamu bisa
            memilih siapa yang ingin ditambahkan sebagai teman.
          </p>
        </div>
      ) : searching && results.length === 0 ? (
        <div className="space-y-2" aria-label="Memuat hasil pencarian">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 rounded-ui border border-white/5 bg-sidebar p-3"
            >
              <div className="h-10 w-10 animate-pulse rounded-full bg-surface" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/3 animate-pulse rounded bg-surface" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface" />
              </div>
            </div>
          ))}
        </div>
      ) : searchError ? (
        <div
          role="alert"
          className="rounded-ui border border-status-dnd/40 bg-status-dnd/10 p-6 text-center"
        >
          <p className="text-sm text-ink-primary">{searchError}</p>
        </div>
      ) : hasSearched && results.length === 0 ? (
        <div className="rounded-ui border border-white/10 bg-sidebar p-8 text-center">
          <p className="text-sm font-medium text-ink-primary">
            {isSearchingSelfOnly
              ? "Kamu tidak bisa menambahkan dirimu sendiri."
              : `Pengguna dengan username "@${cleanQuery}" tidak ditemukan.`}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Periksa kembali ejaan username atau coba kata kunci lain.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="px-1 text-xs font-medium text-ink-secondary">
            Hasil pencarian ({results.length})
          </p>
          {results.map((target) => {
            const isFriend = friends.some((f) => f.id === target.id);
            const pendingReq = friendRequests.find(
              (r) => r.user.id === target.id
            );
            const isBusy = busyUserId === target.id;

            return (
              <div
                key={target.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-ui border border-white/5 bg-sidebar p-3 hover:bg-surface/60"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar
                    name={target.displayName}
                    src={target.avatarUrl}
                    status={target.status}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="truncate text-sm font-semibold text-ink-primary">
                        {target.displayName}
                      </p>
                      <span className="truncate font-mono text-xs text-ink-secondary">
                        @{target.username}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <StatusIndicator status={target.status} showLabel />
                      {target.statusText && (
                        <span className="truncate text-xs text-ink-secondary">
                          · {target.statusText}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isFriend ? (
                    <>
                      <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-ui bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary">
                        <UserCheck className="h-3.5 w-3.5 text-status-online" />
                        <span>Berteman</span>
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleOpenDm(target)}
                        aria-label={`Kirim pesan ke ${target.displayName}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 py-2 text-xs font-semibold text-ink-primary hover:bg-accent hover:text-white disabled:opacity-50 md:min-h-[36px]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Chat</span>
                      </button>
                    </>
                  ) : pendingReq?.direction === "outgoing" ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleCancelRequest(target, pendingReq.id)
                      }
                      aria-label={`Batalkan permintaan ke ${target.displayName}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-surface px-3 py-2 text-xs font-semibold text-ink-primary hover:bg-status-dnd hover:text-white disabled:opacity-50 md:min-h-[36px]"
                    >
                      <X className="h-4 w-4" />
                      <span>{isBusy ? "Memproses..." : "Diminta · Batalkan"}</span>
                    </button>
                  ) : pendingReq?.direction === "incoming" ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleRespondRequest(target, pendingReq.id, true)
                        }
                        aria-label={`Terima permintaan dari ${target.displayName}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-status-online px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 md:min-h-[36px]"
                      >
                        <Check className="h-4 w-4" />
                        <span>Terima</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleRespondRequest(
                            target,
                            pendingReq.id,
                            false
                          )
                        }
                        aria-label={`Tolak permintaan dari ${target.displayName}`}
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
                      onClick={() => void handleSendRequest(target)}
                      aria-label={`Tambah ${target.displayName} sebagai teman`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-ui bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 md:min-h-[36px]"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>{isBusy ? "Mengirim..." : "Tambah"}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
