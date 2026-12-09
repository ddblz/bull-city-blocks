import type { ClientMessage } from "@bull-city-blocks/room";
import { useState } from "react";

/** Skills 1–10, default 5 (the room validates them; the web app does not depend on the bots package). */
const SKILLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const DEFAULT_SKILL = 5;

/** The host's "add a bot" buttons: greedy, random, and the adjustable bot at a chosen skill (#98). */
export function AddBots({
  disabled,
  send,
}: {
  disabled: boolean;
  send: (msg: ClientMessage) => void;
}) {
  const [skill, setSkill] = useState(DEFAULT_SKILL);
  return (
    <>
      {(["greedy", "random"] as const).map((bot) => (
        <button
          key={bot}
          type="button"
          disabled={disabled}
          onClick={() => send({ type: "addBot", bot })}
        >
          Add {bot} bot
        </button>
      ))}
      <label>
        Skill{" "}
        <select value={skill} onChange={(e) => setSkill(Number(e.target.value))}>
          {SKILLS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => send({ type: "addBot", bot: "adjustable", skill })}
      >
        Add adjustable bot
      </button>
    </>
  );
}
