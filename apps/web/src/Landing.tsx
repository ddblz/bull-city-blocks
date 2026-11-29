import { useMemo, useState } from "react";
import { createRoom } from "./connection";
import { baseGuide } from "./how-to-play";
import { roomIdFrom } from "./route";
import "./landing.css";

/** The front door (#77): what the game is, a way to start or join a room, and the way to learn it. */
export function Landing() {
  const g = useMemo(baseGuide, []);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const create = () =>
    createRoom().then(
      (id) => {
        location.hash = `#/room/${id}`;
      },
      (e: Error) => setError(e.message),
    );
  const join = () => {
    const id = roomIdFrom(code);
    if (id) location.hash = `#/room/${id}`;
    else setError("That doesn't look like a room link or code.");
  };
  return (
    <main className="page landing">
      <header>
        <h1>Bull City Blocks</h1>
        <p className="pitch">
          A card game of Durham's districts for {g.players.min} to {g.players.max} players. Collect
          sets, charge rent, and finish {g.districtsToWin} complete districts before anyone else. It
          plays in your browser, on a phone or a laptop, with a link and no sign-in.
        </p>
      </header>
      <section className="start" aria-label="Start playing">
        <button type="button" className="primary" onClick={create}>
          Create a room
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <label>
            Have a link or a code?{" "}
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Paste it here"
              autoComplete="off"
            />
          </label>
          <button type="submit">Join a room</button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
      <section aria-labelledby="quick-h">
        <h2 id="quick-h">In a minute</h2>
        <ol>
          <li>
            On your turn you draw {g.draw} cards and make up to {g.plays} plays: put a property
            down, bank a card as cash, or play an action.
          </li>
          <li>Other players' rent and actions come at you, so keep some cash in your bank.</li>
          <li>The first to hold {g.districtsToWin} different complete districts wins.</li>
        </ol>
        <a className="button-link" href="#/how-to-play">
          How to play
        </a>
      </section>
    </main>
  );
}
