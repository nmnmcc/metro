import {
  AppBar,
  AppBarButton,
  AppBarGroup,
  AppBarSeparator,
  AppBarToggleButton,
  Button,
  CharmsBar,
  Dialog,
  Flyout,
  Menu,
  MetroProvider,
  MenuItem,
  MenuSeparator,
  PinTileFlyout,
  TextField,
  isTilePinned,
  readTileLaunch,
  useCharms,
  useMetroPlatform,
  usePinnedTiles,
} from "@nmnmcc/metro";
import type { IconName } from "@nmnmcc/metro";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { albums, artistOf, artists } from "./catalog.js";
import { commandContext, selectionSize } from "./commands.js";
import type { CommandRegistry, PageSubject, Selection } from "./commands.js";
import {
  addAlbums,
  brandColor,
  addToPlaylist,
  createPlaylist,
  deletePlaylist,
  inCollection,
  removeAlbums,
  removeFromPlaylist,
  renamePlaylist,
  useLibrary,
} from "./library.js";
import { usePlayer } from "./player.js";
import { searchCatalog } from "./search.js";
import { MusicSettings } from "./settings.js";
import type { SettingsPage } from "./settings.js";

interface PinTarget {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
}

function pinTarget(subject: PageSubject | null, playlistName: (id: string) => string | undefined): PinTarget | null {
  if (!subject) return null;
  switch (subject.kind) {
    case "album": {
      const album = albums.get(subject.id);
      return album ? { id: `music-album-${album.id}`, name: album.title, arguments: `album/${album.id}` } : null;
    }
    case "artist": {
      const artist = artists.get(subject.id);
      return artist ? { id: `music-artist-${artist.id}`, name: artist.name, arguments: `artist/${artist.id}` } : null;
    }
    case "playlist": {
      const name = playlistName(subject.id);
      return name
        ? { id: `music-playlist-${subject.id.slice(0, 40)}`, name, arguments: `playlist/${subject.id}` }
        : null;
    }
    case "playlists":
    case "now-playing":
      return null;
    default:
      return null;
  }
}

function ConfirmFlyout({
  icon,
  label,
  title,
  confirm,
  onConfirm,
  children,
}: {
  icon: "delete" | "remove";
  label: string;
  title: string;
  confirm: string;
  onConfirm: () => void;
  children?: ReactNode;
}): ReactElement {
  return (
    <Flyout title={title} trigger={<AppBarButton icon={icon} label={label} keepOpen />}>
      {(close) => (
        <div className="music-flyout">
          {children}
          <Button
            variant="accent"
            onClick={() => {
              onConfirm();
              close();
            }}
          >
            {confirm}
          </Button>
        </div>
      )}
    </Flyout>
  );
}

function RenameFlyout({ id, name }: { id: string; name: string }): ReactElement {
  return (
    <Flyout title="Rename playlist" trigger={<AppBarButton icon="edit" label="Rename" keepOpen />}>
      {(close) => (
        <form
          className="music-flyout"
          action={(data) => {
            const raw = data.get("name");
            const value = typeof raw === "string" ? raw.trim() : "";
            if (!value) return;
            renamePlaylist(id, value);
            close();
          }}
        >
          <TextField label="Playlist name" name="name" defaultValue={name} required maxLength={60} />
          <Button type="submit" variant="accent">
            Rename
          </Button>
        </form>
      )}
    </Flyout>
  );
}

