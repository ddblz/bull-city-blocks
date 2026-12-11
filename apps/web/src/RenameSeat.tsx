import { useState } from "react";
import { MAX_NAME } from "./player-name";

/** "Rename" on your own seat row: an inline field. Enter saves, Esc cancels (#218). */
export function RenameSeat({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null)
    return (
      <button type="button" aria-label="Rename yourself" onClick={() => setDraft(name)}>
        Rename
      </button>
    );
  const save = () => {
    const next = draft.trim();
    if (next && next !== name) onRename(next);
    setDraft(null);
  };
  return (
    <span className="rename">
      <input
        aria-label="Your name"
        value={draft}
        maxLength={MAX_NAME}
        // biome-ignore lint/a11y/noAutofocus: the field appears because the player asked to rename
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setDraft(null);
        }}
      />
      <button type="button" onClick={save}>
        Save
      </button>
    </span>
  );
}
