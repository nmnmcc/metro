"use client";

// App bar
export { AppBar, MAX_APP_BAR_COMMANDS, MAX_PHONE_BAR_BUTTONS } from "./app-bar/app-bar.js";
export type { AppBarProps } from "./app-bar/app-bar.js";
export { AppBarGroup, useAppBarGroup } from "./app-bar/app-bar-group.js";
export type { AppBarGroupProps, AppBarGroupState } from "./app-bar/app-bar-group.js";
export { AppBarButton, AppBarMenuItem, AppBarSeparator, AppBarToggleButton } from "./app-bar/commands.js";
export type {
  AppBarButtonProps,
  AppBarMenuItemProps,
  AppBarSeparatorProps,
  AppBarToggleButtonProps,
  CommandIcon,
} from "./app-bar/commands.js";
export { AppBarNavItem } from "./app-bar/nav-item.js";
export type { AppBarNavItemProps } from "./app-bar/nav-item.js";
export { fitCommands } from "./app-bar/overflow.js";
export type { MeasuredCommand, OverflowInput, OverflowLayout } from "./app-bar/overflow.js";

// Charms and shell services
export { CharmsBar } from "./charms-bar/charms-bar.js";
export type { CharmsBarProps } from "./charms-bar/charms-bar.js";
export { CHARMS_WIDTH, HOT_CORNER, REVEAL_TRAVEL, nextCharmsState } from "./charms-bar/charms-pointer.js";
export type { CharmsPointerState } from "./charms-bar/charms-pointer.js";
export { ShellProvider, charmNames, shellLabels, useCharms, useToasts } from "./charms-bar/shell-provider.js";
export type {
  CharmHandlers,
  CharmName,
  CharmsController,
  DeviceEntry,
  DevicesHandler,
  SearchHandler,
  SearchPaneSuggestion,
  SearchRequest,
  SettingsEntry,
  SettingsHandler,
  ShareHandler,
  ShareTarget,
  ShellLabels,
  ShellPane,
  ShellProviderProps,
} from "./charms-bar/shell-provider.js";

// Shortcuts
export { shellShortcut } from "./internal/keys.js";
export type { ShellShortcut, ShellShortcutKey } from "./internal/keys.js";

// Status bar
export { StatusBar, statusBarLabels } from "./status-bar/status-bar.js";
export type { StatusBarLabels, StatusBarProgress, StatusBarProps } from "./status-bar/status-bar.js";
export {
  SIGNAL_BARS,
  connectionKind,
  dataConnectionLabel,
  formatStatusTime,
  signalBars,
  useBattery,
  useClock,
  useNetwork,
} from "./status-bar/status.js";
export type { BatteryState, NetworkState } from "./status-bar/status.js";

// Toasts
export { ToastRegion } from "./toast/toast-region.js";
export type { ToastRegionProps } from "./toast/toast-region.js";
export { createToastQueue, phoneToastDuration, toastDurations, toastNotice } from "./toast/queue.js";
export type {
  Toast,
  ToastClock,
  ToastDismissReason,
  ToastEntry,
  ToastOptions,
  ToastQueue,
  ToastQueueOptions,
  ToastSnapshot,
} from "./toast/queue.js";
export {
  parseToastContent,
  phoneToastText,
  toastAnnouncement,
  toastLayout,
  toastLayouts,
  toastLines,
} from "./toast/model.js";
export type { ToastContent, ToastLayout, ToastLine } from "./toast/model.js";

// Host services
export {
  browserHost,
  browserNotificationAdapter,
  notificationPermission,
  publishHostNotice,
  requestNotificationPermission,
  setAppBadge,
  useHostStart,
  useResume,
  watchNoticeExpiry,
} from "./host/host.js";
export type {
  HostNotice,
  HostNotificationAdapter,
  HostServices,
  HostStartAdapter,
  NotificationPermissionState,
} from "./host/host.js";
