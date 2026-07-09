import "dotenv/config";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import axios from "axios";
import cors from "cors";
import helmet from "helmet";
import { RoomDatabase } from "./db.js";

// Initialize the database
await RoomDatabase.init();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

// Enable production security middleware
app.use(helmet());
app.use(
  cors({
    origin: CORS_ORIGIN,
    methods: ["GET", "POST"],
    credentials: true,
  })
);
app.use(express.json());

// Health Check API
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    rooms: rooms.size,
    uptime: process.uptime(),
  });
});

/*
  ROOM STRUCTURE IN MEMORY

  rooms = Map(
    roomId -> {
      users: Map(userId -> { userId, name, socketId, isOnline }),
      code: string,
      language: string,
      input: string
    }
  )
*/
const rooms = new Map();

// Save Queue for Debounced writes to file system
const saveQueue = new Map();

// Active Disconnect Grace Timers (userId -> { timeoutId, roomId, socketId })
const disconnectTimers = new Map();

// Piston language support
const LANGUAGE_MAP = {
  javascript: "javascript",
  python: "python",
  java: "java",
  cpp: "cpp",
};

/**
 * Debounces room save operations to prevent hammering disk I/O on every keypress.
 */
function queueRoomSave(roomId) {
  if (saveQueue.has(roomId)) return;

  const timeoutId = setTimeout(async () => {
    saveQueue.delete(roomId);
    const room = rooms.get(roomId);
    if (room) {
      await RoomDatabase.saveRoom(roomId, {
        code: room.code,
        language: room.language,
        input: room.input,
      });
      console.log(`[DB] Room ${roomId} written to disk.`);
    }
  }, 3000); // 3-second debounce window

  saveQueue.set(roomId, timeoutId);
}

/**
 * Removes user from a room if they did not reconnect within the grace period.
 */
function removeUserFromRoom(socket, roomId, userId) {
  if (!roomId || !userId) return;

  const room = rooms.get(roomId);
  if (!room) return;

  const user = room.users.get(userId);
  if (!user) return;

  // If user is online again, do not remove
  if (user.isOnline) return;

  room.users.delete(userId);
  io.to(roomId).emit("userJoined", Array.from(room.users.values()));

  console.log(`[ROOM] User ${userId} removed from room ${roomId} (grace period expired).`);

  if (room.users.size === 0) {
    // Save immediately and clean memory
    if (saveQueue.has(roomId)) {
      clearTimeout(saveQueue.get(roomId));
      saveQueue.delete(roomId);
    }
    RoomDatabase.saveRoom(roomId, room);
    rooms.delete(roomId);
    console.log(`[ROOM] Room ${roomId} unloaded from memory (empty).`);
  }
}

const io = new Server(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ["GET", "POST"],
  },
});

const PISTON_URL = process.env.PISTON_URL || "";
const PISTON_TOKEN = process.env.PISTON_TOKEN || "";

