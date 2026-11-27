import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useBlocker,
  useSearch,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Frame } from "../frame/frame.js";
import { metroRouterDefaults } from "../transitions/transitions.js";
import { RouterLink } from "./router-link.js";

const onDownload = fn();
const onBlockedNavigation = fn();
const albumExport = new URL("./album-export.csv?no-inline", import.meta.url).pathname;

interface DemoProps {
  blockAlbums?: boolean;
}

function Links({ blockAlbums = false }: DemoProps) {
  useBlocker({
    disabled: !blockAlbums,
    enableBeforeUnload: false,
    shouldBlockFn: ({ next }) => {
      if (next.pathname !== "/albums") return false;
      onBlockedNavigation();
      return true;
    },
  });
  const filtered = useSearch({
    strict: false,
    select: (search: Record<string, unknown>) => search["filtered"] === true,
  });
  return (
    <main className="sb-metro-stack">
      <h1 tabIndex={-1} data-metro-page-heading="" style={{ margin: 0 }}>
        Photos
      </h1>
      <ul className="sb-metro-stack" style={{ margin: 0, padding: 0, listStyle: "none" }}>
        <li>
          <RouterLink to="/albums" continuum data-metro-focus="albums">
            <span data-metro-continuum="">Albums</span>
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/" search={{ filtered: !filtered }} continuum>
            {filtered ? "Show every photo" : "Show favorite photos"}
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/albums" continuum onClick={(event) => event.preventDefault()}>
            Keep browsing
          </RouterLink>
        </li>
        <li>
          <RouterLink to={albumExport} download="albums.csv" continuum onClick={onDownload}>
            Download album list
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/albums" continuum target="_blank" externalLabel="(opens in a new tab)">
            Albums
          </RouterLink>
        </li>
      </ul>
    </main>
  );
}

function Albums() {
  return (
    <h1 tabIndex={-1} data-metro-page-heading="" style={{ margin: 0 }}>
      Albums
    </h1>
  );
}

function createDemoRouter({ blockAlbums = false }: DemoProps) {
  const rootRoute = createRootRoute({ component: Frame });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <Links blockAlbums={blockAlbums} />,
    validateSearch: (search: Record<string, unknown>) => ({ filtered: search["filtered"] === true }),
  });
  const albumsRoute = createRoute({ getParentRoute: () => rootRoute, path: "/albums", component: Albums });
  return createRouter({
    routeTree: rootRoute.addChildren([indexRoute, albumsRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    ...metroRouterDefaults,
  });
}

function Demo({ blockAlbums }: DemoProps) {
  const [router] = useState(() => createDemoRouter({ blockAlbums: blockAlbums ?? false }));
  return <RouterProvider router={router} />;
}

const meta = { title: "Router/RouterLink", component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const KeyboardNavigation: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = await canvas.findByRole("link", { name: /^Albums$/u });
    await expect(link).toHaveAttribute("href", "/albums");
    link.focus();
    await userEvent.keyboard("{Enter}");
    const heading = await canvas.findByRole("heading", { name: "Albums" });
    await waitFor(() => expect(heading).toHaveFocus());
  },
};

export const SamePageAndCanceled: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const heading = await canvas.findByRole("heading", { name: "Photos" });
    const root = canvasElement.ownerDocument.documentElement;
    await userEvent.click(canvas.getByRole("link", { name: "Keep browsing" }));
    await expect(root).not.toHaveAttribute("data-metro-continuum");
    await userEvent.click(canvas.getByRole("link", { name: "Show favorite photos" }));
    await canvas.findByRole("link", { name: "Show every photo" });
    await expect(heading).toBeInTheDocument();
    await expect(root).not.toHaveAttribute("data-metro-continuum");
  },
};

export const BlockedNavigation: Story = {
  args: { blockAlbums: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const link = await canvas.findByRole("link", { name: /^Albums$/u });
    await userEvent.click(link);
    await waitFor(() => expect(onBlockedNavigation).toHaveBeenCalled());
    await expect(canvasElement.ownerDocument.documentElement).not.toHaveAttribute("data-metro-continuum");
    await expect(canvas.getByRole("heading", { name: "Photos" })).toBeInTheDocument();
  },
};

export const NativeDestinations: Story = {
  play: async ({ canvas, canvasElement }) => {
    const download = await canvas.findByRole("link", { name: "Download album list" });
    const external = canvas.getByRole("link", { name: "Albums (opens in a new tab)" });
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(external).toHaveAttribute("rel", "noopener");
    await expect(download).toHaveAttribute("download", "albums.csv");

    const doc = canvasElement.ownerDocument;
    const nativeClicks = fn();
    const captureResult = (event: MouseEvent) => {
      nativeClicks(event.defaultPrevented);
      event.preventDefault();
    };
    doc.addEventListener("click", captureResult, { once: true });
    download.click();
    await expect(onDownload).toHaveBeenCalledOnce();
    await expect(nativeClicks).toHaveBeenCalledWith(false);

    nativeClicks.mockClear();
    doc.addEventListener("click", captureResult, { once: true });
    external.click();
    await expect(nativeClicks).toHaveBeenCalledWith(false);

    nativeClicks.mockClear();
    doc.addEventListener("click", captureResult, { once: true });
    canvas
      .getByRole("link", { name: /^Albums$/u })
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    await expect(nativeClicks).toHaveBeenCalledWith(false);
    await expect(doc.documentElement).not.toHaveAttribute("data-metro-continuum");
    await expect(canvas.getByRole("heading", { name: "Photos" })).toBeInTheDocument();
  },
};
