"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info, MessageCircle } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { DEMO_ACCOUNT } from "@/lib/constants";

type AuthFormProps = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { user, authLoading, login, register } = useChat();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/app/friends");
    }
  }, [authLoading, user, router]);

  const fillDemoAccount = () => {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }

    if (mode === "register") {
      const cleanUsername = username.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
        setError(
          "Username harus 3–20 karakter huruf kecil, angka, atau garis bawah."
        );
        return;
      }
      if (password.trim().length < 6) {
        setError("Kata sandi demo minimal 6 karakter.");
        return;
      }
    } else if (password.trim().length === 0) {
      setError("Kata sandi demo tidak boleh kosong.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (mode === "login") {
        await login(cleanEmail, password);
      } else {
        await register(cleanEmail, username.trim(), password);
      }
      router.replace("/app/friends");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan autentikasi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-sidebar px-4 py-8">
      <div className="w-full max-w-md rounded-ui border border-white/10 bg-canvas p-6 shadow-xl">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-ui bg-accent text-white">
            <MessageCircle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-ink-primary">
            {mode === "login" ? "Masuk ke Ngobrol" : "Buat Akun Ngobrol"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === "login"
              ? "Lanjutkan percakapan dengan teman dan grup."
              : "Daftar akun demo lokal untuk mencoba semua fitur."}
          </p>
        </div>

        <div className="mb-5 rounded-ui border border-accent/40 bg-accent/10 p-3 text-xs text-ink-primary">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <div className="space-y-1">
              <p className="font-semibold">
                Mode Demo (Data Dummy di Memori)
              </p>
              <p className="text-ink-secondary">
                Jangan masukkan kata sandi asli. Sesi mock akan ter-reset saat
                halaman dimuat ulang.
              </p>
              {mode === "login" && (
                <div className="pt-1">
                  <p className="text-ink-primary">
                    Akun demo:{" "}
                    <span className="font-mono font-semibold">
                      {DEMO_ACCOUNT.email}
                    </span>{" "}
                    /{" "}
                    <span className="font-mono font-semibold">
                      {DEMO_ACCOUNT.password}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={fillDemoAccount}
                    className="mt-2 min-h-[44px] rounded-ui bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-accent hover:text-white md:min-h-[32px]"
                  >
                    Isi Otomatis Akun Demo
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo@ngobrol.app"
              className="min-h-[44px] w-full rounded-ui border border-white/10 bg-sidebar px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <div>
              <label
                htmlFor="auth-username"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: andi_saputra"
                className="min-h-[44px] w-full rounded-ui border border-white/10 bg-sidebar px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
            >
              Kata Sandi Demo
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi demo"
              className="min-h-[44px] w-full rounded-ui border border-white/10 bg-sidebar px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent focus:outline-none"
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

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-ui bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? "Memproses..."
              : mode === "login"
                ? "Masuk"
                : "Daftar"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-secondary">
          {mode === "login" ? (
            <>
              Belum punya akun?{" "}
              <Link
                href="/register"
                className="font-semibold text-accent hover:underline"
              >
                Daftar sekarang
              </Link>
            </>
          ) : (
            <>
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-semibold text-accent hover:underline"
              >
                Masuk di sini
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}