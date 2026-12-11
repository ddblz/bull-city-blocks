import { useMemo } from "react";
import { districtColor } from "./district-colors";
import { defaultGuide } from "./how-to-play";
import "./landing.css";

const SECTIONS = [
  ["goal", "The goal"],
  ["turn", "Your turn"],
  ["cards", "What a card can do"],
  ["paying", "Paying"],
  ["rent", "Rent"],
  ["actions", "Actions and Appeals"],
  ["upgrades", "Landmarks and Icons"],
  ["districts", "The districts"],
  ["clock", "The turn clock"],
  ["first", "Your first turn"],
] as const;

/** The instructions (#77). Every number comes from the ruleset and the content (how-to-play.ts). */
export function HowToPlay() {
  const g = useMemo(defaultGuide, []);
  const noUpgrades = g.districts.filter((d) => !d.upgradable).map((d) => d.name);
  const section = (id: string, title: string, ...body: React.ReactNode[]) => (
    <section id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{title}</h2>
      {body}
    </section>
  );
  return (
    <main className="page landing how-to-play">
      <p>
        <a href="#/">Back to the start</a>
      </p>
      <h1>How to play</h1>
      <nav aria-label="On this page">
        <ol className="toc">
          {SECTIONS.map(([id, title]) => (
            <li key={id}>
              <button
                type="button"
                className="link"
                onClick={() => document.getElementById(id)?.scrollIntoView({ block: "start" })}
              >
                {title}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {section(
        "goal",
        "The goal",
        <p key="a">
          Collect the districts of Durham. A district is <strong>complete</strong> when you hold a
          full set of its property cards; each district has its own set size.{" "}
          {g.comboWin
            ? "Each complete district and each Landmark or Icon you hold counts one toward the total. "
            : ""}
          <strong>{g.victory}</strong> You win on the spot, even in the middle of someone else's
          turn. Two complete sets of the same district count once.
        </p>,
      )}
      {section(
        "turn",
        "Your turn",
        <ol key="a">
          <li>
            <strong>Tap the draw pile</strong> to draw {g.draw} cards ({g.drawIfEmpty} if your hand
            is empty).
          </li>
          <li>
            <strong>Play</strong> up to {g.plays} cards, one play each.
          </li>
          <li>
            <strong>Discard</strong> down to {g.handLimit} cards if you hold more.
          </li>
        </ol>,
        <p key="b">You start with {g.startingHand} cards. Only your hand is secret.</p>,
      )}
      {section(
        "cards",
        "What a card can do",
        <ul key="a">
          <li>
            <strong>Put it down.</strong> A property goes in front of you, in a set with the other
            cards of its district. A <em>wild</em> counts as either of the two districts on it, and
            you can move your wilds around once each per turn. Every complete set needs at least one
            ordinary property.
          </li>
          <li>
            <strong>Bank it.</strong> Any card can go in your bank, counting as cash for its value.
            Everyone can see your bank and your sets.
          </li>
          <li>
            <strong>Use it.</strong> Action and rent cards do what they say, then go to the discard
            pile.
          </li>
        </ul>,
      )}
      {section(
        "paying",
        "Paying",
        <p key="a">
          When you owe money, pay with any mix of cards from your bank and your sets, never from
          your hand.{" "}
          {g.change ? "Change is given." : "No change is given, so paying too much is lost."} If you
          can't cover it, you pay everything you have and the rest is forgiven. Cash goes to the
          other player's bank; properties go into their sets.
        </p>,
        <p key="b">
          Turn on <strong>Autopay</strong> at the table and the game pays for you: it overpays as
          little as it can, spends cash before properties, and uses the fewest cards. Leave it off
          to choose the cards yourself.
        </p>,
      )}
      {section(
        "rent",
        "Rent",
        <p key="a">
          What a district charges depends on how many of its properties you hold (see the table
          below). A rent card makes the other players pay you rent for one of your districts; the
          pairs are {g.pairs.join("; ")}. A Wild Rent card makes one player of your choice pay for
          any district. Play Rent Hike with a rent card to double it.
        </p>,
      )}
      {section(
        "actions",
        "Actions and Appeals",
        <ul key="a" className="actions">
          {g.actions.map((a) => (
            <li key={a.name}>
              <strong>{a.name}</strong> (${a.value}): {a.text}
            </li>
          ))}
        </ul>,
        <p key="b">
          When an action is aimed at you, you may answer with an Appeal from your hand. The attacker
          may Appeal your Appeal, and so on; whoever played the last Appeal wins the exchange.{" "}
          <strong>Auto-pass</strong> accepts actions for you when you hold no Appeal; turn it off to
          be asked every time.
        </p>,
      )}
      {section(
        "upgrades",
        "Landmarks and Icons",
        <p key="a">
          Put a <strong>Landmark</strong> on one of your {g.upgradesOnIncomplete ? "" : "complete "}
          districts to add ${g.landmark} to its rent. A district that has a Landmark can take an{" "}
          <strong>Icon</strong>, adding ${g.icon} more.{" "}
          {noUpgrades.length > 0 && `${noUpgrades.join(" and ")} can't take upgrades. `}
          {g.upgradesOnIncomplete
            ? "If a district is emptied or taken, for example by Hostile Takeover, its upgrades go to your bank."
            : "If a district stops being complete, for example because you paid with one of its properties, its upgrades go to your bank."}
        </p>,
      )}
      {section(
        "districts",
        "The districts",
        <div key="a" className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">District</th>
                <th scope="col">Cards in a set</th>
                <th scope="col">Rent with 1, 2, 3 … cards</th>
              </tr>
            </thead>
            <tbody>
              {g.districts.map((d) => (
                <tr key={d.id}>
                  <th scope="row">
                    <span
                      className="dot"
                      style={{ background: districtColor(d.id) }}
                      aria-hidden="true"
                    />{" "}
                    {d.name}
                  </th>
                  <td>{d.setSize}</td>
                  <td>{d.rent.map((r) => `$${r}`).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )}
      {section(
        "clock",
        "The turn clock",
        <p key="a">
          The host can switch on a clock: {g.turnSeconds} seconds for a turn and {g.responseSeconds}{" "}
          seconds to respond or pay. When time runs out, the game makes the safe move for you: it
          ends your turn, accepts an action, or pays. A game that reaches {g.roundLimit} rounds ends
          with no winner.
        </p>,
      )}
      {section(
        "first",
        "Your first turn",
        <ol key="a">
          <li>
            Tap a property card in your hand, then <strong>Play</strong> to put it down.
          </li>
          <li>
            Tap a cash card and choose <strong>Bank</strong> to keep it for paying later.
          </li>
          <li>
            Tap <strong>End turn</strong> when you are done, or when you have used your plays.
          </li>
        </ol>,
        <p key="b">
          <a className="button-link" href="#/">
            Start a game
          </a>
        </p>,
      )}
    </main>
  );
}
