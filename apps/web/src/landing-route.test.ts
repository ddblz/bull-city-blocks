import { describe, expect, it } from "vitest";
import { parseRoute, roomIdFrom } from "./route";

describe("routes (#77)", () => {
  it("the root is the landing page, with or without a hash", () => {
    expect(parseRoute("")).toEqual({ page: "home" });
    expect(parseRoute("#")).toEqual({ page: "home" });
    expect(parseRoute("#/")).toEqual({ page: "home" });
  });

  it("#/how-to-play is the instructions", () => {
    expect(parseRoute("#/how-to-play")).toEqual({ page: "how-to-play" });
    expect(parseRoute("#/how-to-play/")).toEqual({ page: "how-to-play" });
  });

  it("a room link still opens the room", () => {
    expect(parseRoute("#/room/e64dc520")).toEqual({ page: "room", id: "e64dc520" });
    expect(parseRoute("#/room/my-room_1")).toEqual({ page: "room", id: "my-room_1" });
  });

  it("anything else falls back to the landing page", () => {
    expect(parseRoute("#/room/")).toEqual({ page: "home" });
    expect(parseRoute("#/room/a/b")).toEqual({ page: "home" });
    expect(parseRoute("#/nope")).toEqual({ page: "home" });
  });
});

describe("roomIdFrom: the join box", () => {
  it("takes a whole link, a fragment or a bare code", () => {
    expect(roomIdFrom("https://play.example.app/#/room/abc123")).toBe("abc123");
    expect(roomIdFrom("#/room/abc123")).toBe("abc123");
    expect(roomIdFrom("  abc123 ")).toBe("abc123");
  });

  it("rejects text that is neither", () => {
    expect(roomIdFrom("")).toBeNull();
    expect(roomIdFrom("not a room")).toBeNull();
    expect(roomIdFrom("https://example.app/")).toBeNull();
  });
});
