import { createContext, useContext, useEffect, useRef } from "react";

/** What the current page is about: the bottom app bar shows the commands for it. */
export type PageSubject =
  | { readonly kind: "album"; readonly id: string }
  | { readonly kind: "artist"; readonly id: string }
  | { readonly kind: "playlist"; readonly id: string }
  | { readonly kind: "playlists" }
  | { readonly kind: "now-playing" };

/** Items selected on the page, as songs (and the albums or playlist entries they came from). */
export interface Selection {
  readonly trackIds: readonly string[];
  /** Selected albums; Delete removes them from the collection. */
  readonly albumIds?: readonly string[];
  /** The artist that Explore artist opens when the selection has one. */
  readonly artistId?: string | undefined;
  /** Selected playlist entries; Remove takes them out of this playlist. */
  readonly playlist?: { readonly id: string; readonly keys: readonly string[] } | undefined;
  /** Selected playlists; Delete removes them. */
  readonly playlistIds?: readonly string[];
}

export interface CommandRegistry {
  readonly setSubject: (subject: PageSubject | null) => void;
  readonly setSelection: (selection: Selection | null, clear: (() => void) | null) => void;
}

export const commandContext = createContext<CommandRegistry | null>(null);

function useRegistry(): CommandRegistry {
  const registry = useContext(commandContext);
  if (!registry) throw new Error("Music pages need the command registry.");
  return registry;
}

/** Tells the app bar what the page shows. */
export function usePageSubject(subject: PageSubject | null): void {
  const { setSubject } = useRegistry();
  const latest = useRef(subject);
  const key = subject ? JSON.stringify(subject) : "";
  useEffect(() => {
    latest.current = subject;
  });
  useEffect(() => {
    setSubject(key ? latest.current : null);
    return () => setSubject(null);
  }, [key, setSubject]);
}

export function selectionSize(selection: Selection | null): number {
  if (!selection) return 0;
  return (selection.albumIds ?? selection.playlistIds ?? selection.playlist?.keys ?? selection.trackIds).length;
}

/** Publishes the page's selection; the app bar opens with selection commands while it has items. */
export function useSelectionCommands(selection: Selection | null, clear: () => void): void {
  const { setSelection } = useRegistry();
  const latest = useRef({ selection, clear });
  const key = selectionSize(selection) > 0 ? JSON.stringify(selection) : "";
  useEffect(() => {
    latest.current = { selection, clear };
  });
  useEffect(() => {
    setSelection(key ? latest.current.selection : null, key ? () => latest.current.clear() : null);
  }, [key, setSelection]);
  useEffect(() => () => setSelection(null, null), [setSelection]);
}
