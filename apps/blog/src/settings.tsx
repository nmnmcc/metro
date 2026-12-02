import { Button, Radio, RadioGroup, Switch } from "@nmnmcc/metro-controls";
import { Flyout, SettingsPane } from "@nmnmcc/metro-overlays";
import { useRef } from "react";
import type { ReactElement } from "react";

import { changeSettings, emptyRecentlyDeleted, keepDeletedDays } from "./store.js";
import type { Settings, ThemeSetting } from "./store.js";

const themeChoices: readonly { value: ThemeSetting; label: string }[] = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export type SettingsPage = "options" | "about" | "privacy";

export const settingsPages: readonly { id: SettingsPage; label: string }[] = [
  { id: "options", label: "Options" },
  { id: "about", label: "About" },
  { id: "privacy", label: "Privacy" },
];

function Options({ settings, deletedCount }: { settings: Settings; deletedCount: number }): ReactElement {
  const deletedHeading = useRef<HTMLHeadingElement>(null);
  return (
    <div className="rl-settings">
      <Switch
        label="Sync your reading list"
        onLabel="On"
        offLabel="Off"
        checked={settings.sync}
        onCheckedChange={(sync) => changeSettings({ sync })}
      />
      <p className="rl-settings-note">This demo saves your sync preference on this device.</p>
      <Switch
        label="Show thumbnails"
        onLabel="On"
        offLabel="Off"
        checked={settings.showThumbnails}
        onCheckedChange={(showThumbnails) => changeSettings({ showThumbnails })}
      />
      <RadioGroup
        label="Theme"
        value={settings.theme}
        onValueChange={(value) => {
          const theme = themeChoices.find((choice) => choice.value === value)?.value;
          if (theme) changeSettings({ theme });
        }}
      >
        {themeChoices.map(({ value, label }) => (
          <Radio key={value} value={value}>
            {label}
          </Radio>
        ))}
      </RadioGroup>
      <h3 ref={deletedHeading} className="rl-settings-heading" tabIndex={-1}>
        Recently deleted
      </h3>
      <p className="rl-settings-note">
        Deleted items stay in Recently deleted for {keepDeletedDays} days, and then they’re removed for good.
      </p>
      <Flyout
        aria-label="Empty Recently deleted"
        trigger={<Button disabled={deletedCount === 0}>Empty Recently deleted</Button>}
      >
        {(close) => (
          <div className="rl-flyout-body">
            <p>All items in Recently deleted will be permanently deleted.</p>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="accent"
              onClick={() => {
                close();
                emptyRecentlyDeleted();
                deletedHeading.current?.focus({ preventScroll: true });
              }}
            >
              Delete all
            </Button>
          </div>
        )}
      </Flyout>
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="rl-settings">
      <p className="rl-settings-app">Reading List</p>
      <p className="rl-settings-note">Version 1.0</p>
      <p>
        Reading List keeps the articles, videos and pages you want to come back to. Share something from any app to save
        it here, sort it into categories, and read it side by side with the list when you have time.
      </p>
      <p className="rl-settings-note">
        This is a demo built with Metro for the web. Every article and source is made up.
      </p>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="rl-settings">
      <p>
        Reading List stores what you save in this browser on this device: the title, address, summary and picture of
        each page, your categories, and the items you’ve deleted.
      </p>
      <p>
        Nothing you save is sent anywhere. Sync is a setting of the demo only, and the sample articles are written for
        it.
      </p>
      <p>To remove everything, clear the site data for this page in your browser.</p>
    </div>
  );
}

/** The Settings pages listed in the Settings charm: Options, About and Privacy. */
export function SettingsPanes({
  page,
  onPageChange,
  onBack,
  settings,
  deletedCount,
}: {
  page: SettingsPage | null;
  onPageChange: (page: SettingsPage | null) => void;
  onBack: () => void;
  settings: Settings;
  deletedCount: number;
}): ReactElement {
  return (
    <>
      {settingsPages.map(({ id, label }) => (
        <SettingsPane
          key={id}
          title={label}
          open={page === id}
          onOpenChange={(open) => onPageChange(open ? id : null)}
          onBack={onBack}
          backLabel="Back to Settings"
        >
          {id === "options" ? (
            <Options settings={settings} deletedCount={deletedCount} />
          ) : id === "about" ? (
            <About />
          ) : (
            <Privacy />
          )}
        </SettingsPane>
      ))}
    </>
  );
}
