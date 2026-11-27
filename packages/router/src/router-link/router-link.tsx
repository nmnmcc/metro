import { Link } from "@nmnmcc/metro-controls";
import type { LinkProps } from "@nmnmcc/metro-controls";
import { reducedMotion } from "@nmnmcc/metro-motion";
import { createLink, useRouter } from "@tanstack/react-router";
import type { LinkComponent } from "@tanstack/react-router";
import { useMemo } from "react";
import type { MouseEvent, ReactElement } from "react";
import { armContinuum } from "../continuum/continuum.js";
import type { metroViewTransition } from "../transitions/transitions.js";

interface MetroAnchorProps extends LinkProps {
  /**
   * Continuum: the element marked `data-metro-continuum` inside the link (or the link itself) flies to the
   * next page's title.
   */
  continuum?: boolean;
}

interface LinkHostProps extends LinkProps {
  onNativeClick?: LinkProps["onClick"];
}

function isDownload(download: unknown): boolean {
  return download !== undefined && download !== null && download !== false;
}

function MetroAnchor({ onClick, onNativeClick, ...props }: LinkHostProps): ReactElement {
  // File links use the browser's download action.
  return <Link {...props} onClick={isDownload(props.download) ? onNativeClick : onClick} />;
}

const TanStackLink = createLink(MetroAnchor);
type MetroLinkComponent = (props: MetroAnchorProps) => ReactElement;

function createContinuumTransition(transition: true | typeof metroViewTransition) {
  let source: HTMLElement | undefined;
  const options: typeof metroViewTransition = {
    types(change) {
      const types = transition === true ? [] : transition.types;
      const resolved = typeof types === "function" ? types(change) : types;
      const element = source;
      source = undefined;
      // Arm only when a route change will take an outgoing snapshot.
      if (resolved !== false && change.pathChanged && element?.isConnected && !reducedMotion()) {
        armContinuum(element);
      }
      return resolved;
    },
  };
  return {
    options,
    prepare(event: MouseEvent<HTMLAnchorElement>) {
      const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      const anchor = event.currentTarget;
      if (event.defaultPrevented || !plain || (anchor.target && anchor.target !== "_self")) return;
      source = anchor.querySelector<HTMLElement>("[data-metro-continuum]") ?? anchor;
    },
  };
}

/** A typed Metro link. Add `continuum` to fly the picked item's title into the next page. */
export const RouterLink: LinkComponent<MetroLinkComponent> = (props) => {
  const { continuum, onClick, viewTransition, ...link } = props;
  const router = useRouter();
  const transition = viewTransition ?? router.options.defaultViewTransition;
  const scoped = useMemo(
    () => (continuum && transition ? createContinuumTransition(transition) : undefined),
    [continuum, transition],
  );
  const scopedTransition = scoped?.options ?? viewTransition;
  // Both links have the same route options; the public generic validates them before render.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const anchor = link as Parameters<typeof TanStackLink>[0];

  return (
    <TanStackLink
      {...anchor}
      {...(scopedTransition === undefined ? {} : { viewTransition: scopedTransition })}
      {...(isDownload(link.download) ? { preload: false } : {})}
      onNativeClick={onClick}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        scoped?.prepare(event);
      }}
    />
  );
};
