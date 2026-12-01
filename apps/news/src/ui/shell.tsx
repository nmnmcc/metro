import { CharmsBar, Frame, useMetroPlatform } from "@nmnmcc/metro";
import { useEffect } from "react";
import type { ReactElement } from "react";

import { refreshEdition } from "../state.js";
import { Bars, LoadingBar, NewsPage, SettingsPanes, useAppCharms } from "./chrome.js";

/** Everything around the current page: the loading dots, the bars, the charms and the settings panes. */
export function Shell(): ReactElement {
  const phone = useMetroPlatform() === "phone";
  useAppCharms();
  useEffect(() => {
    refreshEdition(900);
  }, []);
  return (
    <>
      <Bars>
        <LoadingBar />
        <Frame className="news-frame" />
      </Bars>
      {!phone && <CharmsBar />}
      <SettingsPanes />
    </>
  );
}

export function NotFound(): ReactElement {
  return (
    <NewsPage title="Page not found">
      <p className="news-empty">That page isn’t in this edition.</p>
    </NewsPage>
  );
}
