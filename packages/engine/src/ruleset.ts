import { z } from "zod";
import type { Result } from "./result";

/**
 * Ruleset schema (SPEC §5): every bold parameter in SPEC §3–4. Rulesets are JSON in
 * `rulesets/`; a variant `extends` another and applies dotted-path `overrides`.
 */

const count = z.number().int().min(0);

/** `win.total` when a ruleset leaves it out. */
export const DEFAULT_WIN_TOTAL = 5;

type WinRule = RuleSet["win"];

/** §3.2 the `"total"` target in force for `players` players (totalByPlayers, else total, else 5). */
export function winTotal(win: WinRule, players: number): number {
  const tier = win.totalByPlayers?.find(
    ({ players: [min, max] }) => players >= min && players <= max,
  );
  return tier?.total ?? win.total ?? DEFAULT_WIN_TOTAL;
}

/** Simulation metrics a variant's predictions can name (they match the sim's scalar metrics). */
export const PREDICTION_METRICS = [
  "stallRate",
  "comebackRate",
  "turnsToWin",
  "roundsToWin",
  "reshuffles",
] as const;

/**
 * A machine-checkable part of a variant's hypothesis (SPEC §5): over the given player counts,
 * the metric should come out lower, higher or the same as in the base ruleset.
 */
const PredictionSchema = z.strictObject({
  metric: z.enum(PREDICTION_METRICS),
  players: z.tuple([z.number().int().min(2), z.number().int().max(10)]),
  expect: z.enum(["lower", "higher", "same"]),
});
export type Prediction = z.infer<typeof PredictionSchema>;
const positive = z.number().int().positive();
/** `null` means unlimited (the SPEC's ∞). */
const maxTargets = positive.nullable();

export const RuleSetSchema = z.strictObject({
  id: z.string().min(1),
  description: z.string(),
  hypothesis: z.string().optional(),
  predictions: z.array(PredictionSchema).optional(),
  players: z.strictObject({ min: positive, max: positive }),
  /** §3.1 deck copies by player count: the first tier whose `maxPlayers` covers the count. */
  deckCopies: z.array(z.strictObject({ maxPlayers: positive, copies: positive })).min(1),
  hand: z.strictObject({ starting: count, limit: count }),
  draw: z.strictObject({ perTurn: count, emptyHand: count }),
  playsPerTurn: positive,
  districtsToWin: positive,
  /**
   * §3.2 step 4 win condition. `"districts"` (base): `districtsToWin` complete districts.
   * `"builds"`: `buildsToWin` Landmarks and Icons on complete districts.
   * `"total"`: complete districts plus builds reach `total`.
   */
  win: z
    .strictObject({
      require: z.enum(["districts", "builds", "total"]),
      buildsToWin: positive,
      /** `"total"` target; 5 when omitted (DEFAULT_WIN_TOTAL). */
      total: positive.optional(),
      /** `"total"` target by player count: the first entry whose range holds the count, else `total`. */
      totalByPlayers: z
        .array(z.strictObject({ players: z.tuple([positive, positive]), total: positive }))
        .optional(),
    })
    .default({ require: "districts", buildsToWin: 3 }),
  roundLimit: positive,
  payments: z.strictObject({ giveChange: z.boolean(), autoPay: z.boolean() }),
  /** §4.3: `onIncomplete` (default false) lets a Landmark or Icon go on any set, not only a complete one. */
  upgrades: z.strictObject({
    landmarkBonus: count,
    iconBonus: count,
    onIncomplete: z.boolean().optional(),
  }),
  autoPassDefault: z.boolean(),
  actions: z.strictObject({
    foodTruckRodeo: z.strictObject({ maxTargets }),
    assessment: z.strictObject({ cap: positive }),
    buyout: z.strictObject({ payCardValue: z.boolean() }),
    hostileTakeover: z.strictObject({ playCost: positive }),
  }),
  rent: z.strictObject({ pair: z.strictObject({ maxTargets }) }),
  clock: z.strictObject({
    onByDefault: z.boolean(),
    turnSeconds: positive,
    responseSeconds: positive,
  }),
  /** §5 deck overrides, applied to the content by applyDeckConfig. Keys are card / district ids. */
  deck: z.strictObject({
    /** Copies per deck copy. Non-property cards only. */
    counts: z.record(z.string(), count).default({}),
    values: z.record(z.string(), count).default({}),
    /** Rent ladder per district; its length must equal the set size. */
    rent: z.record(z.string(), z.array(count)).default({}),
  }),
});

