import { type Feature, LEGEND, SHIELD } from "./map-background";
import "./map-background.css";

const SHIELD_PATH = "M-11 -9H11V3Q11 9 0 12Q-11 9 -11 3Z";

/**
 * The static background layer (#244). Put it first inside the map's `<svg>` so the tiles, pins and
 * route paint over it. It is decorative, so assistive tech skips it; the legend carries the names.
 */
export function MapBackground(props: { features: readonly Feature[] }) {
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a plain SVG group, nothing in it takes focus
    <g className="map-bg" aria-hidden="true" data-testid="map-bg">
      {props.features.map((f) => (
        <path
          key={f.id}
          className={`bg-${f.kind}`}
          data-testid={`map-bg-${f.id}`}
          d={f.d}
          transform={f.shift ? `translate(${f.shift[0]} ${f.shift[1]})` : undefined}
        />
      ))}
      {props.features.flatMap((f) =>
        f.shield
          ? [
              <g
                key={`${f.id}-shield`}
                className="bg-shield"
                transform={`translate(${f.shield.x} ${f.shield.y})`}
              >
                <path d={SHIELD_PATH} fill={SHIELD.fill} stroke={SHIELD.edge} strokeWidth={1.5} />
                <text y={4} fill={SHIELD.ink}>
                  {f.shield.label}
                </text>
              </g>,
            ]
          : [],
      )}
    </g>
  );
}

/** What each background line is, in words: a small key under the map. */
export function MapLegend() {
  return (
    <ul className="map-legend" aria-label="Map key: roads, creeks and trails">
      {LEGEND.map((l) => (
        <li key={l.id}>
          <svg viewBox="0 0 24 8" width="24" height="8" aria-hidden="true">
            <line className={`bg-${l.kind}`} x1="1" y1="4" x2="23" y2="4" />
          </svg>
          {l.name}
        </li>
      ))}
    </ul>
  );
}
