// Fixture page for e2e/overlap.mjs (#221): the real <Table> with a worst-case tableau, no server.
// Open it as /e2e/overlap.html?opponents=4. It is not part of the production build.
import {
  createGame,
  type GameState,
  legalMoves,
  loadRuleset,
  parseContent,
  viewFor,
} from "@bull-city-blocks/engine";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import { Table } from "../src/Table";
import "../src/tokens.css";
import "../src/styles.css";
import { started } from "../src/__fixtures__/started";

const opponents = Number(new URLSearchParams(location.search).get("opponents") ?? 2);
const setCount = Number(new URLSearchParams(location.search).get("sets") ?? 6);
const handSize = Number(new URLSearchParams(location.search).get("hand") ?? 5);
const content = parseContent(durham);
const rules = loadRuleset("base", [base]);
if (!content.ok || !rules.ok) throw new Error("bad content");
const ids = Array.from({ length: opponents + 1 }, (_, i) => `p${i + 1}`);
const made = started(createGame(rules.value, content.value, ids, "overlap-fixture"));
if (!made.ok) throw new Error(made.error);
const s: GameState = structuredClone(made.value);
for (const p of s.players) {
  s.deck.push(...p.hand, ...p.bank, ...p.tableau.flatMap((t) => t.cards));
  p.hand = [];
  p.bank = [];
  p.tableau = [];
}
const pull = (pick: (id: string) => boolean, n: number) => {
  const out = s.deck.filter(pick).slice(0, n);
  s.deck = s.deck.filter((id) => !out.includes(id));
  return out;
};
const card = (id: string) => content.value.cards.find((c) => id.startsWith(`${c.id}:`));
const me = s.players[0];
if (!me) throw new Error("no player");
// `sets` sets (default six) of three properties; the first three carry a Landmark and an Icon. Ten bank cards.
const districts = content.value.districts.map((d) => d.id).slice(0, setCount);
const landmarks = pull((id) => card(id)?.kind === "landmark", 3);
const icons = pull((id) => card(id)?.kind === "icon", 3);
districts.forEach((district, i) => {
  const cards = pull((id) => card(id)?.district === district, 3);
  me.tableau.push({ district, cards, landmark: landmarks[i], icon: icons[i] } as never);
});
me.bank = pull((id) => ["cash", "wild", "rent", "action"].includes(card(id)?.kind ?? ""), 10);
me.hand = pull((id) => card(id)?.kind === "cash", handSize);
// Opponents hold a few sets too, so their rows are as tall as they get.
s.players.slice(1).forEach((p, i) => {
  const district = content.value.districts[6 + (i % 6)]?.id;
  if (district)
    p.tableau.push({ district, cards: pull((id) => card(id)?.district === district, 2) });
});
s.currentPlayer = "p1";
const view = viewFor(s, "p1");
const state = {
  status: "open",
  seat: 0,
  token: "t",
  host: true,
  lobby: {
    seats: ids.map((player, seat) => ({ seat, name: `Player ${seat + 1}`, player })),
    host: 0,
    ruleset: "base",
    overrides: {},
    clock: false,
    started: true,
  },
  game: {
    type: "state",
    view,
    legal: legalMoves(s, "p1"),
    entries: [],
    awaiting: { seat: 0, kind: "play" },
    clockSeconds: null,
  },
  log: [],
  recap: [],
  cards: {},
  over: null,
  error: null,
} as never;

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <div className="page">
      <Table state={state} send={() => {}} room="R" link="" changes={[]} />
    </div>
  </StrictMode>,
);
