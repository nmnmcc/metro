"use client";

// Clock
export { createManualScheduler, systemScheduler } from "./scheduler/scheduler.js";
export type { ManualTileScheduler, TileScheduler } from "./scheduler/scheduler.js";

// Tile content model
export {
  isPeekLayout,
  isTileContentError,
  layoutForSize,
  layoutSummary,
  resolveBranding,
  textLimits,
  tileContentError,
  validateTileContent,
} from "./content/tile-content.js";
export type {
  ColumnsLayout,
  FormFactor,
  LargeTileLayout,
  MediumTileLayout,
  SmallTileLayout,
  TileBranding,
  TileContent,
  TileContentError,
  TileImage,
  TileLayout,
  TileSize,
  TileText,
  WideTileLayout,
} from "./content/tile-content.js";
export {
  opaqueTileColor,
  phoneTileCount,
  phoneTileSummary,
  updatePhoneTile,
  validatePhoneTile,
} from "./content/phone-tile.js";
export type { CycleTile, FlipTile, IconicTile, PhoneTile, PhoneTileChange } from "./content/phone-tile.js";

// Badge
export { Badge, badgeLabel } from "./badge/badge.js";
export type { BadgeLabels, BadgeProps } from "./badge/badge.js";
export {
  badgeDisplay,
  badgeGlyphLabels,
  badgeGlyphs,
  countBadge,
  glyphBadge,
  normalizeBadge,
  phoneBadgeGlyphs,
} from "./badge/badge-content.js";
export type { BadgeContent, BadgeDisplay, BadgeGlyph } from "./badge/badge-content.js";
export { badgeAdapter } from "./badge/badge-adapter.js";
export type { BadgeAdapter, BadgingNavigator } from "./badge/badge-adapter.js";
export { createBadgeStore, useBadge } from "./badge/badge-state.js";
export type { BadgeStore, BadgeStoreOptions } from "./badge/badge-state.js";

// Live tile
export { LiveTile, tileSizes } from "./live-tile/live-tile.js";
export type { LiveTileProps } from "./live-tile/live-tile.js";
export { tileMotion } from "./live-tile/use-tile-motion.js";
export type { TileInterval } from "./live-tile/use-tile-motion.js";
export {
  createTileQueue,
  tileQueueLength,
  useTileQueue,
  validateTileNotification,
  visibleTileNotifications,
} from "./live-tile/tile-queue.js";
export type {
  PendingTileNotification,
  PollInterval,
  QueuedTileNotification,
  ScheduledTileNotification,
  TileNotification,
  TileQueueHandle,
  TileQueue,
  TileQueueOptions,
  TileQueueState,
  VisibleTileOptions,
} from "./live-tile/tile-queue.js";

// Pinned (secondary) tiles
export {
  createPinnedTileStore,
  isTilePinned,
  pinnedTiles,
  pinTile,
  readTileLaunch,
  tileLaunchUrl,
  unpinTile,
  usePinnedTiles,
  validatePinnedTile,
} from "./secondary-tile/pinned-tiles.js";
export type { PinnedTile, PinnedTileInput, PinnedTileStore } from "./secondary-tile/pinned-tiles.js";
export { PinTileFlyout } from "./secondary-tile/pin-tile-flyout.js";
export type { PinTileFlyoutLabels, PinTileFlyoutProps } from "./secondary-tile/pin-tile-flyout.js";

// Hub tile
export { HubTile } from "./hub-tile/hub-tile.js";
export type { HubTileProps, HubTileSize } from "./hub-tile/hub-tile.js";
export {
  createHubTileAnimator,
  freezeHubTiles,
  hubTileAnimator,
  unfreezeHubTiles,
} from "./hub-tile/hub-tile-animator.js";
export type { HubTileAnimator, HubTileRegistration, HubTileState } from "./hub-tile/hub-tile-animator.js";

// Start
export { StartScreen } from "./start-screen/start-screen.js";
export type { StartScreenLabels, StartScreenProps, StartTile, TileRenderState } from "./start-screen/start-screen.js";
export {
  layoutTiles,
  moveTile,
  moveTileIntoGroup,
  moveTileToNewGroup,
  nearestInDirection,
  updateTile,
} from "./start-screen/layout.js";
export type {
  Box,
  GridDirection,
  StartDropTarget,
  StartGroup,
  TileLayoutOptions,
  TilePlacement,
} from "./start-screen/layout.js";

// Content tile and launch tiles
export { ContentTile } from "./content-tile/content-tile.js";
export type { ContentTileProps } from "./content-tile/content-tile.js";
export { launchTileFreshness, resolveLaunchTile } from "./launch-tile/launch-tile.js";
export type { LaunchTile, LiveLaunchTile } from "./launch-tile/launch-tile.js";
