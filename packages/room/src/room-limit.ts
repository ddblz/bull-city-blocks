/** Room creation limits and codes (#128, SPEC §7), shared by the Worker and the local server. */

/** Rooms one client may create per window. */
export const ROOM_CREATE_LIMIT = 10;
/** The window, in seconds. */
export const ROOM_CREATE_WINDOW_SECONDS = 60;
/** Length of a new room code. Older 8-character codes still route. */
export const ROOM_CODE_LENGTH = 12;

/** A new room code: the first 12 characters of a random UUID. */
export const newRoomCode = (uuid: () => string): string => uuid().slice(0, ROOM_CODE_LENGTH);

export interface RoomLimiter {
  /** Counts one creation for this client; false when the client is over the limit. */
  allow(client: string): boolean | Promise<boolean>;
}

/** An in-memory fixed-window limiter (the local server, and the Worker's fallback). */
export function memoryLimiter(
  now: () => number,
  limit = ROOM_CREATE_LIMIT,
  windowSeconds = ROOM_CREATE_WINDOW_SECONDS,
): RoomLimiter {
  const hits = new Map<string, { start: number; count: number }>();
  return {
    allow(client) {
      const t = now();
      for (const [key, h] of hits) if (t - h.start >= windowSeconds * 1000) hits.delete(key);
      const h = hits.get(client) ?? { start: t, count: 0 };
      h.count += 1;
      hits.set(client, h);
      return h.count <= limit;
    },
  };
}

/** The 429 body and header for a refused creation. */
export const limitedResponse = () => ({
  status: 429,
  retryAfter: String(ROOM_CREATE_WINDOW_SECONDS),
  body: { error: "too many rooms created; try again in a minute" },
});
