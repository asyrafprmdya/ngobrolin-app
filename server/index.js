const express = require("express");
const cors = require("cors");
const multer = require("multer");
const http = require("http");
const path = require("path");
const fs = require("fs");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 4000;
const UPLOAD_DIR = path.join(__dirname, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".png";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// --- State Bersama Antar-Device ---
let seq = 1000;
const nextId = (prefix) => `${prefix}-${Date.now()}-${++seq}`;

const state = {
  users: [
    {
      id: "u-demo",
      username: "demo_user",
      displayName: "Demo User",
      avatarUrl: null,
      statusText: "Siap ngobrol",
      status: "online",
    },
    {
      id: "u-nadia",
      username: "nadia_k",
      displayName: "Nadia Kusuma",
      avatarUrl: null,
      statusText: "Lagi nugas",
      status: "online",
    },
    {
      id: "u-bima",
      username: "bima_s",
      displayName: "Bima Saputra",
      avatarUrl: null,
      statusText: "Main game dulu",
      status: "idle",
    },
    {
      id: "u-wahyu",
      username: "wahyu_b",
      displayName: "Wahyu Budi",
      avatarUrl: null,
      statusText: "Fokus",
      status: "dnd",
    },
  ],
  accounts: [
    { email: "demo@ngobrol.app", userId: "u-demo" },
    { email: "nadia@ngobrol.app", userId: "u-nadia" },
    { email: "bima@ngobrol.app", userId: "u-bima" },
    { email: "wahyu@ngobrol.app", userId: "u-wahyu" },
  ],
  friendIdsByUser: {
    "u-demo": ["u-nadia", "u-bima"],
    "u-nadia": ["u-demo", "u-bima"],
    "u-bima": ["u-demo", "u-nadia"],
    "u-wahyu": [],
  },
  friendRequests: [],
  conversations: [
    {
      id: "conv-dm-demo-nadia",
      type: "dm",
      name: "Nadia Kusuma",
      ownerId: null,
      memberIds: ["u-demo", "u-nadia"],
      unreadByUser: { "u-demo": 0, "u-nadia": 0 },
      canSend: true,
    },
  ],
  messagesByConversation: {
    "conv-dm-demo-nadia": [
      {
        id: "m-initial-1",
        clientId: "cid-initial-1",
        conversationId: "conv-dm-demo-nadia",
        senderId: "u-nadia",
        kind: "text",
        text: "Halo! Coba kirim pesan dari device lain.",
        imageUrl: null,
        stickerId: null,
        replyTo: null,
        reactions: [],
        createdAt: new Date().toISOString(),
        editedAt: null,
        deletedAt: null,
      },
    ],
  },
  sessions: new Map(), // token -> userId
};

const retriedGagal = new Set();
const wsClients = new Set(); // { ws, userId }

function broadcast(event) {
  const payload = JSON.stringify(event);
  for (const client of wsClients) {
    if (client.ws.readyState === 1) {
      client.ws.send(payload);
    }
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  return Object.fromEntries(
    raw
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf("=");
        return [part.slice(0, idx), decodeURIComponent(part.slice(idx + 1))];
      })
  );
}

function getAuthUser(req) {
  const cookies = parseCookies(req);
  const authHeader = req.headers.authorization || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const token = cookies.ngobrol_session || bearer;
  if (!token) return null;
  const userId = state.sessions.get(token);
  if (!userId) return null;
  return state.users.find((u) => u.id === userId) || null;
}

function requireAuth(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: "Sesi belum login." });
  req.user = user;
  next();
}

function sanitizeUser(user, viewerId) {
  if (!user) return null;
  const status =
    user.id !== viewerId && user.status === "invisible" ? "offline" : user.status;
  return { ...user, status };
}

function formatConversation(conv, viewerId) {
  const members = conv.memberIds
    .map((id) => state.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => sanitizeUser(u, viewerId));

  let name = conv.name;
  if (conv.type === "dm") {
    const other = members.find((m) => m.id !== viewerId);
    if (other) name = other.displayName;
  }

  return {
    id: conv.id,
    type: conv.type,
    name,
    ownerId: conv.ownerId,
    members,
    unreadCount: conv.unreadByUser[viewerId] || 0,
    canSend: conv.canSend,
  };
}

