import { Radio, RadioGroup, SettingsPane, Switch, useCharms } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { setOptions, useReaderData } from "./store.js";
import type { ThemeChoice, ViewMode } from "./store.js";

export type SettingsName = "options" | "about" | "privacy";

export const settingsEntries: readonly (readonly [SettingsName, string])[] = [
  ["options", "Options"],
  ["about", "About"],
  ["privacy", "Privacy statement"],
];

/** Reader's mark: an open document on the accent, drawn for this demo. */
export function ReaderMark(): ReactElement {
  return (
    <svg className="reader-mark" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <path d="M6 7h8.5c.6 0 1 .4 1 1v15c-.4-.6-1-1-1.8-1H6V7Zm18 0h-8.5V22c.4-.6 1-1 1.8-1H24V7Z" />
    </svg>
  );
}

const isTheme = (value: string): value is ThemeChoice => value === "system" || value === "light" || value === "dark";

const isView = (value: string): value is ViewMode => value === "one" || value === "two" || value === "continuous";

/** The panes behind the Settings charm entries. Back returns to the Settings charm. */
export function SettingsPanes({
  pane,
  onPaneChange,
}: {
  pane: SettingsName | null;
  onPaneChange: (pane: SettingsName | null) => void;
}): ReactElement {
  const { data } = useReaderData();
  const charms = useCharms();
  const common = (name: SettingsName) => ({
    open: pane === name,
    onOpenChange: (open: boolean) => onPaneChange(open ? name : null),
    onBack: () => {
      onPaneChange(null);
      charms.invoke("settings");
    },
    icon: <ReaderMark />,
  });
  return (
    <>
      <SettingsPane title="Options" {...common("options")}>
        <div className="reader-settings">
          <RadioGroup
            label="Theme"
            value={data.options.theme}
            onValueChange={(value) => {
              if (isTheme(value)) setOptions({ theme: value });
            }}
          >
            <Radio value="system">Use system setting</Radio>
            <Radio value="light">Light</Radio>
            <Radio value="dark">Dark</Radio>
          </RadioGroup>
          <RadioGroup
            label="Open files in this view"
            value={data.options.defaultView}
            onValueChange={(value) => {
              if (isView(value)) setOptions({ defaultView: value });
            }}
          >
            <Radio value="one">One page</Radio>
            <Radio value="two">Two pages</Radio>
            <Radio value="continuous">Continuous</Radio>
          </RadioGroup>
          <Switch
            label="Show page shadows"
            checked={data.options.shadows}
            onCheckedChange={(shadows) => setOptions({ shadows })}
          />
          <p className="reader-settings-note">
            Narrow windows always show files in Continuous view, fitted to the width.
          </p>
        </div>
      </SettingsPane>
      <SettingsPane title="About" {...common("about")}>
        <div className="reader-settings">
          <p className="reader-settings-title">Reader</p>
          <p>Version 6.3</p>
          <p>
            Read documents, find words in them, and keep highlights, notes and bookmarks with each file. This is an
            original demo built with Metro for the web.
          </p>
          <p>Photographs and text in the sample documents were made for this demo.</p>
        </div>
      </SettingsPane>
      <SettingsPane title="Privacy statement" {...common("privacy")}>
        <div className="reader-settings">
          <p>
            Reader saves your options, recent sample files, reading positions, highlights, notes and bookmarks for
            sample files in this browser’s local storage.
          </p>
          <p>Files you open from your device and their annotations stay in this tab until you close it.</p>
          <p>To remove what Reader has saved, clear this site’s data in your browser settings.</p>
        </div>
      </SettingsPane>
    </>
  );
}
