import { useEffect, useSyncExternalStore } from "react";
import type { MouseEvent } from "react";
import { posts } from "./posts.js";
import type { Post } from "./posts.js";

/** Use the article folder URL so static hosting works even below a site prefix. */
export function postUrl(pathPrefix: string, post: Post): string {
  return `${pathPrefix}posts/${post.slug}/`;
}

/** Before opening a page, save the control that should get focus on Back. */
export function saveReadingFocus(id: string): void {
  const state: unknown = window.history.state;
  const existing = state && typeof state === "object" ? state : {};
  window.history.replaceState({ ...existing, articleLink: id }, "");
}

/** Save the opener for normal link clicks. Let the browser handle other targets. */
export function rememberReadingLink(event: MouseEvent<HTMLAnchorElement>): void {
  if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  saveReadingFocus(event.currentTarget.id);
}

function restoreReadingLink(): void {
  const state: unknown = window.history.state;
  if (!state || typeof state !== "object" || !("articleLink" in state) || typeof state.articleLink !== "string") return;
  const target = document.getElementById(state.articleLink);
  if (!target) return;
  target.focus({ preventScroll: true });
  const bounds = target.getBoundingClientRect();
  if (bounds.top < 0 || bounds.bottom > window.innerHeight) target.scrollIntoView({ block: "nearest" });
}

/** Find the link saved with this history entry, even after the layout changes. */
export function useRestoreReadingLink(): void {
  useEffect(() => {
    let frame = 0;
    const restore = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(restoreReadingLink);
    };
    const [navigation] = window.performance.getEntriesByType("navigation");
    if (navigation && "type" in navigation && navigation.type === "back_forward") restore();
    const onPageShow = (event: PageTransitionEvent): void => {
      if (event.persisted) restore();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);
}

function getNavigation(): Navigation | undefined {
  // Older browsers may expose History without the Navigation API.
  const browser: { navigation?: Navigation } = window;
  return browser.navigation;
}

function hasReadingHistory(pathPrefix: string): boolean {
  const navigation = getNavigation();
  const previous = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
  if (!previous && !(navigation?.canGoBack ?? window.history.length > 1)) return false;
  const source = previous ?? document.referrer;
  if (!source) return false;
  const url = new URL(source);
  const home = new URL(pathPrefix, window.location.href);
  return (
    url.origin === home.origin &&
    (url.pathname === home.pathname ||
      posts.some((post) => url.pathname === new URL(postUrl(pathPrefix, post), window.location.href).pathname))
  );
}

function subscribeToHistory(onChange: () => void): () => void {
  const navigation = getNavigation();
  window.addEventListener("popstate", onChange);
  navigation?.addEventListener("currententrychange", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    navigation?.removeEventListener("currententrychange", onChange);
  };
}

/** Check whether Back can open an earlier page in this journal. */
export function useReadingHistory(pathPrefix: string): boolean {
  return useSyncExternalStore(
    subscribeToHistory,
    () => hasReadingHistory(pathPrefix),
    () => false,
  );
}
