import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import { createRoot, hydrateRoot } from "react-dom/client";
import { posts } from "./posts.js";
import { Site } from "./site.js";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Field Notes requires a root element.");

const pathPrefix = root.dataset["pathPrefix"] ?? "/";
const slug = root.dataset["post"] ?? /^\/posts\/([^/]+)\/?$/u.exec(location.pathname)?.[1];
const post = slug ? (posts.find((entry) => entry.slug === slug) ?? null) : undefined;
const site = <Site post={post} pathPrefix={pathPrefix} />;

if (root.hasChildNodes()) {
  hydrateRoot(root, site);
} else {
  if (post) document.title = `${post.title} | Field Notes`;
  if (post === null) document.title = "Article not found | Field Notes";
  createRoot(root).render(site);
}
