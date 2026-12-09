import { useState } from "react";

const KEY = "bcb:suggestions";

/** "Show suggestions" (#101): on unless the player turned it off. Browser storage may be blocked. */
export function savedSuggestions(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function useSuggestions(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(savedSuggestions);
  return [
    on,
    (next) => {
      setOn(next);
      try {
        localStorage.setItem(KEY, next ? "on" : "off");
      } catch {
        // The setting just won't survive a reload.
      }
    },
  ];
}
