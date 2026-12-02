import { Icon, useMediaQuery, useMetroDirection, useMetroPlatform } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ColorDialog, DeleteDialog, LinkDialog, NameDialog, PictureDialog } from "./dialogs.js";
import type { NotePage, ThemeSetting } from "./model.js";
import {
  blankPage,
  firstPage,
  highlightColors,
  locatePage,
  notebookColors,
  pageLabel,
  penColors,
  sectionColors,
} from "./model.js";
import { NavPane } from "./nav-pane.js";
import type { GroupCommand, NavState, PageCommand } from "./nav-pane.js";
import { NotesRadial } from "./notes-radial.js";
import type { Point } from "./notes-radial.js";
import { PageCommands } from "./page-commands.js";
import { PageView, withPicture, withTable } from "./page-view.js";
import type { InkTool } from "./page-view.js";
import { NotesSettings, useNotesCharms } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import type { EntityKind } from "./store.js";
import {
  newNotebook,
  newSection,
  numbered,
  recolored,
  renamed,
  useNotesStore,
  visit,
  withNewNotebook,
  withNewPage,
  withNewSection,
  without,
} from "./store.js";

type Screen = "left" | "right" | "page";

interface NameRequest {
  readonly kind: EntityKind | "new-notebook";
  readonly id: string;
  readonly initial: string;
}

interface EntityRequest {
  readonly kind: EntityKind;
  readonly id: string;
  readonly name: string;
}

interface ColorRequest {
  readonly kind: "section" | "notebook";
  readonly id: string;
  readonly value: string;
}

const nameTitles: Record<NameRequest["kind"], string> = {
  "new-notebook": "New notebook",
  notebook: "Rename notebook",
  section: "Rename section",
  page: "Rename page",
};

export interface AppProps {
  readonly onThemeChange: (theme: ThemeSetting) => void;
}

