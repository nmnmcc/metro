import { Radio, RadioGroup, SettingsPane, Switch, shellShortcut } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { isPaperTexture, isPaperTint, paperTextures, paperTints } from "./engine/paper.js";
import type { Paper } from "./engine/paper.js";
import { paperPreview } from "./files.js";
import { dryingSpeeds, themeChoices, updatePreferences, usePreferences } from "./preferences.js";
import type { DryingSpeed } from "./preferences.js";

export type SettingsPage = "options" | "about" | "privacy";

const titles: Record<SettingsPage, string> = { options: "Options", about: "About", privacy: "Privacy" };

export function AppMark(): ReactElement {
  return (
    <svg viewBox="0 0 30 30" className="paint-mark" aria-hidden="true" focusable="false">
      <path d="M25 3 13.5 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path
        d="M13.4 15.4c-3-1.3-6.3.4-6.7 4-.3 2.2-1.2 4-2.7 5 4.6.8 8.8-.3 10.1-3.1 1.1-2.3.8-4.6-.7-5.9z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PaperFields({
  paper,
  textureLabel = "Paper",
  tintLabel = "Color",
  onPaper,
}: {
  paper: Paper;
  textureLabel?: string;
  tintLabel?: string;
  onPaper: (paper: Paper) => void;
}): ReactElement {
  return (
    <>
      <RadioGroup
        label={textureLabel}
        value={paper.texture}
        onValueChange={(texture) => {
          if (isPaperTexture(texture)) onPaper({ ...paper, texture });
        }}
      >
        {paperTextures.map((texture) => (
          <Radio key={texture.id} value={texture.id}>
            <span className="paint-paper-option">
              <img src={paperPreview({ texture: texture.id, tint: paper.tint }, 64)} alt="" />
              {texture.name}
            </span>
          </Radio>
        ))}
      </RadioGroup>
      <RadioGroup
        label={tintLabel}
        value={paper.tint}
        onValueChange={(tint) => {
          if (isPaperTint(tint)) onPaper({ ...paper, tint });
        }}
      >
        {paperTints.map((tint) => (
          <Radio key={tint.id} value={tint.id}>
            {tint.name}
          </Radio>
        ))}
      </RadioGroup>
    </>
  );
}

function Options(): ReactElement {
  const preferences = usePreferences();
  return (
    <div className="paint-settings">
      <PaperFields
        paper={preferences.paper}
        textureLabel="Paper for new paintings"
        tintLabel="Paper color"
        onPaper={(paper) => updatePreferences({ paper })}
      />
      <RadioGroup
        label="Drying speed"
        value={preferences.drying}
        onValueChange={(drying) => {
          const option = dryingSpeeds.find((speed) => speed.id === drying);
          if (option) updatePreferences({ drying: option.id satisfies DryingSpeed });
        }}
      >
        {dryingSpeeds.map((speed) => (
          <Radio key={speed.id} value={speed.id}>
            {speed.name}
          </Radio>
        ))}
      </RadioGroup>
      <RadioGroup
        label="Theme"
        value={preferences.theme}
        onValueChange={(theme) => {
          const option = themeChoices.find((choice) => choice.id === theme);
          if (option) updatePreferences({ theme: option.id });
        }}
      >
        {themeChoices.map((choice) => (
          <Radio key={choice.id} value={choice.id}>
            {choice.name}
          </Radio>
        ))}
      </RadioGroup>
      <Switch
        label="Pen pressure and tilt"
        checked={preferences.pressure}
        onCheckedChange={(pressure) => updatePreferences({ pressure })}
      />
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="paint-settings paint-settings-text">
      <p className="metro-type--subtitle">Paint</p>
      <p>Version 1.0</p>
      <p>
        Paint with oils that stay wet and blend, watercolors that bloom and dry to a darker edge, pastels and pencils
        that catch the tooth of the paper, and a palette knife to push paint around.
      </p>
      <p>
        Use pressure and tilt with a pen, or a finger and mouse. Mix colors on the palette, then dry your painting
        whenever you like.
      </p>
      <h3 className="metro-type--subtitle">Keyboard</h3>
      <dl className="paint-keys">
        <dt>1 to 6</dt>
        <dd>Choose a brush</dd>
        <dt>[ and ]</dt>
        <dd>Smaller or larger brush</dd>
        <dt>D</dt>
        <dd>Dry the painting</dd>
        <dt>Ctrl/⌘+Z, Ctrl/⌘+Y</dt>
        <dd>Undo and redo</dd>
        <dt>{shellShortcut("z").label} or right-click</dt>
        <dd>Show the app commands</dd>
      </dl>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="paint-settings paint-settings-text">
      <p>Your paintings stay on this device. Paint saves them in this browser’s storage and sends nothing anywhere.</p>
      <p>
        A painting leaves the device only when you share it or save it as a picture. Clearing this site’s data removes
        your paintings.
      </p>
    </div>
  );
}

export function SettingsPanes({
  page,
  onClose,
  onBack,
}: {
  page: SettingsPage | null;
  onClose: () => void;
  onBack: (invoker: HTMLElement | null) => void;
}): ReactElement {
  return (
    <>
      {(["options", "about", "privacy"] as const).map((id) => (
        <SettingsPane
          key={id}
          title={titles[id]}
          open={page === id}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
          onBack={() => onBack(null)}
          headerBackground="var(--metro-accent)"
          headerForeground="var(--metro-on-accent)"
          icon={<AppMark />}
        >
          {id === "options" ? <Options /> : id === "about" ? <About /> : <Privacy />}
        </SettingsPane>
      ))}
    </>
  );
}
