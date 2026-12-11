// pnpm bot-skill [--games 1000] [--skills 1,3,5,7,10] [--ruleset base] [--out reports/bot-skill.md]
// Plays the adjustable bot at each skill against random (2 players, seats alternating) and writes
// the win rates with 95% confidence intervals: the bot-strength curve (issue #98).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { adjustable, playGame, random } from "@bull-city-blocks/bots";
import { loadRuleset, parseContent } from "@bull-city-blocks/engine";
import { wilson } from "../src/stats.ts";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../..");
const load = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

/** Wins of the adjustable bot (at `skill`) over `random` in games [from, to); it takes seat game % 2. */
function runGames(skill, from, to, id) {
  const files = readdirSync(join(root, "rulesets"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => load(`rulesets/${f}`));
  const rules = loadRuleset(id, files);
  const content = parseContent(load("content/durham.json"));
  if (!rules.ok || !content.ok) throw new Error("bad rules or content");
  const bot = adjustable(skill);
  let wins = 0;
  for (let g = from; g < to; g++) {
    const seat = g % 2;
    const game = playGame(
      rules.value,
      content.value,
      seat ? [random, bot] : [bot, random],
      `skill:${skill}:${g}`,
    );
    if (game.result === seat) wins += 1;
  }
  return wins;
}

if (!isMainThread) {
  parentPort.postMessage(
    runGames(workerData.skill, workerData.from, workerData.to, workerData.ruleset),
  );
} else {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2)
    args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
  const games = Number(args.games ?? 1000);
  const skills = String(args.skills ?? "1,3,5,7,10")
    .split(",")
    .map(Number);
  const ruleset = args.ruleset ?? "base";
  const out =
    args.out ?? (ruleset === "base" ? "reports/bot-skill.md" : `reports/bot-skill-${ruleset}.md`);
  const workers = Math.max(1, availableParallelism() - 1);
  const run = (spec) =>
    new Promise((done, reject) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: spec });
      w.once("message", done);
      w.once("error", reject);
    });
  const rows = [];
  for (const skill of skills) {
    const chunk = Math.ceil(games / workers);
    const parts = [];
    for (let from = 0; from < games; from += chunk)
      parts.push(run({ skill, ruleset, from, to: Math.min(games, from + chunk) }));
    const done = await Promise.all(parts);
    const est = wilson(
      done.reduce((n, w) => n + w, 0),
      games,
    );
    rows.push({ skill, est });
  }
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const report = [
    "# Bot skill curve",
    "",
    `Adjustable bot vs. random, 2 players, ${ruleset} ruleset, ${games} games per skill, seats alternating.`,
    "Win rate is wins / games (a stalled game is not a win). 95% Wilson intervals.",
    `Reproduce: \`pnpm bot-skill${ruleset === "base" ? "" : ` --ruleset ${ruleset}`}\`.`,
    "",
    "| Skill | Win rate | 95% CI |",
    "|---|---|---|",
    ...rows.map(
      (r) => `| ${r.skill} | ${pct(r.est.value)} | ${pct(r.est.low)} to ${pct(r.est.high)} |`,
    ),
    "",
  ].join("\n");
  writeFileSync(resolve(root, out), report);
  console.log(report);
}
