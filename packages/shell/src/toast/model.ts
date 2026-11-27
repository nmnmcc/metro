/**
 * How a toast arranges its text. Every layout fits three lines:
 * - `message`: one string wrapped across up to three lines.
 * - `title-and-body`: a bold title on the first line, the body wrapped across the next two.
 * - `wrapped-title`: a bold title wrapped across two lines, the body on the third.
 * - `title-and-lines`: a bold title, then the body and the detail on one line each.
 */
export type ToastLayout = "message" | "title-and-body" | "wrapped-title" | "title-and-lines";

/** A toast notification's content. */
export interface ToastContent {
  /** The first line, bold unless the layout is `message`. */
  readonly title: string;
  readonly body?: string;
  /** A third line for the `title-and-lines` layout. */
  readonly detail?: string;
  /** A square image shown at the start of the toast (Windows 8; phones show only the app icon). */
  readonly image?: { readonly src: string; readonly alt: string };
  /** Arguments passed back to the app when the user activates the toast. */
  readonly launch?: string;
  /** `short` (about 7 s, the default) or `long` (about 25 s) on Windows 8. */
  readonly duration?: "short" | "long";
  /** Defaults from the fields: `message` for a title alone, `title-and-lines` with a detail, else `title-and-body`. */
  readonly layout?: ToastLayout;
  /** Plays no sound when the toast is shown as a system notification. */
  readonly silent?: boolean;
  /** Language of the text, when it differs from the page. */
  readonly lang?: string;
}

/** One line group of a laid-out toast. */
export interface ToastLine {
  /** Which field the line shows. */
  readonly part: "message" | "title" | "body" | "detail";
  readonly text: string;
  readonly emphasis: boolean;
  /** Lines the text may wrap to before it is cut with an ellipsis. */
  readonly lines: number;
}

export const toastLayouts: readonly ToastLayout[] = ["message", "title-and-body", "wrapped-title", "title-and-lines"];

/** The layout a toast uses. */
export function toastLayout(content: ToastContent): ToastLayout {
  if (content.layout) return content.layout;
  if (content.detail !== undefined) return "title-and-lines";
  return content.body === undefined ? "message" : "title-and-body";
}

/** The text of a toast arranged by its layout, within three lines (empty fields are dropped). */
export function toastLines(content: ToastContent): ToastLine[] {
  const body = content.body ?? "";
  const detail = content.detail ?? "";
  const lines: ToastLine[] = (() => {
    switch (toastLayout(content)) {
      case "message":
        return [
          { part: "message", text: [content.title, body, detail].filter(Boolean).join(" "), emphasis: false, lines: 3 },
        ];
      case "title-and-body":
        return [
          { part: "title", text: content.title, emphasis: true, lines: 1 },
          { part: "body", text: [body, detail].filter(Boolean).join(" "), emphasis: false, lines: 2 },
        ];
      case "wrapped-title":
        return [
          { part: "title", text: content.title, emphasis: true, lines: 2 },
          { part: "body", text: [body, detail].filter(Boolean).join(" "), emphasis: false, lines: 1 },
        ];
      case "title-and-lines":
        return [
          { part: "title", text: content.title, emphasis: true, lines: 1 },
          { part: "body", text: body, emphasis: false, lines: 1 },
          { part: "detail", text: detail, emphasis: false, lines: 1 },
        ];
    }
  })();
  return lines.filter((line) => line.text.trim() !== "");
}

/** The phone form: the bold title and the rest of the text on one line. */
export function phoneToastText(content: ToastContent): { title: string; text: string } {
  return { title: content.title, text: [content.body, content.detail].filter(Boolean).join(" ") };
}

/** Everything a screen reader should hear for a toast, in reading order. */
export function toastAnnouncement(content: ToastContent): string {
  return [content.title, content.body, content.detail].filter(Boolean).join(". ");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Whether a value names a toast layout. */
export function isToastLayout(value: unknown): value is ToastLayout {
  return typeof value === "string" && toastLayouts.some((layout) => layout === value);
}

/** Checks a toast at runtime (content from storage or a push message) and returns a clean copy. */
export function parseToastContent(value: unknown): ToastContent {
  if (!isRecord(value)) throw new TypeError("A toast must be an object");
  const text = (key: string): string | undefined => {
    const field = value[key];
    if (field === undefined) return undefined;
    if (typeof field !== "string") throw new TypeError(`Toast ${key} must be a string`);
    return field;
  };
  const title = text("title");
  if (title === undefined || title.trim() === "") throw new TypeError("A toast needs a title");
  const { layout, duration, image, silent } = value;
  if (layout !== undefined && !isToastLayout(layout)) throw new TypeError("Unknown toast layout");
  if (duration !== undefined && duration !== "short" && duration !== "long") {
    throw new TypeError(`Toast duration must be "short" or "long"`);
  }
  if (
    image !== undefined &&
    !(isRecord(image) && typeof image["src"] === "string" && typeof image["alt"] === "string")
  ) {
    throw new TypeError("A toast image needs src and alt strings");
  }
  const body = text("body");
  const detail = text("detail");
  const launch = text("launch");
  const lang = text("lang");
  return {
    title,
    ...(body === undefined ? {} : { body }),
    ...(detail === undefined ? {} : { detail }),
    ...(isRecord(image) && typeof image["src"] === "string" && typeof image["alt"] === "string"
      ? { image: { src: image["src"], alt: image["alt"] } }
      : {}),
    ...(launch === undefined ? {} : { launch }),
    ...(duration === "short" || duration === "long" ? { duration } : {}),
    ...(isToastLayout(layout) ? { layout } : {}),
    ...(silent === true ? { silent: true } : {}),
    ...(lang === undefined ? {} : { lang }),
  };
}