function findMessage(messageId) {
  for (const conv of state.conversations) {
    const list = state.messagesByConversation[conv.id] || [];
    const message = list.find((m) => m.id === messageId);
    if (message) return { conv, list, message };
  }
  return null;
}

// --- Health check (berguna untuk memastikan tunnel backend tersambung) ---
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "ngobrol-api", port: PORT });
});

// --- Auth ---
app.post("/auth/register", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const username = String(req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email.includes("@")) return res.status(400).json({ error: "Email tidak valid." });
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: "Username 3–20 karakter (huruf kecil/angka/_)." });
  }
  if (password.trim().length < 6) {
    return res.status(400).json({ error: "Kata sandi minimal 6 karakter." });
  }
  if (state.accounts.some((a) => a.email === email)) {
    return res.status(400).json({ error: "Email sudah terdaftar." });
  }
  if (state.users.some((u) => u.username === username)) {
    return res.status(400).json({ error: "Username sudah digunakan." });
  }

  const user = {
    id: nextId("u"),
    username,
    displayName: String(req.body.username || "").trim(),
    avatarUrl: null,
    statusText: "Baru bergabung di Ngobrol",
    status: "online",
  };
  state.users.push(user);
  state.accounts.push({ email, userId: user.id });
  state.friendIdsByUser[user.id] = [];

  const token = nextId("sess");
  state.sessions.set(token, user.id);
  res.cookie("ngobrol_session", token, { httpOnly: true, sameSite: "lax", path: "/" });
  res.json(user);
});

app.post("/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@")) return res.status(400).json({ error: "Email tidak valid." });
  if (!password.trim()) return res.status(400).json({ error: "Password tidak boleh kosong." });

  const acc = state.accounts.find((a) => a.email === email);
  if (!acc) return res.status(401).json({ error: "Akun tidak ditemukan." });
  const user = state.users.find((u) => u.id === acc.userId);
  if (!user) return res.status(404).json({ error: "Data pengguna tidak ditemukan." });

  const token = nextId("sess");
  state.sessions.set(token, user.id);
  res.cookie("ngobrol_session", token, { httpOnly: true, sameSite: "lax", path: "/" });
  res.json(user);
});

app.post("/auth/logout", requireAuth, (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.ngobrol_session) state.sessions.delete(cookies.ngobrol_session);
  res.clearCookie("ngobrol_session", { path: "/" });
  res.status(204).send();
});

app.get("/auth/me", (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: "Belum login" });
  res.json(user);
});

// --- Profil ---
app.patch("/profile", requireAuth, upload.single("avatar"), (req, res) => {
  const displayName = String(req.body.displayName || "").trim();
  const statusText = String(req.body.statusText || "").trim();
  if (displayName.length < 2 || displayName.length > 50) {
    return res.status(400).json({ error: "Nama tampilan harus 2–50 karakter." });
  }
  if (statusText.length > 100) {
    return res.status(400).json({ error: "Teks status maksimal 100 karakter." });
  }

  req.user.displayName = displayName;
  req.user.statusText = statusText;
  if (req.file) {
    req.user.avatarUrl = `/api/uploads/${req.file.filename}`;
  }
  broadcast({ type: "conversations.changed" });
  broadcast({ type: "friends.changed" });
  res.json(req.user);
});

