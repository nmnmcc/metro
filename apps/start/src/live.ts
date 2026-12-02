import { photo } from "@metro-demo/photos";
import { countBadge } from "@nmnmcc/metro";
import type { BadgeContent, TileContent, TileQueueState } from "@nmnmcc/metro";

import { albumArt, page, painting, portrait } from "./art.js";

const people = Array.from({ length: 7 }, (_, index) => ({ src: portrait(index), alt: "" }));

const mail = (from: string, subject: string, preview: string): TileContent => ({
  medium: { layout: "heading-body", heading: from, body: subject },
  wide: { layout: "heading-lines", heading: from, lines: [subject, preview] },
  large: { layout: "heading-lines", heading: from, lines: [subject, preview, "", "Inbox · Lumen"] },
});

const event = (title: string, time: string, place: string, day: string, date: string): TileContent => ({
  medium: { layout: "heading-lines", heading: title, lines: [time, place] },
  wide: { layout: "block-lines", block: date, label: day, lines: [title, time, place] },
  large: { layout: "block-summary", heading: title, lines: [time, place], details: [], block: date, label: day },
});

const news = (image: string, headline: string, source: string): TileContent => ({
  medium: { layout: "peek-image", image: { src: image, alt: "" }, back: { kind: "body", body: headline } },
  wide: { layout: "banner", image: { src: image, alt: "" }, caption: { kind: "body", body: headline } },
  large: { layout: "overlay", image: { src: image, alt: "" }, heading: source, text: { kind: "body", body: headline } },
});

const place = (image: string, name: string, line: string): TileContent => ({
  medium: {
    layout: "peek-image",
    image: { src: image, alt: "" },
    back: { kind: "heading-body", heading: name, body: line },
  },
  wide: { layout: "peek-banner", image: { src: image, alt: "" }, back: { kind: "lines", lines: [name, line] } },
  large: { layout: "overlay", image: { src: image, alt: "" }, heading: name, text: { kind: "body", body: line } },
});

