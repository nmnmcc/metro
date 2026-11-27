import { useState } from "react";
import { communities, forumStorageKey } from "./forum-data.js";

interface PostDraft {
  communityId: string;
  title: string;
  body: string;
}

function isReplyDraft(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2000;
}

function isPostDraft(value: unknown): value is PostDraft {
  return (
    typeof value === "object" &&
    value !== null &&
    "communityId" in value &&
    (value.communityId === "" || communities.some(({ id }) => id === value.communityId)) &&
    "title" in value &&
    typeof value.title === "string" &&
    value.title.length <= 140 &&
    "body" in value &&
    typeof value.body === "string" &&
    value.body.length <= 5000
  );
}

function useDraft<T>(
  scope: string,
  initial: T,
  isDraft: (value: unknown) => value is T,
): [T, (next: T) => void, () => void] {
  const key = `${forumStorageKey}.draft.${scope}`;
  const [draft, setDraft] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      const value: unknown = stored === null ? null : JSON.parse(stored);
      return isDraft(value) ? value : initial;
    } catch {
      return initial;
    }
  });

  function saveDraft(next: T): void {
    setDraft(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The draft remains editable in this view when the browser limits storage.
    }
  }

  function clearDraft(): void {
    setDraft(initial);
    try {
      if (localStorage.getItem(key) === JSON.stringify(draft)) localStorage.removeItem(key);
    } catch {
      // The submitted draft is still reset in this view.
    }
  }

  return [draft, saveDraft, clearDraft];
}

/** Keeps an unfinished post in the community where the user started it. */
export function usePostDraft(communityId: string): ReturnType<typeof useDraft<PostDraft>> {
  return useDraft(`new.${communityId}`, { communityId, title: "", body: "" }, isPostDraft);
}

/** Keeps an unfinished reply attached to its discussion. */
export function useReplyDraft(threadId: string): ReturnType<typeof useDraft<string>> {
  return useDraft(`reply.${threadId}`, "", isReplyDraft);
}
