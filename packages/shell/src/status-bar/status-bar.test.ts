import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StatusBar } from "./status-bar.js";

describe("StatusBar", () => {
  it("can render on the server without the document language", () => {
    expect(renderToString(createElement(StatusBar))).toBe("");
  });
});
