import { IconButton } from "@nmnmcc/metro-controls";
import type { IconButtonProps } from "@nmnmcc/metro-controls";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import type { ReactElement } from "react";

export interface BackAction {
  readonly label: string;
  readonly onBack: () => void;
}

/**
 * A Back action that follows the user's actual history, or `undefined` when there is no entry to return to
 * (METRO.md §4: show Back only when it has a valid history entry). Pass it to `<Page back={…}>`.
 */
export function useBackAction(label = "Back"): BackAction | undefined {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return canGoBack ? { label, onBack: () => router.history.back() } : undefined;
}

export interface BackButtonProps extends Omit<IconButtonProps, "icon" | "label" | "onClick"> {
  label?: string;
}

/** The round Metro Back button. Renders nothing when there is no history entry to return to. */
export function BackButton({ label = "Back", ...props }: BackButtonProps): ReactElement | null {
  const back = useBackAction(label);
  if (!back) return null;
  return <IconButton {...props} icon="back" label={back.label} title={back.label} onClick={back.onBack} />;
}
