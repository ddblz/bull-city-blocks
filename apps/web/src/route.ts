/** Hash routes (#77): `#/` is the landing page, `#/how-to-play` the instructions, `#/room/<id>` a room. */
export type Route = { page: "home" } | { page: "how-to-play" } | { page: "room"; id: string };

export function parseRoute(hash: string): Route {
  const room = /^#\/room\/([\w-]+)$/.exec(hash)?.[1];
  if (room) return { page: "room", id: room };
  return /^#\/how-to-play\/?$/.test(hash) ? { page: "how-to-play" } : { page: "home" };
}

/** A room id from whatever someone pasted: the whole link, `#/room/<id>`, or just the code. */
export function roomIdFrom(text: string): string | null {
  const t = text.trim();
  return (/#\/room\/([\w-]+)/.exec(t) ?? /^([\w-]+)$/.exec(t))?.[1] ?? null;
}
