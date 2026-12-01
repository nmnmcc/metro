import { Select, Switch } from "@nmnmcc/metro-controls";
import { SettingsPane } from "@nmnmcc/metro-overlays";
import { useCharms } from "@nmnmcc/metro-shell";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { Glyph } from "./glyphs.js";
import type { NotesData, Settings } from "./model.js";
import { pageLabel } from "./model.js";

export type SettingsPage = "options" | "accounts" | "about" | "privacy";

export const settingsTitles: Record<SettingsPage, string> = {
  options: "Options",
  accounts: "Accounts",
  about: "About",
  privacy: "Privacy",
};

const themeOptions = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export interface NotesSettingsProps {
  readonly page: SettingsPage | null;
  readonly onPageChange: (page: SettingsPage | null) => void;
  readonly data: NotesData;
  readonly onSettings: (settings: Settings) => void;
}

/** Settings charm entries and the Search charm, which searches page titles. */
export function useNotesCharms(
  data: NotesData,
  onSettings: (page: SettingsPage) => void,
  onSearch: (query: string) => void,
): void {
  useCharms({
    settings: {
      entries: (["options", "accounts", "about", "privacy"] as const).map((id) => ({
        id,
        label: settingsTitles[id],
        onSelect: () => onSettings(id),
      })),
    },
    search: {
      placeholder: "Search notes",
      suggest: (text) => {
        const query = text.trim().toLocaleLowerCase();
        if (!query) return [];
        return data.notebooks
          .flatMap((notebook) =>
            notebook.sections.flatMap((section) => section.pages.map((page) => ({ page, section }))),
          )
          .filter(({ page }) => pageLabel(page).toLocaleLowerCase().includes(query))
          .slice(0, 5)
          .map(({ page, section }) => ({ label: pageLabel(page), detail: section.name }));
      },
      onSearch,
    },
  });
}

async function estimateUsage(): Promise<string | null> {
  if (!("storage" in navigator)) return null;
  const estimate = await navigator.storage.estimate();
  if (estimate.usage === undefined) return null;
  const format = new Intl.NumberFormat(undefined, { style: "unit", unit: "kilobyte", maximumFractionDigits: 0 });
  return format.format(estimate.usage / 1024);
}

function StorageUse(): ReactElement {
  const [usage, setUsage] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      let value: string | null = null;
      try {
        value = await estimateUsage();
      } catch {
        value = null;
      }
      if (!controller.signal.aborted) setUsage(value);
    })();
    return () => controller.abort();
  }, []);
  return (
    <p className="settings-text">
      {usage ? `This site is using about ${usage} on this device.` : "Notebooks are kept in this browser’s storage."}
    </p>
  );
}

export function NotesSettings({ page, onPageChange, data, onSettings }: NotesSettingsProps): ReactElement {
  const { settings } = data;
  const pageCount = data.notebooks.reduce(
    (total, notebook) => total + notebook.sections.reduce((sum, section) => sum + section.pages.length, 0),
    0,
  );
  const defaultNotebook = data.notebooks.some((notebook) => notebook.id === settings.defaultNotebook)
    ? settings.defaultNotebook
    : (data.notebooks[0]?.id ?? null);

  return (
    <SettingsPane
      title={page ? settingsTitles[page] : ""}
      open={page !== null}
      onOpenChange={(open) => {
        if (!open) onPageChange(null);
      }}
      icon={
        <span className="settings-logo">
          <Glyph name="notebook" />
        </span>
      }
    >
      {page === "options" && (
        <div className="settings-body">
          <Select
            label="Theme"
            options={themeOptions}
            value={settings.theme}
            onValueChange={(value) =>
              onSettings({ ...settings, theme: value === "light" || value === "dark" ? value : "system" })
            }
          />
          <Switch
            label="Show the navigation pane"
            checked={settings.showNavigation}
            onCheckedChange={(showNavigation) => onSettings({ ...settings, showNavigation })}
          />
          <Select
            label="Default notebook"
            options={data.notebooks.map((notebook) => ({ value: notebook.id, label: notebook.name }))}
            value={defaultNotebook}
            onValueChange={(value) => onSettings({ ...settings, defaultNotebook: value ?? "" })}
          />
          <p className="settings-hint">New quick notes and the first launch open in this notebook.</p>
          <Switch
            label="Draw when I write with a pen"
            checked={settings.penDraws}
            onCheckedChange={(penDraws) => onSettings({ ...settings, penDraws })}
          />
          <Switch
            label="Show the radial menu button"
            checked={settings.radialButton}
            onCheckedChange={(radialButton) => onSettings({ ...settings, radialButton })}
          />
          <p className="settings-hint">Right-click a note or press Shift+F10 to open the radial menu at any time.</p>
        </div>
      )}
      {page === "accounts" && (
        <div className="settings-body">
          <h3 className="settings-heading">This device</h3>
          <p className="settings-text">
            You’re using Notes without an account. Your notebooks stay in this browser and aren’t synced to other
            devices.
          </p>
          <StorageUse />
          <h3 className="settings-heading">Sync</h3>
          <p className="settings-text">Syncing with other devices isn’t available in this version.</p>
        </div>
      )}
      {page === "about" && (
        <div className="settings-body">
          <h3 className="settings-heading">Notes</h3>
          <p className="settings-text">Version 1.0.0</p>
          <p className="settings-text">
            {data.notebooks.length} notebooks · {pageCount} pages
          </p>
          <p className="settings-text">
            A notebook with free-form pages, ink and a radial menu, built as a Metro design study.
          </p>
          <p className="settings-text">Photographs are used under the Pexels license.</p>
        </div>
      )}
      {page === "privacy" && (
        <div className="settings-body">
          <h3 className="settings-heading">Privacy statement</h3>
          <p className="settings-text">
            Notes doesn’t collect, send or share anything you write. Pages, pictures and ink are saved only in this
            browser’s local storage.
          </p>
          <p className="settings-text">Clearing this site’s data in your browser deletes your notebooks permanently.</p>
        </div>
      )}
    </SettingsPane>
  );
}
