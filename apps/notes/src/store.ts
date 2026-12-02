import { useEffect, useRef, useState } from "react";

import type { Notebook, NotePage, NotesData, Section, Swatch } from "./model.js";
import { blankPage, firstPage, loadData, locatePage, newId, notebookColors, saveData, sectionColors } from "./model.js";
import { seedData } from "./seed.js";

export type SaveStatus = "saved" | "saving" | "unsaved" | "unreadable";

interface PageHistory {
  past: NotePage[];
  future: NotePage[];
  key: string;
  time: number;
}

export interface PageChangeOptions {
  /** Changes with the same key within a short time share one undo step (typing, dragging). */
  readonly coalesce?: string;
  /** Leave the change out of the undo history. */
  readonly history?: boolean;
}

export interface NotesStore {
  readonly data: NotesData;
  readonly status: SaveStatus;
  /** Bumps when undo or redo replaces page content, so editors reload their text. */
  readonly revision: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  change: (recipe: (data: NotesData) => NotesData) => void;
  changePage: (pageId: string, recipe: (page: NotePage) => NotePage, options?: PageChangeOptions) => void;
  undo: () => void;
  redo: () => void;
}

const coalesceWindow = 1200;
const historyLimit = 100;

export function mapNotebooks(data: NotesData, recipe: (notebook: Notebook) => Notebook): NotesData {
  return { ...data, notebooks: data.notebooks.map(recipe) };
}

export function mapSections(data: NotesData, recipe: (section: Section, notebook: Notebook) => Section): NotesData {
  return mapNotebooks(data, (notebook) => ({
    ...notebook,
    sections: notebook.sections.map((section) => recipe(section, notebook)),
  }));
}

export function mapPage(data: NotesData, pageId: string, recipe: (page: NotePage) => NotePage): NotesData {
  return mapSections(data, (section) =>
    section.pages.some((page) => page.id === pageId)
      ? { ...section, pages: section.pages.map((page) => (page.id === pageId ? recipe(page) : page)) }
      : section,
  );
}

function initialState(): { data: NotesData; status: SaveStatus } {
  const loaded = loadData();
  if (loaded === null) return { data: seedData(), status: "saved" };
  if (loaded.status === "unreadable") return { data: seedData(), status: "unreadable" };
  const { data } = loaded;
  const page = locatePage(data, data.pageId) ?? firstPage(data);
  if (!page) return { data: seedData(), status: "unreadable" };
  return { data: { ...data, pageId: page.page.id }, status: "saved" };
}