io.on("connection", (socket) => {
  console.log(`[SOCKET] Client connected: ${socket.id}`);

  let currentRoom = null;
  let currentUserId = null;

  // ── Join Room ──
  socket.on("join", async ({ roomId, userName, userId }) => {
    if (!roomId || !userName || !userId) {
      socket.emit("error", "Missing roomId, userName, or userId");
      return;
    }

    currentRoom = roomId;
    currentUserId = userId;

    socket.join(roomId);

    // Cancel any active disconnect timer for this user (reconnection success)
    if (disconnectTimers.has(userId)) {
      const pending = disconnectTimers.get(userId);
      clearTimeout(pending.timeoutId);
      disconnectTimers.delete(userId);
      console.log(`[SOCKET] User ${userId} reconnected to room ${roomId}.`);
    }

    if (!rooms.has(roomId)) {
      // Try to load room from file-based persistence
      const dbRoom = await RoomDatabase.loadRoom(roomId);
      if (dbRoom) {
        rooms.set(roomId, {
          users: new Map(),
          code: dbRoom.code,
          language: dbRoom.language,
          input: dbRoom.input,
        });
        console.log(`[DB] Room ${roomId} restored from storage.`);
      } else {
        // Initialize fresh room
        rooms.set(roomId, {
          users: new Map(),
          code: "// start coding here\n",
          language: "javascript",
          input: "",
        });
        console.log(`[ROOM] Created new room ${roomId}.`);
      }
    }

    const room = rooms.get(roomId);

    // Set user as active and online
    room.users.set(userId, {
      userId,
      name: userName,
      socketId: socket.id,
      isOnline: true,
    });

    // Send latest state to the joining user
    socket.emit("codeUpdate", room.code);
    socket.emit("languageUpdate", room.language);
    socket.emit("inputUpdate", room.input);

    // Broadcast updated participant list
    io.to(roomId).emit("userJoined", Array.from(room.users.values()));

    console.log(`[ROOM] User ${userName} (${userId}) joined room ${roomId}. Total users: ${room.users.size}`);
  });

  // ── Code Change ──
  socket.on("codeChange", ({ roomId, code }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.code = code;
    socket.to(roomId).emit("codeUpdate", code);
    queueRoomSave(roomId);
  });

  // ── Language Change ──
  socket.on("languageChange", ({ roomId, language }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.language = language;
    socket.to(roomId).emit("languageUpdate", language);
    queueRoomSave(roomId);
  });

  // ── Input Sync ──
  socket.on("inputChange", ({ roomId, input }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    room.input = input;
    socket.to(roomId).emit("inputUpdate", input);
    queueRoomSave(roomId);
  });

  // ── Typing Indicator ──
  socket.on("typing", ({ roomId, userId }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const user = room.users.get(userId);
    if (!user) return;

    socket.to(roomId).emit("userTyping", user.name);
  });

  // ── Leave Room (Explicit) ──
  socket.on("leaveRoom", () => {
    console.log(`[ROOM] User ${currentUserId} explicitly left room ${currentRoom}`);
    
    if (currentRoom && currentUserId) {
      if (disconnectTimers.has(currentUserId)) {
        clearTimeout(disconnectTimers.get(currentUserId).timeoutId);
        disconnectTimers.delete(currentUserId);
      }

      const room = rooms.get(currentRoom);
      if (room) {
        const user = room.users.get(currentUserId);
        if (user) {
          user.isOnline = false;
          removeUserFromRoom(socket, currentRoom, currentUserId);
        }
      }
    }

    currentRoom = null;
    currentUserId = null;
  });

  // ── Code Compilation ──
  socket.on("compileCode", async ({ code, roomId, language, version, input }) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit("codeResponse", {
        run: { output: "Error: Room session not found. Please rejoin." },
      });
      return;
    }

    const pistonLang = LANGUAGE_MAP[language] || language;
    console.log(`[COMPILER] Room ${roomId} requested execution for language: ${pistonLang}`);

    try {
      // ── Playful Compiler Easter Eggs ──
      const normalizedCode = (code || "").trim();
      if (normalizedCode.includes("import gravity")) {
        const output = [
          "          _",
          "        _(_)_",
          "       (_)@(_)",
          "         (_)",
          "          |",
          "        \\|/",
          "         |",
          "",
          "[Easter Egg]: gravity module imported successfully.",
          "WARNING: Gravity disabled! Please hold onto your chair! 🎈"
        ].join("\n");

        io.to(roomId).emit("codeResponse", { run: { output } });
        return;
      }

      if (normalizedCode.includes("// make coffee") || normalizedCode.includes('const cup = "coffee"')) {
        const output = [
          "        (  )   (   )",
          "         ) (     ) (",
          "        ______  ______",
          "       |      ||      |",
          "       |  ☕  ||  ☕  |",
          "       |______||______|",
          "",
          "[Easter Egg]: Coffee brewed! Go grab a cup! ☕"
        ].join("\n");

        io.to(roomId).emit("codeResponse", { run: { output } });
        return;
      }

      if (normalizedCode.includes("// life")) {
        const output = [
          "[Easter Egg]: Computing answer to life, the universe, and everything...",
          "Result: 42."
        ].join("\n");

        io.to(roomId).emit("codeResponse", { run: { output } });
        return;
      }

      if (PISTON_URL) {
        // Option A: Use custom Piston instance
        const headers = {};
        if (PISTON_TOKEN) {
          headers["Authorization"] = PISTON_TOKEN;
        }

        const response = await axios.post(PISTON_URL, {
          language: pistonLang,
          version: version || "*",
          files: [{ content: code }],
          stdin: input || "",
        }, { headers });

        io.to(roomId).emit("codeResponse", response.data);
      } else {
        // Option B: Use Wandbox API (Free, no-auth, highly stable fallback)
        const wandboxCompilerMap = {
          javascript: "nodejs-20.17.0",
          python: "cpython-3.12.7",
          cpp: "gcc-13.2.0",
          java: "openjdk-jdk-21+35"
        };
        const compiler = wandboxCompilerMap[language];
        if (!compiler) {
          throw new Error(`Unsupported compiler language: ${language}`);
        }

        const response = await axios.post("https://wandbox.org/api/compile.json", {
          compiler,
          code,
          stdin: input || ""
        });

        // Normalize Wandbox output to match Piston's `{ run: { output } }`
        const output = response.data.program_message || response.data.compiler_message || response.data.program_error || "";
        io.to(roomId).emit("codeResponse", {
          run: { output }
        });
      }
    } catch (err) {
      console.error(`[COMPILER] Error during compilation in room ${roomId}:`, err.message);
      io.to(roomId).emit("codeResponse", {
        run: { output: `Error: ${err.message}` },
      });
    }
  });

  // ── Disconnect ──
  socket.on("disconnect", () => {
    console.log(`[SOCKET] Client disconnected: ${socket.id} (user: ${currentUserId})`);

    if (currentRoom && currentUserId) {
      const room = rooms.get(currentRoom);
      if (room) {
        const user = room.users.get(currentUserId);
        if (user && user.socketId === socket.id) {
          // Mark user as offline in active room list
          user.isOnline = false;
          io.to(currentRoom).emit("userJoined", Array.from(room.users.values()));
          
          // Clear any duplicate timer
          if (disconnectTimers.has(currentUserId)) {
            clearTimeout(disconnectTimers.get(currentUserId).timeoutId);
          }

          // Start 10-second grace period for reconnection
          const timeoutId = setTimeout(() => {
            disconnectTimers.delete(currentUserId);
            removeUserFromRoom(socket, currentRoom, currentUserId);
          }, 10000);

          disconnectTimers.set(currentUserId, {
            timeoutId,
            roomId: currentRoom,
            socketId: socket.id,
          });
          
          console.log(`[SOCKET] User ${currentUserId} went offline. Grace period started.`);
        }
      }
    }
  });
});

// ── Graceful Shutdown Handler ──
async function shutdown() {
  console.log("\n[SERVER] Shutting down gracefully...");
  
  // Flush all pending writes
  console.log(`[DB] Flushing ${saveQueue.size} pending database saves...`);
  for (const [roomId, timeoutId] of saveQueue.entries()) {
    clearTimeout(timeoutId);
    const room = rooms.get(roomId);
    if (room) {
      await RoomDatabase.saveRoom(roomId, {
        code: room.code,
        language: room.language,
        input: room.input,
      });
    }
  }
  console.log("[DB] Flush complete.");

  io.close();
  server.close(() => {
    console.log("[SERVER] Stopped. Goodbye!\n");
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

server.listen(PORT, () => {
  console.log(`[SERVER] Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
