import { photo } from "@metro-demo/photos";
import {
  AppBar,
  AppBarButton,
  AppBarGroup,
  AppBarMenuItem,
  AppBarNavItem,
  Button,
  Page,
  ProgressBar,
  Radio,
  RadioGroup,
  RouterLink,
  SettingsPane,
  Switch,
  Text,
  useAppBarGroup,
  useBackAction,
  useCharms,
  useMediaQuery,
  useMetroPlatform,
} from "@nmnmcc/metro";
import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { MouseEvent as ReactMouseEvent, ReactElement, ReactNode, RefObject } from "react";

import type { PhotoName } from "../content/catalog.js";
import {
  isTextSize,
  isThemeSetting,
  setTheme,
  themeSettings,
  openSettingsPane,
  refreshEdition,
  setShowImages,
  setTextSize,
  textSizes,
  useEdition,
  usePreferences,
  useSettingsPane,
} from "../state.js";
import { UpdatedAt } from "./time.js";

export const appName = "News";

/** Wide desktop windows pan sideways; narrow, short or phone views stack and scroll down. */
export function useWide(): boolean {
  const platform = useMetroPlatform();
  const wide = useMediaQuery("(min-width: 64em) and (min-height: 36em)");
  return platform === "desktop" && wide;
}

interface Destination {
  readonly to: "/" | "/my-news" | "/sources" | "/topics";
  readonly label: string;
  readonly photo: PhotoName;
}

const destinations: readonly Destination[] = [
  { to: "/", label: "Daily", photo: "storm" },
  { to: "/my-news", label: "My News", photo: "flowers" },
  { to: "/sources", label: "Sources", photo: "record" },
  { to: "/topics", label: "Topics", photo: "architecture" },
];

function usePathname(): string {
  return useRouterState({ select: (state) => state.location.pathname });
}

function isCurrent(destination: Destination, pathname: string): boolean {
  return pathname === destination.to || (destination.to !== "/" && pathname.startsWith(`${destination.to}/`));
}

/** A plain click navigates in the app; a modified click keeps the browser's own link behaviour. */
function isPlainClick(event: ReactMouseEvent<HTMLElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/**
 * The top navigation bar: picture tiles for the app’s peer pages. It opens and closes with the page's bottom bar; a
 * right-click on the page, Win+Z or an edge swipe opens both.
 */
export function NavBar({ canvas }: { canvas: RefObject<HTMLElement | null> }): ReactElement {
  const pathname = usePathname();
  const navigate = useNavigate();
  const router = useRouter();
  const roomy = useMediaQuery("(min-width: 40em)");
  return (
    <AppBar
      edge="top"
      label="Navigation"
      canvasRef={canvas}
      triggerLabel="Show navigation and commands"
      triggerClassName="news-bar-trigger"
    >
      {roomy
        ? destinations.map((destination) => (
            <AppBarNavItem
              key={destination.to}
              label={destination.label}
              image={<img src={photo(destination.photo)} alt="" />}
              href={router.history.createHref(destination.to)}
              current={isCurrent(destination, pathname)}
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                void navigate({ to: destination.to });
              }}
            />
          ))
        : destinations.map((destination) => (
            <AppBarButton
              key={destination.to}
              icon={destination.to === "/" ? "home" : destination.to === "/my-news" ? "favorite" : "list"}
              label={destination.label}
              aria-current={isCurrent(destination, pathname) ? "page" : undefined}
              onClick={() => void navigate({ to: destination.to })}
            />
          ))}
    </AppBar>
  );
}

interface PageBarProps {
  /** Contextual commands at the start edge (Previous and Next in the reader). */
  start?: ReactNode;
  /** Commands that are always available, at the end edge. */
  children?: ReactNode;
  /** The Add command at the far end edge. */
  create?: ReactNode;
  /** Keep the bar open while a flyout from one of its commands is open. */
  sticky?: boolean;
}

/**
 * The page's bottom app bar. On a phone it is the only bar, so it also carries the navigation and settings as
 * menu items.
 */
export function PageBar({ start, children, create, sticky = false }: PageBarProps): ReactElement | null {
  const phone = useMetroPlatform() === "phone";
  const navigate = useNavigate();
  const pathname = usePathname();
  if (!phone && !start && !children && !create) return null;
  return (
    <AppBar label="Commands" start={start} create={create} sticky={sticky} trigger={false} className="news-page-bar">
      {children}
      {phone &&
        destinations
          .filter((destination) => !isCurrent(destination, pathname))
          .map((destination) => (
            <AppBarMenuItem
              key={destination.to}
              label={destination.label}
              onClick={() => void navigate({ to: destination.to })}
            />
          ))}
      {phone && <AppBarMenuItem label="Search" onClick={() => void navigate({ to: "/search" })} />}
      {phone && <AppBarMenuItem label="Options" onClick={() => openSettingsPane("options")} />}
      {phone && <AppBarMenuItem label="About" onClick={() => openSettingsPane("about")} />}
      {phone && <AppBarMenuItem label="Privacy statement" onClick={() => openSettingsPane("privacy")} />}
    </AppBar>
  );
}

/** Refresh, as an app bar command. */
export function RefreshCommand(): ReactElement {
  const { loading } = useEdition();
  return <AppBarButton icon="refresh" label="Refresh" disabled={loading} onClick={() => refreshEdition()} />;
}

/** The page's top and bottom app bars open and close together, and close when the page changes. */
function BarGestures(): null {
  const pathname = usePathname();
  const setOpen = useAppBarGroup()?.setOpen;
  useEffect(() => {
    if (pathname) setOpen?.(false);
  }, [pathname, setOpen]);
  return null;
}