export function MusicShell({ children }: { children: ReactNode }): ReactElement {
  const player = usePlayer();
  const library = useLibrary();
  const navigate = useNavigate();
  const platform = useMetroPlatform();
  const phone = platform === "phone";
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const playlistView = useRouterState({ select: (state) => state.location.search["view"] === "playlists" });
  // The full-screen now playing view stays dark; its commands use the same palette.
  const immersive = pathname === "/now-playing";
  const [subject, setSubject] = useState<PageSubject | null>(null);
  const [selection, setSelectionState] = useState<{ value: Selection; clear: () => void } | null>(null);
  const [barsOpen, setBarsOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState<{ trackIds: readonly string[] } | null>(null);
  const [playlistName, setPlaylistName] = useState("");
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const pinButton = useRef<HTMLButtonElement>(null);
  const itemContextMenu = useRef(-Infinity);
  useEffect(() => {
    const mark = (event: MouseEvent): void => {
      if (event.target instanceof Element && event.target.closest('[role="option"]')) {
        itemContextMenu.current = performance.now();
      }
    };
    addEventListener("contextmenu", mark, true);
    return () => removeEventListener("contextmenu", mark, true);
  }, []);
  usePinnedTiles();

  const registry = useMemo(
    (): CommandRegistry => ({
      setSubject,
      setSelection: (value, clear) => setSelectionState(value && clear ? { value, clear } : null),
    }),
    [],
  );

  const hasSelection = selection !== null;
  const [selectionShown, setSelectionShown] = useState(hasSelection);
  if (selectionShown !== hasSelection) {
    setSelectionShown(hasSelection);
    if (!phone) setBarsOpen(hasSelection);
  }

  useEffect(() => {
    const launch = readTileLaunch(location.href);
    if (!launch) return;
    const [kind, id] = launch.arguments.split("/");
    const url = new URL(location.href);
    url.search = "";
    history.replaceState(history.state, "", url);
    if (!id) return;
    if (kind === "album") void navigate({ to: "/album/$albumId", params: { albumId: id } });
    if (kind === "artist") void navigate({ to: "/artist/$artistId", params: { artistId: id } });
    if (kind === "playlist") void navigate({ to: "/playlist/$playlistId", params: { playlistId: id } });
  }, [navigate]);

  const charms = useCharms({
    search: {
      placeholder: "Search your music and the store",
      suggest: (query) => searchCatalog(query, 6).map((hit) => ({ label: hit.label, detail: hit.detail })),
      onSearch: (query) => void navigate({ to: "/search", search: { q: query } }),
    },
    share: {
      data: () =>
        player.current
          ? {
              title: player.current.title,
              text: `Listening to ${player.current.title} by ${artistOf(player.current).name}`,
            }
          : undefined,
    },
    settings: {
      entries: [
        { id: "preferences", label: "Preferences", onSelect: () => setSettingsPage("preferences") },
        { id: "about", label: "About", onSelect: () => setSettingsPage("about") },
        { id: "privacy", label: "Privacy", onSelect: () => setSettingsPage("privacy") },
      ],
    },
  });

  const playlistById = (id: string) => library.playlists.find((playlist) => playlist.id === id);
  const pin = pinTarget(subject, (id) => playlistById(id)?.name);
  const pinned = pin ? isTilePinned(pin.id) : false;
  const sticky = hasSelection || pinOpen;

  function closeSelection(): void {
    selection?.clear();
  }

  function openNewPlaylist(trackIds: readonly string[]): void {
    setPlaylistName("");
    setNewPlaylist({ trackIds });
  }

  function addSongsMenu(trackIds: readonly string[]): ReactElement {
    return (
      <Menu key="add-to-playlist" trigger={<AppBarButton icon="list" label="Add to playlist" keepOpen />}>
        {library.playlists.map((playlist) => (
          <MenuItem
            key={playlist.id}
            onClick={() => {
              addToPlaylist(playlist.id, trackIds);
              player.announce(
                `Added ${trackIds.length === 1 ? "1 song" : `${trackIds.length} songs`} to ${playlist.name}.`,
              );
              closeSelection();
            }}
          >
            {playlist.name}
          </MenuItem>
        ))}
        {library.playlists.length > 0 && <MenuSeparator />}
        <MenuItem onClick={() => openNewPlaylist(trackIds)}>New playlist</MenuItem>
      </Menu>
    );
  }

  const start: ReactNode[] = [];
  const pageCommands: ReactNode[] = [];
  let create: ReactNode = null;

  if (selection) {
    const { value } = selection;
    start.push(<AppBarButton key="clear" icon="close" label="Clear selection" onClick={closeSelection} />);
    if (value.trackIds.length > 0) {
      start.push(
        <AppBarButton
          key="play"
          icon="play"
          label="Play"
          onClick={() => {
            player.play(value.trackIds, 0, { shuffle: false });
            closeSelection();
          }}
        />,
        <AppBarButton
          key="enqueue"
          icon={"playlist"}
          label="Add to now playing"
          onClick={() => {
            player.enqueue(value.trackIds);
            closeSelection();
          }}
        />,
        addSongsMenu(value.trackIds),
      );
    }
    if (value.artistId) {
      const { artistId } = value;
      start.push(
        <AppBarButton
          key="artist"
          icon={"artist"}
          label="Explore artist"
          onClick={() => void navigate({ to: "/artist/$artistId", params: { artistId } })}
        />,
      );
    }
    const owned = (value.albumIds ?? []).filter((id) => inCollection(library, id));
    if (owned.length > 0) {
      start.push(
        <ConfirmFlyout
          key="delete-albums"
          icon="delete"
          label="Delete"
          title={
            owned.length === 1 ? "Delete this album from my music?" : `Delete ${owned.length} albums from my music?`
          }
          confirm="Delete"
          onConfirm={() => {
            removeAlbums(owned);
            player.announce(owned.length === 1 ? "Deleted 1 album." : `Deleted ${owned.length} albums.`);
            closeSelection();
          }}
        />,
      );
    }
    if (value.playlist) {
      const { id, keys } = value.playlist;
      start.push(
        <AppBarButton
          key="remove"
          icon="remove"
          label="Remove"
          onClick={() => {
            removeFromPlaylist(id, keys);
            player.announce(keys.length === 1 ? "Removed 1 song." : `Removed ${keys.length} songs.`);
            closeSelection();
          }}
        />,
      );
    }
    if (value.playlistIds && value.playlistIds.length > 0) {
      const ids = value.playlistIds;
      start.push(
        <ConfirmFlyout
          key="delete-playlists"
          icon="delete"
          label="Delete"
          title={ids.length === 1 ? "Delete this playlist?" : `Delete ${ids.length} playlists?`}
          confirm="Delete"
          onConfirm={() => {
            for (const id of ids) deletePlaylist(id);
            closeSelection();
          }}
        >
          <p className="metro-type--body">The songs stay in my music.</p>
        </ConfirmFlyout>,
      );
    }
  } else if (subject) {
    if (pin) {
      pageCommands.push(
        <AppBarButton
          key="pin"
          ref={pinButton}
          icon={pinned ? "unpin" : "pin"}
          label={pinned ? "Unpin from Start" : "Pin to Start"}
          aria-haspopup="dialog"
          keepOpen
          onClick={() => setPinOpen(true)}
        />,
      );
    }
    if (subject.kind === "album") {
      const album = albums.get(subject.id);
      if (album && inCollection(library, album.id)) {
        pageCommands.push(
          <ConfirmFlyout
            key="delete-album"
            icon="delete"
            label="Delete"
            title="Delete this album from my music?"
            confirm="Delete"
            onConfirm={() => {
              removeAlbums([album.id]);
              player.announce(`Deleted ${album.title} from my music.`);
            }}
          />,
        );
      } else if (album) {
        create = (
          <AppBarButton
            key="add-album"
            icon="add"
            label="Add to my music"
            onClick={() => {
              addAlbums([album.id]);
              player.announce(`Added ${album.title} to my music.`);
            }}
          />
        );
      }
    }
    if (subject.kind === "playlist") {
      const playlist = playlistById(subject.id);
      if (playlist) {
        pageCommands.push(
          <RenameFlyout key="rename" id={playlist.id} name={playlist.name} />,
          <ConfirmFlyout
            key="delete-playlist"
            icon="delete"
            label="Delete"
            title="Delete this playlist?"
            confirm="Delete"
            onConfirm={() => {
              deletePlaylist(playlist.id);
              void navigate({ to: "/collection", search: { view: "playlists" }, replace: true });
            }}
          >
            <p className="metro-type--body">The songs stay in my music.</p>
          </ConfirmFlyout>,
        );
      }
    }
    if (subject.kind === "playlists") {
      create = <AppBarButton key="new-playlist" icon="add" label="New playlist" onClick={() => openNewPlaylist([])} />;
    }
    if (subject.kind === "now-playing" && player.queue.length > 0) {
      pageCommands.push(
        <AppBarButton
          key="save"
          icon="save"
          label="Save as playlist"
          onClick={() => openNewPlaylist(player.queue.map((track) => track.id))}
        />,
        <AppBarButton key="clear-queue" icon="remove" label="Clear" onClick={player.clear} />,
      );
    }
  }

  const lastPosition = player.position >= player.queue.length - 1;
  const canPause = player.playing || player.pending;
  const transport: ReactNode[] = [
    ...(selection
      ? []
      : [
          <AppBarToggleButton
            key="shuffle"
            icon={"shuffle"}
            label="Shuffle"
            checked={player.shuffle}
            onCheckedChange={player.setShuffle}
          />,
          <AppBarToggleButton
            key="repeat"
            icon={player.repeat === "one" ? "repeat-one" : "repeat"}
            label={player.repeat === "one" ? "Repeat one" : "Repeat"}
            checked={player.repeat !== "off"}
            onCheckedChange={() => player.cycleRepeat()}
          />,
          <AppBarSeparator key="transport-separator" />,
        ]),
    <AppBarButton
      key="previous"
      icon="skip-back"
      label="Previous"
      keepOpen
      disabled={!player.current}
      onClick={player.previous}
    />,
    <AppBarButton
      key="play-pause"
      icon={canPause ? "pause" : "play"}
      label={canPause ? "Pause" : "Play"}
      keepOpen
      disabled={!player.current}
      onClick={player.toggle}
    />,
    <AppBarButton
      key="next"
      icon="skip-forward"
      label="Next"
      keepOpen
      disabled={!player.current || (lastPosition && player.repeat === "off")}
      onClick={player.next}
    />,
  ];

  const count = selectionSize(selection?.value ?? null);
  const status = selection ? (count === 1 ? "1 selected" : `${count} selected`) : undefined;

  const nav: readonly { href: string; label: string; icon: IconName; current: boolean }[] = [
    { href: "#/", label: "Home", icon: "home", current: pathname === "/" },
    { href: "#/collection", label: "My music", icon: "album", current: pathname === "/collection" && !playlistView },
    {
      href: "#/collection?view=playlists",
      label: "Playlists",
      icon: "playlist",
      current: pathname === "/collection" && playlistView,
    },
    { href: "#/now-playing", label: "Now playing", icon: "music", current: pathname === "/now-playing" },
  ];

  return (
    <commandContext.Provider value={registry}>
      {children}
      <AppBarGroup
        open={barsOpen}
        onOpenChange={(open) => {
          // A right-click on an item changes the selection; it must not also close the bars and clear it.
          if (!open && selection && performance.now() - itemContextMenu.current < 250) return;
          setBarsOpen(open);
          if (!open && selection && !phone) selection.clear();
        }}
      >
        {!phone && (
          <AppBar edge="top" label="Navigation" className="music-nav-bar" trigger={false} sticky={sticky}>
            {nav.map((item) => (
              <AppBarButton
                key={item.href}
                icon={item.icon}
                label={item.label}
                href={item.href}
                aria-current={item.current ? "page" : undefined}
              />
            ))}
          </AppBar>
        )}
        <MetroProvider
          {...(immersive ? { theme: "dark" as const } : {})}
          accent={brandColor}
          platform={platform}
          className="music-bar-scope"
        >
          <AppBar
            label="Music commands"
            triggerLabel="Show commands"
            moreLabel="More commands"
            triggerClassName="music-bar-trigger"
            sticky={sticky}
            focusOnOpen={!hasSelection}
            start={start}
            status={status}
            create={create}
          >
            {pageCommands}
            {pageCommands.length > 0 && <AppBarSeparator key="page-separator" />}
            {transport}
          </AppBar>
        </MetroProvider>
      </AppBarGroup>
      {pin && (
        <PinTileFlyout
          open={pinOpen}
          onOpenChange={setPinOpen}
          anchor={pinButton}
          action={pinned ? "unpin" : "pin"}
          tile={{ ...pin, background: brandColor }}
          onPinnedChange={(now) => player.announce(now ? "Pinned to Start." : "Unpinned from Start.")}
        />
      )}
      <Dialog
        title="New playlist"
        open={newPlaylist !== null}
        onOpenChange={(open) => {
          if (!open) setNewPlaylist(null);
        }}
        defaultAction={0}
        cancelAction={1}
        actions={[
          {
            label: "Save",
            disabled: playlistName.trim() === "",
            onAction: () => {
              if (!newPlaylist) return;
              const name = playlistName.trim();
              const id = createPlaylist(name, newPlaylist.trackIds);
              player.announce(`Created ${name}.`);
              closeSelection();
              void navigate({ to: "/playlist/$playlistId", params: { playlistId: id } });
            },
          },
          { label: "Cancel" },
        ]}
      >
        <TextField
          label="Name"
          value={playlistName}
          onValueChange={setPlaylistName}
          maxLength={60}
          autoComplete="off"
        />
        {newPlaylist && newPlaylist.trackIds.length > 0 && (
          <p className="metro-type--caption metro-muted">
            {newPlaylist.trackIds.length === 1 ? "1 song" : `${newPlaylist.trackIds.length} songs`} will be added.
          </p>
        )}
      </Dialog>
      <MusicSettings
        page={settingsPage}
        onClose={() => setSettingsPage(null)}
        onBack={() => {
          setSettingsPage(null);
          charms.invoke("settings");
        }}
      />
      <CharmsBar />
    </commandContext.Provider>
  );
}
