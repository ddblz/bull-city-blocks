import { whatCounts, winProgress } from "./table-summary";
import type { View } from "./types";

/** Your own progress toward winning (#236), worded and counted as an opponent's is (winProgress). */
export function MyProgress(props: {
  player: View["players"][number];
  view: View;
  label?: boolean;
}) {
  const { player, view } = props;
  const help = whatCounts(player, view);
  return (
    <span className="my-progress" title={help}>
      <span>{winProgress(player, view).detail}</span>
      {props.label && <small className="my-progress__what"> {help}</small>}
    </span>
  );
}
