import { photo } from "@metro-demo/photos";
import {
  AppBar,
  AppBarButton,
  AlertDialog,
  Hub,
  HubSection,
  Icon,
  Page,
  usePressAndHold,
  useToasts,
} from "@nmnmcc/metro";
import { use, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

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

/** Lists the paintings, removing ones the user opened but never painted on. */
export async function loadPaintings(): Promise<Listing> {
  try {
    const all = await listPaintings();
    const untouched = all.filter((painting) => !painting.touched).map((painting) => painting.id);
    if (untouched.length > 0) await deletePaintings(untouched);
    return { paintings: all.filter((painting) => painting.touched), failed: false };
  } catch {
    return { paintings: [], failed: true };
  }
}

const modifiedFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const shortFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function PaintingItem({
  painting,
  url,
  selected,
  selecting,
  onOpen,
  onToggle,
}: {
  painting: Painting;
  url: string | undefined;
  selected: boolean;
  selecting: boolean;
  onOpen: () => void;
  onToggle: () => void;
}): ReactElement {
  const hold = usePressAndHold({ onHold: onToggle, delay: 500 });
  const label = `Painting, changed ${modifiedFormat.format(painting.modified)}`;
  return (
    <li className="paint-item paint-item--painting" data-selected={selected || undefined}>
      <button
        type="button"
        className="paint-item-button metro-press"
        aria-label={label}
        {...hold}
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || selecting) onToggle();
          else onOpen();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          onToggle();
        }}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          if (event.key !== " ") return;
          event.preventDefault();
          onToggle();
        }}
      >
        <span className="paint-item-art">{url ? <img src={url} alt="" draggable={false} /> : null}</span>
        <span className="paint-item-label">{shortFormat.format(painting.modified)}</span>
      </button>
      <label className="paint-item-check">
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`Select ${label.toLowerCase()}`} />
        <Icon name="check" />
      </label>
    </li>
  );
}

export function Home({ listing, onOpen }: { listing: Promise<Listing>; onOpen: (id: string) => void }): ReactElement {
  const preferences = usePreferences();
  const toasts = useToasts();
  const { paintings, failed } = use(listing);
  const storageError = failed ? "Paint can’t reach this browser’s storage, so paintings can’t be saved." : null;
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [barOpen, setBarOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const error = startError ?? storageError;

  const urls = useMemo(() => {
    const map = new Map<string, string>();
    for (const painting of paintings) {
      if (painting.thumbnail) map.set(painting.id, URL.createObjectURL(painting.thumbnail));
    }
    return map;
  }, [paintings]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);

  const select = (next: readonly string[]): void => {
    if (next.length > 0 && selected.length === 0) setBarOpen(true);
    if (next.length === 0 && selected.length > 0) setBarOpen(false);
    setSelected(next);
  };
  const toggle = (id: string): void =>
    select(selected.includes(id) ? selected.filter((key) => key !== id) : [...selected, id]);

  const start = async (origin: Origin, texture?: PaperTexture): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const paper = texture ? { ...preferences.paper, texture } : preferences.paper;
      onOpen(await createPainting(origin, paper));
    } catch {
      setStartError("Paint couldn’t start a painting because this browser’s storage isn’t available.");
    } finally {
      setBusy(false);
    }
  };

  const exportSelected = async (): Promise<void> => {
    const records = await Promise.all(selected.map((id) => getPainting(id)));
    // One save at a time: each may open the system file picker.
    const saved = await records.reduce(async (previous, record) => {
      const count = await previous;
      const picture = record?.files?.picture;
      if (!record || !picture) return count;
      return (await savePicture(picture, pictureName(new Date(record.painting.modified)))) ? count + 1 : count;
    }, Promise.resolve(0));
    if (saved > 0) toasts.show({ title: saved === 1 ? "Picture saved" : `${saved} pictures saved` });
  };

  const selecting = selected.length > 0;
  const count = selected.length;
  const texturesShown = paperTextures.filter((texture) => texture.id !== preferences.paper.texture);

  return (
    <>
      <title>Paint</title>
      <Page title="Paint" axis="responsive" className="paint-home">
        {error && (
          <p role="alert" className="paint-home-error">
            {error}
          </p>
        )}
        <Hub label="Paint">
          <HubSection header="New painting" value="new">
            <div className="paint-new">
              <button
                type="button"
                className="paint-new-blank metro-press"
                onClick={() => void start({ kind: "blank" })}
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
                      onClick={() => void start({ kind: "blank" }, texture.id)}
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
                    url={urls.get(painting.id)}
                    selected={selected.includes(painting.id)}
                    selecting={selecting}
                    onOpen={() => onOpen(painting.id)}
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
                    onClick={() => void start({ kind: "activity", id: activity.id })}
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
                    onClick={() => void start({ kind: "photo", id: entry.id })}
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
        open={barOpen}
        onOpenChange={setBarOpen}
        sticky={selecting}
        focusOnOpen={!selecting}
        status={selecting ? `${count} selected` : undefined}
        start={
          selecting ? (
            <>
              <AppBarButton icon="close" label="Clear selection" onClick={() => select([])} />
              <AppBarButton icon="delete" label="Delete" keepOpen onClick={() => setConfirming(true)} />
              <AppBarButton
                icon="duplicate"
                label="Duplicate"
                onClick={() => {
                  void duplicatePaintings(selected);
                  select([]);
                }}
              />
              <AppBarButton icon="download" label="Export" onClick={() => void exportSelected()} />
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
            onAction: () => {
              const ids = selected;
              select([]);
              void deletePaintings(ids);
            },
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
