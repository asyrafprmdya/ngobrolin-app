"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useChat } from "@/context/ChatContext";

export function LogoutButton() {
  const router = useRouter();
  const { logout } = useChat();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) {
      return;
    }
    setLoading(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-ui border border-white/10 bg-sidebar p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Sesi Akun</h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Keluar dari akun demo saat ini dan kembali ke halaman login.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleLogout()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-ui bg-status-dnd px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          <span>{loading ? "Keluar..." : "Keluar"}</span>
        </button>
      </div>
    </section>
  );
}