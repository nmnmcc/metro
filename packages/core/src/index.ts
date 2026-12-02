"use client";

export type { Direction, MetroStyle, Platform, PlatformPreference, Theme, ThemePreference } from "./types.js";

// Provider & environment
export { MetroProvider } from "./provider/metro-provider.js";
export type { MetroProviderProps } from "./provider/metro-provider.js";
export {
  MetroContext,
  useHasMetroProvider,
  useMetro,
  useMetroDirection,
  useMetroPlatform,
  useMetroTheme,
} from "./provider/environment.js";
export type { MetroEnvironment } from "./provider/environment.js";
export { MetroPortal, MetroPortalScope } from "./provider/portal.js";

// Theme
export { accentColors, accentNames } from "./theme/accents.js";
export type { Accent, AccentName } from "./theme/accents.js";
export { accentTokens, canvasColor, resolveAccent } from "./theme/palette.js";
export type { AccentTokens } from "./theme/palette.js";
export { contrast, ensureContrast, luminance, parseHex, shiftLightness, toHex } from "./theme/color.js";
export type { Rgb } from "./theme/color.js";

// Icons
export { Icon } from "./icons/icon.js";
export type { IconProps } from "./icons/icon.js";
export { directionalIcons, iconComponent, iconNames, icons } from "./icons/paths.js";
export type { IconName } from "./icons/paths.js";

// Hooks
export { useControllableState } from "./hooks/use-controllable-state.js";
export type { ControllableStateOptions } from "./hooks/use-controllable-state.js";
export { focusMenuEdge, menuItems, useMenuKeyboard } from "./hooks/use-menu-keyboard.js";
export { useEvent } from "./hooks/use-event.js";
export { prefersReducedMotion, useMediaQuery, usePrefersReducedMotion } from "./hooks/use-media-query.js";
export { usePressAndHold } from "./hooks/use-press-and-hold.js";
export type { PressAndHold, PressAndHoldOptions } from "./hooks/use-press-and-hold.js";
export { useSize } from "./hooks/use-size.js";
export type { Size } from "./hooks/use-size.js";
export { useTask } from "./hooks/use-task.js";
export type { TaskContext, TaskController, TaskState } from "./hooks/use-task.js";

// Utilities
export { classes } from "./utils/classes.js";
export { composeHandlers } from "./utils/events.js";
export { mergeRefs } from "./utils/refs.js";
export {
  activePan,
  byMarker,
  focusFirst,
  focusViewTarget,
  readView,
  restoreView,
  savedView,
  visibleAnchor,
} from "./utils/view.js";
export type { Axis, ViewSnapshot } from "./utils/view.js";
