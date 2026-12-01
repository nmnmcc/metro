import { MetroContext } from "@nmnmcc/metro-core";
import { use, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";

/** Elements that assistive technology lists as landmarks. Unnamed sections and forms are not landmarks. */
const landmark = [
  "main",
  "nav",
  "aside",
  "search",
  "section[aria-label]",
  "section[aria-labelledby]",
  "form[aria-label]",
  "form[aria-labelledby]",
  "[role='main']",
  "[role='navigation']",
  "[role='complementary']",
  "[role='search']",
  "[role='region']",
  "[role='form']",
  "[role='banner']",
  "[role='contentinfo']",
].join(", ");

/**
 * Where a popup goes: the nearest landmark around its place in the page when that landmark lies inside the frame
 * that holds the portal host, so the popup keeps the owner's palette, focus trap and landmark. Otherwise the portal
 * host itself.
 */
function containerFor(place: Element, host: HTMLElement): HTMLElement {
  const frame = host.parentElement;
  const region = place.closest<HTMLElement>(landmark);
  return region && frame?.contains(region) ? region : host;
}

/**
 * Renders a popup, such as a menu, into the landmark around the place it is rendered from. Popups that are not
 * dialogs sit in the top layer, but their content must still belong to a landmark. Without one, it uses the nearest
 * Metro portal host. An empty `<template>` marks the place; it is valid in any parent, lists and tables included.
 */
export function PopupPortal({ children }: { children: ReactNode }): ReactElement {
  const environment = use(MetroContext);
  const host = environment ? environment.portal : typeof document === "undefined" ? null : document.body;
  const [place, setPlace] = useState<HTMLTemplateElement | null>(null);
  return (
    <>
      <template ref={setPlace} />
      {place && host && createPortal(children, containerFor(place, host))}
    </>
  );
}
