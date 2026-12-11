import "./stacked-holdings.css";
import { BankBlock, type CardPick, SetBlock } from "./Blocks";
import { holdingsOf } from "./holdings";
import type { View } from "./types";

/**
 * Everything a player has on the table (#254): one overlapped stack per set plus one for the bank,
 * wrapping in a row-flow grid so many sets fit without scrolling. Used by every pick box.
 */
export function StackedHoldings(props: {
  view: View;
  player: string;
  pick?: CardPick | undefined;
}) {
  const { sets, bank, bankTotal } = holdingsOf(props.view, props.player);
  if (sets.length === 0 && bank.length === 0) return <p className="blocks__empty">Nothing yet.</p>;
  return (
    <div className="holdings">
      {sets.map((held) => (
        <SetBlock
          key={held.set.cards[0] ?? held.set.district}
          held={held}
          view={props.view}
          pick={props.pick}
        />
      ))}
      {bank.length > 0 && (
        <BankBlock cards={bank} total={bankTotal} view={props.view} pick={props.pick} />
      )}
    </div>
  );
}
