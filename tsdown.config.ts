import { defineConfig } from "tsdown";

/**
 * One build definition for every library package (tsdown workspace mode). Each package is built from
 * `src/index.ts` with the options below; `cwd` is the package directory.
 */
export default defineConfig({
  workspace: { include: ["packages/*"] },
  entry: ["src/index.ts"],
  platform: "browser",
  target: "es2023",
  // Mirror the source module graph so consumers tree-shake per component and "use client" stays on the entry.
  unbundle: true,
  sourcemap: true,
  inputOptions: {
    onLog(level, log, handler) {
      // The entry's "use client" directive is preserved in unbundle mode; rolldown warns generically.
      if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
      handler(level, log);
    },
  },
  // Declarations come from oxc's isolated-declarations transform (`isolatedDeclarations` is on in every tsconfig).
  dts: true,
  tsconfig: "tsconfig.json",
  // Stylesheets ship as authored (each package's styles.css @imports its component sheets inside a cascade layer).
  copy: [{ from: "src/**/*.css", to: "dist" }],
  exports: {
    // In the repository, exports point at sources (no build needed for apps, tests or type checks);
    // `publishConfig.exports` gets the dist paths and replaces them on publish.
    devExports: true,
    customExports: (exports, { isPublish }) => ({
      ...exports,
      "./styles.css": isPublish ? "./dist/styles.css" : "./src/styles.css",
    }),
  },
  // Release gates: package.json/exports lint, type resolution for ESM consumers, unused dependencies.
  publint: true,
  attw: { profile: "esm-only", excludeEntrypoints: ["./styles.css"] },
  unused: {
    ignore: {
      // Peers the host app supplies. Every package renders DOM components, so it needs the app's react-dom
      // renderer even when it never imports react-dom. The main package only re-exports the others, so it
      // declares their peers (react, react-dom, @tanstack/react-router) without importing them.
      peerDependencies: ["react", "react-dom", "@tanstack/react-router"],
      // Loaded by `@import` in styles.css. Stylesheets are copied as authored, so the checker never reads them.
      dependencies: ["@fontsource-variable/open-sans"],
    },
  },
});
