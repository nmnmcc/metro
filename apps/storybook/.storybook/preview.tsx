import { MetroProvider, accentNames } from "@nmnmcc/metro-core";
import type { Accent, Direction, Platform, ThemePreference } from "@nmnmcc/metro-core";
import type { Decorator, Preview } from "@storybook/react-vite";

import "@nmnmcc/metro/styles.css";
import "./preview.css";

// Set embed mode so the Canvas shows the story without running its play function.
if (typeof window !== "undefined") {
  const url = new URL(window.location.href);
  if (
    url.pathname.endsWith("/iframe.html") &&
    url.searchParams.get("viewMode") !== "docs" &&
    (url.searchParams.has("id") || url.searchParams.has("path")) &&
    url.searchParams.get("autoplay") !== "true"
  ) {
    url.searchParams.set("embed", "true");
    window.history.replaceState(window.history.state, "", url);
  }
}

const languages: Readonly<Record<string, { dir: Direction; title: string }>> = {
  en: { dir: "ltr", title: "English" },
  "zh-Hant": { dir: "ltr", title: "繁體中文" },
  ar: { dir: "rtl", title: "العربية (RTL)" },
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.find((item) => item === value) ?? fallback;

/**
 * Use the toolbar settings on component stories. The 400 px phone frame lets `--metro-wp` use the same scale as a
 * phone. Each full demo sets its own theme and direction.
 */
const withMetro: Decorator = (Story, { globals, parameters }) => {
  if (parameters["demoApp"] === true) return <Story />;

  const locale = pick(globals["locale"], Object.keys(languages), "en");
  const theme = pick<ThemePreference>(globals["theme"], ["system", "light", "dark"], "system");
  const accent = pick<Accent>(globals["accent"], accentNames, "cobalt");
  const platform = pick<Platform>(parameters["platform"] ?? globals["platform"], ["desktop", "phone"], "desktop");
  const layout: unknown = parameters["layout"];
  const { dir } = languages[locale] ?? { dir: "ltr" };
  return (
    <MetroProvider
      lang={locale}
      dir={dir}
      theme={theme}
      accent={accent}
      platform={platform}
      className="sb-metro"
      data-sb-layout={typeof layout === "string" ? layout : "default"}
      data-sb-platform={platform}
      tabIndex={platform === "phone" ? 0 : undefined}
    >
      {layout === "fullscreen" ? (
        <Story />
      ) : (
        <div className="sb-metro-content">
          <Story />
        </div>
      )}
    </MetroProvider>
  );
};

/** Finish animations that have an end before the contrast check. Axe then checks the final colors after the fade. */
const settleAnimations = (): void => {
  for (const animation of document.getAnimations()) {
    const { iterations } = animation.effect?.getComputedTiming() ?? {};
    if (iterations !== Number.POSITIVE_INFINITY && animation.playState !== "finished") animation.finish();
  }
};

const preview: Preview = {
  decorators: [withMetro],
  beforeEach: ({ globals, parameters, viewMode }) => {
    if (viewMode !== "story" || parameters["demoApp"] === true) return;
    const root = document.documentElement;
    const previousLanguage = root.lang;
    const previousDirection = root.getAttribute("dir");
    const locale = pick(globals["locale"], Object.keys(languages), "en");
    const { dir } = languages[locale] ?? { dir: "ltr" };
    root.lang = locale;
    root.dir = dir;
    return () => {
      root.lang = previousLanguage;
      if (previousDirection === null) root.removeAttribute("dir");
      else root.dir = previousDirection;
    };
  },
  afterEach: settleAnimations,
  globalTypes: {
    locale: {
      description: "Document language and writing direction",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: Object.entries(languages).map(([value, { title }]) => ({ value, title })),
        dynamicTitle: true,
      },
    },
    theme: {
      description: "Metro theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "system", title: "System" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    accent: {
      description: "Accent color",
      toolbar: {
        title: "Accent",
        icon: "paintbrush",
        items: accentNames.map((value) => ({ value, title: value })),
        dynamicTitle: true,
      },
    },
    platform: {
      description: "Desktop or phone form factor",
      toolbar: {
        title: "Platform",
        icon: "mobile",
        items: [
          { value: "desktop", title: "Desktop" },
          { value: "phone", title: "Phone" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: "en", theme: "system", accent: "cobalt", platform: "desktop" },
  parameters: {
    docs: { canvas: { layout: "fullscreen" } },
    controls: { expanded: true, sort: "requiredFirst" },
    a11y: { test: "error" },
    options: {
      storySort: {
        order: [
          "Introduction",
          "Demo Apps",
          "Core",
          "Motion",
          "Controls",
          "Overlays",
          "Collections",
          "Navigation",
          "Tiles",
          "Shell",
          "Media",
          "Router",
        ],
      },
    },
  },
  tags: ["autodocs"],
};

export default preview;
