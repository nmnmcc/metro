export interface Community {
  id: string;
  name: string;
  description: string;
}

export interface Comment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface Thread {
  id: string;
  communityId: string;
  title: string;
  body: string;
  author: string;
  createdAt: string;
  score: number;
  comments: Comment[];
}

export type Vote = -1 | 1;

export interface ForumState {
  threads: Thread[];
  votes: Record<string, Vote>;
  storageAvailable: boolean;
}

export const communities: readonly Community[] = [
  { id: "workshop", name: "Workshop", description: "Make, mend, and work out how things fit together." },
  { id: "on-the-block", name: "On the Block", description: "The places and people that make a neighborhood." },
  { id: "reading-room", name: "Reading Room", description: "Books in progress and the passages that stay with us." },
  { id: "trail-notes", name: "Trail Notes", description: "Short trips, long walks, and observations from outside." },
];

export const forumStorageKey = "metro.commons.v1";

const seed: readonly Thread[] = [
  {
    id: "one-small-change",
    communityId: "workshop",
    title: "What’s one small change that made your home more useful?",
    body: "I put a lamp next to the chair where I always drop my bag. Now I actually read there. What tiny adjustment made a room work better for you?",
    author: "mira",
    createdAt: "2026-11-27T08:00:00Z",
    score: 18,
    comments: [
      {
        id: "thread-one-reply-one",
        author: "riverbend",
        body: "I moved the scissors and tape to the shelf where I open parcels. Obvious in hindsight, but they genuinely stay put now.",
        createdAt: "2026-11-27T09:35:00Z",
      },
      {
        id: "thread-one-reply-two",
        author: "juniper",
        body: "A shallow tray by the front door for outgoing things. Anything I need to return goes there, so I see it when I pick up my keys.",
        createdAt: "2026-11-27T11:07:00Z",
      },
    ],
  },
  {
    id: "corner-shop-memory",
    communityId: "on-the-block",
    title: "What makes a corner shop feel like part of the neighborhood?",
    body: "Our grocery leaves a crate outside with produce that needs using that day. People have started lingering by it and swapping recipe ideas. What small habits give a shop that feeling where you live?",
    author: "riverbend",
    createdAt: "2026-11-25T16:15:00Z",
    score: 32,
    comments: [
      {
        id: "corner-shop-reply",
        author: "sam",
        body: "Our bakery keeps spare chairs outside. Sometimes the people sitting there haven't bought anything. They still get a wave from the staff.",
        createdAt: "2026-11-26T11:20:00Z",
      },
    ],
  },
  {
    id: "books-that-ask-a-question",
    communityId: "reading-room",
    title: "A book that changed a question you keep asking",
    body: "I used to ask what a character wanted, and now I catch myself asking what they think they owe someone. I’d love to hear about books that changed the way you frame a question, even long after you finished reading.",
    author: "noel",
    createdAt: "2026-11-23T18:30:00Z",
    score: 23,
    comments: [],
  },
  {
    id: "walk-by-water",
    communityId: "trail-notes",
    title: "Looking for a better way to take notes on a walk",
    body: "I tried jotting down everything beside the canal and brought home a page of fragments. The best one was the sound by the lock. Do you stop to write as you go, or leave it until you get home?",
    author: "juniper",
    createdAt: "2026-11-21T09:05:00Z",
    score: 11,
    comments: [
      {
        id: "walk-notes-reply",
        author: "mira",
        body: "I write one line whenever I sit down. Back home, the order of those lines is enough to bring the route back to me.",
        createdAt: "2026-11-21T14:49:00Z",
      },
    ],
  },
  {
    id: "shared-repair-kit",
    communityId: "workshop",
    title: "What belongs in a shared repair kit?",
    body: "A few neighbors are putting a lending box together. We have an adjustable wrench and a tape measure. I’d rather start with the things people actually reach for. What would you put in it?",
    author: "sam",
    createdAt: "2026-11-18T18:00:00Z",
    score: 14,
    comments: [],
  },
  {
    id: "corner-library",
    communityId: "on-the-block",
    title: "Keeping a little free library tidy through a wet winter",
    body: "I’m helping look after a book box outside our building. We raised the shelf off the bottom so the first row stays dry. Has anyone found a simple way to stop damp getting in around the door?",
    author: "ellis",
    createdAt: "2026-11-16T15:45:00Z",
    score: 9,
    comments: [],
  },
];

function initialForum(storageAvailable: boolean): ForumState {
  return { threads: structuredClone([...seed]), votes: {}, storageAvailable };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isComment(value: unknown): value is Comment {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    typeof value["author"] === "string" &&
    typeof value["body"] === "string" &&
    typeof value["createdAt"] === "string" &&
    Number.isFinite(Date.parse(value["createdAt"]))
  );
}

function isThread(value: unknown): value is Thread {
  return (
    isComment(value) &&
    "communityId" in value &&
    communities.some((community) => community.id === value.communityId) &&
    "title" in value &&
    typeof value.title === "string" &&
    "score" in value &&
    typeof value.score === "number" &&
    Number.isSafeInteger(value.score) &&
    "comments" in value &&
    Array.isArray(value.comments) &&
    value.comments.every(isComment)
  );
}

function isVote(entry: [string, unknown]): entry is [string, Vote] {
  return entry[1] === 1 || entry[1] === -1;
}

export function readForum(): ForumState {
  try {
    const raw = localStorage.getItem(forumStorageKey);
    if (raw === null) return initialForum(true);

    const saved: unknown = JSON.parse(raw);
    if (!isRecord(saved) || !Array.isArray(saved["threads"]) || !isRecord(saved["votes"])) {
      return initialForum(false);
    }

    const threads: unknown[] = saved["threads"];
    if (!threads.every(isThread)) return initialForum(false);
    const knownThreads = new Set(threads.map(({ id }) => id));
    const votes = Object.fromEntries(
      Object.entries(saved["votes"])
        .filter(isVote)
        .filter(([id]) => knownThreads.has(id)),
    );
    return { threads, votes, storageAvailable: true };
  } catch {
    return initialForum(false);
  }
}

export function writeForum({ threads, votes }: ForumState): boolean {
  try {
    localStorage.setItem(forumStorageKey, JSON.stringify({ threads, votes }));
    return true;
  } catch {
    return false;
  }
}
