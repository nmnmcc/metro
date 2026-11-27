import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import type { Post } from "../src/posts.js";
import type * as StaticModule from "../src/static.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist");
const index = join(output, "index.html");
const template = await readFile(index, "utf8");
const server = await createServer({
  root,
  server: { middlewareMode: true, watch: null, ws: false },
  appType: "custom",
});

try {
  const source: unknown = await server.ssrLoadModule("/src/static.tsx");
  if (!isStaticModule(source)) throw new Error("The blog's static entry must export articles and a renderer.");
  const { posts, renderPage } = source;
  const slugs = new Set<string>();
  for (const { slug } of posts) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug) || slugs.has(slug)) {
      throw new Error(`Invalid or repeated article slug: ${slug}`);
    }
    slugs.add(slug);
  }
  await writeFile(index, page(template, renderPage(undefined, "./"), "./"));
  await Promise.all(
    posts.map(async (post) => {
      const directory = join(output, "posts", post.slug);
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, "index.html"), page(template, renderPage(post, "../../"), "../../", post));
    }),
  );
  console.log(`Prerendered the archive and ${posts.length} articles in ${output}`);
} finally {
  await server.close();
}

function isStaticModule(source: unknown): source is typeof StaticModule {
  return (
    typeof source === "object" &&
    source !== null &&
    "posts" in source &&
    Array.isArray(source.posts) &&
    "renderPage" in source &&
    typeof source.renderPage === "function"
  );
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function page(html: string, content: string, pathPrefix: string, post?: Post): string {
  const metadata = post
    ? html
        .replace("<title>Field Notes</title>", () => `<title>${escapeHtml(post.title)} | Field Notes</title>`)
        .replace(
          /name="description" content="[^"]*"/u,
          () => `name="description" content="${escapeHtml(post.description)}"`,
        )
    : html;
  const postAttribute = post ? ` data-post="${escapeHtml(post.slug)}"` : "";
  return metadata
    .replaceAll(/(href|src)="\.\/assets\//gu, (_match, attribute: string) => `${attribute}="${pathPrefix}assets/`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root" data-path-prefix="${pathPrefix}"${postAttribute}>${content}</div>`,
    );
}
