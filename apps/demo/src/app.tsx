import type { AppBarCommand } from "@nmnmcc/metro";
import {
  AppBar,
  Button,
  Flyout,
  IconButton,
  Link,
  MessageDialog,
  MetroProvider,
  Notice,
  Page,
  Progress,
  RadioGroup,
  Text,
  Tooltip,
  useMetroHistory,
  useResume,
  useTask,
} from "@nmnmcc/metro";
import { mergeProps } from "@ui-sdk/react/primitive";
import type { ReactElement } from "react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Language, Photo, Translate } from "./data.js";
import { labels, photos } from "./data.js";
import { Detail } from "./pages/detail.js";
import type { GalleryView } from "./pages/gallery.js";
import { Collection, filterPhotos, Hub } from "./pages/gallery.js";
import type { Route } from "./routes.js";
import { href, readRoute } from "./routes.js";
import { persistLists, readImage, readLanguage, readLists, readView, saved, store } from "./storage.js";

const Controls = lazy(() => import("./pages/controls.js").then(({ Controls }) => ({ default: Controls })));

export function App(): ReactElement {
  const [locale, setLocale] = useState<Language>(readLanguage);
  const [library, setLibrary] = useState(readLists);
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [views, setViews] = useState<ReadonlyMap<string, GalleryView>>(() => new Map());
  const [barOpen, setBarOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const page = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const focusBeforeSelection = useRef<HTMLElement | null>(null);
  const confirmedRemoval = useRef(false);
  const task = useTask<number>();
  const dir = locale === "ar" ? "rtl" : "ltr";
  const t: Translate = (key) => labels[key][locale];

  useResume(() => setLibrary(readLists()));
  const history = useMetroHistory<Route>({ scope: store, initialRoute: "/", readRoute, href, viewRef: page });

  const items = [...library.imports, ...photos].filter((photo) => !library.removed.includes(photo.id));
  const { route, entryKey } = history;
  const section = route === "/albums" || route === "/places" ? route : null;
  const galleryView = views.get(entryKey) ?? readView(entryKey);
  const availableIds = filterPhotos(items, locale, section ? galleryView.search : "").map((photo) => photo.id);
  const detail = route.startsWith("/photo/") ? items.find((photo) => photo.id === route.slice(7)) : undefined;
  const title =
    route === "/"
      ? t("library")
      : route === "/controls"
        ? t("components")
        : section
          ? t(section === "/albums" ? "albums" : "places")
          : (detail?.name[locale] ?? t("missing"));

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    document.title = `${title} · Metro UI`;
  }, [dir, locale, title]);

  // Close route-scoped overlays when the route changes (state adjustment during render, no effect needed).
  const [overlayRoute, setOverlayRoute] = useState(route);
  if (overlayRoute !== route) {
    setOverlayRoute(route);
    setBarOpen(false);
    setRemoveOpen(false);
  }

  function updateSelection(next: Set<string>): void {
    if (next.size > 0 && selection.size === 0) {
      focusBeforeSelection.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setBarOpen(true);
    }
    if (next.size === 0) setBarOpen(false);
    setSelection(next);
  }

  function toggle(id: string): void {
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    updateSelection(next);
  }

  function selectVisible(ids: readonly string[]): void {
    const next = new Set(selection);
    const selectAll = !ids.every((id) => selection.has(id));
    for (const id of ids) {
      if (selectAll) next.add(id);
      else next.delete(id);
    }
    updateSelection(next);
  }

  function add(files: File[]): void {
    if (!files.length) return;
    void task.run(async ({ signal, report }) => {
      const imported: Photo[] = [];
      for (const [index, file] of files.entries()) {
        const source = await readImage(file, signal);
        signal.throwIfAborted();
        const title = file.name.replace(/\.[^.]+$/, "") || file.name;
        const name = { en: title, "zh-Hant": title, ar: title };
        imported.push({
          id: `import-${crypto.randomUUID()}`,
          name,
          alt: name,
          source,
          date: new Date().toISOString().slice(0, 10),
          place: "imports",
        });
        report(((index + 1) / files.length) * 100);
      }
      signal.throwIfAborted();
      const next = { ...library, imports: [...imported, ...library.imports] };
      persistLists(next.imports, next.removed);
      setLibrary(next);
      return imported.length;
    });
  }

  const navigation: AppBarCommand[] = [
    { id: "library", label: t("library"), icon: "image", ...history.link("/") },
    { id: "albums", label: t("albums"), icon: "grid", ...history.link("/albums") },
    { id: "places", label: t("places"), icon: "next", ...history.link("/places") },
    { id: "components", label: t("components"), icon: "settings", ...history.link("/controls") },
  ];
  const controls = (
    <>
      <Link
        {...history.link(route === "/controls" ? "/" : "/controls")}
        data-metro-focus="component-navigation"
        className="demo-control-link"
      >
        {route === "/controls" ? t("library") : t("components")}
      </Link>
      <Flyout
        title={t("settings")}
        closeLabel={t("close")}
        trigger={(flyout) => (
          <Tooltip
            label={t("settings")}
            triggerId={flyout.id}
            trigger={(hint) => (
              <IconButton {...mergeProps(hint, flyout)} id={flyout.id} icon="settings" label={t("settings")} />
            )}
          />
        )}
      >
        <RadioGroup
          label={t("language")}
          value={locale}
          onValueChange={({ value }) => {
            if (value === "en" || value === "zh-Hant" || value === "ar") {
              setLocale(value);
              try {
                saved("language", value);
              } catch {
                /* The document keeps its selected language. */
              }
            }
          }}
          options={[
            { value: "en", label: <span lang="en">English</span> },
            { value: "zh-Hant", label: <span lang="zh-Hant">繁體中文</span> },
            { value: "ar", label: <span lang="ar">العربية</span> },
          ]}
        />
      </Flyout>
      <AppBar edge="top" label={t("navigation")} closeLabel={t("close")} commands={navigation} />
    </>
  );

  const taskContent = (route === "/" || section) && (
    <div className="task-area">
      {task.state.status === "running" &&
        (task.state.visible ? (
          <Progress
            label={t("importing")}
            value={task.state.value}
            cancel={{ label: t("cancel"), onCancel: task.cancel }}
          />
        ) : (
          <Text role="status">{t("importing")}</Text>
        ))}
      {task.state.status === "success" && (
        <Notice kind="success" close={{ label: t("close"), onClose: task.reset }}>
          {t("imported")}
        </Notice>
      )}
      {task.state.status === "failure" && (
        <Notice
          kind="error"
          action={<Button onClick={() => picker.current?.click()}>{t("add")}</Button>}
          close={{ label: t("close"), onClose: task.reset }}
        >
          {t("importFailed")}
        </Notice>
      )}
    </div>
  );

  return (
    <MetroProvider dir={dir}>
      <Page
        ref={page}
        title={title}
        pageKey={route}
        axis={route === "/" ? "responsive" : "vertical"}
        utilities={controls}
        {...(history.canGoBack ? { back: { label: t("back"), onBack: history.back } } : {})}
      >
        {taskContent}
        {route === "/" && <Hub photos={items} locale={locale} t={t} history={history} />}
        {section && (
          <Collection
            route={section}
            photos={items}
            locale={locale}
            t={t}
            history={history}
            view={galleryView}
            setView={(next) => {
              setViews((previous) => new Map(previous).set(entryKey, next));
              try {
                sessionStorage.setItem(`${store}:view:${entryKey}`, JSON.stringify(next));
              } catch {
                /* The live view is in memory. */
              }
            }}
            selected={selection}
            toggle={toggle}
            selectVisible={selectVisible}
          />
        )}
        {route === "/controls" && (
          <Suspense fallback={<Text role="status">{t("loadingControls")}</Text>}>
            <Controls />
          </Suspense>
        )}
        {detail && <Detail key={entryKey} photo={detail} items={items} history={history} locale={locale} t={t} />}
        {route.startsWith("/photo/") && !detail && <Link {...history.link("/")}>{t("goToLibrary")}</Link>}
      </Page>
      {(route === "/" || section) && (
        <>
          <input
            ref={picker}
            hidden
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              add(Array.from(event.currentTarget.files ?? []));
              event.currentTarget.value = "";
            }}
          />
          <AppBar
            edge="bottom"
            label={t("commands")}
            closeLabel={t("close")}
            className="demo-bottom-trigger"
            open={barOpen}
            onOpenChange={setBarOpen}
            reserveSpace
            focusOnOpen={selection.size === 0}
            restoreFocusTo={() => focusBeforeSelection.current}
            canvasRef={page}
            selection={
              selection.size
                ? [
                    {
                      id: "all",
                      label: t("selectAll"),
                      icon: "select",
                      keepOpen: true,
                      disabled: availableIds.every((id) => selection.has(id)),
                      onAction: () => updateSelection(new Set([...selection, ...availableIds])),
                    },
                    { id: "clear", label: t("clear"), icon: "close", onAction: () => updateSelection(new Set()) },
                    {
                      id: "remove",
                      label: t("remove"),
                      icon: "remove",
                      keepOpen: true,
                      onAction: () => {
                        confirmedRemoval.current = false;
                        setRemoveOpen(true);
                      },
                    },
                  ]
                : []
            }
            status={
              selection.size ? `${new Intl.NumberFormat(locale).format(selection.size)} ${t("selected")}` : undefined
            }
            commands={[]}
            create={{ id: "add", label: t("add"), onAction: () => picker.current?.click() }}
          />
        </>
      )}
      <MessageDialog
        title={t("removeTitle")}
        description={t("removeDescription")}
        role="alertdialog"
        open={removeOpen}
        closeLabel={t("cancel")}
        onOpenChange={({ open }) => setRemoveOpen(open)}
        finalFocusEl={() =>
          confirmedRemoval.current
            ? (page.current?.querySelector<HTMLElement>("[data-metro-page-heading]") ?? null)
            : null
        }
      >
        {(close) => (
          <Button
            variant="danger"
            onClick={() => {
              confirmedRemoval.current = true;
              const removed = Array.from(new Set([...library.removed, ...selection]));
              try {
                persistLists(library.imports, removed);
                setLibrary({ ...library, removed });
              } catch {
                setLibrary({ ...library, removed });
              }
              updateSelection(new Set());
              close();
            }}
          >
            {t("remove")}
          </Button>
        )}
      </MessageDialog>
    </MetroProvider>
  );
}
