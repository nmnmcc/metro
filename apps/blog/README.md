# Field Notes

在此目录运行 `pnpm dev`，默认端口为 5175。用 `pnpm build` 将归档和每篇文章构建为 `dist/` 中的静态 HTML。

在 [src/posts.ts](src/posts.ts) 中添加文章。按发布日期从新到旧排列，并为每篇文章填写唯一的短横线分隔 slug。构建会生成对应的 `posts/<slug>/index.html`。

首页以专题照片和标题引导阅读，并提供可搜索的归档。搜索索引包括标题、主题与正文。筛选条件写入地址，返回时根据文章链接恢复视口与焦点。文章目录使用原生锚点，静态托管下可直接打开单篇文章和文章内章节。

宽屏沿用 Metro Page 的 120px 起始线和 140px 内容线。可用宽度达到 60em 时，文章正文与侧边照片、目录并列，归档搜索与主题同排。低于此宽度时，正文与目录纵向排列。首页专题在 48em 以下改为单列。手机沿用 Metro 的手机标题和间距。归档只有五篇文章，直接提供可搜索的列表。

- 同源页面导航使用浏览器的跨文档视图过渡。旧画面用 167ms 淡出，新画面用 1000ms 从阅读结束一侧进入。浏览器管理快速连续导航。启用减少动态效果时使用即时导航。
- 输入关键词或切换主题时，归档用 Metro 的集合过渡同步更新条目。移出的条目淡出，保留的条目移动到新位置，新条目淡入。再次筛选会取消受到影响的旧过渡。减少动态效果时立即显示结果。
- 禁用 JavaScript 时，首页显示完整归档，每篇文章、目录链接和照片仍可使用。即时搜索和筛选需要 JavaScript。

运行 `pnpm test:e2e` 可验证生产构建、跨页导航、搜索、静态 HTML、窄屏和无障碍状态。

[专题封面](public/images/city-passage.jpg) 由内置 ImageGen 生成，提示词如下。

> Use case: photorealistic-natural. Asset type: landscape editorial cover photograph for Field Notes, a modern city walking journal. A quiet pedestrian passage through a modern neighborhood, seen at walking height. Left and foreground: tactile pale-gray board-formed concrete columns and the edge of a building, closely framed yet open. Middle and right: one architectural plane of deep muted rust red painted concrete and a path continuing toward daylight, with a small naturally placed leafy tree at the far end. Hard but warm late-afternoon light makes expressive diagonal shadows across the pavement. Clean restrained architecture, credible construction details, true-to-life texture, like a commissioned contemporary architecture photo. Wide horizontal 3:2 framing. Put the red wall and vanishing point within the center-right part of the frame so they survive a modest crop on mobile. Neutral gray, charcoal shadow, rust red, and a little natural green. No people, lettering, signs, cars, logos, borders, or watermark.
