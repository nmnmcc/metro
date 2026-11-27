import {
  RiAddLine,
  RiAlertLine,
  RiApps2Line,
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiAttachmentLine,
  RiBluetoothLine,
  RiBold,
  RiCalendarLine,
  RiCameraLine,
  RiChat1Line,
  RiCheckboxMultipleLine,
  RiCheckLine,
  RiCloseLine,
  RiClosedCaptioningLine,
  RiDeleteBinLine,
  RiDeviceLine,
  RiDirectionLine,
  RiDownloadLine,
  RiDraggable,
  RiEditLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiEyeOffLine,
  RiFileTextLine,
  RiFilterLine,
  RiFlagLine,
  RiFolderLine,
  RiFontSize,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiGlobalLine,
  RiGroupLine,
  RiHome4Line,
  RiImageLine,
  RiInformationLine,
  RiItalic,
  RiKeyboardLine,
  RiLayoutGridLine,
  RiLinkM,
  RiListUnordered,
  RiLockLine,
  RiLoopLeftLine,
  RiMailLine,
  RiMapLine,
  RiMapPinLine,
  RiMenuLine,
  RiMicLine,
  RiMoreLine,
  RiMusicLine,
  RiNotification3Line,
  RiPauseFill,
  RiPhoneLine,
  RiPlayFill,
  RiPrinterLine,
  RiPushpin2Line,
  RiQuestionLine,
  RiRefreshLine,
  RiRewindFill,
  RiSaveLine,
  RiSearchLine,
  RiSendPlaneLine,
  RiSettings3Line,
  RiShareLine,
  RiSkipBackFill,
  RiSkipForwardFill,
  RiSortDesc,
  RiSpeedFill,
  RiStarFill,
  RiStarHalfLine,
  RiStarLine,
  RiStopFill,
  RiSubtractLine,
  RiSunLine,
  RiThumbUpLine,
  RiTimeLine,
  RiUnderline,
  RiUnpinLine,
  RiUploadLine,
  RiUserLine,
  RiVideoLine,
  RiVolumeMuteLine,
  RiVolumeUpLine,
  RiWifiLine,
  RiZoomInLine,
  RiZoomOutLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";

/**
 * Semantic icon names used across Metro, drawn with Remix Icon (https://remixicon.com, Remix Icon License 1.0).
 * Components refer to icons by meaning, so a glyph can be swapped here without touching any control.
 */
export type IconName =
  | "back"
  | "forward"
  | "next"
  | "previous"
  | "up"
  | "down"
  | "home"
  | "menu"
  | "more"
  | "start"
  | "grid"
  | "list"
  | "external"
  | "add"
  | "minus"
  | "close"
  | "check"
  | "mixed"
  | "delete"
  | "remove"
  | "edit"
  | "save"
  | "refresh"
  | "sync"
  | "search"
  | "filter"
  | "sort"
  | "select"
  | "share"
  | "settings"
  | "devices"
  | "print"
  | "upload"
  | "download"
  | "attach"
  | "pin"
  | "unpin"
  | "favorite"
  | "star"
  | "star-fill"
  | "star-half"
  | "like"
  | "flag"
  | "lock"
  | "help"
  | "info"
  | "warning"
  | "alert"
  | "notification"
  | "grip"
  | "zoom-in"
  | "zoom-out"
  | "full-screen"
  | "exit-full-screen"
  | "reveal"
  | "hide"
  | "image"
  | "camera"
  | "video"
  | "music"
  | "document"
  | "folder"
  | "calendar"
  | "clock"
  | "mail"
  | "send"
  | "comment"
  | "phone"
  | "people"
  | "contact"
  | "globe"
  | "link"
  | "location"
  | "map"
  | "directions"
  | "play"
  | "pause"
  | "stop"
  | "skip-back"
  | "skip-forward"
  | "rewind"
  | "fast-forward"
  | "volume"
  | "mute"
  | "captions"
  | "microphone"
  | "bold"
  | "italic"
  | "underline"
  | "font"
  | "wifi"
  | "bluetooth"
  | "keyboard"
  | "brightness";

export const icons: Readonly<Record<IconName, RemixiconComponentType>> = {
  // Navigation
  back: RiArrowLeftLine,
  forward: RiArrowRightLine,
  next: RiArrowRightSLine,
  previous: RiArrowLeftSLine,
  up: RiArrowUpSLine,
  down: RiArrowDownSLine,
  home: RiHome4Line,
  menu: RiMenuLine,
  more: RiMoreLine,
  start: RiApps2Line,
  grid: RiLayoutGridLine,
  list: RiListUnordered,
  external: RiExternalLinkLine,
  // Commands
  add: RiAddLine,
  minus: RiSubtractLine,
  close: RiCloseLine,
  check: RiCheckLine,
  mixed: RiSubtractLine,
  delete: RiDeleteBinLine,
  remove: RiDeleteBinLine,
  edit: RiEditLine,
  save: RiSaveLine,
  refresh: RiRefreshLine,
  sync: RiLoopLeftLine,
  search: RiSearchLine,
  filter: RiFilterLine,
  sort: RiSortDesc,
  select: RiCheckboxMultipleLine,
  share: RiShareLine,
  settings: RiSettings3Line,
  devices: RiDeviceLine,
  print: RiPrinterLine,
  upload: RiUploadLine,
  download: RiDownloadLine,
  attach: RiAttachmentLine,
  pin: RiPushpin2Line,
  unpin: RiUnpinLine,
  favorite: RiStarLine,
  star: RiStarLine,
  "star-fill": RiStarFill,
  "star-half": RiStarHalfLine,
  like: RiThumbUpLine,
  flag: RiFlagLine,
  lock: RiLockLine,
  help: RiQuestionLine,
  info: RiInformationLine,
  warning: RiErrorWarningLine,
  alert: RiAlertLine,
  notification: RiNotification3Line,
  grip: RiDraggable,
  // Zoom & view
  "zoom-in": RiZoomInLine,
  "zoom-out": RiZoomOutLine,
  "full-screen": RiFullscreenLine,
  "exit-full-screen": RiFullscreenExitLine,
  reveal: RiEyeLine,
  hide: RiEyeOffLine,
  // Content
  image: RiImageLine,
  camera: RiCameraLine,
  video: RiVideoLine,
  music: RiMusicLine,
  document: RiFileTextLine,
  folder: RiFolderLine,
  calendar: RiCalendarLine,
  clock: RiTimeLine,
  mail: RiMailLine,
  send: RiSendPlaneLine,
  comment: RiChat1Line,
  phone: RiPhoneLine,
  people: RiGroupLine,
  contact: RiUserLine,
  globe: RiGlobalLine,
  link: RiLinkM,
  // Location
  location: RiMapPinLine,
  map: RiMapLine,
  directions: RiDirectionLine,
  // Media transport
  play: RiPlayFill,
  pause: RiPauseFill,
  stop: RiStopFill,
  "skip-back": RiSkipBackFill,
  "skip-forward": RiSkipForwardFill,
  rewind: RiRewindFill,
  "fast-forward": RiSpeedFill,
  volume: RiVolumeUpLine,
  mute: RiVolumeMuteLine,
  captions: RiClosedCaptioningLine,
  microphone: RiMicLine,
  // Rich text
  bold: RiBold,
  italic: RiItalic,
  underline: RiUnderline,
  font: RiFontSize,
  // Connectivity & system
  wifi: RiWifiLine,
  bluetooth: RiBluetoothLine,
  keyboard: RiKeyboardLine,
  brightness: RiSunLine,
};

export function isIconName(value: string): value is IconName {
  return Object.hasOwn(icons, value);
}

export const iconNames: readonly IconName[] = Object.keys(icons).filter(isIconName);

/** Look up the Remix Icon component for a semantic name. */
export function iconComponent(name: IconName): RemixiconComponentType {
  return icons[name];
}

/** Glyphs whose meaning has a direction; mirrored in RTL (METRO.md §10). */
export const directionalIcons: ReadonlySet<IconName> = new Set<IconName>([
  "back",
  "forward",
  "next",
  "previous",
  "list",
  "send",
  "skip-back",
  "skip-forward",
  "rewind",
  "fast-forward",
  "volume",
  "mute",
  "comment",
  "external",
]);
