import { type Content, loadRuleset, parseContent, type RuleSet } from "@bull-city-blocks/engine";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import comboWin from "../../../rulesets/combo-win.json" with { type: "json" };
import { type ActionId, actionText } from "./action-text";
import { deckRows } from "./config-form";
import { victoryText } from "./rules-summary";

/**
 * Everything the instructions say with a number in it (#77), read from a ruleset and the content,
 * so the page can't drift from the rules. Pure.
 */
export function howToPlay(rules: RuleSet, content: Content) {
  const rows = deckRows(content, rules);
  const name = (id: string) => content.districts.find((d) => d.id === id)?.name ?? id;
  return {
    players: rules.players,
    districtsToWin: rules.districtsToWin,
    /** The win rule in words, with every player-count tier (from the ruleset, SPEC §3.2). */
    victory: victoryText(rules),
    comboWin: rules.win.require === "total",
    upgradesOnIncomplete: rules.upgrades.onIncomplete === true,
    startingHand: rules.hand.starting,
    handLimit: rules.hand.limit,
    draw: rules.draw.perTurn,
    drawIfEmpty: rules.draw.emptyHand,
    plays: rules.playsPerTurn,
    roundLimit: rules.roundLimit,
    landmark: rules.upgrades.landmarkBonus,
    icon: rules.upgrades.iconBonus,
    change: rules.payments.giveChange,
    turnSeconds: rules.clock.turnSeconds,
    responseSeconds: rules.clock.responseSeconds,
    districts: content.districts.map((d) => ({
      id: d.id,
      name: d.name,
      setSize: d.setSize,
      upgradable: d.upgradable,
      rent: rows.districts.find((r) => r.id === d.id)?.rent ?? d.rent,
    })),
    pairs: content.pairs.map(([a, b]) => `${name(a)} and ${name(b)}`),
    actions: rows.cards.flatMap((c) => {
      const card = content.cards.find((x) => x.id === c.id);
      return card?.kind === "action"
        ? [{ name: c.name, value: c.value, text: actionText(card.action as ActionId, rules) }]
        : [];
    }),
  };
}

/** The guide for the baseline rules, from the files in the repository (no server needed). */
export function baseGuide() {
  const rules = loadRuleset("base", [base]);
  const content = parseContent(durham);
  if (!rules.ok || !content.ok) throw new Error("the base rules or the content didn't load");
  return howToPlay(rules.value, content.value);
}

/** The guide for the ruleset new rooms start on (combo-win, #218). */
export function defaultGuide() {
  const rules = loadRuleset("combo-win", [base, comboWin]);
  const content = parseContent(durham);
  if (!rules.ok || !content.ok) throw new Error("the default rules or the content didn't load");
  return howToPlay(rules.value, content.value);
}
