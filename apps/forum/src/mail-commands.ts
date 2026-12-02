import { useEvent } from "@nmnmcc/metro-core";
import { useToasts } from "@nmnmcc/metro-shell";
import { useEffect, useRef, useState } from "react";

import type { AccountId } from "./model.js";
import { getMail, plainText, sync } from "./store.js";

export interface MailKeys {
  readonly compose: () => void;
  readonly reply: (all: boolean) => void;
  readonly forward: () => void;
  readonly markRead: (read: boolean) => void;
  readonly junk: () => void;
  readonly flag: () => void;
  readonly remove: () => void;
  readonly sync: () => void;
  readonly cancel: () => boolean;
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select, [contenteditable='true']") !== null)
  );
}

/** Keyboard commands of the mail view: Ctrl+N, Ctrl+R, Ctrl+Shift+R, Ctrl+F, Ctrl+Q, Ctrl+U, Ctrl+J, Insert, Delete, F5. */
export function useMailKeys(keys: MailKeys, moving: boolean): void {
  const onKeyDown = useEvent((event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]:modal")) return;
    const run = (action: () => void): void => {
      event.preventDefault();
      action();
    };
    if (event.key === "Escape" && keys.cancel()) {
      event.preventDefault();
      return;
    }
    if (moving || event.repeat) return;
    if (event.key === "F5") {
      run(keys.sync);
      return;
    }
    if (isEditable(event.target)) return;
    const control = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (event.altKey || (event.shiftKey && (!control || key !== "r"))) return;
    if (control && key === "r") run(() => keys.reply(event.shiftKey));
    else if (control && key === "n") run(keys.compose);
    else if (control && key === "f") run(keys.forward);
    else if (control && key === "q") run(() => keys.markRead(true));
    else if (control && key === "u") run(() => keys.markRead(false));
    else if (control && key === "j") run(keys.junk);
    else if (!control && event.key === "Insert") run(keys.flag);
    else if (!control && event.key === "Delete") run(keys.remove);
  });
  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);
}

/** Sync with a progress bar while it runs and a notification for new mail when the account allows it. */
export function useSync(
  account: AccountId,
  onOpen: (id: string) => void,
): { readonly syncing: boolean; readonly run: () => void } {
  const toasts = useToasts();
  const [syncing, setSyncing] = useState(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  const run = (): void => {
    if (syncing) return;
    const current = new AbortController();
    task.current = current;
    setSyncing(true);
    const done = (count: number): void => {
      if (current.signal.aborted) return;
      setSyncing(false);
      if (count === 0 || !getMail().settings.notifications[account]) return;
      const newest = getMail().messages.find((message) => message.account === account && !message.read);
      if (!newest) return;
      toasts.show(
        { title: newest.from.name, body: newest.subject, detail: plainText(newest.body), launch: newest.id },
        { tag: newest.id, onActivate: (launch) => onOpen(launch) },
      );
    };
    void (async () => {
      try {
        done(await sync(account, current.signal));
      } catch {
        done(0);
      }
    })();
  };
  return { syncing, run };
}
