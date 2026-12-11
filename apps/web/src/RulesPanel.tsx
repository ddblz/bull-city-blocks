/** The lobby's rules card (#185): the room's rules in a sentence, and the way into the rules screen. */
export function RulesPanel(props: {
  presetName: string;
  sentence: string;
  /** Every difference from the chosen preset, as lines. */
  changes: string[];
  host: boolean;
  onOpen: () => void;
}) {
  return (
    <section className="rules-panel" aria-labelledby="rules-h">
      <header>
        <h2 id="rules-h">Game rules</h2>
        <span className="tag">{props.presetName}</span>
      </header>
      <p>{props.sentence}</p>
      {props.changes.length > 0 && (
        <details>
          <summary>
            {props.changes.length} difference{props.changes.length === 1 ? "" : "s"} from{" "}
            {props.presetName}
          </summary>
          <ul>
            {props.changes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      <button type="button" onClick={props.onOpen}>
        {props.host ? "Change the rules" : "See the rules"}
      </button>
    </section>
  );
}
