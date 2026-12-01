# How Metro is built

Metro puts content first. Type and the grid give it structure. Motion shows what changed. This framework brings that experience to the web with current web standards and React 19. The [Metro design rules](METRO.md) set the layout, accessibility, and behavior.

1. Match Metro's sizes, type, motion curves, gestures, and states. Keep the same level of detail when choosing an implementation.
2. Use React 19 and web patterns for APIs, names, and code structure. Study older platforms to learn how the UI looked and worked. Keep those platforms' names, APIs, and emulation out of the code. Package READMEs give the reference links and say what each one covers.

## Packages

Packages can depend only on packages below them in this table. Each package has its own CSS layer. The main package joins the others.

| Package | Layer | What it provides |
| --- | --- | --- |
| `@nmnmcc/metro` | — | Exports all packages. Its `styles.css` imports all the styles. |
| `@nmnmcc/metro-router` | `metro.router` | TanStack Router support with `Frame`, `BackButton`, `RouterLink`, saved view state, and page motion. |
| `@nmnmcc/metro-shell` | `metro.shell` | `AppBar` with buttons, switches, separators, menu items, navigation tiles (`AppBarNavItem`), and an overflow menu. `AppBarGroup` opens the top and bottom bars together. Also includes `CharmsBar`, `StatusBar`, toasts, and host services. |
| `@nmnmcc/metro-tiles` | `metro.tiles` | `LiveTile` with typed tile layouts, peek, and an update queue. Also includes `Badge`, `HubTile`, `StartScreen`, `ContentTile`, and pinned tiles. |
| `@nmnmcc/metro-media` | `metro.media` | `MediaPlayer`, `CameraPreview`, `Map`, and `PanoramaViewer`. |
| `@nmnmcc/metro-navigation` | `metro.navigation` | `Panorama`, `Pivot`, `Hub`, `HubSection` and `HubHero`, `SemanticZoom`, `FlipView`, `Splitter`, and `Page`. |
| `@nmnmcc/metro-collections` | `metro.collections` | `ListView`, `GridView`, `TileGrid`, `GroupedList` (jump list), and `Expander`. |
| `@nmnmcc/metro-overlays` | `metro.overlays` | `Flyout`, `Menu`, `ContextMenu`, `Dialog`, `SettingsPane`, `Tooltip`, and `RadialMenu`. |
| `@nmnmcc/metro-controls` | `metro.controls` | Buttons, `Link`, `Checkbox`, `Switch`, `RadioGroup`, `Slider`, text fields, `Select`, pickers (including `DateRangePicker`), `Rating` and `RatingDisplay`, progress, `Text`, rich text, `RichTextEditor` with extensions for tables, pictures and markers (`defineRichTextExtension` adds others), `Image`, and `Notice`. |
| `@nmnmcc/metro-motion` | `metro.motion` | Turnstile, Continuum, Swivel, Tilt, entry and exit, panel and popup motion, and motion for collections. |
| `@nmnmcc/metro-core` | `metro.core` | `MetroProvider` for theme, accent, device layout, and direction. Also includes tokens, type sizes, Remix Icon icons, portals, and hooks. |

Native GPU swap-chain surfaces and a browser engine that the app can embed and control are outside the library's scope. The web does not expose native swap chains, and a cross-origin iframe does not let the app control its navigation and scripts.

## Files

```text
packages/<pkg>/src/
  index.ts                     Public exports ("use client")
  styles.css                   Imports the package's CSS inside @layer metro.<pkg>
  <component>/<component>.tsx  Component, with hyphens in folder and file names
  <component>/<component>.css  Component styles
  <component>/<component>.stories.tsx
  <component>/*.test.ts        Node unit tests for logic that does not need the DOM
```

## React APIs

- Name parts for what they do, using common React and web names such as `Switch`, `Select`, `Dialog`, and `Tooltip`. Keep Metro names for parts specific to Metro, such as `Panorama`, `Pivot`, `Hub`, `SemanticZoom`, `FlipView`, `AppBar`, `CharmsBar`, `LiveTile`, `HubTile`, `Flyout`, and `ProgressRing`.
- Use `useControllableState` for state that the caller may control. Name the main props `value`/`defaultValue`/`onValueChange(value)`, `checked`/`defaultChecked`/`onCheckedChange(checked)`, or `open`/`defaultOpen`/`onOpenChange(open)`. Give callbacks the value directly. Give booleans names without an `is` prefix.
- Take `ref` as a prop. Extend `ComponentPropsWithRef<"element">` and pass the remaining props to the root element.
- Make controls work in built-in HTML forms. Support `name`, `required`, constraint validation, reset, `<form action>`, and `useActionState`.
- Render overlays from props and state. Use children to build them from parts. Use an `items` array only for plain data.
- Check `useMetroPlatform()` when desktop and phone need different behavior. Support both.
- Give each export an explicit type for `isolatedDeclarations` and JSDoc that tells the reader how it works in Metro.

## Browser features and motion

Use the browser's `<dialog>`, Popover API, CSS anchor positioning, view transition snapshots, scroll snapping, container queries, `:has()`, `field-sizing`, `interpolate-size`, `inert`, Intl, pointer events, and resize and intersection observers. Use the unstyled React parts and Core behaviors from UI SDK for forms, focus, selection, or keyboard input. Put the `ui-sdk` CSS layer before Metro's main layers.

