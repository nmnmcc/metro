import { photo } from "@metro-demo/photos";

import { issues } from "./issues.js";
import type { Issue, Photograph, Story } from "./issues.js";

export type BlockRole =
  | "masthead"
  | "issue"
  | "coverline"
  | "kicker"
  | "title"
  | "standfirst"
  | "byline"
  | "heading"
  | "para"
  | "quote"
  | "caption"
  | "entry-number"
  | "entry-title"
  | "entry-summary"
  | "running"
  | "pagenum"
  | "cell"
  | "line";

export interface Block {
  readonly role: BlockRole;
  readonly text: string;
}

export interface Region {
  /** Grid area of the page layout this region fills. */
  readonly area: string;
  readonly blocks: readonly Block[];
}

export type PageLayout =
  | "cover"
  | "contents"
  | "opener"
  | "feature"
  | "photo"
  | "back"
  | "report"
  | "table"
  | "plain"
  | "image";

export interface PageSpec {
  readonly layout: PageLayout;
  readonly photo?: Photograph;
  readonly regions: readonly Region[];
}

export interface PaperSize {
  readonly width: number;
  readonly height: number;
  readonly name: string;
}

export interface PaperDocument {
  readonly id: string;
  readonly fileName: string;
  readonly title: string;
  readonly author: string;
  readonly subject: string;
  readonly folder: string;
  readonly bytes: number;
  readonly created: string;
  readonly modified: string;
  readonly size: PaperSize;
  readonly pages: readonly PageSpec[];
  /** Opened from the device for this session only. */
  readonly local?: boolean;
}

export const letter: PaperSize = { width: 816, height: 1056, name: "Letter (8.5 × 11 in)" };
export const a4: PaperSize = { width: 794, height: 1123, name: "A4 (210 × 297 mm)" };

const block = (role: BlockRole, text: string): Block => ({ role, text });
const region = (area: string, ...blocks: Block[]): Region => ({ area, blocks });
const foot = (running: string, page: number): Region =>
  region("foot", block("running", running), block("pagenum", String(page)));

const letters: Readonly<Record<string, readonly [string, string]>> = {
  "quiet-places": [
    "This issue began with a simple request to our writers: go somewhere and stay longer than you planned. Most of them came back with fewer notes than usual and more to say.",
    "The pieces that follow are about the edges of things, where water meets stone and paths meet the trees. None of them hurry, and we hope you won't either.",
  ],
  "form-and-field": [
    "Buildings shape our days in ways we rarely stop to name. A bench in the right place or a passage that cuts a corner can change how a whole street feels.",
    "We asked two writers to sit still in rooms and lanes they pass every week. Their reports are small in scale and generous in detail.",
  ],
  latitude: [
    "Open country asks for patience. Distances are hard to judge, the weather arrives from a long way off, and silence turns out to be full of sound.",
    "These two walks were taken a season apart. Read them in either order; the light changes, the ground does not.",
  ],
};

const backCovers: Readonly<Record<string, { readonly photo: Photograph; readonly text: string }>> = {
  "quiet-places": {
    photo: { src: photo("rain"), alt: "Rain falling across a window" },
    text: "Next issue: weather we wait for. Notes from porches, platforms and the places we shelter while it passes.",
  },
  "form-and-field": {
    photo: { src: photo("city"), alt: "City streets seen from above" },
    text: "Next issue: the night shift. What a city looks like to the people who keep it running after dark.",
  },
  latitude: {
    photo: { src: photo("mountain"), alt: "A mountain ridge under clear sky" },
    text: "Next issue: high ground. Three walks above the tree line and one long descent in fading light.",
  },
};

const essays: Readonly<Record<string, { readonly photo: Photograph; readonly caption: string }>> = {
  "quiet-places": {
    photo: { src: photo("ocean"), alt: "Open water stretching to the horizon" },
    caption:
      "Field notes. The same stretch of water, photographed every ten minutes for an afternoon. Only the light moved.",
  },
  "form-and-field": {
    photo: { src: photo("interior"), alt: "Light falling across a quiet interior" },
    caption:
      "Field notes. A reading room at four in the afternoon, when the sun reaches the far wall and nobody turns on the lamps.",
  },
  latitude: {
    photo: { src: photo("storm"), alt: "Storm clouds gathering over open land" },
    caption: "Field notes. Weather seen from forty kilometres away, about an hour before it arrived at the house.",
  },
};

