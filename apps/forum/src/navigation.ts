import { useBackAction } from "@nmnmcc/metro-router";
import { useLocation, useNavigate } from "@tanstack/react-router";

import type { ComposeSearch, MailSearch } from "./model.js";

export interface MailNavigation {
  readonly go: (search: MailSearch, to?: "/" | "/folders" | "/message", replace?: boolean) => void;
  readonly compose: (search: ComposeSearch) => void;
  /** Goes back in history, or to the given place when the app was opened here. */
  readonly back: (fallback: MailSearch) => void;
  readonly canGoBack: boolean;
}

export function useMailNavigation(): MailNavigation {
  const navigate = useNavigate();
  const backAction = useBackAction();
  return {
    go: (search, to = "/", replace = false) => void navigate({ to, search, replace }),
    compose: (search) => void navigate({ to: "/compose", search }),
    back: (fallback) => {
      if (backAction) backAction.onBack();
      else void navigate({ to: "/", search: fallback });
    },
    canGoBack: backAction !== undefined,
  };
}

interface MailFilter {
  readonly query: string;
  readonly searching: boolean;
}

const filtersByEntry = new Map<string, MailFilter>();

/** Identifies the saved search for this folder and history entry. */
export function useMailFilterKey(scope: string): string | undefined {
  const entry = useLocation({ select: (location) => location.state["__TSR_key"] });
  return entry ? `${entry}|${scope}` : undefined;
}

export function readMailFilter(key: string | undefined): MailFilter | undefined {
  return key === undefined ? undefined : filtersByEntry.get(key);
}

export function rememberMailFilter(key: string | undefined, filter: MailFilter): void {
  if (key === undefined) return;
  if (filter.searching) filtersByEntry.set(key, filter);
  else filtersByEntry.delete(key);
}
