import { MetroProvider, ShellProvider } from "@nmnmcc/metro";
import { RouterProvider } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { router } from "./routes.js";
import { usePreferences } from "./state.js";
import { appName } from "./ui/chrome.js";

import "./styles/news.css";
import "./styles/reader.css";

/** News: the day’s edition by section, the topics and sources you follow, and a reader for each article. */
export function App(): ReactElement {
  const { theme } = usePreferences();
  return (
    <MetroProvider className="news" accent="crimson" theme={theme} platform="auto">
      <ShellProvider appName={appName}>
        <RouterProvider router={router} />
      </ShellProvider>
    </MetroProvider>
  );
}
