/**
 * Where PLAY and BANK sit on the laptop table (#120), in rem. The play area and your bank pile must
 * be at least one card width apart so one movement can't hit both. drag.css uses the same numbers
 * (`--card-w`, `--bank-w`, `--zone-gap`), and zone-layout.test.ts checks that they agree.
 */
export const CARD_W = 8;
export const BANK_W = 4.5;
/** The play area ends this far before the bank pile begins. */
export const ZONE_GAP = CARD_W;
/** Touch targets are at least this tall, in px (§ design rules, tokens `--tap`). */
export const TAP_MIN = 44;

/** Width of the row both zones sit in, in rem; the bank is at its far right end. */
export const gapBetween = (rowWidth: number) => {
  const bankLeft = rowWidth - BANK_W;
  const playRight = rowWidth - (ZONE_GAP + BANK_W);
  return bankLeft - playRight;
};