function pullQuote(story: Story): string {
  const paragraph = story.pages.at(-1)?.paragraphs[0] ?? story.summary;
  return paragraph.split(". ")[0]?.replace(/\.$/u, "") ?? story.summary;
}

function storyPages(issue: Issue, story: Story, firstPage: number): PageSpec[] {
  return story.pages.map((page, index) => {
    const number = firstPage + index;
    const body = region("body", block("heading", page.title), ...page.paragraphs.map((text) => block("para", text)));
    if (index === 0) {
      return {
        layout: "opener",
        photo: story.image,
        regions: [
          region(
            "head",
            block("kicker", issue.edition),
            block("title", story.title),
            block("standfirst", story.summary),
            block("byline", `Words by ${story.byline}`),
          ),
          body,
          foot(`${issue.title} · No. ${issue.number}`, number),
        ],
      };
    }
    const quote = index === story.pages.length - 1 ? [region("quote", block("quote", pullQuote(story)))] : [];
    return {
      layout: "feature",
      ...(page.image ? { photo: page.image } : { photo: story.image }),
      regions: [region("top", block("running", story.title)), body, ...quote, foot(issue.title, number)],
    };
  });
}

function magazine(issue: Issue, index: number): PaperDocument {
  const [opening, closing] = letters[issue.id] ?? ["", ""];
  const contents: { story: Story; page: number }[] = [];
  let next = 3;
  for (const story of issue.stories) {
    contents.push({ story, page: next });
    next += story.pages.length;
  }
  const essay = essays[issue.id];
  const back = backCovers[issue.id];
  const pages: PageSpec[] = [
    {
      layout: "cover",
      photo: issue.image,
      regions: [
        region("masthead", block("masthead", issue.title), block("issue", `No. ${issue.number} · ${issue.edition}`)),
        region("lines", ...issue.stories.map((story) => block("coverline", story.title))),
      ],
    },
    {
      layout: "contents",
      photo: issue.stories[0].image,
      regions: [
        region("head", block("kicker", "Inside"), block("title", "Contents")),
        region(
          "list",
          ...contents.flatMap(({ story, page }) => [
            block("entry-number", String(page).padStart(2, "0")),
            block("entry-title", story.title),
            block("entry-summary", story.summary),
          ]),
        ),
        region(
          "letter",
          block("heading", "From the editor"),
          block("para", opening),
          block("para", closing),
          block("byline", "The editors"),
        ),
        foot(`${issue.title} · No. ${issue.number}`, 2),
      ],
    },
    ...issue.stories.flatMap((story, order) => storyPages(issue, story, contents[order]?.page ?? 3)),
  ];
  if (essay) {
    pages.push({
      layout: "photo",
      photo: essay.photo,
      regions: [region("caption", block("caption", essay.caption)), foot(issue.title, pages.length + 1)],
    });
  }
  if (back) {
    pages.push({
      layout: "back",
      photo: back.photo,
      regions: [region("masthead", block("masthead", issue.title)), region("lines", block("standfirst", back.text))],
    });
  }
  const words = pages.flatMap((page) => page.regions.flatMap((part) => part.blocks)).length;
  return {
    id: issue.id,
    fileName: `${issue.title.replace("&", "and")} No ${issue.number}.pdf`,
    title: `${issue.title} No. ${issue.number}`,
    author: "Quiet Press editors",
    subject: issue.description,
    folder: "Documents › Magazines",
    bytes: 1_843_200 + index * 412_160 + words * 913,
    created: `2026-0${3 + index}-1${index}T09:30:00`,
    modified: `2026-0${3 + index}-2${index}T16:05:00`,
    size: letter,
    pages,
  };
}

const notesParagraphs: readonly (readonly [string, readonly string[]])[] = [
  [
    "Why we read slowly",
    [
      "Our group met four times this season to read short essays about places. We agreed early on to read each piece twice: once straight through, and once with a pencil.",
      "The second reading was always the better conversation. People noticed how often the writers described what changed while they stood still, and how rarely anyone in the essays was in a hurry.",
      "Several members said the essays made them want to revisit places near home rather than travel. That became the thread for our last meeting.",
    ],
  ],
  [
    "Questions for discussion",
    [
      "Which detail in the essay would you have missed if you had walked past at your usual pace?",
      "Many of the writers return to the same spot at the end. What has changed, and what has only changed in the writer?",
      "Choose a place you pass every day. What would you need to do to notice it the way these writers do?",
      "Some of the essays are about sound more than sight. Try to sketch a familiar room in words using only what you can hear.",
    ],
  ],
  [
    "Next season",
    [
      "We will read longer pieces about weather and work. Please bring one suggestion each to the first meeting, ideally something under twenty pages.",
      "Meetings stay on the first Thursday of the month. The back room of the library is booked from seven until nine, and the side door will be open.",
      "Thank you to everyone who brought tea, chairs and opinions. The opinions were the most useful.",
    ],
  ],
];

