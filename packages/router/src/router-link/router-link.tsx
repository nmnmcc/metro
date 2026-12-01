import { Link } from "@nmnmcc/metro-controls";
import type { LinkProps } from "@nmnmcc/metro-controls";
import { mergeRefs } from "@nmnmcc/metro-core";
import { reducedMotion, useTilt } from "@nmnmcc/metro-motion";
import { createLink, useRouter } from "@tanstack/react-router";
import type { LinkComponent } from "@tanstack/react-router";
import { useMemo } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

import { armContinuum } from "../continuum/continuum.js";
import type { metroViewTransition } from "../transitions/transitions.js";

/** Metro options every router link takes, on top of the anchor's own props and the route options. */
export interface RouterLinkOptions {
  /**
   * Continuum: the element marked `data-metro-continuum` inside the link (or the link itself) flies to the
   * next page's title.
   */
  continuum?: boolean | undefined;
  /** Tilts the whole link toward the press, as a tile or a large item does. */
  tilt?: boolean | undefined;
}

/** Props of an anchor component that `createRouterLink` can wrap: it must render an `<a>` from them. */
export type RouterAnchorProps = ComponentPropsWithRef<"a">;

interface MetroAnchorProps extends LinkProps, RouterLinkOptions {}

interface HostProps extends RouterAnchorProps {
  onNativeClick?: RouterAnchorProps["onClick"];
  tilt?: boolean | undefined;
}

function isDownload(download: unknown): boolean {
  return download !== undefined && download !== null && download !== false;
}

function Host({
  component: Component,
  onClick,
  onNativeClick,
  tilt = false,
  ref,
  ...props
}: HostProps & { component: (props: RouterAnchorProps) => ReactNode }): ReactElement {
  const tiltRef = useTilt<HTMLAnchorElement>({ disabled: !tilt });
  const merged = useMemo(() => mergeRefs(ref, tiltRef), [ref, tiltRef]);
  // File links use the browser's download action.
  return <Component {...props} ref={merged} onClick={isDownload(props.download) ? onNativeClick : onClick} />;
}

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

/**
 * Wraps an anchor component in a typed router link with Metro behavior: `continuum`, `tilt`, and the browser's own
 * download action for file links. Route options such as `to`, `params` and `search` stay checked against the app's
 * routes, which a wrapper typed `ComponentProps<typeof RouterLink>` loses. Create the link once at module level.
 *
 * ```tsx
 * function TileAnchor({ label, ...props }: RouterAnchorProps & { label: string }) {
 *   return <a {...props} className="tile" aria-label={label} />;
 * }
 * const TileLink = createRouterLink(TileAnchor);
 * <TileLink to="/place/$id" params={{ id }} label="Lisbon" tilt />;
 * ```
 */
export function createRouterLink<TProps extends RouterAnchorProps>(
  Anchor: (props: TProps) => ReactNode,
): LinkComponent<(props: TProps & RouterLinkOptions) => ReactElement> {
  // The caller's own props pass through unchanged; only the anchor props are read here.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const Component = Anchor as unknown as (props: RouterAnchorProps) => ReactNode;
  const TanStackLink = createLink((props: HostProps) => <Host {...props} component={Component} />);

  type LinkFor = RouterLinkOptions & Parameters<typeof TanStackLink>[0];
  const RouterLinkFor = ({ continuum, onClick, viewTransition, ...link }: LinkFor): ReactElement => {
    const router = useRouter();
    const transition = viewTransition ?? router.options.defaultViewTransition;
    const scoped = useMemo(
      () => (continuum && transition ? createContinuumTransition(transition) : undefined),
      [continuum, transition],
    );
    const scopedTransition = scoped?.options ?? viewTransition;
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
  // The public generic carries the route typing; the runtime props are the same.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return RouterLinkFor as unknown as LinkComponent<(props: TProps & RouterLinkOptions) => ReactElement>;
}

/**
 * A typed Metro link. Add `continuum` to fly the picked item's title into the next page, and `tilt` to tilt the
 * link toward the press. Use `createRouterLink` to give another anchor component the same typing.
 */
export const RouterLink: LinkComponent<(props: MetroAnchorProps) => ReactElement> = createRouterLink(Link);
