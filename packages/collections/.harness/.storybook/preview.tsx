import { MetroProvider, accentNames } from "@nmnmcc/metro-core";
import type { Accent, Direction, Platform, Theme } from "@nmnmcc/metro-core";
import type { Decorator, Preview } from "@storybook/react-vite";

import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "../../src/styles.css";
import "./preview.css";

const languages: Readonly<Record<string, { dir: Direction; title: string }>> = {
  en: { dir: "ltr", title: "English" },
  "zh-Hant": { dir: "ltr", title: "繁體中文" },
  ar: { dir: "rtl", title: "العربية (RTL)" },
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.find((item) => item === value) ?? fallback;

/**
 * Wraps every story in `MetroProvider` driven by the toolbar. Phone stories render in a 400 px frame so
 * phone layout units (`--metro-wp`) resolve like on a device.
 */
const withMetro: Decorator = (Story, { globals, parameters }) => {
  const locale = pick(globals["locale"], Object.keys(languages), "en");
  const theme = pick<Theme>(globals["theme"], ["light", "dark"], "light");
  const accent = pick<Accent>(globals["accent"], accentNames, "cobalt");
  const platform = pick<Platform>(parameters["platform"] ?? globals["platform"], ["desktop", "phone"], "desktop");
  const { dir } = languages[locale] ?? { dir: "ltr" };
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  return (
    <MetroProvider
      dir={dir}
      theme={theme}
      accent={accent}
      platform={platform}
      className="sb-metro"
      data-sb-platform={platform}
    >
      <Story />
    </MetroProvider>
  );
};

const preview: Preview = {
  decorators: [withMetro],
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
  initialGlobals: { locale: "en", theme: "light", accent: "cobalt", platform: "desktop" },
  parameters: {
    layout: "fullscreen",
    controls: { expanded: true, sort: "requiredFirst" },
    a11y: { test: "error" },
    options: {
      storySort: {
        order: [
          "Introduction",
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
