import { Button, Radio, RadioGroup, SettingsPane, Switch, useToasts } from "@nmnmcc/metro";
import type { ReactElement, ReactNode } from "react";

import { Glyph } from "./glyphs.js";
import { PatternArt, accents, backgrounds, patterns, readablePatternAccent } from "./patterns.js";
import { updateStart, useStart } from "./store.js";
import type { Personalization, ThemeSetting } from "./store.js";

export type SettingsPage = "personalize" | "tiles" | "options" | "about" | "privacy";

export const settingsPages: readonly { id: SettingsPage; label: string }[] = [
  { id: "personalize", label: "Personalize" },
  { id: "tiles", label: "Tiles" },
  { id: "options", label: "Options" },
  { id: "about", label: "About" },
  { id: "privacy", label: "Privacy" },
];

const themeChoices: readonly { value: ThemeSetting; label: string }[] = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const personalize = (change: Partial<Personalization>): void =>
  updateStart((state) => ({ ...state, personalization: { ...state.personalization, ...change } }));

function Swatches({
  legend,
  name,
  values,
  current,
  onPick,
  render,
}: {
  legend: string;
  name: string;
  values: readonly { value: string; label: string }[];
  current: string;
  onPick: (value: string) => void;
  render: (value: string) => ReactNode;
}): ReactElement {
  return (
    <fieldset className="start-swatches">
      <legend className="start-settings-heading">{legend}</legend>
      <div className="start-swatch-grid">
        {values.map(({ value, label }) => (
          <label key={value} className="start-swatch" title={label}>
            <input
              type="radio"
              name={name}
              value={value}
              checked={current === value}
              aria-label={label}
              onChange={() => onPick(value)}
            />
            {render(value)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Personalize(): ReactElement {
  const { personalization } = useStart();
  const { background, accent, pattern } = personalization;
  const patternAccent = readablePatternAccent(accent);
  return (
    <div className="start-settings">
      <div className="start-personalize-preview" aria-hidden="true" style={{ backgroundColor: background }}>
        <PatternArt id={pattern} accent={patternAccent} className="start-pattern-art" />
        <span style={{ background: accent }} />
        <span style={{ background: accent }} />
        <span style={{ background: accent }} />
      </div>
      <Swatches
        legend="Pattern"
        name="pattern"
        values={patterns.map(({ id, name }) => ({ value: id, label: name }))}
        current={pattern}
        onPick={(value) => personalize({ pattern: value })}
        render={(value) => (
          <span className="start-swatch-face start-swatch-face--pattern" style={{ backgroundColor: background }}>
            <PatternArt id={value} accent={patternAccent} className="start-pattern-art" />
          </span>
        )}
      />
      <Swatches
        legend="Background colour"
        name="background"
        values={backgrounds}
        current={background}
        onPick={(value) => personalize({ background: value })}
        render={(value) => <span className="start-swatch-face" style={{ background: value }} />}
      />
      <Swatches
        legend="Accent colour"
        name="accent"
        values={accents}
        current={accent}
        onPick={(value) => personalize({ accent: value })}
        render={(value) => <span className="start-swatch-face" style={{ background: value }} />}
      />
    </div>
  );
}

function Tiles(): ReactElement {
  const { moreTiles } = useStart();
  const toasts = useToasts();
  return (
    <div className="start-settings">
      <Switch
        label="Show more tiles"
        onLabel="Yes"
        offLabel="No"
        checked={moreTiles}
        onCheckedChange={(next) => updateStart((state) => ({ ...state, moreTiles: next }))}
      />
      <p className="start-settings-note">When there’s room, smaller tiles let Start show more apps at once.</p>
      <h3 className="start-settings-heading">Clear personal info from my tiles</h3>
      <Button
        onClick={() => {
          updateStart((state) => ({ ...state, clearedAt: Date.now() }));
          toasts.show({
            title: "Tiles cleared",
            body: "Mail, Calendar and People show their logos until new updates arrive.",
          });
        }}
      >
        Clear
      </Button>
    </div>
  );
}

function Options(): ReactElement {
  const { theme } = useStart();
  return (
    <div className="start-settings">
      <RadioGroup
        label="Theme"
        value={theme}
        onValueChange={(value) => {
          const next = themeChoices.find((choice) => choice.value === value)?.value;
          if (next) updateStart((state) => ({ ...state, theme: next }));
        }}
      >
        {themeChoices.map(({ value, label }) => (
          <Radio key={value} value={value}>
            {label}
          </Radio>
        ))}
      </RadioGroup>
      <p className="start-settings-note">
        The theme changes the Apps view, panes, menus and the app bar. Start keeps the colours from Personalize.
      </p>
      <Button onClick={() => updateStart((state) => ({ ...state, usage: {} }))}>Reset most used</Button>
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="start-settings">
      <p className="start-settings-app">
        <Glyph name="start" /> Start
      </p>
      <p className="start-settings-note">Version 1.0</p>
      <p>
        Start holds your apps as live tiles. Pin, resize and group them, and open any app with a tap. Apps you’ve opened
        keep running, so you can come back to where you left off.
      </p>
      <p className="start-settings-note">A demo built with Metro for the web. Every name and update is made up.</p>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="start-settings">
      <p>
        Start keeps your tile layout, tile sizes, live tile settings, colours and how often you open each app in this
        browser on this device. Nothing is sent anywhere.
      </p>
      <p>Apps you open keep their own data. To remove everything, clear the site data for this page in your browser.</p>
    </div>
  );
}

const content: Readonly<Record<SettingsPage, () => ReactElement>> = {
  personalize: Personalize,
  tiles: Tiles,
  options: Options,
  about: About,
  privacy: Privacy,
};

export function SettingsPanes({
  page,
  onPageChange,
  onBack,
  onPageClose,
}: {
  page: SettingsPage | null;
  onPageChange: (page: SettingsPage | null) => void;
  onBack: (page: SettingsPage) => void;
  onPageClose: (page: SettingsPage) => void;
}): ReactElement {
  const { personalization } = useStart();
  return (
    <>
      {settingsPages.map(({ id, label }) => {
        const Page = content[id];
        return (
          <SettingsPane
            key={id}
            title={label}
            open={page === id}
            onOpenChange={(open) => onPageChange(open ? id : null)}
            onBack={() => onBack(id)}
            onClose={(event) => {
              if (event.target === event.currentTarget && !event.currentTarget.open) onPageClose(id);
            }}
            backLabel="Back to Settings"
            headerBackground={personalization.background}
            headerForeground="#ffffff"
            icon={<Glyph name="start" />}
          >
            <Page />
          </SettingsPane>
        );
      })}
    </>
  );
}
