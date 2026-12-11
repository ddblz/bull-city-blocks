import { useState } from "react";
import { districtName } from "./card";
import { artUrl } from "./card-art";
import { districtColor, districtText } from "./district-colors";
import { GLYPHS } from "./MapPanel";
import { type Build, builtCards, highlight } from "./map-builds";
import { PINS } from "./map-data";
import { AREAS, HOUSES, LAKE, ROADS, SCENE, spots, TILTS, TREES } from "./map-scene";
import type { View } from "./types";
import "./builds-map.css";

const CROWN = "M-7 -2L-5 -22L-2 -14L0 -24L2 -14L5 -22L7 -2Z";
const short = (name: string) => (name.length > 16 ? `${name.slice(0, 15)}…` : name);
const label = (b: Build, name: string, view: View) =>
  `Built by ${name} on ${districtName(b.district, view)}`;

/** A card's picture, or its plain icon face when it has no art file. */
function Picture(props: { card: string; w: number; h: number }) {
  const { card, w, h } = props;
  const url = artUrl(card);
  if (url) return <image href={url} x={-w / 2} y={-h / 2} width={w} height={h} />;
  const glyph = PINS.find((p) => p.card === card)?.glyph ?? "hall";
  return (
    <g>
      <rect className="plain" x={-w / 2} y={-h / 2} width={w} height={h} rx={5} />
      <path className="pin-glyph" d={GLYPHS[glyph]} transform={`scale(${w / 28})`} />
    </g>
  );
}

/**
 * The end-of-game keepsake (#179): a storybook Durham where every built Landmark and Icon is its own
 * card art, the winner's builds are gold, and two text lists say the same in words. A novelty, not a
 * play aid; the public tableaux are all it reads.
 */
