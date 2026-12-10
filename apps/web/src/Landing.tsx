import { useMemo, useState } from "react";
import { createRoom } from "./connection";
import { districtColor, districtText } from "./district-colors";
import { baseGuide } from "./how-to-play";
import { roomIdFrom } from "./route";
import "./landing.css";

/** The three blocks drawn on the sample table: a district id and how many of its blocks are held. */
const SAMPLE: { id: string; have: number }[] = [
  { id: "hayti", have: 2 },
  { id: "trinity-park", have: 3 },
  { id: "old-west-durham", have: 1 },
];

/** A small felt-and-wood table with three district blocks, from the content (CSS only). */
function SampleTable({ districts }: { districts: ReturnType<typeof baseGuide>["districts"] }) {
  return (
    <div className="sample-table" role="img" aria-label="A sample table with three district blocks">
      {SAMPLE.flatMap(({ id, have }) => {
        const d = districts.find((x) => x.id === id);
        if (!d) return [];
        const full = have >= d.setSize;
        return [
          <div key={id} className="sample-block" data-district={id} aria-hidden="true">
            <div
              className="sample-name"
              style={{ background: districtColor(id), color: districtText(id) }}
            >
              {d.name}
            </div>
            <div className="sample-info">
              {have} of {d.setSize}
              {full ? " · FULL" : ""}
              <b>Rent ${d.rent[Math.min(have, d.rent.length) - 1]}</b>
            </div>
          </div>,
        ];
      })}
    </div>
  );
}

/** The front door (#77, #131): what the game is, a way to start or join a room, and the way to learn it. */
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
      <header className="landing-top">
        <span className="brand">Bull City Blocks</span>
        <a className="help-link" href="#/how-to-play">
          How to play
        </a>
      </header>
      <section className="hero" aria-label="Start playing">
        <div className="hero-text">
          <h1>Collect Durham, one district at a time.</h1>
          <p className="pitch">
            A quick card game for {g.players.min} to {g.players.max} players. Gather whole
            districts, charge your friends rent, and finish {g.districtsToWin} complete districts
            before anyone else. It plays in your browser, on a phone or a laptop, with a link and no
            sign-in.
          </p>
          <div className="start">
            <button type="button" className="primary" onClick={create}>
              Create a room
            </button>
            <div className="or" aria-hidden="true">
              or join friends
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                join();
              }}
            >
              <label htmlFor="room-code">Paste a room link or code</label>
              <div className="join-row">
                <input
                  id="room-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Room link or code"
                />
                <button type="submit">Join a room</button>
              </div>
            </form>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
          <a className="help-link" href="#/how-to-play">
            New to the game? How to play, in a minute
          </a>
        </div>
        <SampleTable districts={g.districts} />
      </section>
      <section aria-labelledby="turn-h">
        <h2 id="turn-h">How a turn goes</h2>
        <ol className="cards steps">
          <li>
            <h3>Draw and play</h3>
            <p>
              Draw {g.draw} cards, then make up to {g.plays} plays: put a property down, bank a card
              as cash, or play an action.
            </p>
          </li>
          <li>
            <h3>Mind your bank</h3>
            <p>
              Rent and actions come at you from every seat. Keep some cash where you can reach it.
            </p>
          </li>
          <li>
            <h3>Finish {g.districtsToWin} districts</h3>
            <p>
              The first player to hold {g.districtsToWin} different complete districts wins the
              game.
            </p>
          </li>
        </ol>
      </section>
      <section aria-labelledby="ways-h">
        <h2 id="ways-h">Ways to play</h2>
        <ul className="cards ways">
          <li>
            <h3>With friends, by link</h3>
            <p>
              Create a room and share the link. {g.players.min} to {g.players.max} players, no
              accounts.
            </p>
          </li>
          <li>
            <h3>Fill seats with bots</h3>
            <p>Short a player or two? Add bots in the lobby and start anyway.</p>
          </li>
          <li>
            <h3>Change the rules</h3>
            <p>Tweak the house rules in the lobby before you deal.</p>
          </li>
        </ul>
      </section>
      <footer className="landing-foot">An original card game of Durham's districts.</footer>
    </main>
  );
}
