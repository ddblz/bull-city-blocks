/** The name this browser last used (#218), so a room can open straight on the lobby. */
const KEY = "bcb:name";
export const MAX_NAME = 24;

export const rememberedName = (): string => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};

/** Keeps a trimmed, non-empty name; anything else leaves the old one in place. */
export const rememberName = (name: string): void => {
  const trimmed = name.trim().slice(0, MAX_NAME);
  if (!trimmed) return;
  try {
    localStorage.setItem(KEY, trimmed);
  } catch {
    // Private mode: the name just won't be remembered.
  }
};
