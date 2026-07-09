import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const emitBuffer = useRef([]);

  const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

  // Initialize socket instance once
  if (!socketRef.current) {
    socketRef.current = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
  }

  const socket = socketRef.current;

  // Safe emit utility with buffering support
  const safeEmit = (event, payload) => {
    if (!socket) return;
    if (socket.connected) {
      socket.emit(event, payload);
    } else {
      console.log(`[SocketContext] Socket offline. Buffering event: ${event}`);
      emitBuffer.current.push({ event, payload });
    }
  };

  useEffect(() => {
    if (!socket) return;

    // Connect socket on mount
    socket.connect();

    const onConnect = () => {
      console.log("[SocketContext] Connected:", socket.id);
      setConnected(true);

      // Flush any buffered events
      if (emitBuffer.current.length > 0) {
        console.log(`[SocketContext] Flushing ${emitBuffer.current.length} buffered events.`);
        emitBuffer.current.forEach(({ event, payload }) => {
          socket.emit(event, payload);
        });
        emitBuffer.current = [];
      }
    };

    const onDisconnect = (reason) => {
      console.log("[SocketContext] Disconnected:", reason);
      setConnected(false);
    };

    const onConnectError = (err) => {
      console.error("[SocketContext] Connection error:", err.message);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    // If socket is already connected (due to hot reloading/fast refresh)
    if (socket.connected) {
      setConnected(true);
    }

    return () => {
      // Disconnect socket and remove listeners on application unmount
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.disconnect();
      console.log("[SocketContext] Socket disconnected and cleaned up.");
    };
  }, [socket]);

  return (
    <SocketContext.Provider value={{ socket, connected, safeEmit }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useSocket must be used within a SocketProvider");
  }
  return context;
}
