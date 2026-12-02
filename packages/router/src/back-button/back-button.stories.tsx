import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Frame } from "../frame/frame.js";
import { RouterLink } from "../router-link/router-link.js";
import { metroRouterDefaults } from "../transitions/transitions.js";
import { BackButton } from "./back-button.js";

function Heading({ children }: { children: string }) {
  return (
    <h1 tabIndex={-1} data-metro-page-heading="" className="metro-type--title" style={{ margin: 0 }}>
      {children}
    </h1>
  );
}

function Library({ replaceWithMask }: { replaceWithMask: boolean }) {
  return (
    <main className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <BackButton />
      <Heading>Library</Heading>
      <RouterLink
        to="/album"
        {...(replaceWithMask && { replace: true, mask: { to: "/coastal-walks" } })}
        data-metro-focus="album"
      >
        Coastal walks
      </RouterLink>
    </main>
  );
}

function Album() {
  return (
    <main className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <BackButton label="Back to library" title="Return to the selected album in the library" />
      <Heading>Coastal walks</Heading>
      <RouterLink to="/" replace>
        Browse library
      </RouterLink>
    </main>
  );
}

interface DemoProps {
  initialPath?: "/" | "/album";
  onBackRequest?: () => void;
  replaceWithMask?: boolean;
}

function createDemoRouter({ initialPath = "/", onBackRequest, replaceWithMask = false }: DemoProps) {
  const root = createRootRoute({ component: Frame });
  const library = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <Library replaceWithMask={replaceWithMask} />,
  });
  const album = createRoute({ getParentRoute: () => root, path: "/album", component: Album });
  const history = createMemoryHistory({ initialEntries: [initialPath] });
  if (onBackRequest) {
    const back = history.back;
    history.back = () => {
      onBackRequest();
      // Native browser history also reports its new location after the current task.
      queueMicrotask(() => back());
    };
  }
  return createRouter({
    routeTree: root.addChildren([library, album]),
    history,
    ...metroRouterDefaults,
  });
}

function Demo(props: DemoProps) {
  const [router] = useState(() => createDemoRouter(props));
  return <RouterProvider router={router} />;
}

const meta = {
  title: "Router/BackButton",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LocalizedBack: Story = {
  globals: { locale: "ar" },
  play: async ({ canvas, userEvent }) => {
    const album = await canvas.findByRole("link", { name: "Coastal walks" });
    await expect(canvas.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    album.focus();
    await userEvent.keyboard("{Enter}");

    const back = await canvas.findByRole("button", { name: "Back to library" });
    await waitFor(() => expect(canvas.getByRole("heading", { name: "Coastal walks" })).toHaveFocus());
    await expect(back).toHaveAttribute("title", "Return to the selected album in the library");
    const glyph = back.querySelector("svg");
    if (!glyph) throw new Error("Missing Back glyph");
    await expect(glyph).toHaveAttribute("aria-hidden", "true");
    await expect(getComputedStyle(glyph).scale).toBe("-1 1");
    const bounds = back.getBoundingClientRect();
    await expect(bounds.width).toBeGreaterThanOrEqual(48);
    await expect(bounds.height).toBeGreaterThanOrEqual(48);

    await userEvent.tab({ shift: true });
    await expect(back).toHaveFocus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(canvas.getByRole("link", { name: "Coastal walks" })).toHaveFocus());
    await expect(canvas.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  },
};

export const RapidBack: Story = {
  args: { onBackRequest: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const openAlbum = async (): Promise<HTMLButtonElement> => {
      const album = await canvas.findByRole("link", { name: "Coastal walks" });
      album.focus();
      await userEvent.keyboard("{Enter}");
      const back = await canvas.findByRole("button", { name: "Back to library" });
      if (!(back instanceof HTMLButtonElement)) throw new TypeError("Missing Back button");
      return back;
    };
    const back = await openAlbum();
    back.click();
    back.click();
    await waitFor(() => expect(canvas.getByRole("link", { name: "Coastal walks" })).toHaveFocus());
    await expect(args.onBackRequest).toHaveBeenCalledTimes(1);

    const nextBack = await openAlbum();
    nextBack.click();
    await waitFor(() => expect(canvas.getByRole("link", { name: "Coastal walks" })).toHaveFocus());
    await expect(args.onBackRequest).toHaveBeenCalledTimes(2);
  },
};

export const DirectLink: Story = {
  args: { initialPath: "/album" },
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("heading", { name: "Coastal walks" });
    await expect(canvas.queryByRole("button", { name: /^Back/u })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("link", { name: "Browse library" }));
    await canvas.findByRole("heading", { name: "Library" });
    await expect(canvas.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  },
};

export const MaskedReplacement: Story = {
  args: { replaceWithMask: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "Coastal walks" }));
    await canvas.findByRole("heading", { name: "Coastal walks" });
    await expect(canvas.queryByRole("button", { name: /^Back/u })).not.toBeInTheDocument();
  },
};