const readingNotes: PaperDocument = {
  id: "reading-notes",
  fileName: "Reading group notes.pdf",
  title: "Reading group notes",
  author: "Hollin Street reading group",
  subject: "Notes and questions from the spring meetings",
  folder: "Documents",
  bytes: 286_720,
  created: "2026-05-02T19:10:00",
  modified: "2026-05-28T21:42:00",
  size: a4,
  pages: notesParagraphs.map(([heading, paragraphs], index) => ({
    layout: "report",
    regions: [
      index === 0
        ? region(
            "head",
            block("kicker", "Spring season"),
            block("title", "Reading group notes"),
            block("standfirst", "Essays about places, read slowly and discussed out loud."),
          )
        : region("head", block("running", "Reading group notes")),
      region("body", block("heading", heading), ...paragraphs.map((text) => block("para", text))),
      foot("Hollin Street reading group", index + 1),
    ],
  })),
};

const tides: readonly (readonly [string, string, string, string])[] = [
  ["Mon 1", "05:12 · 4.8 m", "17:31 · 4.6 m", "Bright, light wind"],
  ["Tue 2", "05:58 · 4.9 m", "18:16 · 4.7 m", "Cloud clearing"],
  ["Wed 3", "06:41 · 5.0 m", "18:59 · 4.8 m", "Fair"],
  ["Thu 4", "07:23 · 5.0 m", "19:41 · 4.8 m", "Showers late"],
  ["Fri 5", "08:05 · 4.9 m", "20:24 · 4.7 m", "Showers"],
  ["Sat 6", "08:49 · 4.7 m", "21:09 · 4.5 m", "Breezy"],
  ["Sun 7", "09:37 · 4.4 m", "22:00 · 4.3 m", "Fair"],
  ["Mon 8", "10:32 · 4.1 m", "23:01 · 4.0 m", "Bright"],
  ["Tue 9", "11:39 · 3.8 m", "—", "Mist early"],
  ["Wed 10", "00:14 · 3.8 m", "12:55 · 3.7 m", "Fair"],
  ["Thu 11", "01:31 · 3.8 m", "14:08 · 3.8 m", "Light rain"],
  ["Fri 12", "02:36 · 4.0 m", "15:04 · 4.0 m", "Cloudy"],
  ["Sat 13", "03:27 · 4.3 m", "15:50 · 4.2 m", "Bright"],
  ["Sun 14", "04:11 · 4.5 m", "16:31 · 4.4 m", "Fair"],
];

const tideTable: PaperDocument = {
  id: "tide-table",
  fileName: "Tide table, first fortnight.pdf",
  title: "Tide table",
  author: "Harbour office",
  subject: "High water times and heights for the first fortnight",
  folder: "Downloads",
  bytes: 94_208,
  created: "2026-04-28T08:00:00",
  modified: "2026-04-28T08:00:00",
  size: letter,
  pages: [
    {
      layout: "table",
      regions: [
        region(
          "head",
          block("kicker", "Harbour office"),
          block("title", "High water, first fortnight"),
          block(
            "standfirst",
            "Times are local. Heights are above chart datum. Weather notes are a forecast, not a promise.",
          ),
        ),
        region(
          "table",
          ...["Day", "Morning", "Evening", "Weather"].map((text) => block("heading", text)),
          ...tides.flatMap((row) => row.map((text) => block("cell", text))),
        ),
        region(
          "body",
          block(
            "para",
            "Allow an hour either side of high water for launching from the slipway. The causeway path floods at heights above 4.6 m.",
          ),
        ),
        foot("Tide table", 1),
      ],
    },
  ],
};

/** The documents that ship with Reader. */
export const library: readonly PaperDocument[] = [
  ...issues.map((issue, index) => magazine(issue, index)),
  readingNotes,
  tideTable,
];

