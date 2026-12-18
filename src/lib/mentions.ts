/**
 * A mention in a rich note is a token in the body: a link to `#staff-{id}` whose text is
 * `@Name`. Both sanitisers keep it (the backend as it is, the browser as a `data-mention`
 * span), and the `mentions` list a note is saved with is read from these tokens.
 */

const MENTION_HREF = /^#staff-(\d+)$/;

export function mentionHref(id: number): string {
  return `#staff-${id}`;
}

/** The staff id a link mentions, or `null` for any other link. */
export function mentionIdOf(href: string | null): number | null {
  const match = href ? MENTION_HREF.exec(href.trim()) : null;
  return match ? Number(match[1]) : null;
}

/** The staff ids mentioned in an HTML body, each once, in the order they appear. Browser only. */
export function mentionIdsIn(html: string): number[] {
  if (typeof window === "undefined" || !html.includes("#staff-")) return [];
  const document = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const ids = new Set<number>();
  for (const link of document.body.querySelectorAll("a[href]")) {
    const id = mentionIdOf(link.getAttribute("href"));
    if (id !== null) ids.add(id);
  }
  return [...ids];
}
