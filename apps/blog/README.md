# Field Notes

Run `pnpm dev` in this folder to open the blog on port 5175. Run `pnpm build` to write the archive and each article as static HTML in `dist/`. The [Field Notes story](https://nmnmcc.github.io/metro/?path=/story/demo-apps--field-notes) runs that same build.

Add articles in [src/posts.ts](src/posts.ts). Put the newest date first. Give each article a unique slug with words joined by hyphens. The build writes `posts/<slug>/index.html` for each article.

The home page uses a featured photo and title to lead into the articles. It also has a searchable archive. Search covers titles, topics, and the full text. The URL keeps the filters. When readers go back, the article link helps restore their place and focus. The table of contents uses native anchor links. A static host can open an article or section directly.

Wide pages use the Metro Page guides with a 120 px start margin and content starting at 140 px. At 60em or wider, the article text sits beside the photo and table of contents, and archive search shares a row with the topics. Below 60em, the article text and table of contents stack. Below 48em, the featured story uses one column. On phones the page uses Metro phone titles and spacing. The archive has five articles, so it uses a searchable list.

- For navigation within the site, the browser uses cross-document view transitions. The old view fades out over 167 ms. The new page enters from the end of the reading direction over 1000 ms. The browser handles fast repeat navigation. With reduced motion, the page changes at once.
- When readers type a search term or change the topic, Metro animates the archive list as it changes. Removed items fade out, items that stay move, and new ones fade in. A new filter stops any earlier motion it replaces. With reduced motion, the new results appear at once.
- With JavaScript off, the home page shows the full archive. Every article, table of contents link, and photo still works. Live search and filters need JavaScript.

Run `pnpm test:e2e` to check the production build, page links, search, static HTML, narrow layouts, and accessibility.

ImageGen made the [cover photo](public/images/city-passage.jpg). The prompt asked for a natural, realistic photo to use as a wide 3:2 cover for a modern city walking journal. It called for a quiet footpath through a modern neighborhood at walking height, framed closely with room to breathe. Pale gray concrete columns with the marks of their wooden forms and the edge of a building fill the left and front. A plane of muted deep rust red painted concrete fills the middle and right. The path leads toward daylight and a small leafy tree that looks at home at the far end. Warm, hard light late in the day casts strong diagonal shadows across the pavement. The buildings should look simple and well built, with real textures, like a commissioned photo of modern architecture. Keep the red wall and the point where the path seems to meet in the center right so they stay in a small phone crop. Use neutral gray, charcoal shadows, rust red, and a little natural green. Leave out people, letters, signs, cars, logos, borders, and watermarks.
