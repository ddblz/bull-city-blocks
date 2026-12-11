import { setOf, table } from "../test-dom";

/** p1 has a complete Hayti set (Landmark and Icon) and a Duke set with a Landmark; p2 has Golden Belt. */
export const buildsView = () =>
  table(({ me, p2, take }) => {
    me.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["bennett-place:1:1"])[0] as string,
        icon: take(["hayti-gateway:1:1"])[0] as string,
      }),
      setOf("duke", [], { landmark: take(["sarah-p-duke-gardens:1:1"])[0] as string }),
    ];
    p2.tableau = [
      setOf("east-durham", take(["angier-ave:1:1"]), {
        landmark: take(["golden-belt:1:1"])[0] as string,
      }),
    ];
  }).view;
