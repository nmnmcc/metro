const sourceAttribute = "data-metro-continuum-source";
const outgoingAttribute = "data-metro-continuum-outgoing";
const rootFlag = "metroContinuum";
const session = { generation: 0 };

/**
 * Continuum: the text the user picked flies to the next page's title. It is a native view-transition morph
 * between the source element and the incoming page heading (`[data-metro-page-heading]`), both named
 * `metro-continuum` for exactly one navigation.
 *
 * Call it synchronously from the click that starts the navigation, before the old view is captured.
 */
export function armContinuum(source: HTMLElement): void {
  clearContinuum();
  const root = source.ownerDocument.documentElement;
  source.setAttribute(sourceAttribute, "");
  // The current page's own heading must not carry the name in the outgoing snapshot.
  for (const heading of source.ownerDocument.querySelectorAll("[data-metro-page-heading]")) {
    heading.setAttribute(outgoingAttribute, "");
  }
  root.dataset[rootFlag] = "";
}

/** Ends a continuum navigation (also called when another navigation starts without one). */
export function clearContinuum(): void {
  if (typeof document === "undefined") return;
  session.generation++;
  delete document.documentElement.dataset[rootFlag];
  for (const element of document.querySelectorAll(`[${sourceAttribute}], [${outgoingAttribute}]`)) {
    element.removeAttribute(sourceAttribute);
    element.removeAttribute(outgoingAttribute);
  }
}

/** Identifies the armed source so an older route cannot clear a new one. */
export function continuumSession(): number | undefined {
  return typeof document !== "undefined" && rootFlag in document.documentElement.dataset
    ? session.generation
    : undefined;
}
