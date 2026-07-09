import fs from "fs/promises";
import path from "path";

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data", "rooms");

export class RoomDatabase {
  /**
   * Initializes the database directory.
   */
  static async init() {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      console.log(`[DB] Database initialized. Storage path: ${DATA_DIR}`);
    } catch (err) {
      console.error("[DB] Failed to initialize storage directory:", err);
    }
  }

  /**
   * Generates a safe file path for a roomId.
   * Prevents directory traversal attacks.
   */
  static getFilePath(roomId) {
    const safeRoomId = roomId.replace(/[^a-zA-Z0-9_-]/g, "");
    return path.join(DATA_DIR, `${safeRoomId}.json`);
  }

  /**
   * Saves the room data to disk atomically.
   */
  static async saveRoom(roomId, data) {
    const filePath = this.getFilePath(roomId);
    const tempPath = `${filePath}.tmp`;
    const payload = JSON.stringify({
      id: roomId,
      code: data.code,
      language: data.language,
      input: data.input,
      updatedAt: new Date().toISOString()
    }, null, 2);

    try {
      await fs.writeFile(tempPath, payload, "utf8");
      await fs.rename(tempPath, filePath); // Atomic rename prevents file corruption
    } catch (err) {
      console.error(`[DB] Failed to save room ${roomId} to disk:`, err);
    }
  }

  /**
   * Loads the room data from disk.
   */
  static async loadRoom(roomId) {
    const filePath = this.getFilePath(roomId);
    try {
      const content = await fs.readFile(filePath, "utf8");
      return JSON.parse(content);
    } catch (err) {
      if (err.code === "ENOENT") return null; // Room file does not exist yet
      console.error(`[DB] Failed to load room ${roomId} from disk:`, err);
      return null;
    }
  }

  /**
   * Deletes the room data from disk.
   */
  static async deleteRoom(roomId) {
    const filePath = this.getFilePath(roomId);
    try {
      await fs.unlink(filePath);
      console.log(`[DB] Deleted room ${roomId} from storage.`);
    } catch (err) {
      if (err.code !== "ENOENT") {
        console.error(`[DB] Failed to delete room ${roomId} from disk:`, err);
      }
    }
  }
}
