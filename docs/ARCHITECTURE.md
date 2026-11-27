# Metro framework architecture

Metro is a design language that was ahead of its time: content before chrome, typography and the grid as
structure, motion that explains. This framework brings that **experience** to the web, built only on current
web standards and idiomatic React 19. It follows [METRO.md](METRO.md) for layout, accessibility and behavior.

Two rules apply everywhere:

1. **The experience follows Metro strictly.** Metrics, type, motion curves, gestures and states are matched
   exactly. A lower-fidelity result is never accepted as a shortcut.
2. **The implementation is modern web and idiomatic React.** It is not a translation of any earlier platform.
   APIs, names and architecture follow React 19 and web conventions, and the code never names or emulates
   superseded technology. Older platforms are studied only critically, as references for the *experience*;
   each package's README lists those reference URLs and what they document.

## Packages

Dependencies point downward only. Each package owns one cascade layer.

| Package | Layer | Contents |
| --- | --- | --- |
| `@nmnmcc/metro` | — | Umbrella: re-exports every package; `styles.css` imports every stylesheet. |
| `@nmnmcc/metro-router` | `metro.router` | TanStack Router integration: `Frame`, `BackButton`, router-aware `Link`, view-state restore, page transitions. |
| `@nmnmcc/metro-shell` | `metro.shell` | `AppBar` (with buttons, toggles, separators, menu items and built-in overflow), `CharmsBar`, `StatusBar`, toasts, host services. |
| `@nmnmcc/metro-tiles` | `metro.tiles` | `LiveTile` (typed tile layouts, peek, update queue), `Badge`, `HubTile`, `StartScreen`, `ContentTile`, pinned tiles. |
| `@nmnmcc/metro-media` | `metro.media` | `MediaPlayer`, `CameraPreview`, `Map`. |
| `@nmnmcc/metro-navigation` | `metro.navigation` | `Panorama`, `Pivot`, `Hub`/`HubSection`, `SemanticZoom`, `FlipView`, `Page`. |
| `@nmnmcc/metro-collections` | `metro.collections` | `ListView`, `GridView`, `TileGrid`, `GroupedList` (jump list), `Expander`. |
| `@nmnmcc/metro-overlays` | `metro.overlays` | `Flyout`, `Menu`, `ContextMenu`, `Dialog`, `SettingsPane`, `Tooltip`. |
| `@nmnmcc/metro-controls` | `metro.controls` | Buttons, `Link`, `Checkbox`, `Switch`, `RadioGroup`, `Slider`, text fields, `Select`, pickers, `Rating`, progress, `Text`, rich text, `Image`, `Notice`. |
| `@nmnmcc/metro-motion` | `metro.motion` | Turnstile, Continuum, Swivel, Tilt, entrance and exit, panel and popup motion, collection animation. |
| `@nmnmcc/metro-core` | `metro.core` | `MetroProvider` (theme, accent, form factor, direction), tokens, type ramp, icons (Remix Icon), portals, hooks. |

Out of scope because the web cannot provide them: native GPU swap-chain surfaces, and an embedded browser
engine whose navigation and scripts the app controls (a cross-origin iframe cannot offer that).

## Conventions

### Files

```
packages/<pkg>/src/
  index.ts                     public exports ("use client")
  styles.css                   @imports of the package's stylesheets, all inside @layer metro.<pkg>
  <component>/<component>.tsx  one component (kebab-case folder and file)
  <component>/<component>.css  its styles
  <component>/<component>.stories.tsx
  <component>/*.test.ts        Node unit tests for pure logic
```

### API (React 19 and web idioms)

- Names describe function in common React and web vocabulary (`Switch`, `Select`, `Dialog`, `Tooltip`).
  A Metro name is kept only for a surface that is distinctively Metro (`Panorama`, `Pivot`, `Hub`,
  `SemanticZoom`, `FlipView`, `AppBar`, `CharmsBar`, `LiveTile`, `HubTile`, `Flyout`, `ProgressRing`).
- Controlled and uncontrolled state: `value`/`defaultValue`/`onValueChange(value)`,
  `checked`/`defaultChecked`/`onCheckedChange(checked)`, `open`/`defaultOpen`/`onOpenChange(open)`, built on
  `useControllableState`. Callbacks receive plain values; booleans have no `is` prefix.
- `ref` is a prop. Extend `ComponentPropsWithRef<"element">` and spread the rest on the root element.
- Form controls take part in native forms (`name`, `required`, constraint validation, reset, `<form action>` and
  `useActionState`).
- Overlays are declarative. Prefer composition with children; use a plain `items` array only for plain data.
- Branch on `useMetroPlatform()` where the desktop and phone experiences differ, and implement both.
- Every export has an explicit type (`isolatedDeclarations`) and JSDoc that describes the Metro experience
  it delivers.

### Platform first, JS where the experience demands it

