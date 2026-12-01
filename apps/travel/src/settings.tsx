import { Icon, Radio, RadioGroup, Select, SettingsPane } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { displayCurrencies } from "./data/currencies.js";
import { setPreferences, usePreferences } from "./preferences.js";

export type SettingsEntryId = "options" | "about" | "privacy";

const entryIds: readonly SettingsEntryId[] = ["options", "about", "privacy"];
const titles: Readonly<Record<SettingsEntryId, string>> = {
  options: "Options",
  about: "About",
  privacy: "Privacy statement",
};

function Options(): ReactElement {
  const preferences = usePreferences();
  return (
    <div className="travel-settings">
      <RadioGroup
        label="Theme"
        name="theme"
        value={preferences.theme}
        onValueChange={(value) => setPreferences({ theme: value === "light" || value === "dark" ? value : "system" })}
      >
        <Radio value="system">Use system setting</Radio>
        <Radio value="light">Light</Radio>
        <Radio value="dark">Dark</Radio>
      </RadioGroup>
      <RadioGroup
        label="Temperature"
        name="temperature"
        value={preferences.temperature}
        onValueChange={(value) => setPreferences({ temperature: value === "celsius" ? "celsius" : "fahrenheit" })}
      >
        <Radio value="fahrenheit">Fahrenheit (°F)</Radio>
        <Radio value="celsius">Celsius (°C)</Radio>
      </RadioGroup>
      <RadioGroup
        label="Distance and rainfall"
        name="distance"
        value={preferences.distance}
        onValueChange={(value) => setPreferences({ distance: value === "kilometers" ? "kilometers" : "miles" })}
      >
        <Radio value="miles">Miles and inches</Radio>
        <Radio value="kilometers">Kilometers and millimeters</Radio>
      </RadioGroup>
      <Select
        label="Show prices in"
        value={preferences.currency}
        onValueChange={(value) => setPreferences({ currency: value ?? "USD" })}
        options={displayCurrencies.map((currency) => ({
          value: currency.code,
          label: `${currency.name} (${currency.code})`,
        }))}
      />
      <p className="travel-settings-note">Flight and hotel prices are estimates converted at recent exchange rates.</p>
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="travel-settings">
      <p className="travel-settings-app">Travel</p>
      <p>Version 3.0.2</p>
      <p>
        A design study that recreates a travel guide for touch-first tablets and desktops with sample destinations,
        photos and prices. Fares, rates and listings are invented for the demo.
      </p>
      <p>Photography is used under the licenses listed in the project&apos;s credits.</p>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="travel-settings">
      <p>
        Travel keeps your favorites, preferred units and currency on this device only. Searches for flights and hotels
        run inside the app and are never sent anywhere.
      </p>
      <p>
        Links in Best of the web open other sites, which have their own privacy practices. Clear this site&apos;s data
        in your browser to remove everything Travel has saved.
      </p>
    </div>
  );
}

export function SettingsPanes({
  entry,
  onEntryChange,
}: {
  entry: SettingsEntryId | null;
  onEntryChange: (entry: SettingsEntryId | null) => void;
}): ReactElement {
  return (
    <>
      {entryIds.map((id) => (
        <SettingsPane
          key={id}
          title={titles[id]}
          icon={<Icon name="globe" />}
          open={entry === id}
          onOpenChange={(open) => onEntryChange(open ? id : null)}
        >
          {id === "options" ? <Options /> : id === "about" ? <About /> : <Privacy />}
        </SettingsPane>
      ))}
    </>
  );
}
