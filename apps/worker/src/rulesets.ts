import base from "../../../rulesets/base.json" with { type: "json" };
import bigTable from "../../../rulesets/big-table.json" with { type: "json" };
import buildsWin from "../../../rulesets/builds-win.json" with { type: "json" };
import comboWin from "../../../rulesets/combo-win.json" with { type: "json" };
import comboWin3 from "../../../rulesets/combo-win-3.json" with { type: "json" };
import comboWin4 from "../../../rulesets/combo-win-4.json" with { type: "json" };
import comboWin5 from "../../../rulesets/combo-win-5.json" with { type: "json" };
import comboWin6 from "../../../rulesets/combo-win-6.json" with { type: "json" };
import comboWin7 from "../../../rulesets/combo-win-7.json" with { type: "json" };
import cutthroat from "../../../rulesets/cutthroat.json" with { type: "json" };
import familyTable from "../../../rulesets/family-table.json" with { type: "json" };
import quickDash from "../../../rulesets/quick-dash.json" with { type: "json" };
import rodeoCap4 from "../../../rulesets/rodeo-cap-4.json" with { type: "json" };
import slowBurn from "../../../rulesets/slow-burn.json" with { type: "json" };
import upgradeRentUp from "../../../rulesets/upgrade-rent-up.json" with { type: "json" };
import wildRent5 from "../../../rulesets/wild-rent-5.json" with { type: "json" };

/**
 * Every committed ruleset, bundled into the Worker (it can't list a directory at run time).
 * do.test.ts fails if a file in rulesets/ is missing here.
 */
export const RULESETS: readonly unknown[] = [
  base,
  bigTable,
  buildsWin,
  cutthroat,
  comboWin,
  comboWin3,
  comboWin4,
  comboWin5,
  comboWin6,
  comboWin7,
  familyTable,
  quickDash,
  rodeoCap4,
  slowBurn,
  upgradeRentUp,
  wildRent5,
];
