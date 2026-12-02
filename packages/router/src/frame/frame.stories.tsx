import { Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, fn, mocked, spyOn, waitFor } from "storybook/test";

import { BackButton } from "../back-button/back-button.js";
import { RouterLink } from "../router-link/router-link.js";
import { metroRouterDefaults } from "../transitions/transitions.js";
import { Frame } from "./frame.js";
import type { FrameProps } from "./frame.js";

const people = ["Ana Trujillo", "Bo Chen", "Chidi Okafor", "Dana Levi", "Eitan Shapiro", "Fatima Zahra"];

function canClick(element: HTMLElement): boolean {
  const bounds = element.getBoundingClientRect();
  const hit = element.ownerDocument.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
  return element.contains(hit);
}

function Header({ title }: { title: string }) {
  return (
    <header className="sb-metro-actions" style={{ minBlockSize: 68 }}>
      <BackButton />
      <h1 className="metro-type--header" style={{ margin: 0 }} tabIndex={-1} data-metro-page-heading="">
        {title}
      </h1>
    </header>
  );
}

function People({
  spacious = false,
  filterable = false,
  missingPage = false,
}: {
  spacious?: boolean;
  filterable?: boolean;
  missingPage?: boolean;
}) {
  const recent = useRouterState({
    select: (state) => {
      const search: unknown = state.location.search;
      return typeof search === "object" && search !== null && "recent" in search && search.recent === true;
    },
  });
  return (
    <main className="sb-metro-stack sb-metro-gutter">
      <Header title={recent ? "recent people" : "people"} />
      <ul
        className="sb-metro-stack"
        style={{
          padding: 0,
          listStyle: "none",
          marginBlock: spacious ? "75vh" : 0,
        }}
      >
        {people.slice(0, recent ? 3 : people.length).map((name, index) => (
          <li key={name}>
            <RouterLink to="/people/$id" params={{ id: String(index) }} continuum data-metro-focus={`person-${index}`}>
              <span className="metro-type--subtitle" data-metro-continuum="">
                {name}
              </span>
            </RouterLink>
          </li>
        ))}
        {filterable && (
          <li>
            <RouterLink to="/" search={{ recent: !recent }} data-metro-focus="recent-filter">
              {recent ? "Show all" : "Show recent"}
            </RouterLink>
          </li>
        )}
        {missingPage && (
          <li>
            <RouterLink to="/missing">Open a missing page</RouterLink>
          </li>
        )}
        {spacious && (
          <li>
            <RouterLink
              to="/people/$id"
              params={{ id: "3" }}
              hash="shared-photos"
              data-metro-focus="shared-photos-link"
            >
              See Dana Levi’s shared photos
            </RouterLink>
          </li>
        )}
      </ul>
    </main>
  );
}

function Person({ spacious }: { spacious: boolean }) {
  const params: unknown = useParams({ strict: false });
  const id = typeof params === "object" && params !== null && "id" in params ? params.id : undefined;
  const name = (typeof id === "string" ? people[Number(id)] : undefined) ?? "Unknown";
  return (
    <main className="sb-metro-stack sb-metro-gutter" style={{ justifyItems: "start" }}>
      <Header title={name} />
      <Text as="p">Profile, history and shared photos.</Text>
      <RouterLink to="/" data-metro-focus="people-link">
        People
      </RouterLink>
      {spacious && (
        <h2 id="shared-photos" style={{ marginBlock: "100vh" }}>
          Shared photos
        </h2>
      )}
    </main>
  );
}

interface DemoOptions {
  frameProps?: FrameProps;
  spacious?: boolean;
  filterable?: boolean;
  missingPage?: boolean;
  initialEntries?: string[];
  loadPeople?: () => Promise<void>;
}

