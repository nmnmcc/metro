const sourceAttribute = "data-metro-continuum-source";
const excludedAttribute = "data-metro-continuum-outgoing";
const headingSelector = "[data-metro-page-heading]";
const rootFlag = "metroContinuum";

interface ContinuumSession {
  readonly generation: number;
  readonly source: HTMLElement;
  readonly excluded: Set<Element>;
}

const sessions = new WeakMap<Document, ContinuumSession>();
let generation = 0;

/**
 * Continuum: the text the user picked flies to the next page's title. It is a native view-transition morph between
 * the source element and the incoming page heading (`[data-metro-page-heading]`), both named `metro-continuum` for
 * exactly one navigation.
 *
 * Call it synchronously from the click that starts the navigation, before the old view is captured.
 */
export function armContinuum(source: HTMLElement): void {
  const doc = source.ownerDocument;
  clearContinuum(doc);
  source.setAttribute(sourceAttribute, "");
  // The current page's own heading must not carry the name in the outgoing snapshot.
  const excluded = new Set(doc.querySelectorAll(headingSelector));
  for (const heading of excluded) {
    heading.setAttribute(excludedAttribute, "");
  }
  doc.documentElement.dataset[rootFlag] = "";
  generation++;
  sessions.set(doc, { generation, source, excluded });
}

/** Gives the incoming snapshot one heading, even when a layout keeps other page headings mounted. */
export function landContinuumHeading(view: HTMLElement): void {
  const doc = view.ownerDocument;
  const session = sessions.get(doc);
  if (!session) return;

  // The outgoing snapshot already has the source. A persistent source outside the page cannot name the new one.
  session.source.removeAttribute(sourceAttribute);
  const headings = doc.querySelectorAll(headingSelector);
  const target = Array.from(headings).find(
    (heading) => view.contains(heading) && heading.checkVisibility({ visibilityProperty: true }),
  );
  for (const heading of headings) {
    if (heading === target) {
      heading.removeAttribute(excludedAttribute);
    } else {
      heading.setAttribute(excludedAttribute, "");
      session.excluded.add(heading);
    }
  }
}

/** Ends a continuum navigation (also runs when another navigation starts without one). */
export function clearContinuum(
  doc: Document | undefined = typeof document === "undefined" ? undefined : document,
): void {
  if (!doc) return;
  const session = sessions.get(doc);
  if (!session) return;
  sessions.delete(doc);
  delete doc.documentElement.dataset[rootFlag];
  session.source.removeAttribute(sourceAttribute);
  // The outgoing nodes may have been detached before the transition finished.
  for (const heading of session.excluded) {
    heading.removeAttribute(excludedAttribute);
  }
}

/** Names the armed source so an older route cannot clear a new one. */
export function continuumSession(
  doc: Document | undefined = typeof document === "undefined" ? undefined : document,
): number | undefined {
  return doc ? sessions.get(doc)?.generation : undefined;
}
