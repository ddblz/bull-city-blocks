import { type Content, DEFAULT_WIN_TOTAL, loadRuleset } from "@bull-city-blocks/engine";
import { useRef } from "react";
import { artUrl } from "./card-art";
import { resolveRules, valueAt } from "./config-form";
import { isRecommended, PRESET_GROUPS, type Preset, presetFor } from "./presets";
import { RulesEditor, useRulesDraft, VariantExport } from "./RulesEditor";
import { changesFrom, gameSentence } from "./rules-summary";
import { TUNE, TuneRow, winControl } from "./tune";

type Overrides = Record<string, unknown>;
export interface Configure {
  ruleset?: string;
  overrides?: Overrides;
  clock?: boolean;
}

/** One "Start from" card: its picture, name and blurb; the chosen one is outlined and tagged. */
function PresetCard(props: { p: Preset; selected: boolean; onPick?: () => void }) {
  const { p, selected } = props;
  const body = (
    <>
      {selected && <span className="selected-tag">Selected</span>}
      {artUrl(p.art) && <img src={artUrl(p.art)} alt="" width={96} height={72} />}
      <b>
        {p.name}
        {isRecommended(p.id) && <span className="rec-tag">Recommended</span>}
      </b>
      <span>{p.blurb}</span>
    </>
  );
  const cls = selected ? "preset selected" : "preset";
  return props.onPick ? (
    <button type="button" className={cls} aria-pressed={selected} onClick={props.onPick}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * The rules screen (#185): start from a preset, tune a few plain-language settings, and keep every
 * number under Advanced. Guests get the same screen read-only. Edits go to the room as they are
 * made; "Back to lobby" puts the rules back as they were when the screen opened.
 */
export function RulesScreen(props: {
  files: readonly unknown[];
  content: Content;
  ruleset: string;
  overrides: Overrides;
  clock: boolean;
  host: boolean;
  /** The room's last error, shown next to the value that caused it. */
  error?: string | null;
  onConfigure: (c: Configure) => void;
  onClose: () => void;
}) {
  const opened = useRef({ ruleset: props.ruleset, overrides: props.overrides, clock: props.clock });
  const d = useRulesDraft({ ...props, onChange: (overrides) => props.onConfigure({ overrides }) });
  const preset = presetFor(props.ruleset);
  const overrides = props.host ? d.draft : props.overrides;
  const rules = resolveRules(props.files, props.ruleset, props.overrides);
  const presetRules = loadRuleset(props.ruleset, props.files);
  if (!presetRules.ok || !d.defaults)
    return <p className="error">{presetRules.ok ? "" : presetRules.error}</p>;
  const changes = changesFrom(d.defaults, overrides);
  const back = () => {
    const o = opened.current;
    const same =
      o.ruleset === props.ruleset &&
      o.clock === props.clock &&
      JSON.stringify(o.overrides) === JSON.stringify(props.overrides);
    if (!same) props.onConfigure(o);
    props.onClose();
  };
  const current = (path: string) =>
    path === "win.total" ? (d.current(path) ?? DEFAULT_WIN_TOTAL) : d.current(path);
  const row = (c: (typeof TUNE)[number]) => (
    <TuneRow
      key={c.label}
      c={c}
      current={current}
      preset={(path) => valueAt(d.defaults, path)}
      changed={(path) => path in d.draft}
      edit={d.editAll}
    />
  );
  const turnClock = (
    <div
      className={
        props.clock !== presetRules.value.clock.onByDefault ? "tune-row changed" : "tune-row"
      }
    >
      <div className="tune-text">
        <span>Turn clock</span>
        <small>
          {props.clock
            ? `${presetRules.value.clock.turnSeconds} s a turn, ${presetRules.value.clock.responseSeconds} s to respond.`
            : "Off: take as long as you like."}
        </small>
      </div>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label="Turn clock"
        checked={props.clock}
        aria-checked={props.clock}
        onChange={(e) => props.onConfigure({ clock: e.target.checked })}
      />
    </div>
  );
  return (
    <section className="rules-screen" aria-labelledby="rs-h">
      <header>
        <h1 id="rs-h">Game rules</h1>
        <p>
          {props.host
            ? "You are the host. Everyone sees these rules."
            : "Only the host can change these rules."}
        </p>
      </header>
      {props.error && (
        <p role="alert" className="error">
          {props.error}
        </p>
      )}
      <div className="rs-grid">
        <div className="rs-main">
          <h2>Start from</h2>
          {props.host ? (
            PRESET_GROUPS.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h3 className="preset-group">{g.title}</h3>
                <div className="presets">
                  {g.presets.map((p) => (
                    <PresetCard
                      key={p.id}
                      p={p}
                      selected={p.id === props.ruleset}
                      onPick={() => {
                        d.clear();
                        props.onConfigure({ ruleset: p.id, overrides: {} });
                      }}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="presets">
              <PresetCard p={preset} selected />
              {changes.length > 0 && (
                <div className="preset mix">
                  <b>Your own mix</b>
                  <span>
                    {changes.length} change{changes.length === 1 ? "" : "s"} from {preset.name}.
                  </span>
                </div>
              )}
            </div>
          )}
          {props.host && changes.length > 0 && (
            <div className="presets">
              <div className="preset mix">
                <b>Your own mix</b>
                <span>
                  {changes.length} change{changes.length === 1 ? "" : "s"} from {preset.name}.
                </span>
              </div>
            </div>
          )}
          {props.host && (
            <>
              <h2>Tune it</h2>
              <div className="tune">
                {[winControl(d.current("win.require")), ...TUNE.slice(1, 4)].map(row)}
                {turnClock}
                {TUNE.slice(4).map(row)}
              </div>
            </>
          )}
        </div>
        <aside className="rs-side">
          <div className="your-game">
            <h2>Your game</h2>
            <p>{rules.ok ? gameSentence(rules.value, props.clock) : ""}</p>
            <h3>
              {changes.length} difference{changes.length === 1 ? "" : "s"} from {preset.name}
            </h3>
            <ul>
              {changes.map((c) => (
                <li key={c.path}>
                  <span className="chip">
                    {c.label}: {c.now} <i>(was {c.was})</i>
                    {props.host && (
                      <button
                        type="button"
                        aria-label={`Undo ${c.label}`}
                        onClick={() => d.undo(c.path)}
                      >
                        ×
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {props.host && (
              <button type="button" disabled={changes.length === 0} onClick={d.reset}>
                Reset to {preset.name}
              </button>
            )}
          </div>
          {props.host && <RulesEditor files={props.files} content={props.content} d={d} />}
          {props.host && <VariantExport ruleset={props.ruleset} overrides={overrides} />}
        </aside>
      </div>
      <footer className="rs-buttons">
        <button type="button" onClick={props.host ? back : props.onClose}>
          Back to lobby
        </button>
        {props.host && (
          <button type="button" className="primary" onClick={props.onClose}>
            Use these rules
          </button>
        )}
      </footer>
    </section>
  );
}
