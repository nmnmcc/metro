/** A static launch entry: the app's default tile (METRO.md §9.2). */
export interface LaunchTile {
  title: string;
  image: string;
  href: string;
  shape: "square" | "wide";
  summary?: string;
}

/** A live launch tile: content that must stay fresh and may be personal. */
export interface LiveLaunchTile extends LaunchTile {
  updatedAt: number;
  expiresAt: number;
  /** Personal content, hidden on public surfaces. */
  private?: boolean;
}

/** One week, the freshness limit for live tiles (METRO.md §9.2). */
export const launchTileFreshness: number = 7 * 24 * 60 * 60 * 1000;

/**
 * Picks the tile to show (METRO.md §9.2, launch tiles): the live tile when updates are enabled, it was updated
 * within the last week (and not in the future), has not expired, and is not private on a public surface; otherwise
 * the default brand tile.
 */
export function resolveLaunchTile(
  fallback: LaunchTile,
  live: LiveLaunchTile | undefined,
  options: {
    enabled: boolean;
    publicSurface: boolean;
    now?: number;
  },
): LaunchTile {
  const now = options.now ?? Date.now();
  return options.enabled &&
    live &&
    live.updatedAt <= now &&
    now - live.updatedAt <= launchTileFreshness &&
    live.expiresAt > now &&
    !(options.publicSurface && live.private)
    ? live
    : fallback;
}