app.patch("/profile/status", requireAuth, (req, res) => {
  const status = req.body.status;
  if (!["online", "idle", "dnd", "invisible"].includes(status)) {
    return res.status(400).json({ error: "Status tidak valid." });
  }
  req.user.status = status;
  broadcast({ type: "conversations.changed" });
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

// --- Teman ---
app.get("/users/search", requireAuth, (req, res) => {
  const rawQuery = String(req.query.q || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  if (!rawQuery) {
    return res.json([]);
  }

  const scoreUser = (user) => {
    const username = user.username.toLowerCase();
    const displayName = user.displayName.toLowerCase();
    if (username === rawQuery) return 0;
    if (username.startsWith(rawQuery)) return 1;
    if (username.includes(rawQuery)) return 2;
    if (displayName.startsWith(rawQuery)) return 3;
    if (displayName.includes(rawQuery)) return 4;
    return -1;
  };

  const results = state.users
    .filter((u) => u.id !== req.user.id)
    .map((u) => ({ user: u, score: scoreUser(u) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => a.score - b.score || a.user.username.localeCompare(b.user.username))
    .slice(0, 20)
    .map((entry) => sanitizeUser(entry.user, req.user.id));

  res.json(results);
});

app.get("/friends", requireAuth, (req, res) => {
  const ids = state.friendIdsByUser[req.user.id] || [];
  const friends = ids
    .map((id) => state.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => sanitizeUser(u, req.user.id));
  res.json(friends);
});

app.get("/friends/requests", requireAuth, (req, res) => {
  const list = state.friendRequests
    .filter((r) => r.fromUserId === req.user.id || r.toUserId === req.user.id)
    .map((r) => {
      const isIncoming = r.toUserId === req.user.id;
      const otherId = isIncoming ? r.fromUserId : r.toUserId;
      const otherUser = state.users.find((u) => u.id === otherId);
      return {
        id: r.id,
        user: sanitizeUser(otherUser, req.user.id),
        direction: isIncoming ? "incoming" : "outgoing",
      };
    });
  res.json(list);
});

app.post("/friends/requests", requireAuth, (req, res) => {
  const targetUsername = String(req.body.username || "").trim().toLowerCase();
  if (!targetUsername) return res.status(400).json({ error: "Masukkan username." });
  if (targetUsername === req.user.username.toLowerCase()) {
    return res.status(400).json({ error: "Tidak bisa menambahkan diri sendiri." });
  }

  const target = state.users.find((u) => u.username.toLowerCase() === targetUsername);
  if (!target) return res.status(404).json({ error: `Pengguna "${targetUsername}" tidak ditemukan.` });

  const myFriends = state.friendIdsByUser[req.user.id] || [];
  if (myFriends.includes(target.id)) {
    return res.status(400).json({ error: "Sudah menjadi teman." });
  }

  const dup = state.friendRequests.find(
    (r) =>
      (r.fromUserId === req.user.id && r.toUserId === target.id) ||
      (r.fromUserId === target.id && r.toUserId === req.user.id)
  );
  if (dup) return res.status(400).json({ error: "Permintaan pertemanan sudah ada." });

  state.friendRequests.unshift({
    id: nextId("fr"),
    fromUserId: req.user.id,
    toUserId: target.id,
  });
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.post("/friends/requests/:id/respond", requireAuth, (req, res) => {
  const idx = state.friendRequests.findIndex(
    (r) => r.id === req.params.id && r.toUserId === req.user.id
  );
  if (idx === -1) return res.status(404).json({ error: "Permintaan tidak ditemukan." });

  const [item] = state.friendRequests.splice(idx, 1);
  if (req.body.accept) {
    state.friendIdsByUser[req.user.id] = state.friendIdsByUser[req.user.id] || [];
    state.friendIdsByUser[item.fromUserId] = state.friendIdsByUser[item.fromUserId] || [];
    if (!state.friendIdsByUser[req.user.id].includes(item.fromUserId)) {
      state.friendIdsByUser[req.user.id].push(item.fromUserId);
    }
    if (!state.friendIdsByUser[item.fromUserId].includes(req.user.id)) {
      state.friendIdsByUser[item.fromUserId].push(req.user.id);
    }

    const dm = state.conversations.find(
      (c) =>
        c.type === "dm" &&
        c.memberIds.includes(req.user.id) &&
        c.memberIds.includes(item.fromUserId)
    );
    if (dm) dm.canSend = true;
    broadcast({ type: "conversations.changed" });
  }

  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.delete("/friends/requests/:id", requireAuth, (req, res) => {
  const idx = state.friendRequests.findIndex(
    (r) => r.id === req.params.id && r.fromUserId === req.user.id
  );
  if (idx === -1) return res.status(404).json({ error: "Permintaan tidak ditemukan." });
  state.friendRequests.splice(idx, 1);
  broadcast({ type: "friends.changed" });
  res.status(204).send();
});

app.delete("/friends/:userId", requireAuth, (req, res) => {
  const targetId = req.params.userId;
  state.friendIdsByUser[req.user.id] = (state.friendIdsByUser[req.user.id] || []).filter(
    (id) => id !== targetId
  );
  state.friendIdsByUser[targetId] = (state.friendIdsByUser[targetId] || []).filter(
    (id) => id !== req.user.id
  );

  const dm = state.conversations.find(
    (c) =>
      c.type === "dm" &&
      c.memberIds.includes(req.user.id) &&
      c.memberIds.includes(targetId)
  );
  if (dm) dm.canSend = false;

  broadcast({ type: "friends.changed" });
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

// --- Percakapan & Grup ---
app.get("/conversations", requireAuth, (req, res) => {
  const list = state.conversations
    .filter((c) => c.memberIds.includes(req.user.id))
    .map((c) => formatConversation(c, req.user.id));
  res.json(list);
});

app.post("/conversations/dm", requireAuth, (req, res) => {
  const userId = String(req.body.userId || "");
  if (userId === req.user.id) return res.status(400).json({ error: "Tidak bisa DM ke diri sendiri." });
  const target = state.users.find((u) => u.id === userId);
  if (!target) return res.status(404).json({ error: "Pengguna tidak ditemukan." });

  let conv = state.conversations.find(
    (c) => c.type === "dm" && c.memberIds.includes(req.user.id) && c.memberIds.includes(userId)
  );
  if (!conv) {
    const isFriend = (state.friendIdsByUser[req.user.id] || []).includes(userId);
    conv = {
      id: nextId("conv-dm"),
      type: "dm",
      name: target.displayName,
      ownerId: null,
      memberIds: [req.user.id, userId],
      unreadByUser: { [req.user.id]: 0, [userId]: 0 },
      canSend: isFriend,
    };
    state.conversations.unshift(conv);
    state.messagesByConversation[conv.id] = [];
    broadcast({ type: "conversations.changed" });
  }
  res.json(formatConversation(conv, req.user.id));
});

app.post("/conversations/groups", requireAuth, (req, res) => {
  const name = String(req.body.name || "").trim();
  const memberIds = Array.isArray(req.body.memberIds) ? req.body.memberIds : [];
  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ error: "Nama grup harus 2–60 karakter." });
  }
  const uniqueIds = Array.from(new Set([req.user.id, ...memberIds]));
  if (uniqueIds.length < 2) return res.status(400).json({ error: "Pilih minimal 1 teman." });
  if (uniqueIds.length > 20) return res.status(400).json({ error: "Maksimal 20 anggota." });

  const conv = {
    id: nextId("conv-grp"),
    type: "group",
    name,
    ownerId: req.user.id,
    memberIds: uniqueIds,
    unreadByUser: Object.fromEntries(uniqueIds.map((id) => [id, 0])),
    canSend: true,
  };
  state.conversations.unshift(conv);
  state.messagesByConversation[conv.id] = [];
  broadcast({ type: "conversations.changed" });
  res.json(formatConversation(conv, req.user.id));
});

app.patch("/conversations/:id/rename", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (conv.ownerId !== req.user.id) return res.status(403).json({ error: "Hanya owner." });
  const name = String(req.body.name || "").trim();
  if (name.length < 2 || name.length > 60) return res.status(400).json({ error: "Nama 2–60 karakter." });
  conv.name = name;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/members", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (!conv.memberIds.includes(req.user.id)) return res.status(403).json({ error: "Bukan anggota." });
  if (conv.memberIds.length >= 20) return res.status(400).json({ error: "Grup penuh." });
  const userId = String(req.body.userId || "");
  if (conv.memberIds.includes(userId)) return res.status(400).json({ error: "Sudah bergabung." });
  conv.memberIds.push(userId);
  conv.unreadByUser[userId] = 0;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.delete("/conversations/:id/members/:userId", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id && c.type === "group");
  if (!conv) return res.status(404).json({ error: "Grup tidak ditemukan." });
  if (conv.ownerId !== req.user.id) return res.status(403).json({ error: "Hanya owner." });
  conv.memberIds = conv.memberIds.filter((id) => id !== req.params.userId);
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/leave", requireAuth, (req, res) => {
  const idx = state.conversations.findIndex((c) => c.id === req.params.id && c.type === "group");
  if (idx === -1) return res.status(404).json({ error: "Grup tidak ditemukan." });
  const conv = state.conversations[idx];
  conv.memberIds = conv.memberIds.filter((id) => id !== req.user.id);
  if (conv.memberIds.length === 0) {
    state.conversations.splice(idx, 1);
  } else if (conv.ownerId === req.user.id) {
    conv.ownerId = conv.memberIds[0];
  }
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

// --- Pesan ---
app.get("/conversations/:id/messages", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv || !conv.memberIds.includes(req.user.id)) {
    return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  }
  const all = state.messagesByConversation[conv.id] || [];
  const end = req.query.cursor !== undefined ? Number(req.query.cursor) : all.length;
  const safeEnd = Number.isFinite(end) ? Math.max(0, Math.min(all.length, end)) : all.length;
  const start = Math.max(0, safeEnd - 15);
  res.json({
    items: all.slice(start, safeEnd),
    nextCursor: start > 0 ? String(start) : null,
  });
});

app.post("/conversations/:id/messages", requireAuth, upload.single("file"), (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv || !conv.memberIds.includes(req.user.id)) {
    return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  }
  if (!conv.canSend) {
    return res.status(403).json({ error: "Tidak dapat mengirim pesan." });
  }

  const list = state.messagesByConversation[conv.id] || [];
  state.messagesByConversation[conv.id] = list;

  const clientId = String(req.body.clientId || nextId("cid"));
  const existing = list.find((m) => m.clientId === clientId && m.senderId === req.user.id);
  if (existing) return res.json(existing);

  const kind = req.file ? "image" : req.body.kind;
  let text = null;
  let imageUrl = null;
  let stickerId = null;

  if (kind === "text") {
    const rawText = String(req.body.text || "");
    if (!rawText.trim() || rawText.length > 2000) {
      return res.status(400).json({ error: "Pesan teks 1–2000 karakter." });
    }
    if (rawText.trim() === "/gagal" && !retriedGagal.has(clientId)) {
      retriedGagal.add(clientId);
      return res.status(500).json({ error: "Simulasi gagal /gagal. Tekan Coba lagi." });
    }
    text = rawText;
  } else if (kind === "image") {
    if (!req.file) return res.status(400).json({ error: "File gambar wajib ada." });
    imageUrl = `/api/uploads/${req.file.filename}`;
    const caption = String(req.body.caption || "");
    text = caption.trim() ? caption : null;
  } else if (kind === "sticker") {
    stickerId = String(req.body.stickerId || "");
  } else {
    return res.status(400).json({ error: "Jenis pesan tidak valid." });
  }

  let replyTo = null;
  if (req.body.replyToId) {
    const target = list.find((m) => m.id === req.body.replyToId);
    if (target) {
      const sender = state.users.find((u) => u.id === target.senderId);
      const deleted = Boolean(target.deletedAt);
      replyTo = {
        id: target.id,
        senderName: sender ? sender.displayName : "Pengguna",
        preview: deleted
          ? "Pesan dihapus"
          : target.kind === "image"
            ? target.text || "[Gambar]"
            : target.kind === "sticker"
              ? "[Stiker]"
              : (target.text || "").slice(0, 120),
        deleted,
      };
    }
  }

  const message = {
    id: nextId("m"),
    clientId,
    conversationId: conv.id,
    senderId: req.user.id,
    kind,
    text,
    imageUrl,
    stickerId,
    replyTo,
    reactions: [],
    createdAt: new Date().toISOString(),
    editedAt: null,
    deletedAt: null,
  };

  list.push(message);
  for (const memberId of conv.memberIds) {
    if (memberId !== req.user.id) {
      conv.unreadByUser[memberId] = (conv.unreadByUser[memberId] || 0) + 1;
    }
  }

  broadcast({ type: "message.changed", message });
  broadcast({ type: "conversations.changed" });
  res.status(201).json(message);
});

app.patch("/messages/:id", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (found.message.senderId !== req.user.id) return res.status(403).json({ error: "Bukan pesan Anda." });
  if (found.message.deletedAt || found.message.kind !== "text") {
    return res.status(400).json({ error: "Pesan tidak dapat diedit." });
  }
  const text = String(req.body.text || "");
  if (!text.trim() || text.length > 2000) return res.status(400).json({ error: "Teks tidak valid." });

  found.message.text = text;
  found.message.editedAt = new Date().toISOString();

  for (const item of found.list) {
    if (item.replyTo && item.replyTo.id === found.message.id) {
      item.replyTo = { ...item.replyTo, preview: text.slice(0, 120) };
      broadcast({ type: "message.changed", message: item });
    }
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.delete("/messages/:id", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (found.message.senderId !== req.user.id) return res.status(403).json({ error: "Bukan pesan Anda." });

  found.message.deletedAt = new Date().toISOString();
  found.message.text = null;
  found.message.imageUrl = null;
  found.message.stickerId = null;
  found.message.reactions = [];

  for (const item of found.list) {
    if (item.replyTo && item.replyTo.id === found.message.id) {
      item.replyTo = { ...item.replyTo, preview: "Pesan dihapus", deleted: true };
      broadcast({ type: "message.changed", message: item });
    }
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.post("/messages/:id/reactions", requireAuth, (req, res) => {
  const found = findMessage(req.params.id);
  if (!found) return res.status(404).json({ error: "Pesan tidak ditemukan." });
  if (!found.conv.canSend || found.message.deletedAt) {
    return res.status(400).json({ error: "Reaction tidak tersedia." });
  }
  const emoji = String(req.body.emoji || "");
  const existing = found.message.reactions.find((r) => r.emoji === emoji);
  if (existing) {
    const idx = existing.userIds.indexOf(req.user.id);
    if (idx >= 0) existing.userIds.splice(idx, 1);
    else existing.userIds.push(req.user.id);
    found.message.reactions = found.message.reactions.filter((r) => r.userIds.length > 0);
  } else {
    found.message.reactions.push({ emoji, userIds: [req.user.id] });
  }
  broadcast({ type: "message.changed", message: found.message });
  res.json(found.message);
});

app.post("/conversations/:id/read", requireAuth, (req, res) => {
  const conv = state.conversations.find((c) => c.id === req.params.id);
  if (!conv) return res.status(404).json({ error: "Percakapan tidak ditemukan." });
  conv.unreadByUser[req.user.id] = 0;
  broadcast({ type: "conversations.changed" });
  res.status(204).send();
});

app.post("/conversations/:id/typing", requireAuth, (req, res) => {
  broadcast({
    type: "typing",
    conversationId: req.params.id,
    userId: req.user.id,
  });
  res.status(204).send();
});

// --- Error handler (mis. file upload terlalu besar) ---
app.use((err, _req, res, _next) => {
  if (err && err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "Ukuran gambar maksimal 5 MB." });
  }
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan pada server." });
});

// --- HTTP + WebSocket Server ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws, req) => {
  const user = getAuthUser(req);
  const client = { ws, userId: user ? user.id : null };
  wsClients.add(client);
  ws.on("close", () => wsClients.delete(client));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Ngobrol API & WS aktif di http://0.0.0.0:${PORT}`);
});
