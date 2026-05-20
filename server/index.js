import "dotenv/config";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import axios from "axios";

const app = express();
const server = http.createServer(app);

const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

const rooms = new Map();

const io = new Server(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ["GET", "POST"],
  },
});

// CORS headers for Express routes
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", CORS_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST");
  next();
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", rooms: rooms.size });
});

/*
  ROOM STRUCTURE

  rooms = Map(
    roomId -> {
      users: Map(userId -> { userId, name, socketId }),
      code: string,
      language: string,
      input: string
    }
  )
*/

// Piston accepts these identifiers directly: javascript, python, java, cpp
const LANGUAGE_MAP = {
  javascript: "javascript",
  python: "python",
  java: "java",
  cpp: "cpp",
};

function removeUserFromRoom(socket, roomId, userId) {
  if (!roomId || !userId) return;

  const room = rooms.get(roomId);
  if (!room) return;

  const user = room.users.get(userId);
  if (!user) return;

  // Only remove if the socketId matches — prevents a reconnected
  // user from being deleted when the old socket's disconnect fires.
  if (user.socketId !== socket.id) return;

  room.users.delete(userId);
  io.to(roomId).emit("userJoined", Array.from(room.users.values()));

  if (room.users.size === 0) {
    rooms.delete(roomId);
    console.log(`Room ${roomId} deleted (empty).`);
  } else {
    console.log(`User ${userId} left room ${roomId}. Remaining: ${room.users.size}`);
  }

  socket.leave(roomId);
}

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  let currentRoom = null;
  let currentUserId = null;

  // ── Join Room ──
  socket.on("join", ({ roomId, userName, userId }) => {
    if (!roomId || !userName || !userId) {
      socket.emit("error", "Missing roomId, userName, or userId");
      return;
    }

    currentRoom = roomId;
    currentUserId = userId;

    socket.join(roomId);

    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        users: new Map(),
        code: "// start coding here\n",
        language: "javascript",
        input: "",
      });
    }

    const room = rooms.get(roomId);

    room.users.set(userId, {
      userId,
      name: userName,
      socketId: socket.id,
    });

    // Send current room state to the joining user
    socket.emit("codeUpdate", room.code);
    socket.emit("languageUpdate", room.language);
    socket.emit("inputUpdate", room.input);

    // Notify everyone about the updated participant list
    io.to(roomId).emit("userJoined", Array.from(room.users.values()));

    console.log(`User ${userId} joined room ${roomId}. Total users: ${room.users.size}`);
  });

  // ── Code Change ──
  socket.on("codeChange", ({ roomId, code }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.code = code;
    socket.to(roomId).emit("codeUpdate", code);
  });

  // ── Language Change ──
  socket.on("languageChange", ({ roomId, language }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.language = language;
    socket.to(roomId).emit("languageUpdate", language);
  });

  // ── Input Sync ──
  socket.on("inputChange", ({ roomId, input }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.input = input;
    socket.to(roomId).emit("inputUpdate", input);
  });

  // ── Typing Indicator ──
  socket.on("typing", ({ roomId, userId }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const user = room.users.get(userId);
    if (!user) return;

    socket.to(roomId).emit("userTyping", user.name);
  });

  // ── Leave Room ──
  socket.on("leaveRoom", () => {
    removeUserFromRoom(socket, currentRoom, currentUserId);
    currentRoom = null;
    currentUserId = null;
  });

  // ── Code Compilation (Piston API) ──
  socket.on("compileCode", async ({ code, roomId, language, version, input }) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit("codeResponse", {
        run: { output: "Error: room not found. Please rejoin." },
      });
      return;
    }

    const pistonLang = LANGUAGE_MAP[language] || language;

    try {
      const response = await axios.post("https://emkc.org/api/v2/piston/execute", {
        language: pistonLang,
        version: version || "*",
        files: [{ content: code }],
        stdin: input || "",
      });

      io.to(roomId).emit("codeResponse", response.data);
    } catch (err) {
      console.error("Compilation error:", err.message);
      io.to(roomId).emit("codeResponse", {
        run: { output: `Error: ${err.message}` },
      });
    }
  });

  // ── Disconnect ──
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
    removeUserFromRoom(socket, currentRoom, currentUserId);
  });
});

// ── Graceful Shutdown ──
function shutdown() {
  console.log("Shutting down…");
  io.close();
  server.close(() => process.exit(0));
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

const port = process.env.PORT || 5000;

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
