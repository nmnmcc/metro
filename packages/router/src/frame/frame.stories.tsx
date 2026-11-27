import { Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useParams,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { BackButton } from "../back-button/back-button.js";
import { RouterLink } from "../router-link/router-link.js";
import { metroRouterDefaults } from "../transitions/transitions.js";
import { Frame } from "./frame.js";

const people = ["Ana Trujillo", "Bo Chen", "Chidi Okafor", "Dana Levi", "Eitan Shapiro", "Fatima Zahra"];

function Header({ title }: { title: string }) {
  return (
    <header style={{ display: "flex", alignItems: "center", gap: 10, minBlockSize: 68 }}>
      <BackButton />
      <h1 className="metro-type--header" style={{ margin: 0 }} tabIndex={-1} data-metro-page-heading="">
        {title}
      </h1>
    </header>
  );
}

function People() {
  return (
    <>
      <Header title="people" />
      <ul style={{ display: "grid", gap: 20, padding: 0, listStyle: "none" }}>
        {people.map((name, index) => (
          <li key={name}>
            <RouterLink to="/people/$id" params={{ id: String(index) }} continuum data-metro-focus={`person-${index}`}>
              <span className="metro-type--subtitle" data-metro-continuum="">
                {name}
              </span>
            </RouterLink>
          </li>
        ))}
      </ul>
    </>
  );
}

function Person() {
  const { id } = useParams({ strict: false });
  const name = people[Number(id)] ?? "Unknown";
  return (
    <>
      <Header title={name} />
      <Text as="p">Profile, history and shared photos.</Text>
    </>
  );
}

function createDemoRouter() {
  const rootRoute = createRootRoute({ component: () => <Frame /> });
  const peopleRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: People });
  const personRoute = createRoute({ getParentRoute: () => rootRoute, path: "/people/$id", component: Person });
  return createRouter({
    routeTree: rootRoute.addChildren([peopleRoute, personRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    ...metroRouterDefaults,
  });
}

function Demo() {
  const [router] = useState(createDemoRouter);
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
          "TanStack Router with Metro navigation: native view-transition page motion (desktop entrance, phone turnstile), continuum from the picked item to the next title, Back only when history exists, and focus plus position restored per history entry.",
      },
    },
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  play: async ({ canvas, userEvent, step }) => {
    await step("No Back button on the first page", async () => {
      await canvas.findByRole("heading", { name: "people" });
      await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    });
    await step("Opening an item focuses the new page title", async () => {
      const link = canvas.getByRole("link", { name: "Dana Levi" });
      link.focus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(canvas.getByRole("heading", { name: "Dana Levi" })).toHaveFocus());
    });
    await step("Back returns focus to the item that was opened", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Back" }));
      await waitFor(() => expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus());
      await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    });
  },
};

export const Phone: Story = { ...Desktop, parameters: { platform: "phone" } };

export const Interrupted: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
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
    await waitFor(() => expect(tracks("::view-transition-new(metro-frame)").length).toBeGreaterThan(0));
    await expect(tracks("::view-transition-group(metro-continuum)").length).toBeGreaterThan(0);
    const entry = doc.activeViewTransition;
    canvas.getByRole("button", { name: "Back" }).click();

    await canvas.findByRole("heading", { name: "people" });
    await waitFor(() => expect(doc.activeViewTransition).not.toBe(entry));
    await waitFor(() => expect(doc.activeViewTransition).toBeNull());
    await expect(tracks("::view-transition-new(metro-frame)")).toHaveLength(0);
    await expect(canvas.getByRole("link", { name: "Dana Levi" })).toHaveFocus();
  },
};
