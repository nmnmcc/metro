import { Button, Radio, RadioGroup, SettingsPane, Switch } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { setPreference, useLibrary } from "./library.js";
import type { ThemeChoice } from "./library.js";
import { usePlayer } from "./player.js";

export type SettingsPage = "preferences" | "about" | "privacy";

const themes: readonly ThemeChoice[] = ["system", "light", "dark"];

const titles: Record<SettingsPage, string> = { preferences: "Preferences", about: "About", privacy: "Privacy" };

function Preferences(): ReactElement {
  const { preferences } = useLibrary();
  const player = usePlayer();
  return (
    <div className="music-settings">
      <RadioGroup
        label="Theme"
        value={preferences.theme}
        onValueChange={(value) => {
          const theme = themes.find((option) => option === value);
          if (theme) setPreference("theme", theme);
        }}
      >
        <Radio value="system">Use system setting</Radio>
        <Radio value="light">Light</Radio>
        <Radio value="dark">Dark</Radio>
      </RadioGroup>
      <section aria-labelledby="music-settings-now-playing">
        <h2 id="music-settings-now-playing" className="metro-type--subtitle">
          Now playing
        </h2>
        <Switch
          label="Show artist pictures while music plays"
          checked={preferences.artistImages}
          onCheckedChange={(checked) => setPreference("artistImages", checked)}
        />
        <Switch
          label="Remember now playing when I come back"
          checked={preferences.rememberQueue}
          onCheckedChange={(checked) => setPreference("rememberQueue", checked)}
        />
      </section>
      <section aria-labelledby="music-settings-list">
        <h2 id="music-settings-list" className="metro-type--subtitle">
          Now playing list
        </h2>
        <p className="metro-type--caption metro-muted">
          {player.queue.length === 1 ? "1 song" : `${player.queue.length} songs`} in the list.
        </p>
        <Button disabled={player.queue.length === 0} onClick={player.clear}>
          Clear now playing
        </Button>
      </section>
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="music-settings">
      <p className="metro-type--subtitle">Music</p>
      <p className="metro-type--caption metro-muted">Version 1.0 · Metro design study</p>
      <p>
        Every artist, album, song and biography here is fictional. The songs are generated in your browser, and the
        album art is drawn from simple shapes and stock photos.
      </p>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="music-settings">
      <p>
        Music keeps your collection, playlists and now playing list on this device only. Nothing you play or search for
        leaves your browser.
      </p>
      <p className="metro-type--caption metro-muted">
        To remove everything, clear this site’s data in your browser settings.
      </p>
    </div>
  );
}

export function MusicSettings({
  page,
  onClose,
  onBack,
}: {
  page: SettingsPage | null;
  onClose: () => void;
  onBack: () => void;
}): ReactElement {
  return (
    <SettingsPane
      title={page ? titles[page] : "Settings"}
      open={page !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onBack={onBack}
    >
      {page === "preferences" && <Preferences />}
      {page === "about" && <About />}
      {page === "privacy" && <Privacy />}
    </SettingsPane>
  );
}