const live: Readonly<Record<string, readonly TileContent[]>> = {
  mail: [
    mail("Nadia Park", "Proofs for Friday", "Second round attached, the cover is much better."),
    mail("Harbor Studio", "Your booking is confirmed", "Room 3, Thursday 10:00 to 12:00."),
    mail("Tomas Reyes", "Re: Saturday hike", "Count me in. I'll bring the map and snacks."),
  ],
  calendar: [
    event("Design review", "2:00 PM – 3:00 PM", "Studio 4", "Tuesday", "14"),
    event("Dinner with Ana", "7:30 PM", "Lantern House", "Tuesday", "14"),
  ],
  people: [
    {
      medium: { layout: "image", image: { src: portrait(2), alt: "" } },
      wide: { layout: "image-collection", images: people.slice(0, 5) },
      large: { layout: "image-collection", images: people.slice(1, 6) },
    },
    {
      medium: {
        layout: "peek-image",
        image: { src: portrait(5), alt: "" },
        back: { kind: "body", body: "Jun Ito posted new photos from the coast." },
      },
      wide: {
        layout: "thumbnail-portrait",
        image: { src: portrait(5), alt: "" },
        heading: "Jun Ito",
        body: "Posted 12 new photos from the coast weekend.",
      },
      large: {
        layout: "image-collection",
        images: people.slice(2, 7),
        caption: { kind: "body", body: "Jun Ito posted new photos" },
      },
    },
  ],
  weather: [
    {
      medium: { layout: "heading-lines", heading: "18°", lines: ["Port Ellery", "Partly cloudy", "21° / 12°"] },
      wide: {
        layout: "block-lines",
        block: "18°",
        label: "Port Ellery",
        lines: ["Partly cloudy", "Today 21° / 12°", "Tomorrow 19° / 11° Showers"],
      },
      large: {
        layout: "block-image",
        image: { src: photo("coast"), alt: "" },
        block: "18°",
        headings: ["Port Ellery", "Partly cloudy"],
        details: ["Today 21° / 12°", "Tomorrow 19° / 11°", "Thursday 17° / 10°"],
      },
    },
  ],
  news: [
    news(photo("city"), "City council backs a plan to open the old rail line as a park", "Daily"),
    news(photo("storm"), "Storm season starts early as warm water lingers offshore", "Science"),
    news(photo("architecture"), "The quiet library that became the busiest room in town", "Lifestyle"),
  ],
  travel: [
    place(photo("mountain"), "Alder Peaks", "Trails, huts and long summer evenings"),
    place(photo("desert"), "Saffron Dunes", "Camp under the clearest skies"),
    place(photo("ocean"), "Coral Bay", "Snorkel the reef at low tide"),
  ],
  music: [
    {
      medium: {
        layout: "peek-image",
        image: { src: albumArt("#1d3557", "#e8501b"), alt: "" },
        back: { kind: "lines", lines: ["Now playing", "Paper Lanterns", "The Low Tides"] },
      },
      wide: {
        layout: "thumbnail",
        image: { src: albumArt("#1d3557", "#e8501b"), alt: "" },
        text: { kind: "lines", lines: ["Now playing", "Paper Lanterns", "The Low Tides", "Harbor Lights"] },
      },
      large: {
        layout: "thumbnail-summary",
        image: { src: albumArt("#1d3557", "#e8501b"), alt: "" },
        heading: "Paper Lanterns",
        body: "The Low Tides · Harbor Lights",
        line: "Now playing",
      },
    },
  ],
  reader: [
    {
      medium: {
        layout: "peek-image",
        image: { src: page("#b4262b"), alt: "" },
        back: { kind: "heading-body", heading: "Tide table", body: "Opened yesterday" },
      },
      wide: {
        layout: "thumbnail",
        image: { src: page("#b4262b"), alt: "" },
        text: { kind: "heading-lines", heading: "Tide table", lines: ["Documents", "Opened yesterday"] },
      },
    },
    {
      wide: {
        layout: "thumbnail",
        image: { src: page("#3f6e8c"), alt: "" },
        text: { kind: "heading-lines", heading: "Quiet Places", lines: ["Magazines", "Page 12 of 40"] },
      },
    },
  ],
  "reading-list": [
    {
      medium: { layout: "block", block: "12", label: "items" },
      wide: { layout: "block-body", block: "12", label: "items", body: "The quiet joy of mending your own clothes" },
    },
  ],
  notes: [
    {
      medium: { layout: "lines", lines: ["Garden plan", "Tomatoes along the fence", "Herbs by the door"] },
      wide: {
        layout: "heading-lines",
        heading: "Garden plan",
        lines: ["Home notebook · Edited 2 hours ago", "Tomatoes along the fence", "Herbs by the kitchen door"],
      },
      large: {
        layout: "heading-lines",
        heading: "Garden plan",
        lines: ["Home notebook", "Tomatoes along the fence", "Herbs by the kitchen door", "Compost before April"],
      },
    },
  ],
  paint: [
    {
      medium: { layout: "image", image: { src: painting(0, 150, 150), alt: "" } },
      wide: {
        layout: "peek-image",
        image: { src: painting(0), alt: "" },
        back: { kind: "heading-body", heading: "Harbour at dusk", body: "Oil on canvas paper" },
      },
      large: { layout: "image", image: { src: painting(0, 310, 310), alt: "" } },
    },
    {
      medium: { layout: "image", image: { src: painting(1, 150, 150), alt: "" } },
      wide: { layout: "image", image: { src: painting(1), alt: "" } },
      large: { layout: "image", image: { src: painting(1, 310, 310), alt: "" } },
    },
  ],
  photos: [
    {
      medium: { layout: "image", image: { src: photo("flowers"), alt: "" } },
      wide: { layout: "image", image: { src: photo("sunrise"), alt: "" } },
      large: { layout: "image", image: { src: photo("forest"), alt: "" } },
    },
    {
      medium: { layout: "image", image: { src: photo("forest"), alt: "" } },
      wide: { layout: "image", image: { src: photo("ocean"), alt: "" } },
      large: { layout: "image", image: { src: photo("night"), alt: "" } },
    },
  ],
  desktop: [
    {
      medium: { layout: "image", image: { src: photo("interior"), alt: "" } },
      wide: { layout: "image", image: { src: photo("interior"), alt: "" } },
    },
  ],
};

const mailBadge = countBadge(4);
const started = Date.now();
const cycle = { medium: true, wide: true, large: true } as const;

const personal = new Set(["mail", "calendar", "people"]);

/** Whether the personal content generated for this visit has been cleared. */
export const liveUpdatesCleared = (clearedAt: number): boolean => clearedAt >= started;

/** The Mail count is personal, just like the rest of the Mail updates. */
export function liveBadge(id: string, enabled: boolean, clearedAt: number): BadgeContent | undefined {
  return id === "mail" && enabled && !liveUpdatesCleared(clearedAt) ? mailBadge : undefined;
}

/** A tile's live queue, built as plain data so turning the tile off shows its default face. */
export function liveQueue(id: string, enabled: boolean, clearedAt = 0): TileQueueState | undefined {
  const updates = live[id];
  if (!updates) return undefined;
  const privateUpdate = personal.has(id);
  return {
    notifications:
      privateUpdate && liveUpdatesCleared(clearedAt)
        ? []
        : updates.map((content, index) => ({
            key: `${id}-${index}`,
            content,
            deliveredAt: started - index,
            private: privateUpdate,
          })),
    scheduled: [],
    cycle,
    enabled,
  };
}

export const hasLiveContent = (id: string): boolean => Object.hasOwn(live, id);
