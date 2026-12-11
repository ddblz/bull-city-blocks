import { show } from "./rules-summary";

/** A plain-language setting on the rules screen (#185). Its `paths` are the same override paths the Advanced form uses. */
export interface Control {
  label: string;
  hint: string;
  paths: string[];
  kind: "step" | "switch" | "cap";
  /** Steppers: the smallest value the schema accepts. */
  min?: number;
}

export const TUNE: readonly Control[] = [
  {
    label: "Districts to win",
    hint: "Complete districts that end the game.",
    paths: ["districtsToWin"],
    kind: "step",
    min: 1,
  },
  {
    label: "Cards drawn each turn",
    hint: "Draw this many at the start of a turn.",
    paths: ["draw.perTurn"],
    kind: "step",
    min: 0,
  },
  {
    label: "Plays per turn",
    hint: "Properties, cash and actions you may play.",
    paths: ["playsPerTurn"],
    kind: "step",
    min: 1,
  },
  {
    label: "Hand limit",
    hint: "Discard down to this at the end of a turn.",
    paths: ["hand.limit"],
    kind: "step",
    min: 0,
  },
  {
    label: "Change is given",
    hint: "Overpaying returns change.",
    paths: ["payments.giveChange"],
    kind: "switch",
  },
  {
    label: "Rent and Rodeo hit",
    hint: "Who one rent or Rodeo play can charge.",
    paths: ["actions.foodTruckRodeo.maxTargets", "rent.pair.maxTargets"],
    kind: "cap",
  },
];

/** The win-rule stepper: "Districts to win" only counts under Classic; the other rules use their own number (#228). */
export function winControl(require: unknown): Control {
  if (require === "total")
    return {
      label: "Total to win",
      hint: "Complete districts plus builds that end the game.",
      paths: ["win.total"],
      kind: "step",
      min: 1,
    };
  if (require === "builds")
    return {
      label: "Builds to win",
      hint: "Landmarks and Icons on complete districts that end the game.",
      paths: ["win.buildsToWin"],
      kind: "step",
      min: 1,
    };
  return TUNE[0] as Control;
}

/** The cap a host gets when they pick "Up to N" (the Advanced form's "unlimited" box starts at the same 4). */
const DEFAULT_CAP = 4;

export interface TuneProps {
  /** The value now, with the draft applied. */
  current: (path: string) => unknown;
  /** The chosen preset's value. */
  preset: (path: string) => unknown;
  changed: (path: string) => boolean;
  edit: (pairs: [string, unknown][]) => void;
}

/** A number with fewer/more buttons: the tune rows and the Advanced rows share it. */
export function Stepper(props: {
  label: string;
  value: unknown;
  min?: number | undefined;
  disabled?: boolean;
  onChange: (v: number | null) => void;
}) {
  const { label, value, min, disabled, onChange } = props;
  return (
    <span className="stepper">
      <button
        type="button"
        aria-label={`Fewer: ${label}`}
        disabled={disabled}
        onClick={() => onChange(Math.max(min ?? 0, Number(value) - 1))}
      >
        −
      </button>
      <input
        type="number"
        aria-label={label}
        min={min}
        disabled={disabled}
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      />
      <button
        type="button"
        aria-label={`More: ${label}`}
        disabled={disabled}
        onClick={() => onChange(Number(value) + 1)}
      >
        +
      </button>
    </span>
  );
}

export function Switch(props: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      role="switch"
      className="switch"
      aria-label={props.label}
      checked={props.checked}
      aria-checked={props.checked}
      onChange={(e) => props.onChange(e.target.checked)}
    />
  );
}

/** One row: label, hint, the control, and "Was: …" tinted gold when it differs from the preset. */
export function TuneRow({ c, ...p }: { c: Control } & TuneProps) {
  const [first = ""] = c.paths;
  const changed = c.paths.some(p.changed);
  const value = p.current(first);
  const cap = (c.paths.map(p.current).find((v) => v !== null) as number | undefined) ?? null;
  const set = (v: unknown) => p.edit(c.paths.map((path) => [path, v]));
  const id = `tune-${first}`;
  return (
    <div className={changed ? "tune-row changed" : "tune-row"}>
      <div className="tune-text">
        <span>{c.label}</span>
        <small>
          {c.hint}
          {changed && (
            <b className="was">
              {" "}
              Was: {[...new Set(c.paths.map((x) => show(p.preset(x))))].join(" / ")}
            </b>
          )}
        </small>
      </div>
      {c.kind === "step" && (
        <Stepper
          label={c.label}
          min={c.min}
          value={value}
          onChange={(v) => set(v === null ? null : v)}
        />
      )}
      {c.kind === "switch" && <Switch label={c.label} checked={value === true} onChange={set} />}
      {c.kind === "cap" && (
        <fieldset className="two-way">
          <legend className="sr-only">{c.label}</legend>
          <label>
            <input type="radio" name={id} checked={cap === null} onChange={() => set(null)} />
            <span>Everyone</span>
          </label>
          <label>
            <input
              type="radio"
              name={id}
              checked={cap !== null}
              onChange={() => set(DEFAULT_CAP)}
            />
            <span>Up to {cap ?? DEFAULT_CAP}</span>
          </label>
        </fieldset>
      )}
    </div>
  );
}
