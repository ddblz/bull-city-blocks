import { type Content, loadRuleset } from "@bull-city-blocks/engine";
import type { ReactNode } from "react";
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

/** A rules section that can be folded away; open to start with. */
function Fold(props: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="fold" open={props.open ?? true}>
      <summary>{props.title}</summary>
      <div className="fold-body">{props.children}</div>
    </details>
  );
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
 * The rules panel in the lobby (#185, #233): start from a preset, tune a few plain-language
 * settings, and keep every number under Advanced. Guests get the same panel read-only. Edits go to
 * the room as they are made, so everyone sees them.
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
}) {
  const d = useRulesDraft({ ...props, onChange: (overrides) => props.onConfigure({ overrides }) });
  const preset = presetFor(props.ruleset);
  const overrides = props.host ? d.draft : props.overrides;
  const rules = resolveRules(props.files, props.ruleset, props.overrides);
  const presetRules = loadRuleset(props.ruleset, props.files);
  if (!presetRules.ok || !d.defaults)
    return <p className="error">{presetRules.ok ? "" : presetRules.error}</p>;
  const changes = changesFrom(d.defaults, overrides);
  const current = d.current;
  const tiers = (rules.ok ? (rules.value.win.totalByPlayers ?? []) : []).map(
    (t) => `At ${t.players[0]} to ${t.players[1]} players the target is ${t.total}.`,
  );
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
    <section className="rules-panel" aria-labelledby="rs-h">
      <header>
        <h2 id="rs-h">Game rules</h2>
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
      <div className="rs-body">
        <div className="rs-main">
          <Fold title="Start from">
            {props.host ? (
              PRESET_GROUPS.map((g) => (
                <section key={g.title} aria-label={g.title}>
                  <h4 className="preset-group">{g.title}</h4>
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
          </Fold>
          {props.host && (
            <Fold title="Tune it">
              <div className="tune">
                {[winControl(d.current("win.require")), ...TUNE.slice(1, 4)].map(row)}
                {rules.ok && rules.value.win.require === "total" && tiers.length > 0 && (
                  <p className="status" role="note">
                    {tiers.join(" ")} The stepper above sets the target at other sizes.
                  </p>
                )}
                {turnClock}
                {TUNE.slice(4).map(row)}
              </div>
            </Fold>
          )}
        </div>
        <div className="rs-side">
          <Fold title="Your game">
            <div className="your-game">
              <p>{rules.ok ? gameSentence(rules.value, props.clock) : ""}</p>
              <h4>
                {changes.length} difference{changes.length === 1 ? "" : "s"} from {preset.name}
              </h4>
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
          </Fold>
          {props.host && <RulesEditor files={props.files} content={props.content} d={d} />}
          {props.host && <VariantExport ruleset={props.ruleset} overrides={overrides} />}
        </div>
      </div>
    </section>
  );
}