Use the platform for `<dialog>`, the Popover API, CSS anchor positioning, view-transition snapshots, scroll
snapping, container queries, `:has()`, `field-sizing`, `interpolate-size`, `inert`, Intl, and the Pointer,
Resize and Intersection observers. Compose UI SDK's unstyled React parts and Core behaviors where a component
needs form, focus, selection or keyboard logic. Keep the `ui-sdk` cascade layer before Metro's regular layers.

Use UI SDK's presence and panel bindings with CSS transition state attributes for entering and leaving.
`@nmnmcc/metro-motion` plays Metro's measured and sequenced keyframes with the Web Animations API. Each
playback owns its properties, samples the visible value on interruption, and reports whether it reached its
destination. An exit or scroll completion must belong to the current request before it can close a surface or
change selection. Touch and pen use native scrolling and snap points. Scroll listeners follow that position for
parallax, and programmatic scrolling uses frame callbacks and Metro timing. UI SDK samples release velocity,
while Metro defines the paging thresholds, snap points and parallax distances.

### Styling

- Classes: `metro-<component>`, parts `metro-<component>-<part>`, modifiers `metro-<component>--<modifier>`.
  Express state through `data-*` and ARIA attributes.
- Color comes only from the theme tokens in `@nmnmcc/metro-core/styles.css` (`--metro-canvas`, `--metro-text`,
  `--metro-muted`, `--metro-accent`, `--metro-on-accent`, `--metro-accent-text`, `--metro-pressed`,
  `--metro-on-pressed`, `--metro-input*`, `--metro-surface*`, `--metro-chrome*`, `--metro-scrim`,
  `--metro-selected`, `--metro-focus`, state colors). Components share the light, dark and forced-color palettes.
  Root providers follow the system by default and nested providers inherit their parent's theme. CSS selects the
  system palette before hydration, and portals inherit the palette of their owner.
- Type: `--metro-font` is Segoe UI, falling back to self-hosted Open Sans Variable, then CJK and Arabic system
  fonts. Also available: `--metro-font-light`, `--metro-font-semilight`, and the ramp classes
  `.metro-type--{header,subheader,title,subtitle,body,caption}`.
- Square corners, `--metro-border-width` (2px) borders and flat surfaces. Round outlines only for Back and app
  bar glyphs.
- Logical properties only, so RTL mirrors for free.
- Phone metrics are in phone layout units (480 per screen width): `calc(<n> * var(--metro-wp))`.
- Input areas are at least 48 × 48 CSS px (`.metro-target`), with 10px between targets (METRO.md §7.1).

### Motion

Use `@nmnmcc/metro-motion`; it honors reduced motion. For pressed feedback use `.metro-press` or `useTilt()`.

### Accessibility

Follow the WAI-ARIA Authoring Practices for roles, keyboard and focus. Focus moves into overlays and returns
when they close. Every story runs axe (`@storybook/addon-a11y`, `test: "error"`), so a violation fails the run.

## Applications

`apps/todo`, `apps/notes`, `apps/blog`, and `apps/forum` are independent Vite applications. They consume the
workspace's Metro components and keep their content and state inside their own packages. The blog renders its
archive and each article into static HTML during production builds. `apps/storybook` hosts component stories.

## Tooling

| Concern | Tool |
| --- | --- |
| Build | `tsdown` in workspace mode (`tsdown.config.ts`): unbundled ESM, declarations, `devExports`, publint, attw, unused-dependency check |
| Types | TypeScript 7 (`tsc -p` per package), `isolatedDeclarations` |
| Lint | Oxlint, type-aware (`.oxlintrc.json`): strict categories, `func-style`, React, a11y, and imports |
| Format | Oxfmt (`.oxfmtrc.json`) |
| Docs & component tests | Storybook 10 (`apps/storybook`); stories run as Vitest browser tests in Chromium |
| End-to-end | Playwright (`apps/<app>/e2e`) |

### Workspace source resolution

Inside the repository, `exports` point at `src/` (tsdown `devExports`), so apps, Storybook, tests and type
checks use sources directly with no build step. `publishConfig.exports` points at `dist/` and replaces them
on publish. `pnpm build` runs tsdown for every package.

### Commands (from the repository root)

- `pnpm check`: type-check every package
- `pnpm lint` / `pnpm format`: Oxlint and Oxfmt
- `pnpm test`: unit tests and story tests (`cd apps/storybook && pnpm exec vitest run --project storybook ../../packages/<pkg>` for a single package)
- `pnpm build`: tsdown for all packages
- `pnpm dev` starts the apps from the workspace root. Run the same command in an app directory to start just that app.
- `pnpm build:apps` / `pnpm test:e2e`: build the apps or run their Playwright suites
- `pnpm storybook`: interactive Storybook on port 6006
- `pnpm verify`: everything, in CI order
