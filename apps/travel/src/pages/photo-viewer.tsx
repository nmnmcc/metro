import {
  AppBarButton,
  AppBarToggleButton,
  FlipView,
  IconButton,
  MetroProvider,
  RouterLink,
  useBackAction,
  useMetroPlatform,
} from "@nmnmcc/metro";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { findDestination } from "../data/destinations.js";
import { photoCaption } from "../data/photos.js";
import type { Picture } from "../data/photos.js";
import { NotFoundPage } from "./common.js";

const slideInterval = 5000;

export function validatePhotoSearch(search: Record<string, unknown>): { photo: number } {
  const raw = search["photo"];
  const photo = typeof raw === "string" && /^\d+$/u.test(raw) ? Number(raw) : raw;
  return { photo: typeof photo === "number" && Number.isSafeInteger(photo) && photo >= 0 ? photo : 0 };
}

/** Full-screen photo viewer: one photo at a time on black, with its caption and position. */
export function PhotoViewerPage(): ReactElement {
  const { id } = useParams({ from: "/destination/$id/viewer" });
  const { photo } = useSearch({ from: "/destination/$id/viewer" });
  const destination = findDestination(id);
  const navigate = useNavigate();
  const back = useBackAction();
  const platform = useMetroPlatform();
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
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
  const currentPicture = destination.gallery[current];
  return (
    <MetroProvider theme="dark" platform={platform} className="travel-viewer">
      <title>{`${destination.name} photos – Travel`}</title>
      <main className="travel-viewer-main">
        <h1 className="metro-visually-hidden" tabIndex={-1} data-metro-page-heading="">
          {`${destination.name} photos`}
        </h1>
        <div className="metro-on-media metro-on-media--scrim travel-viewer-back">
          {back ? (
            <IconButton icon="back" label={back.label} title={back.label} onClick={back.onBack} />
          ) : (
            <RouterLink to="/destination/$id/photos" params={{ id }} className="metro-target travel-viewer-directory">
              All photos
            </RouterLink>
          )}
        </div>
        <FlipView<Picture>
          label={`Photos of ${destination.name}`}
          className="travel-viewer-flip"
          items={destination.gallery}
          value={current}
          onValueChange={show}
          getKey={(picture, position) => `${picture.key}-${String(position)}`}
          renderItem={(picture, position) => (
            <Photo
              picture={{ key: picture.key }}
              className="travel-viewer-photo"
              alt={photoCaption(picture.key)}
              eager={position === current}
            />
          )}
        />
        {captions && currentPicture && (
          <div className="metro-on-media metro-on-media--scrim travel-viewer-caption">
            <p className="travel-viewer-caption-title">{photoCaption(currentPicture.key)}</p>
            <p className="travel-viewer-caption-meta">{`${destination.name}, ${destination.country} · ${current + 1}/${count}`}</p>
          </div>
        )}
      </main>
      <PageBar label="Photo commands">
        <AppBarToggleButton icon="captions" label="Captions" checked={captions} onCheckedChange={setCaptions} />
        <AppBarButton
          icon={playing ? "pause" : "play"}
          label={playing ? "Stop slide show" : "Slide show"}
          onClick={() => setPlaying((previous) => !previous)}
        />
      </PageBar>
    </MetroProvider>
  );
}
