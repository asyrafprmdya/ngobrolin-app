"use client";

import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { LogoutButton } from "./LogoutButton";
import { ProfileForm } from "./ProfileForm";
import { StatusPicker } from "./StatusPicker";

export function SettingsView() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas">
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-3">
        <Link
          href="/app"
          aria-label="Kembali ke daftar percakapan"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Settings className="h-5 w-5 text-ink-secondary" />
        <h1 className="text-base font-bold text-ink-primary">Pengaturan</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-2xl space-y-4">
          <ProfileForm />
          <StatusPicker />
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}