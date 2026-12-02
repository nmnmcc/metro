import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useRef } from "react";

const actions = ["play", "pause", "stop", "seekbackward", "seekforward", "seekto"] as const;
type TransportAction = (typeof actions)[number];

interface Player {
  playing: boolean;
  played: boolean;
  publish(): void;
}

interface SessionGroup {
  players: Set<Player>;
  owner: Player | undefined;
}

const groups = new WeakMap<MediaSession, SessionGroup>();

function assignAction(session: MediaSession, action: TransportAction, handler: MediaSessionActionHandler | null): void {
  try {
    session.setActionHandler(action, handler);
  } catch {
    // Browsers support different sets of actions.
  }
}

function assignPosition(session: MediaSession, position?: MediaPositionState): void {
  try {
    session.setPositionState(position);
  } catch {
    // The duration can change while the browser updates the system controls.
  }
}

function updateOwner(session: MediaSession, group: SessionGroup): boolean {
  const players = Array.from(group.players);
  const owner =
    players.findLast((player) => player.playing) ?? players.findLast((player) => player.played) ?? players.at(-1);
  if (group.owner === owner) return false;
  group.owner = owner;
  if (owner) owner.publish();
  else {
    for (const action of actions) assignAction(session, action, null);
    session.metadata = null;
    session.playbackState = "none";
    assignPosition(session);
  }
  return true;
}

/** Publishes one transport to the document-wide Media Session API, favoring the last player to start playback. */
export function useMediaSession(
  active: boolean,
  playing: boolean,
  metadata: MediaMetadataInit,
  handlers: Record<TransportAction, MediaSessionActionHandler>,
  position: MediaPositionState | undefined,
): void {
  const membership = useRef<{ session: MediaSession; group: SessionGroup; player: Player } | null>(null);
  const seekable = position !== undefined;
  const publish = useEvent(
    (session: MediaSession, info: MediaMetadataInit = metadata, canSeek: boolean = seekable): void => {
      if (typeof MediaMetadata === "function") session.metadata = new MediaMetadata(info);
      for (const action of actions)
        assignAction(session, action, canSeek || !action.startsWith("seek") ? handlers[action] : null);
      session.playbackState = playing ? "playing" : "paused";
      assignPosition(session, position);
    },
  );
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const group = groups.get(session) ?? { players: new Set<Player>(), owner: undefined };
    groups.set(session, group);
    const player: Player = { playing: false, played: false, publish: () => publish(session) };
    group.players.add(player);
    membership.current = { session, group, player };
    return () => {
      membership.current = null;
      group.players.delete(player);
      updateOwner(session, group);
    };
  }, [active, publish]);
  useEffect(() => {
    const member = membership.current;
    if (!active || !member) return;
    const { session, group, player } = member;
    if (playing && !player.playing) {
      player.played = true;
      group.players.delete(player);
      group.players.add(player);
    }
    player.playing = playing;
    if (!updateOwner(session, group) && group.owner === player) publish(session, metadata, seekable);
  }, [active, playing, metadata, seekable, publish]);
  const duration = position?.duration;
  const time = position?.position;
  const playbackRate = position?.playbackRate;
  useEffect(() => {
    const member = membership.current;
    if (!member || member.group.owner !== member.player) return;
    assignPosition(
      member.session,
      duration === undefined || time === undefined || playbackRate === undefined
        ? undefined
        : { duration, position: time, playbackRate },
    );
  }, [duration, time, playbackRate]);
}
