import { Button, Link, Notice, TextField } from "@nmnmcc/metro-controls";
import { Icon, useEvent, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro-core";
import { animateCollectionChange, cancelCollectionMotion, enterContent } from "@nmnmcc/metro-motion";
import { Page } from "@nmnmcc/metro-navigation";
import { Dialog } from "@nmnmcc/metro-overlays";
import { AppBar, AppBarButton } from "@nmnmcc/metro-shell";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactElement, SyntheticEvent } from "react";
import { downloadNote, matchesQuery, noteTitle, readNotebook, storageKey, updateNotebook } from "./notes.js";
import type { Note } from "./notes.js";

type Pane = "library" | "editor";

function noteIdFromLocation(): string | null {
  return new URLSearchParams(location.hash.slice(1)).get("note");
}

function noteHref(id: string | null): string {
  return id === null ? location.pathname + location.search : `#note=${encodeURIComponent(id)}`;
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function App(): ReactElement {
  const [notebook, setNotebook] = useState(readNotebook);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(noteIdFromLocation);
  const [pane, setPane] = useState<Pane>(() => (selectedId === null ? "library" : "editor"));
  const [barOpen, setBarOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [dismissedWarning, setDismissedWarning] = useState<"unreadable" | "unsaved" | null>(null);
  const locationNoteId = useRef(selectedId);
  const returnToNote = useRef<string | null>(null);
  const focusAfterNavigation = useRef<Pane | null>(null);
  const focusAfterDelete = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const title = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const narrow = useMediaQuery("(width < 48em)");
  const phone = useMetroPlatform() === "phone";

  const search = query.trim().toLocaleLowerCase();
  const visible = notebook.notes.filter((note) => matchesQuery(note, search));
  const pinned = visible.filter((note) => note.pinned);
  const recent = visible.filter((note) => !note.pinned);
  const selected =
    selectedId === null
      ? (notebook.notes.find((note) => note.pinned) ?? notebook.notes[0])
      : notebook.notes.find((note) => note.id === selectedId);
  const editorNoteId = selected?.id;
  const libraryVisible = !narrow || pane === "library" || !selected;
  const editorVisible = !!selected && (!narrow || (selectedId !== null && pane === "editor"));

  const applyLocation = useEvent((id: string | null, focus: boolean) => {
    if (id === locationNoteId.current) return;
    locationNoteId.current = id;
    if (focus) focusAfterNavigation.current = id === null ? "library" : "editor";
    setSelectedId(id);
    setPane(id === null ? "library" : "editor");
    setBarOpen(false);
  });

  const refreshNotebook = useEvent((event: StorageEvent) => {
    if (notebook.status !== "saved" || (event.key !== storageKey && event.key !== null)) return;
    const next = readNotebook();
    if (
      next.status === "saved" &&
      selectedId !== null &&
      selected &&
      !next.notes.some((note) => note.id === selected.id)
    ) {
      const active = document.activeElement;
      const focus = editor.current?.contains(active) === true || bar.current?.contains(active) === true;
      returnToNote.current = next.notes.find((note) => matchesQuery(note, search))?.id ?? null;
      history.replaceState(null, "", noteHref(null));
      applyLocation(null, focus);
      setDeleteOpen(false);
    }
    setNotebook(next);
  });

  useEffect(() => {
    const restoreLocation = (): void => applyLocation(noteIdFromLocation(), true);
    window.addEventListener("popstate", restoreLocation);
    window.addEventListener("hashchange", restoreLocation);
    window.addEventListener("storage", refreshNotebook);
    return () => {
      window.removeEventListener("popstate", restoreLocation);
      window.removeEventListener("hashchange", restoreLocation);
      window.removeEventListener("storage", refreshNotebook);
    };
  }, [applyLocation, refreshNotebook]);

  useLayoutEffect(() => {
    const collection = list.current;
    return collection ? () => cancelCollectionMotion(collection) : undefined;
  }, []);

  const focusLibrary = useEvent(() => {
    const id = returnToNote.current;
    const link = id === null ? null : list.current?.querySelector<HTMLElement>(`[data-note-link="${CSS.escape(id)}"]`);
    (link ?? newButton.current)?.focus();
  });

  useLayoutEffect(() => {
    const focus = focusAfterNavigation.current;
    if (focus === "editor" && selectedId !== null && editorVisible) {
      if (narrow) window.scrollTo(0, 0);
      title.current?.focus();
    }
    if (focus === "library" || (focus === "editor" && !editorVisible)) focusLibrary();
    focusAfterNavigation.current = null;
  }, [editorVisible, focusLibrary, narrow, selectedId]);

  useLayoutEffect(() => {
    const element = editor.current;
    if (editorNoteId === undefined || !editorVisible || !element) return;
    const controller = new AbortController();
    void enterContent([element], { signal: controller.signal });
    return () => controller.abort();
  }, [editorNoteId, editorVisible]);

  function navigate(id: string | null, replace = false, focus = true): void {
    if (id === locationNoteId.current) {
      setPane(id === null ? "library" : "editor");
      if (id !== null) {
        if (editorVisible) title.current?.focus();
        else focusAfterNavigation.current = "editor";
      }
      return;
    }
    if (replace) history.replaceState(null, "", noteHref(id));
    else history.pushState({ notesFrom: locationNoteId.current }, "", noteHref(id));
    applyLocation(id, focus);
  }

  function addNote(): void {
    const note = { id: crypto.getRandomValues(new Uint32Array(4)).join("-"), title: "", body: "" };
    const next = updateNotebook(notebook, (notes) => [note, ...notes]);
    returnToNote.current = null;
    animateCollectionChange(narrow ? null : list.current, () => {
      setNotebook(next);
      navigate(note.id);
    });
  }

  function activatePreview(): void {
    if (selectedId !== null || !selected) return;
    returnToNote.current = selected.id;
    navigate(selected.id, false, false);
  }

  function openNote(event: MouseEvent<HTMLAnchorElement>, id: string): void {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    if (locationNoteId.current === null) returnToNote.current = id;
    navigate(id);
  }

  function showLibrary(event: MouseEvent<HTMLAnchorElement>): void {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    const state: unknown = history.state;
    if (state && typeof state === "object" && "notesFrom" in state && state.notesFrom === null) history.back();
    else {
      returnToNote.current = locationNoteId.current;
      navigate(null);
    }
  }

  function editNote(id: string, update: Partial<Pick<Note, "title" | "body" | "pinned">>): void {
    const next = updateNotebook(notebook, (notes) =>
      notes.map((note) => (note.id === id ? { ...note, ...update } : note)),
    );
    if (update.pinned === undefined) setNotebook(next);
    else animateCollectionChange(libraryVisible ? list.current : null, () => setNotebook(next));
  }

  function deleteNote(id: string): void {
    const next = updateNotebook(notebook, (notes) => notes.filter((note) => note.id !== id));
    focusAfterDelete.current = true;
    returnToNote.current = next.notes.find((note) => matchesQuery(note, search))?.id ?? null;
    animateCollectionChange(narrow ? null : list.current, () => {
      setNotebook(next);
      navigate(null, true, false);
    });
  }

  function handleDeleteClose(event: SyntheticEvent<HTMLDialogElement>): void {
    // The browser can send an old close event after the dialog opens again.
    if (event.currentTarget.open) return;
    setDeleteTarget(null);
    if (focusAfterDelete.current) {
      focusAfterDelete.current = false;
      focusLibrary();
      return;
    }
    const trigger =
      editor.current?.querySelector<HTMLElement>(".metro-app-bar-trigger") ??
      bar.current?.querySelector<HTMLElement>(".metro-app-bar-ellipsis");
    (trigger ?? title.current ?? newButton.current)?.focus();
  }

  function renderNotes(notes: Note[], label: string): ReactElement | null {
    if (notes.length === 0) return null;
    return (
      <section className="notes-group" aria-label={label}>
        <h2 className="metro-type--title">{label}</h2>
        <ul className="notes-list">
          {notes.map((note) => {
            const preview = note.body.trim().slice(0, 120);
            const previewId = `note-preview-${encodeURIComponent(note.id)}`;
            return (
              <li key={note.id} data-metro-motion-item={note.id}>
                <Link
                  className="notes-list-link metro-press"
                  aria-label={noteTitle(note)}
                  aria-describedby={preview ? previewId : undefined}
                  aria-current={note.id === editorNoteId && editorVisible ? "page" : undefined}
                  href={noteHref(note.id)}
                  data-note-link={note.id}
                  onClick={(event) => openNote(event, note.id)}
                >
                  <span className="metro-type--subtitle">{noteTitle(note)}</span>
                  {preview && (
                    <span id={previewId} className="notes-preview metro-type--caption">
                      {preview}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <Page title={narrow && editorVisible ? "Edit note" : "Notes"} appTitle={editorVisible ? "Notes" : undefined}>
      <div className="notes-canvas">
        <Notice
          kind="warning"
          open={notebook.status !== "saved" && notebook.status !== dismissedWarning}
          className="notes-storage-warning"
          close={{
            label: "Dismiss",
            onClose() {
              if (notebook.status !== "saved") setDismissedWarning(notebook.status);
              (editorVisible ? title.current : newButton.current)?.focus();
            },
          }}
        >
          {notebook.status === "unreadable"
            ? "Saved notes could not be opened. New changes will stay in this tab."
            : "Notes could not be saved. Keep this tab open to keep your changes."}
        </Notice>
        <section
          className="notes-library"
          aria-label="Notebook"
          hidden={!libraryVisible}
          onFocusCapture={() => {
            if (!narrow) setPane("library");
          }}
        >
          <Button ref={newButton} variant="accent" onClick={addNote}>
            <Icon name="add" />
            New note
          </Button>
          <TextField
            label="Search notes"
            ref={searchInput}
            type="search"
            value={query}
            onValueChange={setQuery}
            clearButton={false}
            action={{
              icon: "close",
              label: "Clear search",
              onClick: () => {
                setQuery("");
                searchInput.current?.focus();
              },
              hideWhenEmpty: true,
            }}
          />
          <output className="notes-empty metro-type--body metro-muted">
            {visible.length === 0 && (notebook.notes.length === 0 ? "No notes yet." : "No matching notes.")}
          </output>
          <div ref={list} className="notes-groups">
            {renderNotes(pinned, "Pinned")}
            {renderNotes(recent, search ? "Results" : "Recent")}
          </div>
          {selectedId !== null && !selected && (
            <Notice open kind="info">
              This note is unavailable on this device.
            </Notice>
          )}
        </section>
        {selected && (
          <section
            className="notes-editor"
            aria-label="Note editor"
            ref={editor}
            hidden={!editorVisible}
            onFocusCapture={(event) => {
              setPane("editor");
              if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
                activatePreview();
              }
            }}
          >
            <Link href={noteHref(null)} className="notes-back" onClick={showLibrary}>
              <Icon name="back" />
              All notes
            </Link>
            <TextField
              label="Note title"
              placeholder="Untitled note"
              ref={title}
              value={selected.title}
              onValueChange={(value) => editNote(selected.id, { title: value })}
              clearButton={false}
            />
            <TextField
              label="Note content"
              multiline
              placeholder="Write your note"
              className="notes-content"
              value={selected.body}
              onValueChange={(value) => editNote(selected.id, { body: value })}
            />
            <div className="notes-editor-actions">
              <output className="metro-type--caption metro-muted">
                {notebook.status === "saved" ? "Saved on this device" : "Changes kept in this tab"}
              </output>
              {editorVisible && (
                <AppBar
                  ref={bar}
                  label="Note commands"
                  triggerLabel="Show note commands"
                  moreLabel={phone ? "Show note commands" : "More note commands"}
                  closeLabel="Close note commands"
                  open={barOpen}
                  onOpenChange={(open) => {
                    if (open) activatePreview();
                    setBarOpen(open);
                  }}
                  canvasRef={editor}
                  minimized
                  reserveSpace
                >
                  <AppBarButton
                    icon={selected.pinned ? "unpin" : "pin"}
                    label={selected.pinned ? "Unpin note" : "Pin note"}
                    onClick={() => editNote(selected.id, { pinned: !selected.pinned })}
                  />
                  <AppBarButton icon="download" label="Download note" onClick={() => downloadNote(selected)} />
                  <AppBarButton
                    icon="delete"
                    label="Delete note"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setDeleteTarget(selected);
                      setDeleteOpen(true);
                    }}
                  />
                </AppBar>
              )}
            </div>
          </section>
        )}
      </div>
      <Dialog
        title="Delete note"
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onClose={handleDeleteClose}
        cancelAction={0}
        actions={[
          { label: "Cancel" },
          {
            label: "Delete",
            onAction: () => {
              if (deleteTarget) deleteNote(deleteTarget.id);
            },
          },
        ]}
      >
        {deleteTarget && <p>Delete “{noteTitle(deleteTarget)}” from this device?</p>}
      </Dialog>
    </Page>
  );
}