function createDemoRouter({
  frameProps,
  spacious = false,
  filterable = false,
  missingPage = false,
  initialEntries = ["/"],
  loadPeople,
}: DemoOptions = {}) {
  const rootRoute = createRootRoute({
    component: () => <Frame {...frameProps} />,
    notFoundComponent: () => (
      <main className="sb-metro-stack sb-metro-gutter">
        <Header title="Page unavailable" />
      </main>
    ),
  });
  const peopleRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    validateSearch: (search: Record<string, unknown>) => (search["recent"] === true ? { recent: true } : {}),
    ...(loadPeople && { loader: loadPeople }),
    component: () => <People spacious={spacious} filterable={filterable} missingPage={missingPage} />,
  });
  const personRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/people/$id",
    component: () => <Person spacious={spacious} />,
  });
  return createRouter({
    routeTree: rootRoute.addChildren([peopleRoute, personRoute]),
    history: createMemoryHistory({ initialEntries }),
    ...metroRouterDefaults,
  });
}

function Demo(options: DemoOptions) {
  const [router] = useState(() => createDemoRouter(options));
  return <RouterProvider router={router} />;
}

const meta = {
  title: "Router/Frame",
  component: Demo,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "TanStack Router uses the browser's view transitions for Metro page motion. Desktop shows an entrance and phones use a turnstile. Continuum moves text from the chosen item to the next title. Back shows only when there is history. Each history entry keeps its own place and focus.",
      },
    },
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  play: async ({ canvas, userEvent, step }) => {
    await step("The first page keeps the browser's initial focus", async () => {
      const heading = await canvas.findByRole("heading", { name: "people" });
      await expect(heading).not.toHaveFocus();
      await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    });
    await step("Opening an item focuses the new page title", async () => {
      const link = canvas.getByRole("link", { name: "Dana Levi" });
      link.focus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(canvas.getByRole("heading", { name: "Dana Levi" })).toHaveFocus());
    });
    await step("Back returns focus to the item that was opened", async () => {
      const back = canvas.getByRole("button", { name: "Back" });
      await waitFor(() => expect(canClick(back)).toBe(true));
      await userEvent.click(back);
      await waitFor(() => expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus());
      await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    });
  },
};

export const Phone: Story = { ...Desktop, parameters: { platform: "phone" } };

export const MissingPage: Story = {
  args: { missingPage: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const beginTransition = spyOn(canvasElement.ownerDocument, "startViewTransition");
    try {
      await userEvent.click(await canvas.findByRole("link", { name: "Open a missing page" }));
      await waitFor(() => expect(canvas.getByRole("heading", { name: "Page unavailable" })).toHaveFocus());
      const transition = beginTransition.mock.results.at(-1);
      await expect(transition?.type === "return" && transition.value.types.has("metro-frame-updated")).toBe(true);
    } finally {
      beginTransition.mockRestore();
    }
  },
};

export const BackWhileLoading: Story = {
  args: { initialEntries: ["/", "/people/3"], loadPeople: fn<() => Promise<void>>() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const loadPeople = args.loadPeople;
    if (!loadPeople) throw new Error("Expected a loader for the destination");
    const back = await canvas.findByRole("button", { name: "Back" });
    const win = canvasElement.ownerDocument.defaultView;
    if (!win) throw new Error("Expected a window for the Storybook canvas");
    let finishLoading: (() => void) | undefined;
    const promise = new Promise<void>((resolve) => {
      finishLoading = resolve;
    });
    const loader = mocked(loadPeople).mockImplementation(() => promise);
    try {
      await userEvent.click(back);
      await waitFor(() => expect(loader).toHaveBeenCalled());
      // Let the pending location render and paint while the destination is still loading.
      await new Promise<void>((done) => {
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => done()));
      });
      await expect(canvas.getByRole("heading", { name: "Dana Levi" })).toBeVisible();
      await expect(back).toBeVisible();
    } finally {
      finishLoading?.();
      loader.mockReset();
    }

    const heading = await canvas.findByRole("heading", { name: "people" });
    await waitFor(() => expect(heading).toHaveFocus());
    await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
  },
};

function FrameReferenceFixture() {
  const [mounted, setMounted] = useState(true);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [router] = useState(() =>
    createDemoRouter({
      frameProps: {
        ref: (element) => {
          setFrame(element);
          return () => setFrame(null);
        },
      },
    }),
  );
  return (
    <>
      <button type="button" onClick={() => setMounted(false)}>
        Remove navigation frame
      </button>
      <output>{frame?.dataset["metroFrame"] === undefined ? "Frame disconnected" : "Frame connected"}</output>
      {mounted && <RouterProvider router={router} />}
    </>
  );
}

