# Ngobrol-in (Frontend)

Antarmuka aplikasi chat **Ngobrol** berbasis Next.js App Router, TypeScript strict, dan Tailwind CSS.

> **Catatan Penting:** Seluruh data pada proyek ini masih menggunakan **data dummy di memori (mock)** tanpa backend, database, atau autentikasi asli. Saat halaman di-refresh, sesi mock akan ter-reset dan pengguna akan diarahkan kembali ke halaman login.

## Fitur yang Tersedia

- **Autentikasi Demo:** Form login, daftar akun baru di memori, pengisian cepat akun demo, dan tombol logout. Jangan masukkan password asli.
- **Profil & Status:** Ubah nama tampilan, teks status, unggah avatar (JPG, PNG, WebP, GIF maks 5 MB), serta ganti status (`Online`, `Idle`, `Jangan Ganggu`, `Tak Terlihat`).
- **Teman:** Tab `Online`, `Semua`, dan `Pending`, pencarian teman, tambah teman lewat username, terima/tolak/batalkan permintaan, serta hapus teman dengan konfirmasi.
- **DM & Grup:** Buka DM dengan teman (setelah unfriend riwayat tetap terbaca, namun composer dan reaction dinonaktifkan). Buat grup baru, ganti nama grup (khusus owner), tambah anggota hingga maksimal 20 orang, keluarkan anggota (khusus owner), dan keluar grup.
- **Percakapan:** Pesan teks (maks 2.000 karakter), unggah gambar dengan preview dan caption opsional, 12 stiker SVG buatan sendiri, reply, edit pesan sendiri, hapus pesan sendiri, 6 emoji reaction tetap, indikator mengetik, badge pesan belum dibaca, dan pagination pesan lama.
- **Simulasi Gagal & Retry:** Kirim pesan teks `/gagal` untuk memicu kegagalan pada percobaan pertama lalu berhasil saat tombol **Coba lagi** ditekan.

## Akun Demo

- **Email:** `demo@ngobrol.app`
- **Password:** `demo1234` (password apa pun yang tidak kosong diterima di mode demo)

## Integrasi Backend

Seluruh komponen UI hanya mengakses data melalui interface `ChatService` pada `src/services/contract.ts` yang diekspor dari `src/services/index.ts`. Untuk menghubungkan ke backend asli, buat implementasi baru dari `ChatService` lalu ganti ekspor di `src/services/index.ts`.

## Menjalankan Proyek

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run build