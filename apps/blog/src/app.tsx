import { MetroProvider } from "@nmnmcc/metro-core";
import { CharmsBar, ShellProvider } from "@nmnmcc/metro-shell";
import type { ReactElement } from "react";

import { ReadingList } from "./reading-list.js";
import { useReadingState } from "./store.js";

/** The app's purple, used for the title bar of its panes, its tiles and its selection. */
const brandColor = "#7a3b98";

/** Reading List: the app's purple in the theme chosen in Options (the system's by default), Charms and the items. */
export function App(): ReactElement {
  const { theme } = useReadingState().settings;
  return (
    <MetroProvider accent={brandColor} theme={theme} platform="auto" className="rl-root">
      <ShellProvider appName="Reading List">
        <ReadingList />
        <CharmsBar />
      </ShellProvider>
    </MetroProvider>
  );
}
