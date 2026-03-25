import { Server as SocketIOServer } from "socket.io";
import { Server as HttpServer } from "http";
import { logger } from "./logger";

export const SOCKET_ROOM = "disaster-monitoring";

let io: SocketIOServer | null = null;

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    logger.info({ socketId: socket.id }, "Client connected");

    socket.join(SOCKET_ROOM);

    socket.on("disconnect", () => {
      logger.info({ socketId: socket.id }, "Client disconnected");
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) {
    throw new Error("Socket.IO not initialized. Call initSocket() first.");
  }
  return io;
}

export function emitToRoom(event: string, data: unknown): void {
  if (!io) return;
  io.to(SOCKET_ROOM).emit(event, data);
}

// Dev-only event envelope used to keep realtime payloads consistent.
// `data` contains the event-specific payload.
export function emitToRoomV1<T>(event: string, data: T): void {
  emitToRoom(event, { version: 1, data });
}
