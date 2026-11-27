import { IconButton } from "@nmnmcc/metro-controls";
import type { IconButtonProps } from "@nmnmcc/metro-controls";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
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
 * A Back action that follows the user's actual history, or `undefined` when there is no entry to return to
 * (METRO.md §4: show Back only when it has a valid history entry). Pass it to `<Page back={…}>`.
 */
export function useBackAction(label = "Back"): BackAction | undefined {
  const { history } = useRouter<Router<AnyRoute>>();
  const canGoBack = useCanGoBack();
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
