import { describe, expect, it } from "vitest";
import {
  memoryLimiter,
  newRoomCode,
  ROOM_CODE_LENGTH,
  ROOM_CREATE_LIMIT,
  ROOM_CREATE_WINDOW_SECONDS,
} from "./room-limit";

describe("room creation limit (#128)", () => {
  it("§7 the 11th room creation in a minute is refused", () => {
    const l = memoryLimiter(() => 0);
    for (let i = 0; i < ROOM_CREATE_LIMIT; i++) expect(l.allow("a")).toBe(true);
    expect(l.allow("a")).toBe(false);
  });
  it("§7 a different client isn't limited", () => {
    const l = memoryLimiter(() => 0);
    for (let i = 0; i < 11; i++) l.allow("a");
    expect(l.allow("b")).toBe(true);
  });
  it("§7 the window resets", () => {
    let t = 0;
    const l = memoryLimiter(() => t);
    for (let i = 0; i < 11; i++) l.allow("a");
    t = ROOM_CREATE_WINDOW_SECONDS * 1000;
    expect(l.allow("a")).toBe(true);
  });
  it("§7 new codes are 12 characters", () => {
    expect(newRoomCode(() => "0123456789ab-cdef")).toHaveLength(ROOM_CODE_LENGTH);
    expect(ROOM_CODE_LENGTH).toBe(12);
  });
});
