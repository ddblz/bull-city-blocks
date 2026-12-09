import { SetBlock } from "./Blocks";
import { holdingsOf } from "./holdings";
import type { View } from "./types";

/** The viewer's payable bank cards, grouped by value: one stack per value, biggest first (#101). */
export function cashGroups(view: View, payable: readonly string[]): [number, string[]][] {
  const groups = new Map<number, string[]>();
  for (const card of holdingsOf(view, view.viewer).bank) {
    if (!payable.includes(card)) continue;
    const value = view.cards[card]?.value ?? 0;
    groups.set(value, [...(groups.get(value) ?? []), card]);
  }
  return [...groups].sort((a, b) => b[0] - a[0]);
}

/**
 * Everything the player can pay with, on one screen: cash and banked cards as stacks by value
 * ("$1 ×3", with + and − to add or remove one), and properties in their blocks, tapped to select.
 */
export function PayStacks(props: {
  view: View;
  payable: readonly string[];
  selected: readonly string[];
  setSelected: (cards: string[]) => void;
}) {
  const { view, payable, selected } = props;
  const toggle = (card: string) =>
    props.setSelected(
      selected.includes(card) ? selected.filter((c) => c !== card) : [...selected, card],
    );
  const pick = {
    can: (card: string) => payable.includes(card),
    why: () => "Can't pay with this",
    onPick: toggle,
    selected: (card: string) => selected.includes(card),
  };
  return (
    <div className="pay-stacks">
      <ul className="cash-stacks">
        {cashGroups(view, payable).map(([value, cards]) => {
          const chosen = cards.filter((c) => selected.includes(c));
          const open = cards.find((c) => !selected.includes(c));
          return (
            <li key={value} className="cash-stack">
              <span>
                ${value} ×{cards.length}
              </span>
              <button
                type="button"
                aria-label={`Remove one $${value}`}
                disabled={chosen.length === 0}
                onClick={() => chosen[0] && toggle(chosen[0])}
              >
                −
              </button>
              <output>{chosen.length}</output>
              <button
                type="button"
                aria-label={`Add one $${value}`}
                disabled={open === undefined}
                onClick={() => open && toggle(open)}
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
      {holdingsOf(view, view.viewer).sets.map((held) => (
        <SetBlock
          key={held.set.cards[0] ?? held.set.district}
          held={held}
          view={view}
          pick={pick}
        />
      ))}
    </div>
  );
}
