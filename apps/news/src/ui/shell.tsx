import { CharmsBar, Frame, useMetroPlatform } from "@nmnmcc/metro";
import { useEffect } from "react";
import type { ReactElement } from "react";

import { refreshEdition } from "../state.js";
import { Bars, LoadingBar, MissingPage, SettingsPanes, useAppCharms } from "./chrome.js";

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
  return <MissingPage title="Page not found">That page isn’t in this edition.</MissingPage>;
}
