export interface Note {
  id: string;
  title: string;
  body: string;
  pinned?: boolean;
}

type StorageStatus = "saved" | "unreadable" | "unsaved";

export interface Notebook {
  notes: Note[];
  status: StorageStatus;
}

export const storageKey: string = "metro.notes.v1";

const starterNotes: Note[] = [
  {
    id: "kitchen-window",
    title: "Kitchen window herbs",
    body: "Basil needs the sunny end of the sill. Move the mint into its own pot before it spreads. Water when the top of the soil is dry.",
    pinned: true,
  },
  {
    id: "saturday-walk",
    title: "Saturday walk",
    body: "Take the river path to the footbridge. Bring the small camera and stop at the bakery on the way home.",
  },
  {
    id: "weeknight-dinner",
    title: "Weeknight dinner",
    body: "Roast chickpeas and sweet potatoes. Finish with yogurt, lemon, and the parsley from the window.",
  },
  {
    id: "books-to-borrow",
    title: "Books to borrow",
    body: "A Sand County Almanac — Aldo Leopold\nPilgrim at Tinker Creek — Annie Dillard",
  },
];

function isNote(value: unknown): value is Note {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "body" in value &&
    typeof value.body === "string" &&
    (!("pinned" in value) || typeof value.pinned === "boolean")
  );
}

export function readNotebook(): Notebook {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === null) return { notes: starterNotes, status: "saved" };
    const notes: unknown = JSON.parse(stored);
    if (Array.isArray(notes) && notes.every(isNote)) return { notes, status: "saved" };
  } catch {
    return { notes: [], status: "unreadable" };
  }
  return { notes: [], status: "unreadable" };
}

export function updateNotebook(current: Notebook, update: (notes: Note[]) => Note[]): Notebook {
  const latest = current.status === "saved" ? readNotebook() : current;
  if (latest.status === "unreadable") {
    return { notes: update(current.notes), status: "unreadable" };
  }
  const notes = update(latest.notes);
  try {
    localStorage.setItem(storageKey, JSON.stringify(notes));
    return { notes, status: "saved" };
  } catch {
    return { notes, status: "unsaved" };
  }
}

export function noteTitle(note: Note): string {
  return note.title.trim() || "Untitled note";
}

export function matchesQuery(note: Note, query: string): boolean {
  return noteTitle(note).toLocaleLowerCase().includes(query) || note.body.toLocaleLowerCase().includes(query);
}

export function downloadNote(note: Note): void {
  const title = noteTitle(note);
  const text = `${title}\n\n${note.body}`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replaceAll(/[\\/<>:"|?*]/gu, "-").slice(0, 100)}.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
