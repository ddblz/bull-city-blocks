import { useSyncExternalStore } from "react";

/**
 * The phone layout (#79): a narrow screen, or a phone on its side (short and not wide). The same
 * rule is in table.css, in every `@media` that starts the phone layout.
 */
export const PHONE_QUERY =
  "(max-width: 639px), (max-height: 500px) and (max-width: 950px) and (orientation: landscape)";

/** The query as a function of the viewport, for tests. */
export const isPhone = (width: number, height: number) =>
  width < 640 || (height <= 500 && width <= 950 && width > height);

export function usePhone(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(PHONE_QUERY);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

export type Layout = "desktop" | "tablet" | "phone";

/**
 * Which layout a viewport gets (#122), as a function for tests. A phone is as `isPhone` says;
 * 1024 px and wider is desktop; from 640 up to 1023 px (a tablet in portrait) is tablet.
 */
export function layoutFor(width: number, height: number): Layout {
  if (isPhone(width, height)) return "phone";
  return width >= 1024 ? "desktop" : "tablet";
}

/**
 * The felt table (#116, #122): desktop and tablet share its components and CSS, 640 px wide and 600 px
 * tall at least. A shorter window keeps the stacked layout. The same rule is in table.css and piles.css.
 */
export const TABLE_QUERY = "(min-width: 640px) and (min-height: 600px)";

export function useFeltTable(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(TABLE_QUERY);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(TABLE_QUERY).matches,
    () => false,
  );
}
