import { photo } from "@metro-demo/photos";
import {
  AppBar,
  AppBarButton,
  AlertDialog,
  Hub,
  HubSection,
  Icon,
  Page,
  useMediaQuery,
  usePressAndHold,
  useToasts,
} from "@nmnmcc/metro";
import { use, useCallback, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement, RefObject } from "react";

import { activities, activityThumbnail } from "./activities.js";
import { paperTextures, paperTintInfo } from "./engine/paper.js";
import type { PaperTexture } from "./engine/paper.js";
import { paintablePhotos, paperPreview, pictureName, savePicture } from "./files.js";
import { usePreferences } from "./preferences.js";
import { createPainting, deletePaintings, duplicatePaintings, getPainting, listPaintings } from "./store.js";
import type { Origin, Painting } from "./store.js";

export interface Listing {
  readonly paintings: readonly Painting[];
  readonly failed: boolean;
}

export interface HomeViewState {
  readonly left: number;
  readonly top: number;
  readonly anchor: string | undefined;
}

/** Lists paintings that have work to return to. */
export async function loadPaintings(): Promise<Listing> {
  try {
    const all = await listPaintings();
    return { paintings: all.filter((painting) => painting.touched), failed: false };
  } catch {
    return { paintings: [], failed: true };
  }
}

const modifiedFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const shortFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function PaintingItem({
  painting,
  selected,
  selecting,
  onOpen,
  onToggle,
}: {
  painting: Painting;
  selected: boolean;
  selecting: boolean;
  onOpen: (source: HTMLButtonElement) => void;
  onToggle: () => void;
}): ReactElement {
  const hold = usePressAndHold({ onHold: onToggle, delay: 500 });
  const label = `Painting, changed ${modifiedFormat.format(painting.modified)}`;
  const thumbnail = painting.thumbnail;
  const attachThumbnail = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image || !thumbnail) return;
      const url = URL.createObjectURL(thumbnail);
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [thumbnail],
  );
  return (
    <li className="paint-item paint-item--painting" data-selected={selected || undefined}>
      <button
        type="button"
        className="paint-item-button metro-press"
        aria-label={label}
        data-metro-anchor={`painting-${painting.id}`}
        {...hold}
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || selecting) onToggle();
          else onOpen(event.currentTarget);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          if ("pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch") return;
          onToggle();
        }}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          if (event.key !== " ") return;
          event.preventDefault();
          if (!event.repeat) onToggle();
        }}
      >
        <span className="paint-item-art">{thumbnail && <img ref={attachThumbnail} alt="" draggable={false} />}</span>
        <span className="paint-item-label">{shortFormat.format(painting.modified)}</span>
      </button>
      <label className="paint-item-check">
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`Select ${label.toLowerCase()}`} />
        <Icon name="check" />
      </label>
    </li>
  );
}

