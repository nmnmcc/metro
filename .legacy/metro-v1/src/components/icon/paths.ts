export type IconName =
  | "back"
  | "next"
  | "up"
  | "down"
  | "add"
  | "close"
  | "check"
  | "mixed"
  | "menu"
  | "grid"
  | "sort"
  | "search"
  | "settings"
  | "share"
  | "more"
  | "warning"
  | "info"
  | "image"
  | "external"
  | "remove"
  | "select"
  | "zoom-in"
  | "zoom-out"
  | "upload"
  | "print"
  | "grip";

export const iconPaths: Readonly<Record<IconName, string>> = {
  back: "M19 12H5m6-6-6 6 6 6",
  next: "m9 5 7 7-7 7",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  add: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 4 4L19 6",
  mixed: "M6 12h12",
  menu: "M4 6h16M4 12h16M4 18h16",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  sort: "M4 7h16M4 12h11M4 17h6",
  search: "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  settings: "M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10M10 4v4m5 2v4M6 16v4",
  share: "M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  warning: "M12 3 2 21h20L12 3Zm0 7v5m0 2v1",
  info: "M12 10v7m0-10v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  image: "M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5m-5-9h.1",
  external: "M13 5h6v6m0-6-9 9m0-8H5v13h13v-5",
  remove: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 10v7m4-7v7",
  select: "M4 4h16v16H4zM7 12l3 3 6-6",
  "zoom-in": "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM8 11h6m-3-3v6",
  "zoom-out": "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM8 11h6",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
  print: "M7 8V3h10v5M7 16H4V8h16v8h-3M7 13h10v8H7zM16 10h1",
  grip: "M9 5h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1",
};

export const iconNames: readonly IconName[] = Object.keys(iconPaths) as IconName[];
