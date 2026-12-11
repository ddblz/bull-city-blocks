import type { Move } from "@bull-city-blocks/engine";
import { argmax, scoreMoves } from "./greedy";
import type { Policy } from "./policy";

const MIN_SKILL = 1;
const MAX_SKILL = 10;
export const DEFAULT_SKILL = 5;

/** Whether `skill` is an integer from 1 to 10. */
export function isSkill(skill: unknown): skill is number {
  return (
    Number.isInteger(skill) && (skill as number) >= MIN_SKILL && (skill as number) <= MAX_SKILL
  );
}

/**
 * The softmax temperature for a skill, in the units of `scoreMoves` (priority tiers are 10
 * apart). Skill 1 is hot enough to be nearly uniform; each step cools it, and skill 10 is 0: greedy.
 */
function skillTemperature(skill: number): number {
  if (skill >= MAX_SKILL) return 0;
  return 10 ** (4 - (skill - MIN_SKILL) / 2);
}

/**
 * A bot of adjustable skill (1–10): it scores every legal move like greedy, then picks by a softmax
 * at the skill's temperature. Low skill is almost a uniform draw; skill 10 is exactly greedy. It
 * draws from the seeded Rng, so a seed replays identically.
 */
export function adjustable(skill: number): Policy {
  if (!isSkill(skill)) throw new RangeError(`skill must be an integer from 1 to 10, got ${skill}`);
  const temperature = skillTemperature(skill);
  return (view, legal, rng) => {
    // Drawing is forced, so it takes no random draw: seeded games play as they did before #222.
    if (legal[0]?.type === "draw") return legal[0];
    const scores = scoreMoves(view, legal);
    if (temperature === 0) return legal[argmax(scores)] as Move;
    const top = scores[argmax(scores)] as number;
    const weights = scores.map((s) => Math.exp((s - top) / temperature));
    const total = weights.reduce((a, b) => a + b, 0);
    let draw = (rng.int(1 << 30) / (1 << 30)) * total;
    for (let i = 0; i < weights.length; i++) {
      draw -= weights[i] as number;
      if (draw < 0) return legal[i] as Move;
    }
    return legal[argmax(scores)] as Move;
  };
}
