import type { CSSProperties } from "react";
import { districtName } from "./card";
import { Dialog } from "./Dialog";
import { districtColor, districtText } from "./district-colors";
import {
  districtHolders,
  type Glyph,
  type Holder,
  holderText,
  litCards,
  MAP_SIZE,
  PINS,
  TILES,
} from "./map-data";
import type { View } from "./types";

const short = (name: string) => (name.length > 10 ? `${name.slice(0, 9)}…` : name);
/** A pin's name wrapped to short lines, so it fits under its drawing. */
const pinLines = (name: string) =>
  name.split(" ").reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < 13)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
const MAX_LINES = 3;
/** A long district name goes on two lines, split at its last space. */
const nameLines = (name: string) => {
  const cut = name.length > 12 ? name.lastIndexOf(" ") : -1;
  return cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name];
};

/** Strokes for each pin drawing, in a 16 by 16 box centred on the pin. */
export const GLYPHS: Record<Glyph, string> = {
  tower: "M-2 8V-4L0-9L2-4V8M-5 8H5",
  dome: "M-7 8V0A7 7 0 0 1 7 0V8M-9 8H9M0-7V-10",
  hall: "M-7 8V-1L0-7L7-1V8M-3 8V2H3V8",
  field: "M-8 6L0-6L8 6ZM-8 6H8M0-6V-10",
  tree: "M0 8V0M0-8A5 5 0 1 1 0 2A5 5 0 1 1 0-8",
  bridge: "M-8 2H8M-6 2A6 6 0 0 1 6 2M-8 6H8",
  clock: "M0-8A8 8 0 1 1 0 8A8 8 0 1 1 0-8M0-4V0L4 2",
  stack: "M-6 8V-4H-2V8M2 8V-8H6V8M-8 8H8",
  arch: "M-7 8V-2A7 7 0 0 1 7-2V8M-4 8V-1A4 4 0 0 1 4-1V8",
  bull: "M-8-6C-6-2-4-3-3-3H3C4-3 6-2 8-6M-3-3V4H3V-3M-3 8V4M3 8V4",
  stage: "M-8-4H8L6 8H-6ZM-8-4L0-9L8-4",
  cross: "M0-8V8M-5-3H5",
};

/** "Neighborhoods" (#62): who is winning which district, from public tableaux only. */
export function MapPanel(props: {
  view: View;
  nameOf: (player: string) => string;
  onClose: () => void;
}) {
  const { view, nameOf } = props;
  const holders = districtHolders(view);
  const lit = litCards(view);
  const line = (h: Holder, name: (p: string) => string) => holderText(h, name(h.player));
  return (
    <Dialog label="Neighborhoods" onClose={props.onClose}>
      <section className="map-panel">
        <h2>Neighborhoods</h2>
        <svg
          className="durham-map"
          viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
          role="img"
          aria-label="Schematic map of the 14 districts and who holds each. The text version is below."
        >
          <g className="map-land">
            <path className="map-river" d="M0 120C80 126 160 130 260 128S440 124 520 128" />
            <path className="map-creek" d="M180 130C190 200 196 240 190 300S200 400 210 480" />
            <path className="map-freeway" d="M0 580C120 540 180 430 260 410S440 350 520 340" />
            <path className="map-rail" d="M120 750C190 640 200 520 250 430S400 300 520 230" />
          </g>
          {TILES.map((t) => {
            const list = holders[t.id] ?? [];
            const owner = list.find((h) => h.full);
            const partial = list.filter((h) => !h.full);
            const lines = owner
              ? [
                  line(owner, (p) => short(nameOf(p))),
                  ...(partial.length ? [`${partial.length} partial`] : []),
                ]
              : partial.length > MAX_LINES
                ? [
                    ...partial.slice(0, MAX_LINES - 1).map((h) => line(h, (p) => short(nameOf(p)))),
                    `+${partial.length - MAX_LINES + 1} more`,
                  ]
                : partial.map((h) => line(h, (p) => short(nameOf(p))));
            const title = nameLines(districtName(t.id, view));
            const style = {
              "--d": districtColor(t.id),
              "--on-d": districtText(t.id),
            } as CSSProperties;
            return (
              <g key={t.id} className={owner ? "tile is-filled" : "tile"} style={style}>
                <rect className="tile-bg" x={t.x} y={t.y} width={t.w} height={t.h} rx={6} />
                {title.map((text, i) => (
                  <text key={text} className="tile-name" x={t.x + 7} y={t.y + 15 + i * 12}>
                    {text}
                  </text>
                ))}
                {lines.map((text, i) => (
                  <text
                    key={text}
                    className="tile-line"
                    x={t.x + 7}
                    y={t.y + 32 + (title.length - 1) * 12 + i * 14}
                  >
                    {text}
                  </text>
                ))}
              </g>
            );
          })}
          {PINS.map((p) => {
            const name = p.name;
            const on = lit.has(p.card);
            return (
              <g
                key={p.card}
                className={on ? "pin is-lit" : "pin"}
                transform={`translate(${p.x} ${p.y})`}
                data-card={p.card}
              >
                <title>{`${name}${on ? " (built)" : ""}`}</title>
                <circle className="pin-bg" r={11} />
                <path className="pin-glyph" d={GLYPHS[p.glyph]} transform="scale(0.8)" />
                {pinLines(name).map((text, i) => (
                  <text key={text} className="pin-label" y={22 + i * 9}>
                    {text}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
        <details>
          <summary>Text version</summary>
          <ul className="map-list">
            {TILES.map((t) => (
              <li key={t.id}>
                <strong>{districtName(t.id, view)}</strong>:{" "}
                {holders[t.id]?.map((h) => line(h, nameOf)).join(", ") ?? "nobody yet"}
              </li>
            ))}
          </ul>
        </details>
        <button type="button" onClick={props.onClose}>
          Close
        </button>
      </section>
    </Dialog>
  );
}
