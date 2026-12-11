import { type Content, DEFAULT_WIN_TOTAL, loadRuleset } from "@bull-city-blocks/engine";
import { useEffect, useState } from "react";
import {
  deckRows,
  exportVariant,
  type Field,
  fieldLabel,
  formFields,
  resolveRules,
  SECTIONS,
  setOverride,
  valueAt,
  withDeckDefaults,
} from "./config-form";
import { Stepper, Switch } from "./tune";

type Overrides = Record<string, unknown>;

/** What differs from base, for everyone, in the lobby and during the game (#39). */
export function RulesSummary({ lines, open }: { lines: string[]; open?: boolean }) {
  return (
    <details className="rules" open={open}>
      <summary>
        {lines.length
          ? `Rules: ${lines.length} difference${lines.length === 1 ? "" : "s"} from base`
          : "Rules: base"}
      </summary>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

export type Draft = ReturnType<typeof useRulesDraft>;

/**
 * The host's draft of the room's overrides, shared by the tune controls and the Advanced form. Each
 * edit is sent as room overrides; the room validates them with the loader and its error is shown.
 * The draft keeps an invalid value visible until fixed.
 */
export function useRulesDraft(props: {
  files: readonly unknown[];
  content: Content;
  ruleset: string;
  overrides: Overrides;
  onChange: (overrides: Overrides) => void;
}) {
  const [draft, setDraft] = useState(props.overrides);
  useEffect(() => setDraft(props.overrides), [props.overrides]);
  const parent = loadRuleset(props.ruleset, props.files);
  // The chosen ruleset, with every card's and district's deck settings filled in from the content.
  const defaults = parent.ok ? withDeckDefaults(parent.value, props.content) : null;
  const apply = (next: Overrides) => {
    setDraft(next);
    props.onChange(next);
  };
  return {
    ruleset: props.ruleset,
    draft,
    parent,
    defaults,
    current: (path: string) => {
      const v = path in draft ? draft[path] : valueAt(defaults, path);
      // win.total is optional in the schema; the stepper and Advanced both show the default.
      return path === "win.total" ? (v ?? DEFAULT_WIN_TOTAL) : v;
    },
    /** Sets several paths at once (a control that owns two settings). */
    editAll: (pairs: [string, unknown][]) =>
      apply(pairs.reduce((o, [path, v]) => setOverride(o, defaults, path, v), draft)),
    undo: (path: string) =>
      apply(Object.fromEntries(Object.entries(draft).filter(([k]) => k !== path))),
    reset: () => apply({}),
    /** Drops the draft without sending anything (the room is being told something else). */
    clear: () => setDraft({}),
  };
}

/** "Advanced": every ruleset parameter (generated from RuleSetSchema), the deck table and the rent ladders. */
export function RulesEditor(props: { files: readonly unknown[]; content: Content; d: Draft }) {
  const { draft, current, editAll, parent } = props.d;
  if (!parent.ok) return <p className="error">{parent.error}</p>;
  const edit = (path: string, value: unknown) => editAll([[path, value]]);
  const resolved = resolveRules(props.files, props.d.ruleset, draft);
  const rows = deckRows(props.content, resolved.ok ? resolved.value : parent.value);
  const num = (path: string, label: string, disabled = false, min = 0) => (
    <Stepper
      label={label}
      min={min}
      disabled={disabled}
      value={current(path)}
      onChange={(v) => edit(path, v)}
    />
  );
  const input = (f: Field) => {
    const value = current(f.path);
    const label = `${fieldLabel(f.path)} (advanced)`;
    if (f.kind === "boolean")
      return <Switch label={label} checked={value === true} onChange={(on) => edit(f.path, on)} />;
    return (
      <span className="adv-input">
        {num(f.path, label, f.nullable && value === null, f.min)}
        {f.nullable && (
          <label className="unlimited">
            <input
              type="checkbox"
              checked={value === null}
              onChange={(e) => edit(f.path, e.target.checked ? null : 4)}
            />{" "}
            unlimited
          </label>
        )}
      </span>
    );
  };
  const fields = formFields(parent.value);
  return (
    <details className="section advanced">
      <summary>
        Advanced <small>Deck copies, card values, rent ladders, every number</small>
      </summary>
      <div className="editor">
        {SECTIONS.map((section) => (
          <details key={section} className="section">
            <summary>{section}</summary>
            <div className="tune">
              {fields
                .filter((f) => f.section === section)
                .map((f) => (
                  <div key={f.path} className={f.path in draft ? "tune-row changed" : "tune-row"}>
                    <div className="tune-text">
                      <span>{fieldLabel(f.path)}</span>
                    </div>
                    {input(f)}
                  </div>
                ))}
            </div>
          </details>
        ))}
        <details className="section">
          <summary>Deck: card copies and values</summary>
          <div className="tune">
            {rows.cards.map((c) => (
              <div key={c.id} className="tune-row">
                <div className="tune-text">
                  <span>{c.name}</span>
                  <small>{c.kind}</small>
                </div>
                <div className="deck-field">
                  <small>Copies</small>
                  {num(`deck.counts.${c.id}`, `${c.name} copies`, !c.countEditable)}
                </div>
                <div className="deck-field">
                  <small>Value $</small>
                  {num(`deck.values.${c.id}`, `${c.name} value`)}
                </div>
              </div>
            ))}
          </div>
        </details>
        <details className="section">
          <summary>District rent ladders</summary>
          <div className="tune">
            {rows.districts.map((d) => (
              <div key={d.id} className="tune-row">
                <div className="tune-text">
                  <span>{d.name}</span>
                  <small>Rent with 1, 2, 3… cards in the set</small>
                </div>
                {d.rent.map((step, i) => (
                  <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: a ladder's steps are fixed by its set size
                    key={i}
                    className="deck-field"
                  >
                    <small>{i + 1}</small>
                    <Stepper
                      label={`${d.name} rent with ${i + 1} cards`}
                      min={0}
                      value={step}
                      onChange={(v) => edit(`deck.rent.${d.id}`, d.rent.with(i, v ?? 0))}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </details>
      </div>
    </details>
  );
}

/** "Save as a variant": the room's rules as a `rulesets/<id>.json` for a variant PR. */
export function VariantExport(props: { ruleset: string; overrides: Overrides }) {
  const [variant, setVariant] = useState({ id: "my-variant", description: "" });
  return (
    <details className="section">
      <summary>
        Save as a variant <small>For the sim lab and a pull request</small>
      </summary>
      <label>
        Id{" "}
        <input
          value={variant.id}
          onChange={(e) => setVariant({ ...variant, id: e.target.value })}
        />
      </label>
      <label>
        Description{" "}
        <input
          value={variant.description}
          onChange={(e) => setVariant({ ...variant, description: e.target.value })}
        />
      </label>
      <textarea
        readOnly
        rows={8}
        aria-label="Variant file"
        value={exportVariant(variant.id, props.ruleset, props.overrides, variant.description)}
      />
      <p className="status">
        Save as <code>rulesets/{variant.id}.json</code> in a variant PR, with a hypothesis and
        predictions. It still needs its sim report (<code>pnpm sim</code>, CLAUDE.md rule 7).
      </p>
    </details>
  );
}
