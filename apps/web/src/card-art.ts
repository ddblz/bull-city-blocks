/** Card art (#164): `content/art/<card-id>.svg`, bundled by Vite and served from the site's own origin. */
const files = import.meta.glob("../../../content/art/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

/** The URL of a card's picture, or undefined when it has none (the face then shows its icon). */
export const artUrl = (cardId: string): string | undefined =>
  files[`../../../content/art/${cardId}.svg`];
