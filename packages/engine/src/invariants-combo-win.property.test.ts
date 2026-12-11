import { checkInvariants } from "./invariants.property";
import { rules } from "./test-content";

/** The combo-win rules: total win and upgrades on incomplete sets (#187). */
const combo = rules({ "win.require": "total", "win.total": 5, "upgrades.onIncomplete": true });
for (const n of [2, 4, 6]) checkInvariants(n, combo, " (combo-win)");