export function Home({
  listing,
  onOpen,
  viewStateRef,
}: {
  listing: Promise<Listing>;
  onOpen: (id: string) => void;
  viewStateRef: RefObject<HomeViewState | null>;
}): ReactElement {
  const preferences = usePreferences();
  const toasts = useToasts();
  const short = useMediaQuery("(height < 45em)");
  const { paintings, failed } = use(listing);
  const storageError = failed ? "Paint can’t reach this browser’s storage, so paintings can’t be saved." : null;
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [barOpen, setBarOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acting, setActing] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const pan = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const error = startError ?? storageError;

  useLayoutEffect(() => {
    const previous = viewStateRef.current;
    const region = pan.current;
    if (!previous || !region) return;
    region.scrollLeft = previous.left;
    window.scrollTo({ top: previous.top, behavior: "instant" });
    if (document.activeElement !== document.body) return;
    const anchor = previous.anchor
      ? region.querySelector<HTMLElement>(`[data-metro-anchor="${CSS.escape(previous.anchor)}"]`)
      : null;
    const target = anchor ?? page.current?.querySelector<HTMLElement>("[data-metro-page-heading]");
    target?.focus({ preventScroll: true });
    if (anchor) anchor.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }, [viewStateRef]);

  const openPainting = (id: string, source?: HTMLElement): void => {
    viewStateRef.current = {
      left: pan.current?.scrollLeft ?? 0,
      top: window.scrollY,
      anchor: source?.dataset["metroAnchor"],
    };
    onOpen(id);
  };

  const select = (next: readonly string[]): void => {
    if (next.length > 0 && selected.length === 0) setBarOpen(true);
    if (next.length === 0 && selected.length > 0) setBarOpen(false);
    setSelected(next);
  };
  const toggle = (id: string): void => {
    if (!acting) select(selected.includes(id) ? selected.filter((key) => key !== id) : [...selected, id]);
  };

  const start = async (origin: Origin, source?: HTMLElement, texture?: PaperTexture): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setStartError(null);
    try {
      const paper = texture ? { ...preferences.paper, texture } : preferences.paper;
      openPainting(await createPainting(origin, paper), source);
    } catch {
      setStartError("Paint couldn’t start a painting because this browser’s storage isn’t available.");
    } finally {
      setBusy(false);
    }
  };

  const exportSelected = async (): Promise<void> => {
    const records = await Promise.all(selected.map((id) => getPainting(id)));
    let saved = 0;
    for (const record of records) {
      const picture = record?.files?.picture;
      if (!record || !picture) continue;
      // oxlint-disable-next-line no-await-in-loop -- Each save can open a system file picker.
      if (await savePicture(picture, pictureName(new Date(record.painting.modified)))) saved += 1;
    }
    if (saved > 0) toasts.show({ title: saved === 1 ? "Picture saved" : `${saved} pictures saved` });
    if (records.every((record) => !record?.files?.picture)) {
      toasts.show({ title: "No pictures to export", body: "Open the painting and try Save picture." });
    }
  };

  const runSelectionAction = async (action: () => Promise<void>, failureTitle: string): Promise<void> => {
    if (acting) return;
    setActing(true);
    try {
      await action();
    } catch {
      toasts.show({ title: failureTitle, body: "Try again." });
    } finally {
      setActing(false);
    }
  };

  const selecting = selected.length > 0;
  const count = selected.length;
  const texturesShown = paperTextures.filter((texture) => texture.id !== preferences.paper.texture);

  return (
    <>
      <title>Paint</title>
      <Page title="Paint" axis="responsive" className="paint-home" ref={page}>
        {error && (
          <p role="alert" className="paint-home-error">
            {error}
          </p>
        )}
        <Hub label="Paint" orientation={short ? "vertical" : "responsive"} scrollRef={pan}>
          <HubSection header="New painting" value="new">
            <div className="paint-new">
              <button
                type="button"
                className="paint-new-blank metro-press"
                data-metro-anchor="blank"
                onClick={(event) => void start({ kind: "blank" }, event.currentTarget)}
                aria-describedby="paint-new-paper"
              >
                <span className="paint-new-blank-sheet" aria-hidden="true">
                  <img src={paperPreview(preferences.paper, 160)} alt="" />
                  <Icon name="add" />
                </span>
                <span className="paint-new-blank-label">Blank painting</span>
                <span className="paint-new-blank-detail" id="paint-new-paper">
                  {`${paperTintInfo(preferences.paper.tint).name} ${
                    paperTextures.find((texture) => texture.id === preferences.paper.texture)?.name.toLowerCase() ?? ""
                  }`}
                </span>
              </button>
              <ul className="paint-new-papers" aria-label="Start on another paper">
                {texturesShown.map((texture) => (
                  <li key={texture.id}>
                    <button
                      type="button"
                      className="paint-paper-tile metro-press"
                      data-metro-anchor={`paper-${texture.id}`}
                      onClick={(event) => void start({ kind: "blank" }, event.currentTarget, texture.id)}
                    >
                      <img src={paperPreview({ texture: texture.id, tint: preferences.paper.tint }, 120)} alt="" />
                      <span>{texture.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </HubSection>
          <HubSection header="My paintings" value="paintings">
            {paintings.length === 0 ? (
              <p className="paint-empty">
                Paintings you make show up here. Start with a blank painting, an activity or a photo.
              </p>
            ) : (
              <ul className="paint-grid paint-grid--paintings" aria-label="My paintings">
                {paintings.map((painting) => (
                  <PaintingItem
                    key={painting.id}
                    painting={painting}
                    selected={selected.includes(painting.id)}
                    selecting={selecting}
                    onOpen={(source) => openPainting(painting.id, source)}
                    onToggle={() => toggle(painting.id)}
                  />
                ))}
              </ul>
            )}
          </HubSection>
          <HubSection header="Activities" value="activities">
            <ul className="paint-grid" aria-label="Activities">
              {activities.map((activity) => (
                <li key={activity.id} className="paint-item">
                  <button
                    type="button"
                    className="paint-item-button metro-press"
                    data-metro-anchor={`activity-${activity.id}`}
                    onClick={(event) => void start({ kind: "activity", id: activity.id }, event.currentTarget)}
                  >
                    <span className="paint-item-art paint-item-art--sheet">
                      <img src={activityThumbnail(activity)} alt="" draggable={false} />
                    </span>
                    <span className="paint-item-label">{activity.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </HubSection>
          <HubSection header="Photos" value="photos">
            <ul className="paint-grid" aria-label="Paint over a photo">
              {paintablePhotos.map((entry) => (
                <li key={entry.id} className="paint-item">
                  <button
                    type="button"
                    className="paint-item-button metro-press"
                    data-metro-anchor={`photo-${entry.id}`}
                    onClick={(event) => void start({ kind: "photo", id: entry.id }, event.currentTarget)}
                  >
                    <span className="paint-item-art">
                      <img src={photo(entry.id)} alt="" loading="lazy" draggable={false} />
                    </span>
                    <span className="paint-item-label">{entry.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </HubSection>
        </Hub>
      </Page>
      <AppBar
        label="Paint commands"
        triggerPlacement="corner"
        canvasRef={page}
        open={barOpen}
        onOpenChange={setBarOpen}
        sticky={selecting}
        focusOnOpen={!selecting}
        status={selecting ? `${count} selected` : undefined}
        start={
          selecting ? (
            <>
              <AppBarButton icon="close" label="Clear selection" disabled={acting} onClick={() => select([])} />
              <AppBarButton
                icon="delete"
                label="Delete"
                disabled={acting}
                keepOpen
                onClick={() => setConfirming(true)}
              />
              <AppBarButton
                icon="duplicate"
                label="Duplicate"
                disabled={acting}
                keepOpen
                onClick={() =>
                  void runSelectionAction(async () => {
                    await duplicatePaintings(selected);
                    select([]);
                  }, "Paint couldn’t duplicate the selection")
                }
              />
              <AppBarButton
                icon="download"
                label="Export"
                disabled={acting}
                onClick={() => void runSelectionAction(exportSelected, "Paint couldn’t export the selection")}
              />
            </>
          ) : undefined
        }
        create={<AppBarButton icon="add" label="New painting" onClick={() => void start({ kind: "blank" })} />}
      />
      <AlertDialog
        title={count === 1 ? "Delete this painting?" : `Delete ${count} paintings?`}
        open={confirming}
        onOpenChange={setConfirming}
        actions={[
          {
            label: "Delete",
            onAction: () =>
              void runSelectionAction(async () => {
                await deletePaintings(selected);
                select([]);
              }, "Paint couldn’t delete the selection"),
          },
          { label: "Cancel" },
        ]}
        cancelAction={1}
      >
        {count === 1 ? "It will be gone for good." : "They will be gone for good."}
      </AlertDialog>
    </>
  );
}