export function BuildsMap(props: {
  view: View;
  winner: string | null;
  nameOf: (player: string) => string;
}) {
  const { view, winner, nameOf } = props;
  const [picked, setPicked] = useState<Build | null>(null);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const builds = builtCards(view);
  const gold = highlight(view, builds, winner);
  const place = new Map<string, { x: number; y: number; w: number; tilt: number; i: number }>();
  builds.forEach((b, i) => {
    const area = AREAS.find((a) => a.id === b.district);
    const here = builds.filter((x) => x.district === b.district);
    const spot = area && spots(area, here.length)[here.indexOf(b)];
    if (spot) place.set(b.card, { ...spot, tilt: TILTS[i % TILTS.length] ?? 0, i });
  });
  const route = gold.builds.flatMap((b) => place.get(b.card) ?? []);
  const winnerName = winner ? nameOf(winner) : "";
  const row = (b: Build) => (
    <li key={b.card}>
      <svg className="thumb" viewBox="-30 -22 60 44" aria-hidden="true">
        <Picture card={b.card} w={56} h={42} />
      </svg>
      <span>
        <strong>{b.name}</strong> · {b.kind} · {districtName(b.district, view)}
      </span>
    </li>
  );
  return (
    <div className="builds-map" data-still={still ? "" : undefined}>
      <section
        className="builds-scroll"
        aria-label="Map of Durham with every built Landmark and Icon"
      >
        <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}>
          <title>Durham, with every built Landmark and Icon</title>
          <g className="scene">
            <path className="water" d={ROADS.river} />
            <path className="water thin" d={ROADS.creek} />
            <ellipse className="lake" cx={LAKE.cx} cy={LAKE.cy} rx={LAKE.rx} ry={LAKE.ry} />
            {[ROADS.freeway, ROADS.mainStreet].map((d) => (
              <g key={d} className="road">
                <path className="edge" d={d} />
                <path className="fill" d={d} />
              </g>
            ))}
            <path className="rail" d={ROADS.rail} />
            {TREES.map(([x, y]) => (
              <g key={`t${x},${y}`} transform={`translate(${x} ${y})`}>
                <rect className="trunk" x={-1.5} y={2} width={3} height={7} />
                <circle className="leaf" r={7} />
              </g>
            ))}
            {HOUSES.map(([x, y]) => (
              <path
                key={`h${x},${y}`}
                className="house"
                transform={`translate(${x} ${y})`}
                d="M-7 6V-2L0-8L7-2V6Z"
              />
            ))}
          </g>
          {AREAS.map((a) => {
            const won = gold.districts.includes(a.id);
            const name = districtName(a.id, view);
            return (
              <g key={a.id} className={won ? "area is-won" : "area"}>
                <rect x={a.x} y={a.y} width={a.w} height={a.h} rx={14} fill={districtColor(a.id)} />
                <rect
                  className="ribbon"
                  x={a.x + 8}
                  y={a.y + 7}
                  width={name.length * 6.4 + 14}
                  height={18}
                  rx={9}
                  fill={districtColor(a.id)}
                />
                <text x={a.x + 15} y={a.y + 20} fill={districtText(a.id)}>
                  {name}
                </text>
                {won && (
                  <path
                    className="crown"
                    d={CROWN}
                    transform={`translate(${a.x + a.w - 16} ${a.y + 24})`}
                  />
                )}
              </g>
            );
          })}
          {route.length > 1 && (
            <polyline className="route" points={route.map((p) => `${p.x},${p.y}`).join(" ")} />
          )}
          {builds.map((b) => {
            const at = place.get(b.card);
            if (!at) return null;
            const n = gold.builds.indexOf(b) + 1;
            const h = at.w * 0.75;
            const s = n ? 1.12 : 1;
            const name = nameOf(b.player);
            const choose = () => setPicked(b);
            return (
              <g
                key={b.card}
                className={n ? "build is-gold" : "build"}
                style={{ "--i": at.i } as React.CSSProperties}
                transform={`translate(${at.x} ${at.y})`}
              >
                {/* biome-ignore lint/a11y/useSemanticElements: SVG has no button element */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={label(b, name, view)}
                  onClick={choose}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && choose()}
                >
                  <g transform={`rotate(${at.tilt}) scale(${s})`}>
                    {n > 0 && <circle className="sunburst" r={at.w * 0.72} />}
                    <rect
                      className="shadow"
                      x={-at.w / 2 + 2}
                      y={-h / 2 + 3}
                      width={at.w}
                      height={h}
                      rx={5}
                    />
                    <Picture card={b.card} w={at.w} h={h} />
                    <rect
                      className="frame"
                      x={-at.w / 2}
                      y={-h / 2}
                      width={at.w}
                      height={h}
                      rx={5}
                    />
                    <text className="tag" y={h / 2 + 11}>
                      {short(b.name)}
                    </text>
                    <g transform={`translate(${-at.w / 2} ${-h / 2})`}>
                      <circle className="badge" r={8} />
                      <text className="badge-n" y={3.5}>
                        {b.seat}
                      </text>
                    </g>
                    {n > 0 && (
                      <>
                        <path
                          className="crown"
                          d={CROWN}
                          transform={`translate(0 ${-h / 2 + 2}) scale(0.9)`}
                        />
                        <g transform={`translate(${at.w / 2} ${-h / 2})`}>
                          <circle className="order" r={8} />
                          <text className="badge-n" y={3.5}>
                            {n}
                          </text>
                        </g>
                      </>
                    )}
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </section>
      <p className="picked" aria-live="polite">
        {picked
          ? `${picked.name}: ${label(picked, nameOf(picked.player), view)}`
          : "Tap a card to see who built it."}
      </p>
      {gold.builds.length > 0 && (
        <section>
          <h3>The winning builds</h3>
          <p className="why">
            {winnerName}&rsquo;s complete districts:{" "}
            {gold.districts.map((d) => districtName(d, view)).join(", ")}.
          </p>
          <ol className="build-list">{gold.builds.map(row)}</ol>
        </section>
      )}
      <section>
        <h3>Everyone&rsquo;s builds</h3>
        {view.players.map((p) => {
          const mine = builds.filter((b) => b.player === p.id);
          return (
            <div key={p.id}>
              <h4>{nameOf(p.id)}</h4>
              {mine.length ? (
                <ul className="build-list">{mine.map(row)}</ul>
              ) : (
                <p className="why">No Landmarks or Icons built.</p>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
