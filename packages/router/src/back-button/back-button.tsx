import { IconButton } from "@nmnmcc/metro-controls";
import type { IconButtonProps } from "@nmnmcc/metro-controls";
import { useRouter, useRouterState } from "@tanstack/react-router";
import type { AnyRoute, Router, RouterHistory } from "@tanstack/react-router";
import type { ReactElement } from "react";

const pendingBack = new WeakSet<RouterHistory>();

function goBack(history: RouterHistory): void {
  if (!history.canGoBack() || pendingBack.has(history)) return;
  pendingBack.add(history);
  // Browser history traverses asynchronously. A second request can skip past the first app entry.
  const unsubscribe = history.subscribe(finish);
  function finish(): void {
    unsubscribe();
    pendingBack.delete(history);
  }
  try {
    // Commit any queued push before the browser calculates which entry is previous.
    history.flush();
    history.back();
  } catch (error) {
    finish();
    throw error;
  }
}

export interface BackAction {
  readonly label: string;
  readonly onBack: () => void;
}

/**
 * Pass this Back action to `<Page back={…}>`. It follows browser history. With no entry to return to, it gives
 * `undefined` so the page can hide Back.
 */
export function useBackAction(label = "Back"): BackAction | undefined {
  const { history } = useRouter<Router<AnyRoute>>();
  // History advances before the route renders. Keep Back in the outgoing page snapshot until commit.
  const canGoBack = useRouterState({
    select: ({ resolvedLocation, location }) => {
      const current = resolvedLocation ?? location;
      const entry = current.maskedLocation ?? current;
      return entry.state["__TSR_index"] > 0;
    },
  });
  return canGoBack ? { label, onBack: () => goBack(history) } : undefined;
}

export interface BackButtonProps extends Omit<IconButtonProps, "icon" | "label" | "onClick"> {
  label?: string;
}

/** The round Metro Back button. Renders nothing when there is no history entry to return to. */
export function BackButton({ label = "Back", title = label, ...props }: BackButtonProps): ReactElement | null {
  const back = useBackAction(label);
  if (!back) return null;
  return <IconButton {...props} icon="back" label={back.label} title={title} onClick={back.onBack} />;
}
