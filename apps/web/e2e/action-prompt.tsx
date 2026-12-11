// Fixture page for e2e/action-prompt.mjs (#255): the real <Table> staged for one prompt, no server.
// Open it as /e2e/action-prompt.html?scenario=swap&players=4 (scenarios: swap, buyout, wildrent,
// wild, pay, appeal, discard). It is not part of the production build.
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

const q = new URLSearchParams(location.search);
const scenario = q.get("scenario") ?? "swap";
const players = Number(q.get("players") ?? 3);
const sets = Number(q.get("sets") ?? 3);
const content = parseContent(durham);
const rules = loadRuleset("base", [base]);
if (!content.ok || !rules.ok) throw new Error("bad content");
const ids = Array.from({ length: players }, (_, i) => `p${i + 1}`);
const made = started(createGame(rules.value, content.value, ids, "action-prompt-fixture"));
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
const named = (name: string) => pull((id) => id.startsWith(`${name}:`), 1);
const districts = content.value.districts.map((d) => d.id);
const [me, ...others] = s.players;
if (!me) throw new Error("no player");
// Everyone holds `sets` one- or two-card sets; opponents' districts are offset so they differ.
const give = (p: GameState["players"][number], offset: number) => {
  for (let i = 0; i < sets; i++) {
    const district = districts[(offset + i) % districts.length] as string;
    const cards = pull((id) => card(id)?.district === district && card(id)?.kind === "property", 2);
    if (cards.length > 0) p.tableau.push({ district, cards });
  }
  p.bank = pull((id) => card(id)?.kind === "cash", 3);
};
give(me, 0);
for (const [i, p] of others.entries()) give(p, 3 + i * 2);
const handOf: Record<string, string[]> = {
  swap: ["swap-meet"],
  buyout: ["buyout"],
  wildrent: ["wild-rent"],
  wild: ["bull-city-wild"],
  pay: [],
  appeal: ["appeal"],
  discard: [],
};
me.hand = (handOf[scenario] ?? []).flatMap(named);
if (scenario === "discard") {
  me.hand = pull((id) => card(id)?.kind === "cash", 9);
  s.phase = "discard";
}
if (scenario === "pay") {
  me.bank = pull((id) => card(id)?.kind === "cash", 10);
  s.phase = "pay";
  s.pending = [{ type: "debt", debtor: "p1", creditor: "p2", amount: 10 }];
}
if (scenario === "appeal") {
  const buyout = named("buyout")[0] as string;
  s.phase = "respond";
  s.pending = [
    {
      type: "response",
      card: buyout,
      attacker: "p2",
      target: "p1",
      awaiting: "p1",
      appeals: 0,
      effect: { type: "steal" },
    } as never,
  ];
}
s.currentPlayer = scenario === "appeal" || scenario === "pay" ? "p2" : "p1";
const kind =
  scenario === "pay"
    ? "pay"
    : scenario === "appeal"
      ? "respond"
      : scenario === "discard"
        ? "discard"
        : "play";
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
    awaiting: { seat: 0, kind },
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