Use UI SDK's presence and panel bindings with CSS state attributes for entry and exit. `@nmnmcc/metro-motion` uses the Web Animations API to play Metro keyframes in order with set timings. Each animation controls the properties it runs. If a new animation interrupts it, it reads the current on-screen value. It reports whether it reached the end. Only the latest exit or scroll request can close a surface or change selection.

Touch and pen use native scrolling with snap points. Scroll listeners read the scroll position for parallax. Scrolling from code uses frame callbacks and Metro timing. UI SDK measures speed at release. Metro sets paging thresholds, snap points, and parallax distances.

## Styles

- Use `metro-<component>` for a component, `metro-<component>-<part>` for a part, and `metro-<component>--<modifier>` for a modifier. Use `data-*` and ARIA attributes for state.
- Use color only from the theme tokens in `@nmnmcc/metro-core/styles.css`. They include `--metro-canvas`, `--metro-text`, `--metro-muted`, `--metro-accent`, `--metro-on-accent`, `--metro-accent-text`, `--metro-pressed`, `--metro-on-pressed`, `--metro-input*`, `--metro-surface*`, `--metro-chrome*`, `--metro-scrim`, `--metro-selected`, `--metro-focus`, and state colors. All components share the light, dark, and forced-color palettes. The root provider follows the system by default. Nested providers follow their parent. CSS picks the system palette before hydration. Portals use their owner's palette.
- `--metro-font` starts with Segoe UI, then uses self-hosted Open Sans Variable, then CJK and Arabic system fonts. Use `--metro-font-light`, `--metro-font-semilight`, or the type classes `.metro-type--{header,subheader,title,subtitle,body,caption}` as needed.
- Use square corners, flat surfaces, and `--metro-border-width` (2 px) borders. Use round outlines only for Back and app bar icons.
- Use only CSS logical properties so right-to-left layouts mirror.
- Phone sizes use 480 units across the screen. Write distances as `calc(<n> * var(--metro-wp))`.
- Use `.metro-target` for input areas of at least 48 × 48 CSS px, with 10 px between targets.
- Use `@nmnmcc/metro-motion` to follow the user's reduced-motion setting. For press feedback, use `.metro-press` or `useTilt()`.

## Accessibility

Follow the WAI-ARIA Authoring Practices for roles, keys, and focus. Move focus into overlays when they open and return it when they close. Component stories run axe through `@storybook/addon-a11y` with `test: "error"`, so a violation fails the test. The full demos have separate Playwright tests with axe.

## Apps and Storybook

Each demo is a separate Vite app under `apps/`. Each re-creates a Windows 8 or 8.1 inbox app with original content, using Metro workspace packages, and keeps its own content and state. The apps share Vite defaults and photo assets under `apps/shared`. Every app supports the light and dark themes: it follows the system by default, and its Settings pane can choose either one.

`apps/storybook` shows component stories and the demos. Each demo runs in its own iframe, so it uses the same built files, page links, and browser features as the standalone app. The Storybook canvas sets the space the demo can use. The app sets its own theme and writing direction. `pnpm build:apps` builds the demos first, then copies them into Storybook's output under `demos/`. All URLs work under a site prefix such as `/metro/`. The GitHub Actions workflow publishes `apps/storybook/dist` to GitHub Pages after a push to `main` or a manual run.

## Tools

| Job | Tool |
| --- | --- |
| Build the library | `tsdown` workspace mode (`tsdown.config.ts`) for unbundled ESM, declarations, `devExports`, publint, attw, and unused dependency checks |
| Check types | TypeScript 7 (`tsc -p` for each package) and `isolatedDeclarations` |
| Lint | Type-aware Oxlint (`.oxlintrc.json`) with strict categories and rules for function style, React, accessibility, and imports |
| Format | Oxfmt (`.oxfmtrc.json`) |
| Show and test components | Storybook 10 (`apps/storybook`) and Vitest browser tests in Chromium and WebKit |
| Test apps end to end | Playwright (`apps/<app>/e2e`) |

In the repository, `exports` points to `src/` through tsdown's `devExports`. Apps, Storybook, tests, and type checks can use the source files without first building the library. On publish, `publishConfig.exports` replaces those paths with paths into `dist/`. `pnpm build` runs tsdown for every library package.

Run these commands from the repository root.

| Command | What it does |
| --- | --- |
| `pnpm check` | Check types in every package. |
| `pnpm lint` / `pnpm format` | Run Oxlint or Oxfmt. |
| `pnpm test` | Run unit tests and story tests. For stories from one package, run `cd apps/storybook && pnpm exec vitest run --project storybook ../../packages/<pkg>`. |
| `pnpm build` | Build the library packages with tsdown. |
| `pnpm dev` | Start all demos. Run it in an app folder to start only that app. |
| `pnpm build:apps` / `pnpm test:e2e` | Build the apps and Storybook, or run the Playwright suites for the apps. |
| `pnpm storybook` | Build the demos and start interactive Storybook on port 6006. |
| `pnpm verify` | Run all checks, builds, and tests in order. |