/** The page with its top navigation bar and bottom app bar, which open and close together. */
export function Bars({ children }: { children: ReactNode }): ReactElement {
  const phone = useMetroPlatform() === "phone";
  // A right-click anywhere on the page (the canvas) opens or closes both bars, as Win+Z does.
  const canvas = useRef<HTMLDivElement>(null);
  return (
    <AppBarGroup>
      <BarGestures />
      <div ref={canvas} className="news-canvas">
        {children}
      </div>
      {!phone && <NavBar canvas={canvas} />}
    </AppBarGroup>
  );
}

/** The running dots across the top of the window while the edition downloads. */
export function LoadingBar(): ReactElement {
  const { loading } = useEdition();
  return (
    <div className="news-loading" aria-live="polite">
      {loading && <ProgressBar indeterminate aria-label="Downloading the latest news" />}
    </div>
  );
}

interface NewsPageProps {
  /** Window title and, unless `heading` is set, the page title. */
  title: string;
  heading?: ReactNode;
  /** Peer pages reached from the navigation bar have no Back button. */
  root?: boolean;
  /** A link up one level for direct visits with no app history. */
  parent?: ReactNode;
  axis?: "vertical" | "responsive";
  className?: string;
  children: ReactNode;
}

/** A page of the app on the Metro grid: Back, the title, and the content below. */
export function NewsPage({
  title,
  heading,
  root = false,
  parent,
  axis = "vertical",
  className,
  children,
}: NewsPageProps): ReactElement {
  const back = useBackAction();
  return (
    <Page
      title={heading ?? title}
      appTitle={appName}
      back={root ? undefined : back}
      utilities={root || back ? undefined : parent}
      axis={axis}
      animate={false}
      className={className ? `news-page ${className}` : "news-page"}
    >
      <title>{title === appName ? appName : `${title} - ${appName}`}</title>
      {children}
    </Page>
  );
}

/** A page for a section, source, topic or article that is not in the edition. */
export function MissingPage({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <NewsPage title={title}>
      <p className="news-empty">{children}</p>
      <RouterLink to="/" className="news-text-link metro-target">
        Go to Daily
      </RouterLink>
      <PageBar />
    </NewsPage>
  );
}

/** The search charm and the app’s Settings entries. */
export function useAppCharms(): void {
  const navigate = useNavigate();
  useCharms({
    search: {
      placeholder: "Search news",
      onSearch: (query) => void navigate({ to: "/search", search: { q: query } }),
    },
    settings: {
      entries: [
        { id: "options", label: "Options", onSelect: () => openSettingsPane("options") },
        { id: "about", label: "About", onSelect: () => openSettingsPane("about") },
        { id: "privacy", label: "Privacy statement", onSelect: () => openSettingsPane("privacy") },
      ],
    },
  });
}

function close(open: boolean): void {
  if (!open) openSettingsPane(null);
}

/** Options, About and Privacy statement, opened from the Settings charm. */
export function SettingsPanes(): ReactElement {
  const pane = useSettingsPane();
  const charms = useCharms();
  const phone = useMetroPlatform() === "phone";
  const preferences = usePreferences();
  const { loading } = useEdition();
  const back = phone
    ? undefined
    : (): void => {
        openSettingsPane(null);
        charms.invoke("settings");
      };
  return (
    <>
      <SettingsPane title="Options" open={pane === "options"} onOpenChange={close} onBack={back}>
        <div className="news-settings">
          <RadioGroup
            label="Text size in articles"
            value={preferences.textSize}
            onValueChange={(value) => {
              if (isTextSize(value)) setTextSize(value);
            }}
          >
            {textSizes.map((size) => (
              <Radio key={size.value} value={size.value}>
                {size.label}
              </Radio>
            ))}
          </RadioGroup>
          <RadioGroup
            label="Theme"
            value={preferences.theme}
            onValueChange={(value) => {
              if (isThemeSetting(value)) setTheme(value);
            }}
          >
            {themeSettings.map((theme) => (
              <Radio key={theme.value} value={theme.value}>
                {theme.label}
              </Radio>
            ))}
          </RadioGroup>
          <Switch
            label="Show images in articles"
            checked={preferences.showImages}
            onCheckedChange={setShowImages}
            onLabel="On"
            offLabel="Off"
          />
          <div className="news-settings-group">
            <Text as="h3" textStyle="subtitle">
              Refresh
            </Text>
            <p className="news-settings-note">
              <UpdatedAt />
            </p>
            <Button disabled={loading} onClick={() => refreshEdition()}>
              Refresh now
            </Button>
          </div>
        </div>
      </SettingsPane>
      <SettingsPane title="About" open={pane === "about"} onOpenChange={close} onBack={back}>
        <div className="news-settings">
          <Text as="h3" textStyle="subtitle">
            News
          </Text>
          <p className="news-settings-note">Version 3.0.2</p>
          <p>
            Headlines, photos and stories from the day’s news, arranged by section and by the topics and sources you
            follow.
          </p>
          <p className="news-settings-note">
            The articles, publishers and people in this app are fictional and were written for this demonstration.
            Photographs are used under the Pexels license.
          </p>
        </div>
      </SettingsPane>
      <SettingsPane title="Privacy statement" open={pane === "privacy"} onOpenChange={close} onBack={back}>
        <div className="news-settings">
          <p>
            Your sections in My News, your reading list and your reading options are stored on this device only. The app
            doesn’t send them anywhere.
          </p>
          <p>Searches are run on this device against the articles in the current edition.</p>
          <p className="news-settings-note">
            To remove everything the app has stored, clear this site’s data in your browser.
          </p>
        </div>
      </SettingsPane>
    </>
  );
}
