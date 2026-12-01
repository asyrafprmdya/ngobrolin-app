import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ChatProvider } from "@/context/ChatContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ngobrol — Aplikasi Chat",
  description: "Antarmuka aplikasi chat Ngobrol berbasis data demo lokal.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="font-sans bg-canvas text-ink-primary antialiased">
        <ChatProvider>{children}</ChatProvider>
      </body>
    </html>
  );
}