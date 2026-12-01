import { MetroProvider, useMetroPlatform, useSize } from "@nmnmcc/metro-core";
import { Page, Splitter } from "@nmnmcc/metro-navigation";
import { AppBar, AppBarButton, AppBarMenuItem, useCharms } from "@nmnmcc/metro-shell";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { Browse } from "./browse.js";
import type { UndoState } from "./browse.js";
import { CategoryFlyout, PurgeFlyout, plural } from "./commands.js";
import {
  allItems,
  closeItem,
  deleteItems,
  groupByDate,
  openItem,
  purgeExpired,
  recentlyDeleted,
  removeFromCategory,
  restoreItems,
  showView,
  useReadingLocation,
  useReadingState,
} from "./model.js";
import type { CategoryCounts, SavedItem } from "./model.js";
import { SettingsPanes, SharePane, settingsPages } from "./panes.js";
import type { SettingsPage } from "./panes.js";
import { Article, ReadingPane } from "./reader.js";

const splitKey = "reading-list:split";
/** Reading List's share of the width beside the reading view, in percent. */
const minSplit = 25;
const maxSplit = 60;
const undoTime = 10_000;

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
      purgeExpired();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function readSplit(): number {
  try {
    const value = Number(localStorage.getItem(splitKey));
    return value >= minSplit && value <= maxSplit ? value : 36;
  } catch {
    return 36;
  }
}

function itemText(item: SavedItem): string {
  return `${item.title} ${item.source} ${item.description} ${item.url}`.toLocaleLowerCase("en");
}

