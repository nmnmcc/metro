import { AppBar, AppBarMenuItem, useMetroPlatform } from "@nmnmcc/metro";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";

export const sections = [
  { to: "/", label: "Home" },
  { to: "/destinations", label: "Destinations" },
  { to: "/panoramas", label: "Panoramas" },
  { to: "/flights", label: "Flights" },
  { to: "/hotels", label: "Hotels" },
] as const;

/**
 * The page's bottom app bar. In the shell's `AppBarGroup` it appears with the navigation bar (right-click, Win+Z or an edge swipe);
 * on phones it is the always-present bar whose menu also holds the app's sections.
 */
export function PageBar({
  label = "Page commands",
  children,
}: {
  label?: string;
  children?: ReactNode;
}): ReactElement | null {
  const phone = useMetroPlatform() === "phone";
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });
  if (!phone && !children) return null;
  return (
    <AppBar label={label} trigger={false} reserveSpace={!phone} minimized={phone && !children}>
      {children}
      {phone &&
        sections
          .filter((section) => section.to !== path)
          .map((section) => (
            <AppBarMenuItem key={section.to} label={section.label} onClick={() => void navigate({ to: section.to })} />
          ))}
    </AppBar>
  );
}
