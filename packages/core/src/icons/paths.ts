import {
  RiAddLine,
  RiAlbumLine,
  RiAlertLine,
  RiApps2Line,
  RiArchiveLine,
  RiArrowDownSLine,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiAttachmentLine,
  RiBluetoothLine,
  RiBold,
  RiBookmarkLine,
  RiBrushLine,
  RiCalendarLine,
  RiCameraLine,
  RiChat1Line,
  RiCheckboxMultipleLine,
  RiCheckLine,
  RiClipboardLine,
  RiClockwiseLine,
  RiClosedCaptioningLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDeviceLine,
  RiDirectionLine,
  RiDownloadLine,
  RiDraggable,
  RiEditLine,
  RiEmotionLine,
  RiEraserLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiEyeOffLine,
  RiFileCopy2Line,
  RiFileCopyLine,
  RiFileTextLine,
  RiFilterLine,
  RiFlagLine,
  RiFolderLine,
  RiFolderTransferLine,
  RiFontColor,
  RiFontFamily,
  RiFontSize,
  RiFormatClear,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiGlobalLine,
  RiGroupLine,
  RiHome4Line,
  RiImageLine,
  RiIndentDecrease,
  RiIndentIncrease,
  RiInformationLine,
  RiItalic,
  RiKeyboardLine,
  RiLayoutGridLine,
  RiLinkM,
  RiLinkUnlinkM,
  RiListOrdered2,
  RiListUnordered,
  RiLockLine,
  RiLoopLeftLine,
  RiMailLine,
  RiMailOpenLine,
  RiMailUnreadLine,
  RiMapLine,
  RiMapPinLine,
  RiMarkPenLine,
  RiMenuLine,
  RiMicLine,
  RiMoreLine,
  RiMusicLine,
  RiNotification3Line,
  RiPauseFill,
  RiPenNibLine,
  RiPhoneLine,
  RiPlayFill,
  RiPlayListLine,
  RiPrinterLine,
  RiPushpin2Line,
  RiQuestionLine,
  RiRefreshLine,
  RiRepeatLine,
  RiRepeatOneLine,
  RiReplyAllLine,
  RiReplyLine,
  RiRewindFill,
  RiSaveLine,
  RiScissorsCutLine,
  RiSearchLine,
  RiSendPlaneLine,
  RiSettings3Line,
  RiShareForwardLine,
  RiShareLine,
  RiShuffleLine,
  RiSkipBackFill,
  RiSkipForwardFill,
  RiSortDesc,
  RiSpam2Line,
  RiSpeedFill,
  RiStarFill,
  RiStarHalfLine,
  RiStarLine,
  RiStopFill,
  RiStrikethrough,
  RiSubtractLine,
  RiSunLine,
  RiTableLine,
  RiThumbUpLine,
  RiTimeLine,
  RiUnderline,
  RiUnpinLine,
  RiUploadLine,
  RiUserLine,
  RiUserVoiceLine,
  RiVideoLine,
  RiVolumeMuteLine,
  RiVolumeUpLine,
  RiWifiLine,
  RiZoomInLine,
  RiZoomOutLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";

/**
 * Metro uses Remix Icon glyphs under the Remix Icon License 1.0. Controls name each icon for its meaning so you
 * can change the glyph here without changing the controls.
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
  | "brightness"
  | "undo"
  | "redo"
  | "copy"
  | "duplicate"
  | "cut"
  | "paste"
  | "rotate"
  | "bookmark"
  | "emoji"
  | "reply"
  | "reply-all"
  | "forward-message"
  | "junk"
  | "sweep"
  | "archive"
  | "move"
  | "mark-read"
  | "mark-unread"
  | "strikethrough"
  | "highlight"
  | "font-color"
  | "font-family"
  | "bulleted-list"
  | "numbered-list"
  | "indent"
  | "outdent"
  | "unlink"
  | "clear-formatting"
  | "table"
  | "pen"
  | "highlighter"
  | "eraser"
  | "shuffle"
  | "repeat"
  | "repeat-one"
  | "playlist"
  | "album"
  | "artist";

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
  // More commands
  undo: RiArrowGoBackLine,
  redo: RiArrowGoForwardLine,
  copy: RiFileCopyLine,
  duplicate: RiFileCopy2Line,
  cut: RiScissorsCutLine,
  paste: RiClipboardLine,
  rotate: RiClockwiseLine,
  bookmark: RiBookmarkLine,
  emoji: RiEmotionLine,
  // Mail
  reply: RiReplyLine,
  "reply-all": RiReplyAllLine,
  "forward-message": RiShareForwardLine,
  junk: RiSpam2Line,
  sweep: RiBrushLine,
  archive: RiArchiveLine,
  move: RiFolderTransferLine,
  "mark-read": RiMailOpenLine,
  "mark-unread": RiMailUnreadLine,
  // More rich text
  strikethrough: RiStrikethrough,
  highlight: RiMarkPenLine,
  "font-color": RiFontColor,
  "font-family": RiFontFamily,
  "bulleted-list": RiListUnordered,
  "numbered-list": RiListOrdered2,
  indent: RiIndentIncrease,
  outdent: RiIndentDecrease,
  unlink: RiLinkUnlinkM,
  "clear-formatting": RiFormatClear,
  table: RiTableLine,
  // Inking
  pen: RiPenNibLine,
  highlighter: RiMarkPenLine,
  eraser: RiEraserLine,
  // Media library
  shuffle: RiShuffleLine,
  repeat: RiRepeatLine,
  "repeat-one": RiRepeatOneLine,
  playlist: RiPlayListLine,
  album: RiAlbumLine,
  artist: RiUserVoiceLine,
};

export function isIconName(value: string): value is IconName {
  return Object.hasOwn(icons, value);
}

export const iconNames: readonly IconName[] = Object.keys(icons).filter(isIconName);

/** Look up the Remix Icon component for a semantic name. */
export function iconComponent(name: IconName): RemixiconComponentType {
  return icons[name];
}

/** Icons that show a direction mirror in right-to-left layouts. */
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
  "undo",
  "redo",
  "reply",
  "reply-all",
  "forward-message",
  "indent",
  "outdent",
  "bulleted-list",
]);
