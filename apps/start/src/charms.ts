import { useCharms } from "@nmnmcc/metro";
import type { CharmsController } from "@nmnmcc/metro";

import { entries } from "./catalog.js";
import type { Session } from "./session.js";
import { settingsPages } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import type { ViewSwitch } from "./views.js";

/** Start's charms: Start toggles to the last app, Search finds apps, Settings lists Start's panes. */
export function useStartCharms(
  session: Session,
  views: ViewSwitch,
  openPage: (page: SettingsPage) => void,
  search: (query: string) => void,
): CharmsController {
  return useCharms({
    start: () => session.toggle(),
    settings: { entries: settingsPages.map(({ id, label }) => ({ id, label, onSelect: () => openPage(id) })) },
    search: {
      placeholder: "Search apps",
      suggest: (text) =>
        entries
          .filter((entry) => entry.name.toLocaleLowerCase().includes(text.toLocaleLowerCase()))
          .map((entry) => ({ label: entry.name, detail: entry.category })),
      onSearch: (text) => {
        const match = entries.find((entry) => entry.name.toLocaleLowerCase() === text.trim().toLocaleLowerCase());
        if (match) {
          session.launch(match.id);
          return;
        }
        search(text);
        views.show("apps");
      },
    },
  });
}
