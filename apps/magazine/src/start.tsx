import {
  AppBar,
  AppBarButton,
  Dialog,
  GridView,
  Icon,
  ListView,
  Page,
  ProgressBar,
  useMetroPlatform,
  useSize,
  useTask,
} from "@nmnmcc/metro";
import type { ItemGroup } from "@nmnmcc/metro";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";

import { imageDocument, textDocument } from "./documents.js";
import type { PaperDocument } from "./documents.js";
import { findDocument, addLocalDocument } from "./registry.js";
import { newId, removeRecents, useReaderData } from "./store.js";
import { Thumbnail } from "./viewer.js";

type Entry =
  | { readonly kind: "browse" }
  | { readonly kind: "file"; readonly doc: PaperDocument; readonly opened: number };

const day = 86_400_000;
const browseKey = "browse";
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function groupOf(opened: number, now: number): readonly [string, string] {
  const current = new Date(now);
  const earlier = new Date(opened);
  const days = Math.round((startOfDay(now) - startOfDay(opened)) / day);
  if (days <= 0) return ["today", "Today"];
  if (days === 1) return ["yesterday", "Yesterday"];
  if (days <= current.getDay()) return ["week", "Earlier this week"];
  if (days <= current.getDay() + 7) return ["last-week", "Last week"];
  if (earlier.getFullYear() === current.getFullYear() && earlier.getMonth() === current.getMonth()) {
    return ["month", "Earlier this month"];
  }
  return ["older", "Older"];
}

function openedLabel(opened: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(opened)) / day);
  return days <= 0 ? `Today, ${timeFormat.format(opened)}` : dateFormat.format(opened);
}

const keyOf = (entry: Entry): string => (entry.kind === "browse" ? browseKey : entry.doc.id);
const labelOf = (entry: Entry): string => (entry.kind === "browse" ? "Browse" : entry.doc.fileName);

async function readLocalDocument(file: File, signal: AbortSignal): Promise<PaperDocument> {
  const id = newId("local");
  if (file.type.startsWith("image/")) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      signal.throwIfAborted();
      return imageDocument(file, url, id);
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
  if (file.type.startsWith("text/") || /\.(txt|md|csv|log)$/iu.test(file.name)) {
    const text = await file.text();
    signal.throwIfAborted();
    return textDocument(file, text, id);
  }
  throw new Error("Choose a text file or a picture.");
}

export interface StartProps {
  readonly onOpen: (id: string, source: string) => void;
  readonly returnFocus: string | null;
  readonly back?: (() => void) | undefined;
}

