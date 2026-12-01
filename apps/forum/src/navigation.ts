import { useBackAction } from "@nmnmcc/metro-router";
import { useNavigate } from "@tanstack/react-router";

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