/** How many days ago each built-in document was last opened on first run. */
export const seedRecents: readonly (readonly [string, number])[] = [
  ["quiet-places", 0],
  ["form-and-field", 1],
  ["reading-notes", 3],
  ["latitude", 9],
  ["tide-table", 38],
];

/** The page's text in reading order, the same text the page renders. */
export function blocksOf(page: PageSpec): readonly Block[] {
  return page.regions.flatMap((part) => part.blocks);
}

export interface TextMatch {
  readonly page: number;
  readonly start: number;
  readonly end: number;
}

/** Every case-insensitive match of `query` in the document, in reading order. Matches never span two blocks. */
export function findMatches(doc: PaperDocument, query: string): TextMatch[] {
  const needle = query.trim();
  if (!needle) return [];
  const literal = new RegExp(needle.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "giu");
  const matches: TextMatch[] = [];
  doc.pages.forEach((page, index) => {
    let offset = 0;
    for (const { text } of blocksOf(page)) {
      for (const match of text.matchAll(literal)) {
        const start = offset + match.index;
        matches.push({ page: index, start, end: start + match[0].length });
      }
      offset += text.length;
    }
  });
  return matches;
}

/** Text of a span of a page, for note and highlight lists. */
export function spanText(page: PageSpec | undefined, start: number, end: number): string {
  if (!page) return "";
  return blocksOf(page)
    .map(({ text }) => text)
    .join("")
    .slice(start, end);
}

const linesPerPage = 52;
const lineWidth = letter.width - 128;
const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function wrap(line: string, measure: (text: string) => number): string[] {
  const parts: string[] = [];
  const tab = Math.max(1, 8 * measure(" "));
  const widthOf = (segment: string, width: number): number =>
    segment === "\t" ? tab - (width % tab) : measure(segment);
  let start = 0;
  let width = 0;
  let spaceEnd = 0;
  let spaceWidth = 0;
  for (const { segment, index } of segments.segment(line)) {
    let nextWidth = widthOf(segment, width);
    if (width + nextWidth > lineWidth && index > start) {
      const atSpace = spaceEnd > start && spaceWidth >= lineWidth / 2;
      const cut = atSpace ? spaceEnd : index;
      parts.push(line.slice(start, cut));
      start = cut;
      width = atSpace ? width - spaceWidth : 0;
      nextWidth = widthOf(segment, width);
    }
    width += nextWidth;
    if (segment === " " || segment === "\t") {
      spaceEnd = index + segment.length;
      spaceWidth = width;
    }
  }
  parts.push(line.slice(start));
  return parts;
}

function fileBase(name: string): string {
  return name.replace(/\.[^.]+$/u, "");
}

/** Lays a plain text file out on letter pages. */
export function textDocument(file: File, text: string, id: string): PaperDocument {
  const context = document.createElement("canvas").getContext("2d");
  if (context) context.font = '12px ui-monospace, "SF Mono", Menlo, "Liberation Mono", monospace';
  const widths = new Map<string, number>();
  const measure = (segment: string): number => {
    const cached = widths.get(segment);
    if (cached !== undefined) return cached;
    const width = context?.measureText(segment).width ?? 12;
    widths.set(segment, width);
    return width;
  };
  const lines = text.split(/\r\n?|\n/u).flatMap((line) => wrap(line, measure));
  const pages: PageSpec[] = [];
  for (let start = 0; start < Math.max(lines.length, 1); start += linesPerPage) {
    const chunk = lines.slice(start, start + linesPerPage);
    pages.push({
      layout: "plain",
      regions: [region("body", ...chunk.map((line) => block("line", line || " "))), foot(file.name, pages.length + 1)],
    });
  }
  const stamp = new Date(file.lastModified || Date.now()).toISOString();
  return {
    id,
    fileName: file.name,
    title: fileBase(file.name),
    author: "Unknown",
    subject: "Plain text",
    folder: "This device",
    bytes: file.size,
    created: stamp,
    modified: stamp,
    size: letter,
    pages,
    local: true,
  };
}

/** Puts an image file on one letter page. */
export function imageDocument(file: File, src: string, id: string): PaperDocument {
  const stamp = new Date(file.lastModified || Date.now()).toISOString();
  return {
    id,
    fileName: file.name,
    title: fileBase(file.name),
    author: "Unknown",
    subject: "Image",
    folder: "This device",
    bytes: file.size,
    created: stamp,
    modified: stamp,
    size: letter,
    pages: [{ layout: "image", photo: { src, alt: file.name }, regions: [] }],
    local: true,
  };
}
