# Ngobrol-in

Aplikasi chat **Ngobrol** berbasis Next.js App Router, TypeScript strict, dan Tailwind CSS, dengan backend Express + WebSocket yang menyimpan data di memori.

## Prasyarat

- Node.js 18+ (diuji pada Node 24)
- npm
- opsional: `cloudflared` untuk uji dari device lain

## Menjalankan (lokal)

Terminal 1 — backend:

```bash
cd server
npm install
npm start
```

Harus muncul `Ngobrol API & WS aktif di http://0.0.0.0:4000`. Cek dengan `curl.exe http://localhost:4000/health`.

Terminal 2 — frontend (dari root proyek):

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Akun Demo

- **Email:** `demo@ngobrol.app`
- **Password:** `demo1234` (password apa pun yang tidak kosong juga diterima)
- Akun lain: `nadia@ngobrol.app`, `bima@ngobrol.app`, `wahyu@ngobrol.app` (password bebas tidak kosong)

Data disimpan di memori. Setiap backend di-restart, akun/pesan kembali ke data awal.

## Uji dari Device Lain (Cloudflare Tunnel)

1. Jalankan backend dan frontend seperti di atas.
2. Tunnel frontend: `cloudflared tunnel --url http://localhost:3000` → catat URL-nya.
3. Tunnel backend: `cloudflared tunnel --url http://localhost:4000` → catat URL-nya.
4. Salin `.env.local.example` menjadi `.env.local` (jika belum ada), lalu isi URL tunnel backend. Ambil URL tunnel backend, ganti `https://` menjadi `wss://`, tambahkan `/ws`:

   ```env
   NEXT_PUBLIC_API_URL=/api
   NEXT_PUBLIC_WS_URL=wss://<tunnel-backend>.trycloudflare.com/ws
   ```

5. Restart `npm run dev` (variabel `NEXT_PUBLIC_*` hanya dibaca saat dev server start).
6. Buka URL tunnel frontend di laptop dan HP, login dengan akun berbeda, lalu uji kirim pesan dan indikator mengetik.

Catatan: `NEXT_PUBLIC_WS_URL` wajib diisi saat memakai tunnel frontend. Jika kosong, aplikasi hanya bisa real-time saat diakses dari `localhost`.

## Variabel Lingkungan

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `/api` | Diteruskan ke backend lewat `rewrites()` di `next.config.ts` |
| `NEXT_PUBLIC_WS_URL` | otomatis | `ws://localhost:4000/ws` untuk lokal; isi `wss://.../ws` untuk tunnel |

## Fitur

- Autentikasi demo (cookie sesi di backend)
- Profil, teks status, avatar, dan status online/idle/dnd/invisible
- Teman: tambah lewat username, terima/tolak/batalkan, hapus
- DM & grup (maksimal 20 anggota), rename/kelola anggota
- Pesan teks, gambar, stiker, reply, edit, hapus, reaction, unread badge, pagination
- Real-time via WebSocket: pesan, perubahan percakapan/teman, dan indikator mengetik
- Simulasi gagal kirim dengan `/gagal` lalu tombol **Coba lagi**

## Skrip

```bash
npm run dev        # frontend dev server
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```
