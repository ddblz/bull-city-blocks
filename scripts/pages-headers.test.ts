import { describe, expect, it } from "vitest";
import { pagesHeaders } from "./pages-headers";

const policy = (origin: string) =>
  pagesHeaders(origin)
    .split("\n")
    .find((l) => l.includes("Content-Security-Policy")) ?? "";

describe("pagesHeaders", () => {
  it("§7 the policy allows only the API origin for connections", () => {
    const connect = policy("https://api.example.com")
      .split("; ")
      .find((d) => d.startsWith("connect-src"));
    expect(connect).toBe("connect-src 'self' https://api.example.com wss://api.example.com");
  });

  it("§7 works for a workers.dev origin, ignoring any path", () => {
    expect(policy("https://bcb.me.workers.dev/")).toContain(
      "connect-src 'self' https://bcb.me.workers.dev wss://bcb.me.workers.dev;",
    );
  });

  it("an invalid origin is rejected", () => {
    for (const bad of [
      "",
      "api.example.com",
      "http://api.example.com",
      "https://a@b.com",
      "ws://x.com",
    ])
      expect(() => pagesHeaders(bad)).toThrow(/valid https URL/);
  });

  it("frame-ancestors is none", () => {
    expect(policy("https://api.example.com")).toContain("frame-ancestors 'none'");
  });

  it("sets the other headers for every path", () => {
    const out = pagesHeaders("https://api.example.com");
    expect(out.startsWith("/*\n")).toBe(true);
    expect(out).toContain("X-Content-Type-Options: nosniff");
    expect(out).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(out).toContain("Permissions-Policy: camera=(), microphone=(), geolocation=()");
  });
});
