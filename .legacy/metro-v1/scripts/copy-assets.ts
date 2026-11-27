import { copyFile } from "node:fs/promises";

const assets = ["styles.css", "styles.css.d.ts"];

await Promise.all(
  assets.map((file) =>
    copyFile(new URL(`../src/${file}`, import.meta.url), new URL(`../dist/${file}`, import.meta.url)),
  ),
);
