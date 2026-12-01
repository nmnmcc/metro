import { AppBar, AppBarButton, Dialog, GridView, Icon, ListView, Page, useMetroPlatform, useSize } from "@nmnmcc/metro";
import type { ItemGroup } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";

import { imageDocument, textDocument } from "./documents.js";
import type { PaperDocument } from "./documents.js";
import { findDocument, addLocalDocument } from "./registry.js";
import { removeRecents, useReaderData } from "./store.js";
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
  const days = Math.round((startOfDay(now) - startOfDay(opened)) / day);
  if (days <= 0) return ["today", "Today"];
  if (days === 1) return ["yesterday", "Yesterday"];
  if (days < 7) return ["week", "Earlier this week"];
  if (days < 14) return ["last-week", "Last week"];
  if (days < 31) return ["month", "Earlier this month"];
  return ["older", "Older"];
}

function openedLabel(opened: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(opened)) / day);
  return days <= 0 ? `Today, ${timeFormat.format(opened)}` : dateFormat.format(opened);
}

const keyOf = (entry: Entry): string => (entry.kind === "browse" ? browseKey : entry.doc.id);
const labelOf = (entry: Entry): string => (entry.kind === "browse" ? "Browse" : entry.doc.fileName);

export interface StartProps {
  readonly onOpen: (id: string) => void;
  readonly back?: (() => void) | undefined;
}

/** Reader's start page: Browse and the files opened recently, grouped by when they were last opened. */
export function Start({ onOpen, back }: StartProps): ReactElement {
  const { data, permanent } = useReaderData();
  const phone = useMetroPlatform() === "phone";
  const pageRef = useRef<HTMLElement>(null);
  const size = useSize(pageRef);
  const narrow = phone || (size.width > 0 && size.width < 640);
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [barOpen, setBarOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [now] = useState(Date.now);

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
  const files = groups.slice(1).flatMap((group) => group.items);

  const select = (keys: readonly string[]): void => {
    const next = keys.filter((key) => key !== browseKey);
    setSelected(next);
    if (next.length > 0 && selected.length === 0) setBarOpen(true);
    if (next.length === 0 && selected.length > 0) setBarOpen(false);
  };

  const browse = (): void => input.current?.click();

  const opened = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const id = `local-${Date.now().toString(36)}`;
    if (file.type.startsWith("image/")) {
      addLocalDocument(imageDocument(file, URL.createObjectURL(file), id));
    } else if (file.type.startsWith("text/") || /\.(txt|md|csv|log)$/iu.test(file.name)) {
      addLocalDocument(textDocument(file, await file.text(), id));
    } else {
      setProblem(file.name);
      return;
    }
    onOpen(id);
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
    onItemClick: (entry: Entry) => (entry.kind === "browse" ? browse() : onOpen(entry.doc.id)),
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
      {files.length === 0 && <p className="start-empty">Files you open appear here, so you can come back to them.</p>}
      {!permanent && <p className="start-empty">Recent files and notes last only until you close this tab.</p>}
      <input
        ref={input}
        type="file"
        hidden
        accept="text/plain,.txt,.md,.csv,.log,image/*"
        onChange={(event) => void opened(event)}
      />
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
                  setSelected([]);
                }}
              />
              <AppBarButton
                icon="close"
                label="Clear selection"
                onClick={() => {
                  setSelected([]);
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
        open={problem !== null}
        onOpenChange={(open) => {
          if (!open) setProblem(null);
        }}
      >
        {problem} isn’t a text file or a picture. Choose a text file or a picture and try again.
      </Dialog>
    </Page>
  );
}
