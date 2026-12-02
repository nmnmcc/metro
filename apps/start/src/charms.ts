import { useCharms } from "@nmnmcc/metro";
import type { CharmsController, SearchPaneSuggestion } from "@nmnmcc/metro";

import { entries } from "./catalog.js";
import type { Session } from "./session.js";
import { settingsPages } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import type { ViewSwitch } from "./views.js";

function suggestApps(text: string): readonly SearchPaneSuggestion[] {
  const query = text.trim().toLocaleLowerCase();
  return entries
    .filter((entry) => entry.name.toLocaleLowerCase().includes(query))
    .map((entry) => ({ label: entry.name, detail: entry.category }));
}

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
      suggest: suggestApps,
      onSearch: (text) => {
        const query = text.trim();
        const needle = query.toLocaleLowerCase();
        const match = entries.find((entry) => entry.name.toLocaleLowerCase() === needle);
        if (match) {
          session.launch(match.id);
          return;
        }
        search(query);
        views.show("apps");
      },
    },
  });
}
