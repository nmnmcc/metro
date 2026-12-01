import {
  AppBarButton,
  AppBarToggleButton,
  BackButton,
  FlipView,
  MetroProvider,
  usePrefersReducedMotion,
} from "@nmnmcc/metro";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { findDestination, photoCaptions } from "../data/destinations.js";
import type { Picture } from "../data/photos.js";
import { NotFoundPage } from "./common.js";

const slideInterval = 5000;

export function validatePhotoSearch(search: Record<string, unknown>): { photo: number } {
  const photo = Number(search["photo"]);
  return { photo: Number.isInteger(photo) && photo >= 0 ? photo : 0 };
}

/** Full-screen photo viewer: one photo at a time on black, with its caption and position. */
export function PhotoViewerPage(): ReactElement {
  const { id } = useParams({ from: "/destination/$id/viewer" });
  const { photo } = useSearch({ from: "/destination/$id/viewer" });
  const destination = findDestination(id);
  const navigate = useNavigate();
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();
  const count = destination?.gallery.length ?? 0;
  const current = Math.min(Math.max(0, photo), Math.max(0, count - 1));

  const show = (next: number): void => {
    void navigate({
      to: "/destination/$id/viewer",
      params: { id },
      search: { photo: next },
      replace: true,
    });
  };

  useEffect(() => {
    if (!playing || count === 0) return;
    const timer = window.setTimeout(() => {
      void navigate({
        to: "/destination/$id/viewer",
        params: { id },
        search: { photo: (current + 1) % count },
        replace: true,
      });
    }, slideInterval);
    return () => window.clearTimeout(timer);
  }, [playing, current, count, id, navigate]);

  if (!destination) return <NotFoundPage />;
  const caption = photoCaptions[current % photoCaptions.length] ?? "";
  return (
    <MetroProvider theme="dark" className="travel-viewer">
      <title>{`${destination.name} photos – Travel`}</title>
      <main className="travel-viewer-main">
        <h1 className="metro-visually-hidden" tabIndex={-1} data-metro-page-heading="">
          {`${destination.name} photos`}
        </h1>
        <div className="travel-viewer-back">
          <BackButton />
        </div>
        <FlipView<Picture>
          label={`Photos of ${destination.name}`}
          className="travel-viewer-flip"
          items={destination.gallery}
          value={current}
          onValueChange={show}
          transition={reduced ? "slide" : "fade"}
          getKey={(picture, position) => `${picture.key}-${String(position)}`}
          positionLabel={(position, total) => `${position} of ${total}`}
          renderItem={(picture, position) => (
            <Photo
              picture={{ key: picture.key }}
              className="travel-viewer-photo"
              alt={photoCaptions[position % photoCaptions.length] ?? ""}
              eager={position === current}
            />
          )}
        />
        {captions && (
          <div className="travel-viewer-caption">
            <p className="travel-viewer-caption-title">{caption}</p>
            <p className="travel-viewer-caption-meta">{`${destination.name}, ${destination.country} · ${current + 1}/${count}`}</p>
          </div>
        )}
      </main>
      <PageBar label="Photo commands">
        <AppBarToggleButton icon="captions" label="Captions" checked={captions} onCheckedChange={setCaptions} />
        <AppBarButton
          icon={playing ? "pause" : "play"}
          label={playing ? "Stop slide show" : "Slide show"}
          onClick={() => setPlaying(!playing)}
        />
      </PageBar>
    </MetroProvider>
  );
}
