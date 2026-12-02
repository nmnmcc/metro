import { Button, IconButton, Notice } from "@nmnmcc/metro-controls";
import { useEvent, useMetroPlatform, useSize } from "@nmnmcc/metro-core";
import { AppBar, AppBarButton, AppBarGroup, AppBarMenuItem, AppBarNavItem, useCharms } from "@nmnmcc/metro-shell";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { EventDetails } from "./event-details.js";
import { QuickAdd, nextDraft } from "./quick-add.js";
import type { QuickAddRequest } from "./quick-add.js";
import { useRoute, viewHref, viewLabels, viewNames } from "./route.js";
import type { ViewName } from "./route.js";
import { CalendarSettings, settingsTitles } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import type { CalendarStore } from "./store.js";
import { CalendarBody, pageDate, periodDays, periodTitle, useNow } from "./views.js";

const zoomOrder: readonly ViewName[] = ["day", "workweek", "week", "month"];
const settingsPages: readonly SettingsPage[] = ["options", "accounts", "about", "privacy"];

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.matches("input, textarea, select, [role='listbox'], [role='option'], [role='combobox']"))
  );
}

export function CalendarApp({ store }: { store: CalendarStore }): ReactElement {
  const { data, firstDay } = store;
  const navigator = useRoute();
  const { route } = navigator;
  const { now, today } = useNow();
  const phone = useMetroPlatform() === "phone";
  const root = useRef<HTMLDivElement>(null);
  const width = useSize(root).width || window.innerWidth;
  const narrow = phone || width < 500;
  const [barsOpen, setBarsOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const [quick, setQuick] = useState<QuickAddRequest | null>(null);
  const [settings, setSettings] = useState<SettingsPage | null>(null);
  const charms = useCharms({
    settings: {
      entries: settingsPages.map((entry) => ({
        id: entry,
        label: settingsTitles[entry],
        onSelect: () => setSettings(entry),
      })),
    },
  });

  const view = route.view;
  const dayCount = narrow ? 1 : Math.min(4, Math.max(1, Math.floor((width - 80) / 400)));
  const days = periodDays(view, route.date, firstDay, dayCount);
  const title = periodTitle(view, route.date, days);
  const defaultCalendar = data.calendars.find((calendar) => calendar.visible)?.id ?? data.calendars[0]?.id ?? "";

  function show(next: ViewName, date = route.date): void {
    setBarsOpen(false);
    navigator.show(next, date);
  }

  function turn(delta: number): void {
    if (view === "next") return;
    setDirection(delta);
    navigator.show(view, pageDate(view, route.date, delta));
  }

  function goToday(): void {
    setDirection(today < route.date ? -1 : 1);
    navigator.show(view, today);
  }

  function addAt(target: HTMLElement, start: Date, allDay: boolean): void {
    setQuick({ target, start, allDay });
  }

  function newEvent(): void {
    setBarsOpen(false);
    navigator.open("new", null, nextDraft(route.date, now, defaultCalendar));
  }

  const onKeyDown = useEvent((event: KeyboardEvent): void => {
    if (event.defaultPrevented || route.event !== null || isTyping(event.target)) return;
    if (event.target instanceof Element && event.target.closest("dialog, [role='dialog'], [role='menu']")) return;
    const zoom = zoomOrder.indexOf(view);
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      turn(event.key === "PageUp" ? -1 : 1);
    } else if (event.ctrlKey && (event.key === "ArrowUp" || event.key === "ArrowDown") && zoom >= 0) {
      const next = zoomOrder[zoom + (event.key === "ArrowUp" ? 1 : -1)];
      event.preventDefault();
      if (next) show(next);
    } else if (event.altKey && /^[1-5]$/u.test(event.key)) {
      const next = viewNames[Number(event.key) - 1];
      event.preventDefault();
      if (next) show(next);
    } else if (event.key === "Home" && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      goToday();
    }
  });

  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);

  const saveNotice = (
    <Notice kind="error" open={store.saveFailed} action={<Button onClick={store.retry}>Try again</Button>}>
      Your changes couldn&rsquo;t be saved on this device. Keep Calendar open and try again.
    </Notice>
  );

  if (route.event !== null) {
    const existing = data.events.find((event) => event.id === route.event) ?? null;
    const draft = existing ?? route.draft;
    return (
      <div ref={root} className="cal-app" data-narrow={narrow || undefined}>
        {saveNotice}
        {draft ? (
          <EventDetails
            key={route.event}
            event={existing}
            draft={draft}
            calendars={data.calendars}
            onSave={(saved) => {
              if (existing) store.replace(existing.id, saved);
              else store.add(saved);
              navigator.close();
            }}
            onDelete={() => {
              if (existing) store.remove(existing.id);
              navigator.close();
            }}
            onClose={navigator.close}
          />
        ) : (
          <main className="cal-missing">
            <title>Calendar</title>
            <h1 className="cal-title">This event isn&rsquo;t on your calendar anymore.</h1>
            <Button onClick={navigator.close}>Go back to your calendar</Button>
          </main>
        )}
      </div>
    );
  }

  const header = (
    <header className="cal-header">
      <h1 className={view === "next" ? "metro-visually-hidden" : "cal-title"}>{title}</h1>
      <div className="cal-tools">
        <AppBarGroup open={barsOpen} onOpenChange={setBarsOpen}>
          {!phone && (
            <AppBar edge="top" label="Views" appearance="accent" triggerLabel="Show views" triggerClassName="cal-tool">
              {viewNames.map((name) => (
                <AppBarNavItem
                  key={name}
                  label={viewLabels[name]}
                  href={viewHref(name, route.date)}
                  current={name === view}
                  onClick={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                    event.preventDefault();
                    show(name);
                  }}
                />
              ))}
            </AppBar>
          )}
          <AppBar
            label="Calendar commands"
            triggerLabel="Show commands"
            triggerClassName="cal-tool"
            moreLabel="More"
            canvasRef={root}
            className="cal-command-bar"
            create={<AppBarButton icon="add" label="New" onClick={newEvent} />}
          >
            <AppBarButton icon="calendar" label="Today" onClick={goToday} />
            {phone &&
              viewNames.map((name) => (
                <AppBarMenuItem key={name} label={viewLabels[name]} onClick={() => show(name)} />
              ))}
            {phone && <AppBarMenuItem label="Settings" onClick={() => setSettings("options")} />}
          </AppBar>
        </AppBarGroup>
        {!phone && (
          <IconButton
            icon="settings"
            label="Settings"
            className="cal-tool"
            onClick={(event) => charms.invoke("settings", event.currentTarget)}
          />
        )}
      </div>
    </header>
  );

  return (
    <div ref={root} className="cal-app" data-view={view} data-narrow={narrow || undefined}>
      <title>{`${title} – Calendar`}</title>
      {saveNotice}
      <CalendarBody
        key={view}
        header={header}
        view={view}
        days={days}
        direction={direction}
        onPage={turn}
        data={data}
        anchor={route.date}
        today={today}
        now={now}
        firstDay={firstDay}
        narrow={narrow}
        onOpen={(occurrence) => navigator.open(occurrence.event.id, occurrence.start)}
        onAdd={addAt}
        onShowDay={(date) => {
          setDirection(1);
          show("day", date);
        }}
        onSelect={(date) => navigator.show(view, date)}
      />
      <QuickAdd
        request={quick}
        calendars={data.calendars}
        defaultCalendar={defaultCalendar}
        onClose={() => setQuick(null)}
        onSave={(draft) => {
          store.add(draft);
          setQuick(null);
        }}
        onMore={(draft) => {
          setQuick(null);
          navigator.open("new", null, draft);
        }}
      />
      <CalendarSettings page={settings} data={data} onChange={store.update} onClose={() => setSettings(null)} />
    </div>
  );
}
