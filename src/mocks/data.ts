import type { Conversation, FriendRequest, Message, User } from "@/services/contract";

export type MockAccount = {
  email: string;
  userId: string;
};

export type MockSeed = {
  accounts: MockAccount[];
  users: User[];
  friendIdsByUser: Record<string, string[]>;
  friendRequests: FriendRequest[];
  conversations: Conversation[];
  messagesByConversation: Record<string, Message[]>;
};

const BASE_TIME = new Date("2026-11-28T09:00:00.000Z").getTime();

function isoOffset(minutesOffset: number): string {
  return new Date(BASE_TIME + minutesOffset * 60_000).toISOString();
}

export function createInitialSeed(): MockSeed {
  const users: User[] = [
    {
      id: "u-demo",
      username: "rafi_demo",
      displayName: "Rafi Pratama",
      avatarUrl: null,
      statusText: "Lagi ngerjain UI Ngobrol",
      status: "online",
    },
    {
      id: "u-nadia",
      username: "nadia_k",
      displayName: "Nadia Kusuma Wardhani",
      avatarUrl: null,
      statusText: "Desain sistem & ngopi",
      status: "online",
    },
    {
      id: "u-bima",
      username: "bima_dev",
      displayName: "Bima Sakti",
      avatarUrl: null,
      statusText: "Ngoding backend API",
      status: "idle",
    },
    {
      id: "u-citra",
      username: "citra_r",
      displayName: "Citra Rahmawati",
      avatarUrl: null,
      statusText: "Jangan ganggu, lagi UAS",
      status: "dnd",
    },
    {
      id: "u-dimas",
      username: "dimas_a",
      displayName: "Dimas Anggara",
      avatarUrl: null,
      statusText: "Lagi mode senyap",
      status: "invisible",
    },
    {
      id: "u-farah",
      username: "farah_m",
      displayName: "Farah Maulida",
      avatarUrl: null,
      statusText: "Siap diskusi kelompok",
      status: "online",
    },
    {
      id: "u-gilang",
      username: "gilang_p",
      displayName: "Gilang Permana",
      avatarUrl: null,
      statusText: "Baru saja offline",
      status: "offline",
    },
    {
      id: "u-hana",
      username: "hana_s",
      displayName: "Hana Salsabila",
      avatarUrl: null,
      statusText: "Review tugas kuliah",
      status: "online",
    },
    {
      id: "u-ilham",
      username: "ilham_n",
      displayName: "Ilham Nugroho",
      avatarUrl: null,
      statusText: "Aktif di lab",
      status: "online",
    },
    {
      id: "u-jihan",
      username: "jihan_a",
      displayName: "Jihan Aulia",
      avatarUrl: null,
      statusText: "Mengerjakan slide presentasi",
      status: "idle",
    },
    {
      id: "u-kevin",
      username: "kevin_t",
      displayName: "Kevin Tanuwijaya",
      avatarUrl: null,
      statusText: "Testing endpoint",
      status: "online",
    },
    {
      id: "u-laras",
      username: "laras_w",
      displayName: "Laras Wulandari",
      avatarUrl: null,
      statusText: "Revisi wireframe",
      status: "online",
    },
    {
      id: "u-malik",
      username: "malik_f",
      displayName: "Malik Fajar",
      avatarUrl: null,
      statusText: "Sedang di jalan",
      status: "idle",
    },
    {
      id: "u-nisa",
      username: "nisa_h",
      displayName: "Nisa Hidayati",
      avatarUrl: null,
      statusText: "Fokus riset",
      status: "dnd",
    },
    {
      id: "u-omar",
      username: "omar_z",
      displayName: "Omar Zaki",
      avatarUrl: null,
      statusText: "Online terus",
      status: "online",
    },
    {
      id: "u-putri",
      username: "putri_d",
      displayName: "Putri Damayanti",
      avatarUrl: null,
      statusText: "Lagi baca dokumentasi",
      status: "online",
    },
    {
      id: "u-qori",
      username: "qori_s",
      displayName: "Qori Setiawan",
      avatarUrl: null,
      statusText: "Istirahat sebentar",
      status: "offline",
    },
    {
      id: "u-reza",
      username: "reza_p",
      displayName: "Reza Pahlevi",
      avatarUrl: null,
      statusText: "Siap bantu testing",
      status: "online",
    },
    {
      id: "u-sinta",
      username: "sinta_m",
      displayName: "Sinta Maharani",
      avatarUrl: null,
      statusText: "Menulis laporan",
      status: "idle",
    },
    {
      id: "u-tari",
      username: "tari_k",
      displayName: "Tari Kartika",
      avatarUrl: null,
      statusText: "Beres-beres repo",
      status: "online",
    },
    {
      id: "u-umar",
      username: "umar_r",
      displayName: "Umar Ramadhan",
      avatarUrl: null,
      statusText: "Siap masuk grup",
      status: "online",
    },
    {
      id: "u-vina",
      username: "vina_l",
      displayName: "Vina Lestari",
      avatarUrl: null,
      statusText: "Calon teman baru",
      status: "online",
    },
    {
      id: "u-wahyu",
      username: "wahyu_b",
      displayName: "Wahyu Budiman",
      avatarUrl: null,
      statusText: "Belum berteman",
      status: "idle",
    },
  ];

  const byId = new Map(users.map((u) => [u.id, u]));
  const pick = (ids: string[]): User[] =>
    ids.map((id) => byId.get(id)).filter((u): u is User => Boolean(u));

  const friendIdsForDemo = [
    "u-nadia",
    "u-bima",
    "u-citra",
    "u-dimas",
    "u-farah",
    "u-hana",
    "u-ilham",
    "u-jihan",
    "u-kevin",
    "u-laras",
    "u-malik",
    "u-nisa",
    "u-omar",
    "u-putri",
    "u-qori",
    "u-reza",
    "u-sinta",
    "u-tari",
    "u-umar",
  ];

  const friendRequests: FriendRequest[] = [
    {
      id: "fr-in-1",
      user: byId.get("u-gilang")!,
      direction: "incoming",
    },
    {
      id: "fr-out-1",
      user: byId.get("u-vina")!,
      direction: "outgoing",
    },
  ];

  const conversations: Conversation[] = [
    {
      id: "conv-dm-nadia",
      type: "dm",
      name: "Nadia Kusuma Wardhani",
      ownerId: null,
      members: pick(["u-demo", "u-nadia"]),
      unreadCount: 2,
      canSend: true,
    },
    {
      id: "conv-dm-bima",
      type: "dm",
      name: "Bima Sakti",
      ownerId: null,
      members: pick(["u-demo", "u-bima"]),
      unreadCount: 0,
      canSend: true,
    },
    {
      id: "conv-grp-proyek",
      type: "group",
      name: "Tim Tugas Frontend Ngobrol",
      ownerId: "u-demo",
      members: pick(["u-demo", "u-nadia", "u-bima", "u-citra", "u-dimas"]),
      unreadCount: 1,
      canSend: true,
    },
    {
      id: "conv-grp-komunitas",
      type: "group",
      name: "Diskusi Kelas Sistem Cerdas",
      ownerId: "u-farah",
      members: pick(["u-farah", "u-demo", "u-hana", "u-ilham"]),
      unreadCount: 0,
      canSend: true,
    },
  ];

  const nadiaScript: Array<{ sender: "u-demo" | "u-nadia"; text: string }> = [
    { sender: "u-nadia", text: "Halo Rafi! Jadi mulai bikin frontend Ngobrol hari ini?" },
    { sender: "u-demo", text: "Halo Nadia, jadi dong. Aku lagi rapikan layout 4 kolom dulu." },
    { sender: "u-nadia", text: "Mantap. Jangan lupa warna sidebar #111214 dan background utama #1A1A1E ya." },
    { sender: "u-demo", text: "Siap, sudah kuatur di konfigurasi Tailwind." },
    { sender: "u-nadia", text: "Untuk font pakai Inter biar bersih dan enak dibaca." },
    { sender: "u-demo", text: "Betul, aku muat Inter dari next/font/google." },
    { sender: "u-nadia", text: "Bagaimana dengan layar HP 360px?" },
    { sender: "u-demo", text: "Di bawah 768px daftar obrolan dan chat tampil bergantian, ada tombol kembali minimal 44px." },
    { sender: "u-nadia", text: "Panel kanan profil atau anggota grup jadi drawer kan di tablet dan HP?" },
    { sender: "u-demo", text: "Iya, dari 1199px ke bawah otomatis pindah ke drawer." },
    { sender: "u-nadia", text: "Oke banget. Stikernya sudah disiapkan 12 buah?" },
    { sender: "u-demo", text: "Sudah, 12 stiker SVG buatan sendiri di folder public/stickers." },
    { sender: "u-nadia", text: "Ingat ya, larangan SVG cuma buat unggahan gambar dari pengguna." },
    { sender: "u-demo", text: "Sip, validasi upload cuma terima JPG, PNG, WebP, GIF maksimal 5 MB." },
    { sender: "u-nadia", text: "Coba tes juga teks tanpa spasi panjang seperti ini: https://contoh-tautan-sangat-panjang-sekali-untuk-menguji-wrapping-di-layar-kecil-360px.ngobrol.app/path/superpanjangtanpaspasi" },
    { sender: "u-demo", text: "Aman, pakai overflow-wrap anywhere biar tidak merusak lebar gelembung pesan." },
    { sender: "u-nadia", text: "Kalau ada yang kirim teks mirip tag HTML seperti <script>alert(1)</script> bagaimana?" },
    { sender: "u-demo", text: "Dirender sebagai teks biasa oleh React, tidak pernah memakai dangerouslySetInnerHTML." },
    { sender: "u-nadia", text: "Bagus. Untuk pesan gagal nanti bisa dicoba dengan mengetik /gagal kan?" },
    { sender: "u-demo", text: "Betul, percobaan pertama akan gagal lalu saat klik Coba lagi langsung terkirim dengan clientId yang sama." },
    { sender: "u-nadia", text: "Jangan lupa cek agar saat memuat pesan lama posisi scroll tidak loncat." },
    { sender: "u-demo", text: "Sudah kutangani dengan menyimpan tinggi scroll sebelum prepend pesan lama." },
    { sender: "u-nadia", text: "Kalau user sedang membaca pesan lama di atas lalu ada pesan baru masuk?" },
    { sender: "u-demo", text: "Tidak auto-scroll paksa, tapi muncul tombol Pesan baru di bawah." },
    { sender: "u-nadia", text: "Keren. Fitur unfriend juga sudah dipastikan menonaktifkan composer dan reaction?" },
    { sender: "u-demo", text: "Iya, riwayat pesan tetap terbaca tapi canSend jadi false." },
    { sender: "u-nadia", text: "Untuk grup, maksimal 20 orang dan hanya owner yang bisa ganti nama atau keluarkan anggota." },
    { sender: "u-demo", text: "Sudah sesuai kontrak. Kita juga sudah siapkan 2 grup buat tes owner dan non-owner." },
    { sender: "u-nadia", text: "Nanti aku bantu tes pagination di chat ini karena pesannya sudah lebih dari 30." },
    { sender: "u-demo", text: "Boleh banget, scroll saja ke atas sampai tombol muat pesan lama jalan." },
    { sender: "u-nadia", text: "Status pengguna juga harus pakai ikon bentuk dan label teks ya, bukan warna saja." },
    { sender: "u-demo", text: "Siap, ada ikon lingkaran penuh, bulan sabit, tanda minus, dan lingkaran kosong." },
    { sender: "u-nadia", text: "Status invisible milik orang lain juga harus tampil offline di layar kita." },
    { sender: "u-demo", text: "Di mock service sudah disaring jadi offline untuk selain diri sendiri." },
    { sender: "u-nadia", text: "Sip! Draft per chat tidak boleh bocor ke chat lain saat pindah percakapan." },
    { sender: "u-demo", text: "Draft teks, gambar, dan reply kusimpan terpisah berdasarkan conversationId." },
    { sender: "u-nadia", text: "Oke, habis ini kita cek bareng semua item di checklist tes ya." },
    { sender: "u-demo", text: "Gas! Kabari saja kalau sudah siap mulai review." },
    { sender: "u-nadia", text: "Aku sudah siap nih. Coba balas pesan ini atau kirim stiker dulu!" },
  ];

  const nadiaMessages: Message[] = nadiaScript.map((entry, idx) => ({
    id: `m-nadia-${idx + 1}`,
    clientId: `cid-nadia-${idx + 1}`,
    conversationId: "conv-dm-nadia",
    senderId: entry.sender,
    kind: "text",
    text: entry.text,
    imageUrl: null,
    stickerId: null,
    replyTo:
      idx === 38
        ? {
            id: "m-nadia-38",
            senderName: "Rafi Pratama",
            preview: "Gas! Kabari saja kalau sudah siap mulai review.",
            deleted: false,
          }
        : null,
    reactions:
      idx === 38
        ? [{ emoji: "👍", userIds: ["u-nadia"] }]
        : idx === 1
          ? [{ emoji: "🔥", userIds: ["u-nadia", "u-demo"] }]
          : [],
    createdAt: isoOffset(idx * 4),
    editedAt: idx === 3 ? isoOffset(idx * 4 + 1) : null,
    deletedAt: null,
  }));

  nadiaMessages.push({
    id: "m-nadia-40",
    clientId: "cid-nadia-40",
    conversationId: "conv-dm-nadia",
    senderId: "u-nadia",
    kind: "sticker",
    text: null,
    imageUrl: null,
    stickerId: "s05-semangat",
    replyTo: null,
    reactions: [],
    createdAt: isoOffset(40 * 4),
    editedAt: null,
    deletedAt: null,
  });

  const bimaMessages: Message[] = [];

  const proyekMessages: Message[] = [
    {
      id: "m-proyek-1",
      clientId: "cid-proyek-1",
      conversationId: "conv-grp-proyek",
      senderId: "u-demo",
      kind: "text",
      text: "Selamat datang di grup Tim Tugas Frontend Ngobrol! Aku owner grup ini, jadi bisa ganti nama dan atur anggota.",
      imageUrl: null,
      stickerId: null,
      replyTo: null,
      reactions: [{ emoji: "👍", userIds: ["u-nadia", "u-bima"] }],
      createdAt: isoOffset(10),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: "m-proyek-2",
      clientId: "cid-proyek-2",
      conversationId: "conv-grp-proyek",
      senderId: "u-bima",
      kind: "text",
      text: "Kontrak ChatService sudah kusinkronkan untuk rencana backend nanti.",
      imageUrl: null,
      stickerId: null,
      replyTo: null,
      reactions: [],
      createdAt: isoOffset(15),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: "m-proyek-3",
      clientId: "cid-proyek-3",
      conversationId: "conv-grp-proyek",
      senderId: "u-citra",
      kind: "text",
      text: null,
      imageUrl: null,
      stickerId: null,
      replyTo: null,
      reactions: [],
      createdAt: isoOffset(20),
      editedAt: null,
      deletedAt: isoOffset(22),
    },
    {
      id: "m-proyek-4",
      clientId: "cid-proyek-4",
      conversationId: "conv-grp-proyek",
      senderId: "u-nadia",
      kind: "text",
      text: "Siap, pesan yang tadi dihapus juga sudah tampil rapi di balasan ini.",
      imageUrl: null,
      stickerId: null,
      replyTo: {
        id: "m-proyek-3",
        senderName: "Citra Rahmawati",
        preview: "Pesan dihapus",
        deleted: true,
      },
      reactions: [{ emoji: "❤️", userIds: ["u-demo"] }],
      createdAt: isoOffset(25),
      editedAt: null,
      deletedAt: null,
    },
  ];

  const komunitasMessages: Message[] = [
    {
      id: "m-kom-1",
      clientId: "cid-kom-1",
      conversationId: "conv-grp-komunitas",
      senderId: "u-farah",
      kind: "text",
      text: "Halo semuanya! Di grup ini Farah yang jadi owner, jadi anggota lain tidak melihat tombol ganti nama atau keluarkan anggota.",
      imageUrl: null,
      stickerId: null,
      replyTo: null,
      reactions: [{ emoji: "👍", userIds: ["u-hana"] }],
      createdAt: isoOffset(30),
      editedAt: null,
      deletedAt: null,
    },
  ];

  return {
    accounts: [
      { email: "demo@ngobrol.app", userId: "u-demo" },
      { email: "nadia@ngobrol.app", userId: "u-nadia" },
      { email: "bima@ngobrol.app", userId: "u-bima" },
    ],
    users,
    friendIdsByUser: {
      "u-demo": friendIdsForDemo,
    },
    friendRequests,
    conversations,
    messagesByConversation: {
      "conv-dm-nadia": nadiaMessages,
      "conv-dm-bima": bimaMessages,
      "conv-grp-proyek": proyekMessages,
      "conv-grp-komunitas": komunitasMessages,
    },
  };
}