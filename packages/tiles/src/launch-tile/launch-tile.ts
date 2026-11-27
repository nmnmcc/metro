/** A static launch entry: the app's default tile. */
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

/** One week, the freshness limit for live tiles. */
export const launchTileFreshness: number = 7 * 24 * 60 * 60 * 1000;

/**
 * Show the live tile when updates are on and the tile was updated in the past week, is from the past or present,
 * and has not expired. Keep private updates off public surfaces. Use the default brand tile in every other case.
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
