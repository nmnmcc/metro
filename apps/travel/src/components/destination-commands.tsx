import { AppBarButton, AppBarToggleButton, PinTileFlyout, isTilePinned, usePinnedTiles } from "@nmnmcc/metro";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import type { Destination } from "../data/destinations.js";
import { photoUrl } from "../data/photos.js";
import { toggleFavorite, useFavorites } from "../favorites.js";

export function DestinationCommands({ destination }: { destination: Destination }): ReactElement {
  const favorites = useFavorites();
  const pinned = usePinnedTiles();
  const navigate = useNavigate();
  const pinButton = useRef<HTMLButtonElement>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const tileId = `travel-${destination.id}`;
  const isPinned = pinned.some((tile) => tile.id === tileId) || isTilePinned(tileId);
  return (
    <>
      <PageBar label="Destination commands">
        <AppBarButton
          ref={pinButton}
          icon={isPinned ? "unpin" : "pin"}
          label={isPinned ? "Unpin from Start" : "Pin to Start"}
          keepOpen
          onClick={() => setPinOpen(true)}
        />
        <AppBarToggleButton
          icon="favorite"
          label="Favorite"
          checked={favorites.includes(destination.id)}
          onCheckedChange={() => toggleFavorite(destination.id)}
        />
        <AppBarButton icon="home" label="Home" onClick={() => void navigate({ to: "/" })} />
      </PageBar>
      <PinTileFlyout
        open={pinOpen}
        onOpenChange={setPinOpen}
        anchor={pinButton}
        action={isPinned ? "unpin" : "pin"}
        tile={{
          id: tileId,
          name: destination.name,
          arguments: `/destination/${destination.id}`,
          logo: { medium: photoUrl(destination.picture.key), wide: photoUrl(destination.picture.key) },
          showName: true,
        }}
      />
    </>
  );
}
