import { createElement } from "react";
import type { ReactNode } from "react";
import { addons, types, useGlobals, useParameter, useStorybookState } from "storybook/manager-api";
import { styled } from "storybook/theming";

// Size the iframe itself so the Canvas can zoom it and clip top-layer surfaces at the frame edges.
const Preview = styled.div<{ $phone: boolean }>(({ $phone }) => ({
  display: "contents",
  ...($phone && {
    "& iframe": {
      inlineSize: "min(100%, 25rem)",
      blockSize: "min(100%, 44rem)",
      margin: "0 auto",
      outline: "1px solid rgb(127 127 127 / 30%)",
    },
  }),
}));

function MetroViewport({ children }: { children: ReactNode }) {
  const [globals] = useGlobals();
  const platform: unknown = useParameter("platform") ?? globals["platform"];
  const { viewMode } = useStorybookState();
  return createElement(Preview, { $phone: viewMode === "story" && platform === "phone" }, children);
}

addons.register("metro/viewport", () => {
  addons.add("metro/viewport", { type: types.PREVIEW, id: "metro/viewport", render: MetroViewport });
});
