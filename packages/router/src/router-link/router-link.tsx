import { Link } from "@nmnmcc/metro-controls";
import type { LinkProps } from "@nmnmcc/metro-controls";
import { createLink } from "@tanstack/react-router";
import type { LinkComponent } from "@tanstack/react-router";
import type { MouseEvent, ReactElement } from "react";
import { armContinuum } from "../continuum/continuum.js";

interface MetroAnchorProps extends LinkProps {
  /**
   * Continuum: the element marked `data-metro-continuum` inside the link (or the link itself) flies to the
   * next page's title.
   */
  continuum?: boolean;
}

function MetroAnchor({ continuum: _, ...props }: MetroAnchorProps): ReactElement {
  return <Link {...props} />;
}

const TanStackLink = createLink(MetroAnchor);

/** A typed Metro link. Add `continuum` to fly the picked item's title into the next page. */
export const RouterLink: LinkComponent<typeof MetroAnchor> = (props) => {
  const { continuum, onClick } = props;
  return (
    <TanStackLink
      {...(props as Parameters<typeof TanStackLink>[0])}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
        const link = event.currentTarget;
        if (!continuum || event.defaultPrevented || !plain || (link.target && link.target !== "_self")) return;
        armContinuum(link.querySelector<HTMLElement>("[data-metro-continuum]") ?? link);
      }}
    />
  );
};