/** Reader's start page: Browse and the files opened recently, grouped by when they were last opened. */
export function Start({ onOpen, returnFocus, back }: StartProps): ReactElement {
  const { data, permanent } = useReaderData();
  const phone = useMetroPlatform() === "phone";
  const pageRef = useRef<HTMLElement>(null);
  const size = useSize(pageRef);
  const ready = size.width > 0;
  const narrow = phone || (ready && size.width < 640);
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [barOpen, setBarOpen] = useState(false);
  const fileTask = useTask<void>();
  const [now] = useState(Date.now);

  useEffect(() => {
    if (returnFocus === null || !ready) return;
    const frame = requestAnimationFrame(() => {
      const root = pageRef.current;
      if (!root || document.activeElement !== document.body) return;
      const target = root.querySelector<HTMLElement>(`[data-metro-focus="${CSS.escape(returnFocus)}"]`);
      (target ?? root.querySelector<HTMLElement>(`[data-metro-focus="${browseKey}"]`))?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [returnFocus, ready]);

  const groups: ItemGroup<Entry>[] = [{ key: "open", label: "Open", items: [{ kind: "browse" }] }];
  for (const recent of data.recents) {
    const doc = findDocument(recent.id);
    if (!doc) continue;
    const [key, label] = groupOf(recent.opened, now);
    const entry: Entry = { kind: "file", doc, opened: recent.opened };
    const group = groups.find((existing) => existing.key === key);
    if (group) groups[groups.indexOf(group)] = { ...group, items: [...group.items, entry] };
    else groups.push({ key, label, items: [entry] });
  }

  const select = (keys: readonly string[]): void => {
    const next = keys.filter((key) => key !== browseKey);
    setSelected(next);
    if (next.length > 0 && selected.length === 0) setBarOpen(true);
    if (next.length === 0 && selected.length > 0) setBarOpen(false);
  };

  const browse = (): void => input.current?.click();

  const opened = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    void fileTask.run(async ({ signal }) => {
      const doc = await readLocalDocument(file, signal).catch(() => {
        throw new Error(file.name);
      });
      if (signal.aborted) {
        const photo = doc.pages[0]?.photo;
        if (photo) URL.revokeObjectURL(photo.src);
      } else {
        addLocalDocument(doc);
        onOpen(doc.id, browseKey);
      }
    });
  };

  const renderItem = (entry: Entry): ReactElement =>
    entry.kind === "browse" ? (
      <div className="start-item start-item--browse">
        <span className="start-browse-tile">
          <Icon name="folder" />
        </span>
        <span className="start-item-text">
          <span className="start-item-name">Browse</span>
          <span className="start-item-detail">Open a file on this device</span>
        </span>
      </div>
    ) : (
      <div className="start-item">
        <span className="start-item-thumb">
          <Thumbnail doc={entry.doc} index={0} width={narrow ? 52 : 62} />
        </span>
        <span className="start-item-text">
          <span className="start-item-name">{entry.doc.fileName}</span>
          <span className="start-item-detail">{entry.doc.folder}</span>
          <span className="start-item-detail">{openedLabel(entry.opened, now)}</span>
        </span>
      </div>
    );

  const common = {
    "aria-label": "Recent files",
    groups,
    getKey: keyOf,
    getLabel: labelOf,
    renderItem,
    selectionMode: "multiple",
    selectedKeys: selected,
    onSelectionChange: select,
    onItemClick: (entry: Entry) => (entry.kind === "browse" ? browse() : onOpen(entry.doc.id, entry.doc.id)),
  } as const;

  return (
    <Page
      ref={pageRef}
      className="start"
      title={phone ? "recent" : "Reader"}
      appTitle={phone ? "READER" : undefined}
      axis={narrow ? "vertical" : "responsive"}
      back={back ? { label: "Back", onBack: back } : undefined}
    >
      <title>Reader</title>
      {narrow ? (
        <ListView<Entry> {...common} className="start-list" />
      ) : (
        <GridView<Entry> {...common} className="start-grid" pageInset cellWidth={340} cellHeight={100} />
      )}
      {groups.length === 1 && <p className="start-empty">Files you open appear here, so you can come back to them.</p>}
      {!permanent && <p className="start-empty">Recent files and notes last only until you close this tab.</p>}
      {fileTask.state.status === "running" && fileTask.state.visible && (
        <div className="start-empty">
          <output>Opening file…</output>
          <ProgressBar indeterminate aria-label="Opening file" />
        </div>
      )}
      <input ref={input} type="file" hidden accept="text/plain,.txt,.md,.csv,.log,image/*" onChange={opened} />
      <AppBar
        label="File commands"
        triggerLabel="Show file commands"
        triggerPlacement="corner"
        open={barOpen}
        onOpenChange={setBarOpen}
        focusOnOpen={selected.length === 0}
        status={selected.length > 0 ? `${selected.length} selected` : undefined}
        start={
          selected.length > 0 && (
            <>
              <AppBarButton
                icon="remove"
                label="Remove from list"
                onClick={() => {
                  removeRecents(selected);
                  select([]);
                }}
              />
              <AppBarButton
                icon="close"
                label="Clear selection"
                onClick={() => {
                  select([]);
                }}
              />
            </>
          )
        }
      >
        <AppBarButton icon="folder" label="Browse" onClick={browse} />
      </AppBar>
      <Dialog
        title="Reader can’t open this file"
        open={fileTask.state.status === "failure"}
        onOpenChange={(open) => {
          if (!open) fileTask.reset();
        }}
      >
        {fileTask.state.status === "failure" && fileTask.state.error instanceof Error && (
          <p>“{fileTask.state.error.message}” couldn’t be read. Choose a text file or picture and try again.</p>
        )}
      </Dialog>
    </Page>
  );
}