export function useNotesStore(): NotesStore {
  const [initial] = useState(initialState);
  const current = useRef(initial.data);
  const histories = useRef(new Map<string, PageHistory>());
  const timer = useRef(0);
  const [data, setData] = useState(initial.data);
  const [status, setStatus] = useState<SaveStatus>(initial.status);
  const [revision, setRevision] = useState(0);
  const [counts, setCounts] = useState<ReadonlyMap<string, readonly [number, number]>>(() => new Map());
  const readable = initial.status !== "unreadable";

  function save(): void {
    window.clearTimeout(timer.current);
    timer.current = 0;
    setStatus(saveData(current.current) ? "saved" : "unsaved");
  }

  function commit(next: NotesData): void {
    if (next === current.current) return;
    current.current = next;
    setData(next);
    if (!readable) return;
    setStatus("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(save, 350);
  }

  useEffect(() => {
    const flush = (): void => {
      if (timer.current === 0) return;
      window.clearTimeout(timer.current);
      timer.current = 0;
      setStatus(saveData(current.current) ? "saved" : "unsaved");
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.clearTimeout(timer.current);
    };
  }, []);

  function historyFor(pageId: string): PageHistory {
    let history = histories.current.get(pageId);
    if (!history) {
      history = { past: [], future: [], key: "", time: 0 };
      histories.current.set(pageId, history);
    }
    return history;
  }

  function publish(pageId: string, history: PageHistory): void {
    setCounts((map) => new Map(map).set(pageId, [history.past.length, history.future.length]));
  }

  function changePage(pageId: string, recipe: (page: NotePage) => NotePage, options: PageChangeOptions = {}): void {
    const before = locatePage(current.current, pageId)?.page;
    if (!before) return;
    const after = recipe(before);
    if (after === before) return;
    if (options.history !== false) {
      const history = historyFor(pageId);
      const now = performance.now();
      const merge =
        options.coalesce !== undefined && options.coalesce === history.key && now - history.time < coalesceWindow;
      if (!merge) {
        history.past.push(before);
        if (history.past.length > historyLimit) history.past.shift();
      }
      history.future = [];
      history.key = options.coalesce ?? "";
      history.time = now;
      publish(pageId, history);
    }
    commit(mapPage(current.current, pageId, () => after));
  }

  function step(direction: "undo" | "redo"): void {
    const pageId = current.current.pageId;
    const page = locatePage(current.current, pageId)?.page;
    const history = histories.current.get(pageId);
    if (!page || !history) return;
    const source = direction === "undo" ? history.past : history.future;
    const target = direction === "undo" ? history.future : history.past;
    const next = source.pop();
    if (!next) return;
    target.push(page);
    history.key = "";
    publish(pageId, history);
    setRevision((value) => value + 1);
    commit(mapPage(current.current, pageId, () => ({ ...next, pinned: page.pinned, subpage: page.subpage })));
  }

  const [past, future] = counts.get(data.pageId) ?? [0, 0];
  return {
    data,
    status,
    revision,
    canUndo: past > 0,
    canRedo: future > 0,
    change: (recipe) => commit(recipe(current.current)),
    changePage,
    undo: () => step("undo"),
    redo: () => step("redo"),
  };
}

export type EntityKind = "page" | "section" | "notebook";

function nextColor(used: readonly string[], palette: readonly Swatch[]): string {
  return (
    (palette.find((swatch) => !used.includes(swatch.value)) ?? palette[used.length % palette.length])?.value ??
    "#8aa8e4"
  );
}

export function numbered(base: string, names: readonly string[]): string {
  for (let index = 1; ; index += 1) {
    const name = `${base} ${index}`;
    if (!names.includes(name)) return name;
  }
}

export function visit(data: NotesData, pageId: string): NotesData {
  return { ...data, pageId, recent: [pageId, ...data.recent.filter((entry) => entry !== pageId)].slice(0, 12) };
}

export function withNewPage(data: NotesData, sectionId: string, page: NotePage): NotesData {
  return visit(
    mapSections(data, (section) =>
      section.id === sectionId ? { ...section, pages: [...section.pages, page] } : section,
    ),
    page.id,
  );
}

export function newSection(notebook: Notebook): Section {
  return {
    id: newId("section"),
    name: numbered(
      "New Section",
      notebook.sections.map((section) => section.name),
    ),
    color: nextColor(
      notebook.sections.map((section) => section.color),
      sectionColors,
    ),
    pages: [blankPage()],
  };
}

export function withNewSection(data: NotesData, notebookId: string, section: Section): NotesData {
  const next = mapNotebooks(data, (notebook) =>
    notebook.id === notebookId ? { ...notebook, sections: [...notebook.sections, section] } : notebook,
  );
  const first = section.pages[0];
  return first ? visit(next, first.id) : next;
}

export function newNotebook(data: NotesData, name: string): Notebook {
  return {
    id: newId("notebook"),
    name,
    color: nextColor(
      data.notebooks.map((notebook) => notebook.color),
      notebookColors,
    ),
    sections: [
      { id: newId("section"), name: "Quick Notes", color: sectionColors[0]?.value ?? "#8aa8e4", pages: [blankPage()] },
    ],
  };
}

export function withNewNotebook(data: NotesData, notebook: Notebook): NotesData {
  const next = { ...data, notebooks: [...data.notebooks, notebook] };
  const first = notebook.sections[0]?.pages[0];
  return first ? visit(next, first.id) : next;
}

export function renamed(data: NotesData, kind: Exclude<EntityKind, "page">, id: string, name: string): NotesData {
  return kind === "section"
    ? mapSections(data, (section) => (section.id === id ? { ...section, name } : section))
    : mapNotebooks(data, (notebook) => (notebook.id === id ? { ...notebook, name } : notebook));
}

export function recolored(data: NotesData, kind: Exclude<EntityKind, "page">, id: string, color: string): NotesData {
  return kind === "section"
    ? mapSections(data, (section) => (section.id === id ? { ...section, color } : section))
    : mapNotebooks(data, (notebook) => (notebook.id === id ? { ...notebook, color } : notebook));
}

function keepCurrent(data: NotesData, fallback: string | undefined): NotesData {
  const pageId = locatePage(data, data.pageId) ? data.pageId : fallback;
  return {
    ...data,
    pageId: pageId ?? data.pageId,
    recent: data.recent.filter((entry) => locatePage(data, entry) !== null),
  };
}

/** Removes a page, section or notebook. A section keeps at least one page; the last section or notebook stays. */
export function without(data: NotesData, kind: EntityKind, id: string): NotesData {
  if (kind === "page") {
    const found = locatePage(data, id);
    if (!found) return data;
    const index = found.section.pages.findIndex((page) => page.id === id);
    const rest = found.section.pages.filter((page) => page.id !== id);
    const pages = rest.length > 0 ? rest : [blankPage()];
    const neighbour = pages[Math.min(index, pages.length - 1)];
    return keepCurrent(
      mapSections(data, (section) => (section.id === found.section.id ? { ...section, pages } : section)),
      neighbour?.id,
    );
  }
  if (kind === "section") {
    const notebook = data.notebooks.find((entry) => entry.sections.some((section) => section.id === id));
    const rest = notebook?.sections.filter((section) => section.id !== id) ?? [];
    if (!notebook || rest.length === 0) return data;
    return keepCurrent(
      mapNotebooks(data, (entry) => (entry.id === notebook.id ? { ...entry, sections: rest } : entry)),
      rest[0]?.pages[0]?.id,
    );
  }
  const rest = data.notebooks.filter((notebook) => notebook.id !== id);
  if (rest.length === 0) return data;
  return keepCurrent({ ...data, notebooks: rest }, rest[0]?.sections[0]?.pages[0]?.id);
}