export type RuleSet = z.infer<typeof RuleSetSchema>;

const VariantSchema = z.strictObject({
  id: z.string().min(1),
  extends: z.string().min(1),
  description: z.string(),
  hypothesis: z.string().optional(),
  predictions: z.array(PredictionSchema).optional(),
  overrides: z.record(z.string(), z.unknown()).default({}),
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Map-valued settings: an override may add a new key under these (checked against content later). */
const MAP_PATHS = new Set(["deck.counts", "deck.values", "deck.rent"]);

/** Optional settings (absent in base, with a default at the point of use): an override may add them. */
const OPTIONAL_PATHS = new Set(["win.total", "win.totalByPlayers", "upgrades.onIncomplete"]);

/** Sets `path` (e.g. "actions.foodTruckRodeo.maxTargets") in a copy of `target`. The path must exist. */
function applyOverride(target: unknown, path: string, value: unknown): Result<unknown> {
  const keys = path.split(".");
  const root: unknown = JSON.parse(JSON.stringify(target));
  let node: unknown = root;
  for (const [i, key] of keys.entries()) {
    const last = i === keys.length - 1;
    const isMapKey =
      last && (MAP_PATHS.has(keys.slice(0, -1).join(".")) || OPTIONAL_PATHS.has(path));
    if (!isObject(node) || (!Object.hasOwn(node, key) && !isMapKey)) {
      return { ok: false, error: `unknown override path "${path}"` };
    }
    if (last) node[key] = value;
    else node = node[key];
  }
  return { ok: true, value: root };
}

/**
 * Resolves ruleset `id` from already-parsed ruleset files (the caller does the I/O), following
 * the `extends` chain and applying each variant's overrides. Never throws.
 */
export function loadRuleset(id: string, files: readonly unknown[]): Result<RuleSet> {
  const byId = new Map<string, unknown>();
  for (const file of files) {
    const fileId = isObject(file) ? file.id : undefined;
    if (typeof fileId !== "string") return { ok: false, error: "every ruleset needs a string id" };
    if (byId.has(fileId)) return { ok: false, error: `duplicate ruleset id "${fileId}"` };
    byId.set(fileId, file);
  }

  const resolve = (current: string, chain: string[]): Result<RuleSet> => {
    if (chain.includes(current)) {
      return { ok: false, error: `extends cycle: ${[...chain, current].join(" → ")}` };
    }
    const file = byId.get(current);
    if (file === undefined) return { ok: false, error: `unknown ruleset "${current}"` };
    if (!isObject(file) || !("extends" in file)) {
      const parsed = RuleSetSchema.safeParse(file);
      if (parsed.success) return { ok: true, value: parsed.data };
      return { ok: false, error: `ruleset "${current}": ${z.prettifyError(parsed.error)}` };
    }

    const variant = VariantSchema.safeParse(file);
    if (!variant.success) {
      return { ok: false, error: `ruleset "${current}": ${z.prettifyError(variant.error)}` };
    }
    const parent = resolve(variant.data.extends, [...chain, current]);
    if (!parent.ok) return parent;
    const { id, description, hypothesis, predictions, overrides } = variant.data;
    let merged: unknown = { ...parent.value, id, description, hypothesis, predictions };
    for (const [path, value] of Object.entries(overrides)) {
      const next = applyOverride(merged, path, value);
      if (!next.ok) return { ok: false, error: `ruleset "${current}": ${next.error}` };
      merged = next.value;
    }
    const parsed = RuleSetSchema.safeParse(merged);
    if (parsed.success) return { ok: true, value: parsed.data };
    return { ok: false, error: `ruleset "${current}": ${z.prettifyError(parsed.error)}` };
  };

  return resolve(id, []);
}
