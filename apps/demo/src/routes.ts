export type Route = "/" | "/albums" | "/places" | "/controls" | `/photo/${string}`;
export type SectionRoute = "/albums" | "/places";

export function readRoute(location: Location): Route {
  const path = location.hash.slice(1);
  if (path === "/albums" || path === "/places" || path === "/controls") return path;
  if (/^\/photo\/[\w-]+$/.test(path) && path.startsWith("/photo/")) return `/photo/${path.slice(7)}`;
  return "/";
}

export function href(route: Route): string {
  return `#${route}`;
}
