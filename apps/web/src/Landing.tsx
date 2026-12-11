import { type CSSProperties, useMemo, useState } from "react";
import { CardFace } from "./CardFace";
import { createRoom } from "./connection";
import { districtColor, districtText } from "./district-colors";
import { defaultGuide } from "./how-to-play";
import {
  HERO_CARDS,
  landingCard,
  landingPicture,
  landingView,
  STEP_ART,
  WAY_ART,
} from "./landing-art";
import { MAX_NAME, rememberedName, rememberName } from "./player-name";
import { roomIdFrom } from "./route";
import "./landing.css";

/** A fanned hand of real cards (#183), drawn by the card renderer from the art registry. */
function HeroHand() {
  const view = useMemo(landingView, []);
  const cards = HERO_CARDS.flatMap((id) => {
    const c = landingCard(id);
    return c ? [c] : [];
  });
  return (
    <div className="hero-hand" aria-hidden="true">
      {cards.map((card, i) => (
        <div
          key={card.id}
          className="hero-card"
          style={{ "--i": i - (cards.length - 1) / 2 } as CSSProperties}
        >
          <CardFace card={card} view={view} />
        </div>
      ))}
    </div>
  );
}

/** A small sticker picture for a heading; nothing at all when the card has no art. */
export function Sticker({ id, tilt }: { id: string; tilt: number }) {
  const src = landingPicture(id);
  if (!src) return null;
  return (
    <img
      className="sticker"
      src={src}
      alt=""
      width={96}
      height={72}
      loading="lazy"
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
    />
  );
}

/** "Collect Durham": the 14 districts as picture tiles. Decorative; one line of text names them. */
function DistrictStrip({ districts }: { districts: ReturnType<typeof defaultGuide>["districts"] }) {
  return (
    <section aria-labelledby="collect-h">
      <h2 id="collect-h">Collect Durham</h2>
      <p className="strip-names">
        {districts.length} districts to collect: {districts.map((d) => d.name).join(", ")}.
      </p>
      <ul className="district-strip" aria-hidden="true">
        {districts.map((d) => {
          const src = landingPicture(d.id);
          return (
            <li key={d.id} data-district={d.id}>
              {src && <img src={src} alt="" width={160} height={120} loading="lazy" />}
              <span style={{ background: districtColor(d.id), color: districtText(d.id) }}>
                {d.name}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The front door (#77, #131): what the game is, a way to start or join a room, and the way to learn it. */
export function Landing({ guide }: { guide?: ReturnType<typeof defaultGuide> } = {}) {
  const g = useMemo(() => guide ?? defaultGuide(), [guide]);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState(rememberedName);
  const create = () => {
    rememberName(name);
    return createRoom().then(
      (id) => {
        location.hash = `#/room/${id}`;
      },
      (e: Error) => setError(e.message),
    );
  };
  const join = () => {
    rememberName(name);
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
            districts, charge your friends rent, and{" "}
            {g.comboWin
              ? "reach the total of districts and builds"
              : `finish ${g.districtsToWin} complete districts`}{" "}
            before anyone else. It plays in your browser, on a phone or a laptop, with a link and no
            sign-in.
          </p>
          <div className="start">
            <label htmlFor="your-name">Your name (optional)</label>
            <input
              id="your-name"
              value={name}
              maxLength={MAX_NAME}
              onChange={(e) => setName(e.target.value)}
              placeholder="Guest"
            />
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
        <HeroHand />
      </section>
      <DistrictStrip districts={g.districts} />
      <section aria-labelledby="turn-h">
        <h2 id="turn-h">How a turn goes</h2>
        <ol className="cards steps">
          <li>
            <Sticker id={STEP_ART[0]} tilt={-3} />
            <h3>Draw and play</h3>
            <p>
              Tap the draw pile to draw {g.draw} cards, then make up to {g.plays} plays: put a
              property down, bank a card as cash, or play an action.
            </p>
          </li>
          <li>
            <Sticker id={STEP_ART[1]} tilt={0} />
            <h3>Mind your bank</h3>
            <p>
              Rent and actions come at you from every seat. Keep some cash where you can reach it.
            </p>
          </li>
          <li>
            <Sticker id={STEP_ART[2]} tilt={3} />
            <h3>{g.comboWin ? "Reach the total" : `Finish ${g.districtsToWin} districts`}</h3>
            <p>{g.victory}</p>
          </li>
        </ol>
      </section>
      <section aria-labelledby="ways-h">
        <h2 id="ways-h">Ways to play</h2>
        <ul className="cards ways">
          <li>
            <Sticker id={WAY_ART[0]} tilt={-3} />
            <h3>With friends, by link</h3>
            <p>
              Create a room and share the link. {g.players.min} to {g.players.max} players, no
              accounts.
            </p>
          </li>
          <li>
            <Sticker id={WAY_ART[1]} tilt={0} />
            <h3>Fill seats with bots</h3>
            <p>Short a player or two? Add bots in the lobby and start anyway.</p>
          </li>
          <li>
            <Sticker id={WAY_ART[2]} tilt={3} />
            <h3>Change the rules</h3>
            <p>Tweak the house rules in the lobby before you deal.</p>
          </li>
        </ul>
      </section>
      <footer className="landing-foot">
        <span>An original card game of Durham's districts.</span>
        <Sticker id="durham-central-park" tilt={-3} />
      </footer>
    </main>
  );
}