export const RefLifecycle: Story = {
  render: () => <FrameReferenceFixture />,
  play: async ({ canvas, userEvent }) => {
    await canvas.findByText("Frame connected");
    await userEvent.click(canvas.getByRole("button", { name: "Remove navigation frame" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Frame disconnected");
  },
};

export const ReducedMotion: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument;
    const win = doc.defaultView;
    if (!win) throw new Error("Expected a window for the Storybook canvas");
    const media = win.matchMedia.bind(win);
    const matchMedia = spyOn(win, "matchMedia").mockImplementation((query) =>
      media(query === "(prefers-reduced-motion: reduce)" ? "all" : query),
    );
    const beginTransition = spyOn(doc, "startViewTransition");
    try {
      const link = await canvas.findByRole("link", { name: "Dana Levi" });
      await expect(beginTransition).not.toHaveBeenCalled();
      link.focus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(canvas.getByRole("heading", { name: "Dana Levi" })).toHaveFocus());
      await userEvent.click(canvas.getByRole("button", { name: "Back" }));
      await waitFor(() => expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus());
      await expect(beginTransition).not.toHaveBeenCalled();
    } finally {
      beginTransition.mockRestore();
      matchMedia.mockRestore();
    }
  },
};

export const RepeatedHistory: Story = {
  play: async ({ canvas, userEvent }) => {
    const dana = await canvas.findByRole("link", { name: "Dana Levi" });
    dana.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("heading", { name: "Dana Levi" })).toHaveFocus());

    canvas.getByRole("link", { name: "People" }).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("heading", { name: "people" })).toHaveFocus());
    canvas.getByRole("link", { name: "Bo Chen" }).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("heading", { name: "Bo Chen" })).toHaveFocus());

    const backToList = canvas.getByRole("button", { name: "Back" });
    await waitFor(() => expect(canClick(backToList)).toBe(true));
    await userEvent.click(backToList);
    await waitFor(() => expect(canvas.getByRole("link", { name: "Bo Chen" })).toHaveFocus());
    const backToPerson = canvas.getByRole("button", { name: "Back" });
    await waitFor(() => expect(canClick(backToPerson)).toBe(true));
    await userEvent.click(backToPerson);
    await waitFor(() => expect(canvas.getByRole("link", { name: "People" })).toHaveFocus());
    const backToStart = canvas.getByRole("button", { name: "Back" });
    await waitFor(() => expect(canClick(backToStart)).toBe(true));
    await userEvent.click(backToStart);
    await waitFor(() => expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus());
    await expect(canvas.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  },
};

function ScrolledFrame() {
  const [router] = useState(() => createDemoRouter({ spacious: true }));
  return <RouterProvider router={router} />;
}

export const HashNavigation: Story = {
  render: () => <ScrolledFrame />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const win = canvasElement.ownerDocument.defaultView;
    if (!win) throw new Error("Expected a window for the Storybook canvas");
    const link = await canvas.findByRole("link", { name: "See Dana Levi’s shared photos" });
    link.scrollIntoView({ block: "center", behavior: "instant" });
    const previousScroll = win.scrollY;
    link.focus({ preventScroll: true });
    await userEvent.keyboard("{Enter}");

    const target = await canvas.findByRole("heading", { name: "Shared photos" });
    await waitFor(() => expect(target).toHaveFocus());
    expect(target.getBoundingClientRect().top).toBeCloseTo(0, 0);

    canvas.getByRole("button", { name: "Back" }).focus({ preventScroll: true });
    await expect(target).not.toHaveAttribute("tabindex");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("link", { name: "See Dana Levi’s shared photos" })).toHaveFocus());
    expect(win.scrollY).toBeCloseTo(previousScroll, 0);
  },
};