export function App({ onThemeChange }: AppProps): ReactElement {
  const store = useNotesStore();
  const { data } = store;
  const phone = useMetroPlatform() === "phone";
  const narrow = useMediaQuery("(width < 42em)") || phone;
  const rtl = useMetroDirection() === "rtl";
  const location = locatePage(data, data.pageId) ?? firstPage(data);
  const page = location?.page ?? null;

  const [nav, setNav] = useState<NavState>(() => ({
    notebookId: location?.notebook.id ?? "",
    sectionId: location?.section.id ?? "",
    left: "sections",
    right: "pages",
    query: "",
  }));
  const [screen, setScreen] = useState<Screen>("page");
  const [barOpen, setBarOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const [nameRequest, setNameRequest] = useState<NameRequest | null>(null);
  const [deleteRequest, setDeleteRequest] = useState<EntityRequest | null>(null);
  const [colorRequest, setColorRequest] = useState<ColorRequest | null>(null);
  const [pictureOpen, setPictureOpen] = useState(false);
  const [link, setLink] = useState<{ open: boolean; text: string }>({ open: false, text: "" });
  const [radial, setRadial] = useState<{ open: boolean; at: Point | null }>({ open: false, at: null });
  const [tool, setTool] = useState<InkTool>("type");
  const [penColor, setPenColor] = useState(penColors[0]?.value ?? "currentColor");
  const [highlighterColor, setHighlighterColor] = useState(highlightColors[0]?.value ?? "#ffff00");
  const [penWidth, setPenWidth] = useState(2);
  const [notice, setNotice] = useState("");
  const [navEntrance, setNavEntrance] = useState<"panel" | null>(null);

  const pageRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const focusTitle = useRef(false);

  const { settings } = data;
  const navOpen = settings.showNavigation;

  function showNavigation(show: boolean): void {
    setNavEntrance(show ? "panel" : null);
    store.change((current) => ({ ...current, settings: { ...current.settings, showNavigation: show } }));
  }

  function go(next: Screen): void {
    if (next === screen) return;
    const depth = { left: 0, right: 1, page: 2 } as const;
    if (depth[next] > depth[screen]) history.pushState({ notesScreen: next, notesFrom: screen }, "");
    else history.replaceState({ notesScreen: next }, "");
    setScreen(next);
  }

  function back(to: Screen): void {
    const state: unknown = history.state;
    if (typeof state === "object" && state !== null && "notesFrom" in state && state.notesFrom === to) history.back();
    else go(to);
  }

  useNotesCharms(data, setSettingsPage, (query) => {
    setNav((current) => ({ ...current, right: "search", query }));
    if (narrow) go("right");
    else if (!navOpen) showNavigation(true);
  });

  // Narrow windows: each step into the hierarchy is a history entry, so the browser's Back steps out again.
  useEffect(() => {
    const restore = (event: PopStateEvent): void => {
      const state: unknown = event.state;
      const next = typeof state === "object" && state !== null && "notesScreen" in state ? state.notesScreen : null;
      setScreen(next === "left" || next === "right" ? next : "page");
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useLayoutEffect(() => {
    if (!focusTitle.current) return;
    focusTitle.current = false;
    titleRef.current?.focus();
  });

  function openPage(id: string): void {
    const found = locatePage(data, id);
    if (!found) return;
    setRadial({ open: false, at: null });
    store.change((current) => visit(current, id));
    setNav((current) => ({ ...current, notebookId: found.notebook.id, sectionId: found.section.id }));
    if (narrow) go("page");
  }

  function addPage(sectionId: string): void {
    store.change((current) => withNewPage(current, sectionId, blankPage()));
    setNav((current) => ({ ...current, sectionId, right: "pages" }));
    focusTitle.current = true;
    if (narrow) go("page");
  }

  function addSection(): void {
    const notebook = data.notebooks.find((entry) => entry.id === nav.notebookId);
    if (!notebook) return;
    const section = newSection(notebook);
    store.change((current) => withNewSection(current, notebook.id, section));
    setNav((current) => ({ ...current, sectionId: section.id, right: "pages" }));
    setNameRequest({ kind: "section", id: section.id, initial: section.name });
  }

  function submitName(request: NameRequest, name: string): void {
    if (request.kind === "new-notebook") {
      const notebook = newNotebook(data, name);
      store.change((current) => withNewNotebook(current, notebook));
      setNav({
        notebookId: notebook.id,
        sectionId: notebook.sections[0]?.id ?? "",
        left: "sections",
        right: "pages",
        query: "",
      });
    } else if (request.kind === "page") {
      store.changePage(request.id, (entry) => ({ ...entry, title: name }));
    } else {
      store.change((current) =>
        renamed(current, request.kind === "section" ? "section" : "notebook", request.id, name),
      );
    }
  }

  function remove(request: EntityRequest): void {
    const next = without(data, request.kind, request.id);
    store.change(() => next);
    const found = locatePage(next, next.pageId);
    if (found && request.kind !== "page") {
      setNav((current) => ({
        ...current,
        notebookId: found.notebook.id,
        sectionId: found.section.id,
        left: request.kind === "notebook" ? "notebooks" : current.left,
      }));
    }
    setNotice(`Deleted “${request.name}”.`);
  }

  function togglePin(target: NotePage): void {
    store.changePage(target.id, (entry) => ({ ...entry, pinned: !entry.pinned }), { history: false });
    setNotice(
      target.pinned ? `Unpinned “${pageLabel(target)}” from Start.` : `Pinned “${pageLabel(target)}” to Start.`,
    );
  }

  function pageCommand(command: PageCommand, target: NotePage): void {
    if (command === "rename") setNameRequest({ kind: "page", id: target.id, initial: target.title });
    else if (command === "delete") setDeleteRequest({ kind: "page", id: target.id, name: pageLabel(target) });
    else if (command === "pin") togglePin(target);
    else store.changePage(target.id, (entry) => ({ ...entry, subpage: !entry.subpage }), { history: false });
  }

  function groupCommand(
    kind: "section" | "notebook",
    command: GroupCommand,
    target: { readonly id: string; readonly name: string; readonly color: string },
  ): void {
    if (command === "rename") setNameRequest({ kind, id: target.id, initial: target.name });
    else if (command === "delete") setDeleteRequest({ kind, id: target.id, name: target.name });
    else setColorRequest({ kind, id: target.id, value: target.color });
  }

  const inkActions = {
    tool,
    onTool: setTool,
    penColor,
    onPenColor: setPenColor,
    highlighterColor,
    onHighlighterColor: setHighlighterColor,
    width: penWidth,
    onWidth: setPenWidth,
    canUndo: store.canUndo,
    undo: store.undo,
  };

  const leading = narrow ? (
    <button
      type="button"
      className="page-nav-toggle metro-target"
      aria-label={
        nav.right === "search"
          ? "Search"
          : nav.right === "recent"
            ? "Recent notes"
            : `${location?.section.name ?? ""} pages`
      }
      onClick={() => back("right")}
    >
      <span className="page-nav-toggle-ring">
        <Icon name="back" />
      </span>
    </button>
  ) : (
    <button
      type="button"
      className="page-nav-toggle metro-target"
      aria-label={navOpen ? "Hide navigation" : "Show navigation"}
      aria-expanded={navOpen}
      aria-controls={navOpen ? "notes-nav" : undefined}
      onClick={() => showNavigation(!navOpen)}
    >
      <span className="page-nav-toggle-ring">
        <Icon name={navOpen === !rtl ? "previous" : "next"} />
      </span>
    </button>
  );

  let warning: string | null = null;
  if (store.status === "unreadable") {
    warning = "Your saved notebooks couldn’t be opened, so these are sample notebooks. Changes won’t be saved.";
  } else if (store.status === "unsaved") {
    warning = "Notes couldn’t save your latest changes because this browser’s storage is full.";
  }

  const showNav = narrow ? screen !== "page" : navOpen;
  const showPage = !narrow || screen === "page";
  let column: "both" | "left" | "right" = "both";
  if (narrow) column = screen === "left" ? "left" : "right";

  return (
    <div className="notes" data-narrow={narrow ? true : undefined}>
      <title>{page ? `${pageLabel(page)} - Notes` : "Notes"}</title>
      <header className="visually-hidden">
        <h1>Notes</h1>
      </header>
      {showNav && (
        <div className="notes-nav">
          <NavPane
            key={narrow ? column : "both"}
            data={data}
            nav={nav}
            onNav={setNav}
            column={column}
            entrance={narrow ? "screen" : navEntrance}
            currentPageId={page?.id ?? ""}
            onOpenPage={openPage}
            onShowPages={() => {
              if (narrow) go("right");
            }}
            onBack={narrow ? () => back("left") : null}
            onAddPage={() => addPage(nav.sectionId)}
            onAddSection={addSection}
            onAddNotebook={() =>
              setNameRequest({
                kind: "new-notebook",
                id: "",
                initial: numbered(
                  "Notebook",
                  data.notebooks.map((entry) => entry.name),
                ),
              })
            }
            onPageCommand={pageCommand}
            onSectionCommand={(command, section) => groupCommand("section", command, section)}
            onNotebookCommand={(command, notebook) => groupCommand("notebook", command, notebook)}
            searchRef={searchRef}
          />
        </div>
      )}
      {showPage && page && location && (
        <main ref={pageRef} className="notes-main" aria-label="Page">
          <PageView
            key={page.id}
            page={page}
            sectionColor={location.section.color}
            flow={narrow}
            enterAsScreen={narrow}
            warning={warning}
            status={store.status}
            ink={{ tool, penColor, highlighterColor, width: penWidth, penDraws: settings.penDraws }}
            leading={leading}
            surfaceRef={surfaceRef}
            titleRef={titleRef}
            change={(recipe, options) => store.changePage(page.id, recipe, options)}
            onRadial={(at) => setRadial({ open: true, at })}
            undo={store.undo}
            redo={store.redo}
          />
          <NotesRadial
            open={radial.open}
            onOpenChange={(open) => setRadial((current) => ({ open, at: open ? current.at : null }))}
            at={radial.at}
            ink={inkActions}
            showButton={settings.radialButton}
            pageRef={pageRef}
            fallbackRef={titleRef}
            canRedo={store.canRedo}
            redo={store.redo}
            onInsertPicture={() => setPictureOpen(true)}
            onInsertLink={(text) => setLink({ open: true, text })}
          />
          <PageCommands
            page={page}
            open={barOpen}
            onOpenChange={setBarOpen}
            canvasRef={surfaceRef}
            ink={inkActions}
            canRedo={store.canRedo}
            redo={store.redo}
            onDraw={(on) => {
              setTool(on ? "pen" : "type");
              setRadial({ open: false, at: null });
            }}
            onPicture={() => setPictureOpen(true)}
            onTable={() => store.changePage(page.id, withTable)}
            onPin={() => togglePin(page)}
            onDelete={() => setDeleteRequest({ kind: "page", id: page.id, name: pageLabel(page) })}
            onNewPage={() => addPage(location.section.id)}
          />
        </main>
      )}
      <output className="visually-hidden">{notice}</output>
      <NotesSettings
        page={settingsPage}
        onPageChange={setSettingsPage}
        data={data}
        onSettings={(next) => {
          onThemeChange(next.theme);
          store.change((current) => ({ ...current, settings: next }));
        }}
      />
      <NameDialog
        open={nameRequest !== null}
        title={nameTitles[nameRequest?.kind ?? "page"]}
        label={nameRequest?.kind === "page" ? "Page title" : "Name"}
        initial={nameRequest?.initial ?? ""}
        action={nameRequest?.kind === "new-notebook" ? "Create" : "Rename"}
        onSubmit={(name) => {
          if (nameRequest) submitName(nameRequest, name);
        }}
        onOpenChange={(open) => {
          if (!open) setNameRequest(null);
        }}
      />
      <DeleteDialog
        request={deleteRequest}
        onConfirm={() => {
          if (deleteRequest) remove(deleteRequest);
        }}
        onOpenChange={(open) => {
          if (!open) setDeleteRequest(null);
        }}
      />
      <ColorDialog
        open={colorRequest !== null}
        title={colorRequest?.kind === "notebook" ? "Notebook color" : "Section color"}
        colors={colorRequest?.kind === "notebook" ? notebookColors : sectionColors}
        value={colorRequest?.value ?? ""}
        onPick={(color) => {
          if (colorRequest) store.change((current) => recolored(current, colorRequest.kind, colorRequest.id, color));
        }}
        onOpenChange={(open) => {
          if (!open) setColorRequest(null);
        }}
      />
      <PictureDialog
        open={pictureOpen}
        onOpenChange={setPictureOpen}
        onPick={(photo) => {
          if (page) store.changePage(page.id, (entry) => withPicture(entry, photo));
        }}
      />
      <LinkDialog
        open={link.open}
        initialText={link.text}
        onOpenChange={(open) => setLink((current) => ({ ...current, open }))}
      />
    </div>
  );
}