/** The whole app inside the provider: list, reading view, app bar and the Share and Settings panes. */
export function ReadingList(): ReactElement {
  const platform = useMetroPlatform();
  const phone = platform === "phone";
  const { items, categories, settings } = useReadingState();
  const location = useReadingLocation();
  const now = useNow();
  const root = useRef<HTMLDivElement>(null);
  const { width: measured } = useSize(root);
  const width = measured || window.innerWidth;
  const single = phone || width < 640;
  const [split, setSplit] = useState(readSplit);
  const [fullWidth, setFullWidth] = useState(false);
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<{ view: string; keys: readonly string[] }>({ view: "", keys: [] });
  const [barOpen, setBarOpen] = useState(false);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const [sharing, setSharing] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [zoomedOut, setZoomedOut] = useState(false);
  const canvasRef = useRef<HTMLElement | null>(null);
  const lastOpened = useRef<string | null>(null);

  const category = categories.find((entry) => entry.id === location.view) ?? null;
  const view = category || location.view === recentlyDeleted ? location.view : allItems;
  const deletedView = view === recentlyDeleted;
  const live = items.filter((item) => item.deletedAt === null);
  const deleted = items.filter((item) => item.deletedAt !== null);
  const byCategory = new Map<string, number>();
  for (const item of live) for (const id of item.categories) byCategory.set(id, (byCategory.get(id) ?? 0) + 1);
  const counts: CategoryCounts = { all: live.length, deleted: deleted.length, byCategory };
  const inView = deletedView ? deleted : category ? live.filter((item) => item.categories.includes(category.id)) : live;
  const words = query.trim().toLocaleLowerCase("en").split(/\s+/u).filter(Boolean);
  const visible =
    words.length > 0 ? inView.filter((item) => words.every((word) => itemText(item).includes(word))) : inView;
  const groups = groupByDate(visible, (item) => (deletedView ? (item.deletedAt ?? item.savedAt) : item.savedAt), now);
  const visibleIds = new Set(visible.map((item) => item.id));
  const selected = selection.view === view ? selection.keys.filter((key) => visibleIds.has(key)) : [];
  const selecting = selected.length > 0;
  const opened = location.item === null ? null : (items.find((item) => item.id === location.item) ?? null);
  const reading = opened !== null && !single;

  const charms = useCharms({
    settings: {
      entries: settingsPages.map(({ id, label }) => ({ id, label, onSelect: () => setSettingsPage(id) })),
    },
    share: {
      data: () => (opened ? { title: opened.title, text: opened.description, url: opened.url } : undefined),
    },
  });

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), undoTime);
    return () => window.clearTimeout(timer);
  }, [undo]);

  // Back from a full-screen article returns focus to the item it opened from.
  useEffect(() => {
    if (opened) {
      lastOpened.current = opened.id;
      return;
    }
    const id = lastOpened.current;
    lastOpened.current = null;
    if (!id) return;
    // The list re-measures its rows once the reading pane is gone, so focus after that layout settles.
    let frame = 0;
    let tries = 0;
    const restore = (): void => {
      const target = root.current?.querySelector<HTMLElement>(`[role="option"][data-metro-anchor="${CSS.escape(id)}"]`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
      tries += 1;
      if (tries < 4 && document.activeElement !== target) frame = requestAnimationFrame(restore);
    };
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(restore);
    });
    return () => cancelAnimationFrame(frame);
  }, [opened]);

  const select = (keys: readonly string[]): void => {
    setSelection({ view, keys });
    if (keys.length === 0) setBarOpen(false);
  };
  const announce = (message: string): void => setAnnouncement(message);
  const changeView = (next: string): void => {
    setQuery("");
    setZoomedOut(false);
    showView(next);
  };
  const remove = (ids: readonly string[]): void => {
    deleteItems(ids);
    if (opened && ids.includes(opened.id)) closeItem();
    setUndo({ ids, message: `${plural(ids.length, "item")} deleted` });
    select([]);
  };
  const restore = (ids: readonly string[]): void => {
    restoreItems(ids);
    announce(`${plural(ids.length, "item")} restored`);
    select([]);
  };

  const selectionCommands = selecting ? (
    deletedView ? (
      <>
        <AppBarButton icon="refresh" label="Restore" onClick={() => restore(selected)} />
        <PurgeFlyout
          selected={selected}
          onDone={() => {
            announce(`${plural(selected.length, "item")} deleted permanently`);
            select([]);
          }}
        />
        <AppBarButton icon="close" label="Clear selection" onClick={() => select([])} />
      </>
    ) : (
      <>
        <AppBarButton icon="delete" label="Delete" onClick={() => remove(selected)} />
        {category ? (
          <AppBarButton
            icon="remove"
            label="Remove from category"
            onClick={() => {
              removeFromCategory(selected, category.id);
              announce(`Removed ${plural(selected.length, "item")} from ${category.name}`);
              select([]);
            }}
          />
        ) : (
          <CategoryFlyout
            categories={categories}
            selected={selected}
            onDone={(message) => {
              announce(message);
              select([]);
            }}
          />
        )}
        <AppBarButton icon="close" label="Clear selection" onClick={() => select([])} />
      </>
    )
  ) : undefined;

  const browse = (
    <Browse
      title="Reading List"
      view={view}
      category={category}
      categories={categories}
      counts={counts}
      groups={groups}
      now={now}
      showThumbnails={settings.showThumbnails}
      query={query}
      onQueryChange={setQuery}
      selected={selected}
      onSelectionChange={(keys) => {
        select(keys);
        if (keys.length > 0) setBarOpen(true);
      }}
      openId={opened?.id ?? null}
      onOpen={(item) => openItem(item.id)}
      onSelectView={changeView}
      onDelete={() => remove(selected)}
      onShare={() => setSharing(true)}
      undo={undo}
      onUndo={() => {
        if (undo) restoreItems(undo.ids);
        setUndo(null);
      }}
      onDismissUndo={() => setUndo(null)}
      zoomedOut={zoomedOut}
      onZoomedOutChange={setZoomedOut}
      canvasRef={canvasRef}
    />
  );

  const layout = single ? "single" : reading ? (fullWidth ? "reader" : "split") : "browse";
  return (
    <div ref={root} className="rl-app" data-layout={layout}>
      <title>{opened ? `${opened.title} – Reading List` : "Reading List"}</title>
      {single && opened ? (
        <Page
          className="rl-page rl-article-page"
          title={opened.source}
          appTitle="Reading List"
          back={{ label: "Back", onBack: closeItem }}
          pageKey={opened.id}
        >
          <Article item={opened} now={now} showThumbnails={settings.showThumbnails} headingLevel={2} />
        </Page>
      ) : (
        <>
          <MetroProvider
            id="rl-browse"
            platform={platform}
            className="rl-pane rl-pane--browse"
            style={reading ? { flexBasis: `${split}%` } : undefined}
            inert={reading && fullWidth}
          >
            {browse}
          </MetroProvider>
          {reading && (
            <MetroProvider platform={platform} className="rl-pane rl-pane--reader">
              <ReadingPane
                item={opened}
                now={now}
                showThumbnails={settings.showThumbnails}
                fullWidth={fullWidth}
                splitter={
                  fullWidth ? null : (
                    <Splitter
                      label="Resize Reading List"
                      value={split}
                      min={minSplit}
                      max={maxSplit}
                      controls="rl-browse"
                      getValueText={(value) => `Reading List uses ${Math.round(value)}% of the width`}
                      onValueChange={(value) => {
                        setSplit(value);
                        try {
                          localStorage.setItem(splitKey, String(value));
                        } catch {
                          // The split stays for this visit.
                        }
                      }}
                    />
                  )
                }
                onFullWidthChange={setFullWidth}
                onClose={() => {
                  setFullWidth(false);
                  closeItem();
                }}
              />
            </MetroProvider>
          )}
        </>
      )}
      {!(single && opened) && (
        <AppBar
          label="Reading List commands"
          triggerLabel="Show commands"
          triggerPlacement="corner"
          open={barOpen || selecting}
          onOpenChange={(open) => {
            setBarOpen(open);
            if (!open && selecting) select([]);
          }}
          sticky={selecting}
          focusOnOpen={!selecting}
          canvasRef={canvasRef}
          start={selectionCommands}
          status={selecting ? `${selected.length} selected` : undefined}
          create={
            deletedView ? undefined : (
              <AppBarButton
                icon="add"
                label="Add"
                onClick={() => {
                  setBarOpen(false);
                  setSharing(true);
                }}
              />
            )
          }
        >
          {selecting && selected.length < visible.length && (
            <AppBarButton
              icon="select"
              label="Select all"
              keepOpen
              onClick={() => select(visible.map((item) => item.id))}
            />
          )}
          <AppBarMenuItem label="Settings" onClick={() => charms.invoke("settings")} />
        </AppBar>
      )}
      <SharePane
        open={sharing}
        onOpenChange={setSharing}
        categories={categories}
        defaultCategory={category?.id ?? null}
        onShared={(item) => {
          setSharing(false);
          if (deletedView) changeView(allItems);
          announce(`Added “${item.title}” to Reading List`);
        }}
      />
      <SettingsPanes
        page={settingsPage}
        onPageChange={setSettingsPage}
        onBack={() => {
          setSettingsPage(null);
          charms.invoke("settings");
        }}
        settings={settings}
        deletedCount={deleted.length}
      />
      <output className="metro-visually-hidden" aria-live="polite">
        {announcement}
      </output>
    </div>
  );
}