export const ScrolledHistory: Story = {
  render: () => <ScrolledFrame />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument;
    const win = doc.defaultView;
    if (!win) throw new Error("Expected a window for the Storybook canvas");
    const fatima = await canvas.findByRole("link", { name: "Fatima Zahra" });
    fatima.scrollIntoView({ block: "center", behavior: "instant" });
    fatima.focus({ preventScroll: true });
    const position = win.scrollY;
    await expect(position).toBeGreaterThan(0);
    const outgoingTop = fatima.closest(".metro-frame")?.getBoundingClientRect().top;
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(canvas.getByRole("heading", { name: "Fatima Zahra" })).toHaveFocus());
    await expect(win.scrollY).toBe(0);
    const transition = doc.activeViewTransition;
    if (!transition) throw new Error("Expected an outgoing Frame snapshot");
    await transition.ready;
    const snapshot = getComputedStyle(doc.documentElement, "::view-transition-group(metro-frame)");
    await expect(new DOMMatrix(snapshot.transform).m42).toBeCloseTo(outgoingTop ?? 0, 0);
    const back = canvas.getByRole("button", { name: "Back" });
    await waitFor(() => expect(canClick(back)).toBe(true));
    await userEvent.click(back);

    await waitFor(() => expect(canvas.getByRole("link", { name: "Fatima Zahra" })).toHaveFocus());
    await expect(win.scrollY).toBeCloseTo(position, 0);
  },
};

function FilterableFrame() {
  const [router] = useState(() => createDemoRouter({ spacious: true, filterable: true }));
  return <RouterProvider router={router} />;
}

export const FilterHistory: Story = {
  render: () => <FilterableFrame />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const win = canvasElement.ownerDocument.defaultView;
    if (!win) throw new Error("Expected a window for the Storybook canvas");
    const filter = await canvas.findByRole("link", { name: "Show recent" });
    filter.scrollIntoView({ block: "center", behavior: "instant" });
    filter.focus({ preventScroll: true });
    const position = win.scrollY;
    await expect(position).toBeGreaterThan(0);
    await userEvent.keyboard("{Enter}");

    await canvas.findByRole("heading", { name: "recent people" });
    await expect(canvas.queryByRole("link", { name: "Fatima Zahra" })).not.toBeInTheDocument();
    await expect(canvasElement.ownerDocument.activeViewTransition).toBeNull();
    win.scrollTo({ top: 0, behavior: "instant" });
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));

    await canvas.findByRole("heading", { name: "people" });
    await waitFor(() => expect(canvas.getByRole("link", { name: "Show recent" })).toHaveFocus());
    await expect(win.scrollY).toBeCloseTo(position, 0);
  },
};

export const Interrupted: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument;
    const link = await canvas.findByRole("link", { name: "Dana Levi" });
    await expect(doc.activeViewTransition).toBeNull();
    link.focus();
    link.click();

    await canvas.findByRole("heading", { name: "Dana Levi" });
    const tracks = (pseudo: string): Animation[] =>
      doc
        .getAnimations()
        .filter((track) => track.effect instanceof KeyframeEffect && track.effect.pseudoElement === pseudo);
    const entry = doc.activeViewTransition;
    if (!entry) throw new Error("Expected a Frame transition");
    await entry.ready;
    await expect(tracks("::view-transition-old(metro-frame)").length).toBeGreaterThan(0);
    await expect(tracks("::view-transition-group(metro-continuum)").length).toBeGreaterThan(0);
    await expect(tracks("::view-transition-group(root)")).toHaveLength(0);
    await expect(tracks("::view-transition-new(metro-frame)")).toHaveLength(0);

    const back = canvas.getByRole("button", { name: "Back" });
    const frame = back.closest(".metro-frame");
    const liveMotion = frame?.getAnimations() ?? [];
    await expect(liveMotion.length).toBeGreaterThan(0);
    for (const track of liveMotion) {
      track.currentTime = (track.effect?.getTiming().delay ?? 0) + 100;
    }
    const rotation = liveMotion.find(
      ({ effect }) =>
        effect instanceof KeyframeEffect && effect.getKeyframes().some((keyframe) => "transform" in keyframe),
    );
    if (!rotation) throw new Error("Expected the incoming Frame to rotate");
    rotation.pause();
    await expect(canClick(back)).toBe(true);
    await expect(doc.activeViewTransition).toBe(entry);
    await userEvent.click(back);

    await canvas.findByRole("heading", { name: "people" });
    await waitFor(() => expect(doc.activeViewTransition).not.toBe(entry));
    await waitFor(() => expect(doc.activeViewTransition).toBeNull());
    await expect(rotation.playState).toBe("idle");
    await expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus();
  },
};
