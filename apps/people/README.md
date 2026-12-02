# People

A Metro re-creation of the Windows 8.1 People app, built with `@nmnmcc/metro`. All names, posts, photos and networks (Friendly, Chirp, Workline, Mailbox) are fictional.

## What it covers

- **Home**: the "People" title with What's new and Me links and a search box (suggestions with pictures). The canvas pans sideways: Favorites as large square photos with the name on a dark strip, then every contact grouped by letter (80 px picture, name, network mark, presence). Semantic Zoom (pinch, Ctrl + wheel, Ctrl + Minus, the zoom-out button or a letter header) shows an A–Z letter grid; letters without contacts are dimmed. Bottom app bar: Online only (filter), Connect, New contact (+ at the end edge).
- **Contact**: large portrait with the latest status, an actions column (Send email, Call, Send message, View and copy addresses, View profile on each network), Connected to (opens Link), About, What's new and Photos as hub sections. Bottom app bar: Favorite and Pin to Start at the start; Edit, Link, Delete (with a confirmation dialog).
- **Edit / New contact**: account, first and last name with expandable name details, company, emails and phones with type pickers and "+ Email/Phone", addresses, and an "Other info" menu for extra fields. Save and Cancel in the header. Drafts survive reloads; contacts persist in `localStorage`.
- **What's new**: a feed that pans sideways (picture, name, text, photo, time, network, likes and comments). The comment button opens a flyout to like and comment. The header menu filters by network.
- **Me**: your profile and accounts, notifications, your posts and photo albums. Albums open in a FlipView.
- **Settings charm** (Win + I or the end-edge hot corners): Options (theme, sort by first or last name, show contacts from each network), Accounts (connect or disconnect networks), About, Privacy.
- **Top app bar**: People, What's new and Me.

## Layouts

| Width | Layout |
| --- | --- |
| ≥ 80em | Wide grid: title baseline 100 px, content top 140 px, start margin 120 px. Hubs pan sideways and fill the height. |
| 500 px to 80em | The same hubs with medium margins. |
| < 500 px (snapped) and phones | One column that scrolls down. Home uses a grouped list whose letter headers open a jump list. Contact, Me and What's new stack their sections. |

The app follows the system light or dark theme by default; Settings → Options → Theme can force Light or Dark (saved locally). The orange-red accent stays in both. Photos keep their colors and favorite name strips keep a dark strip with light text.

## Run

```sh
pnpm --filter @nmnmcc/metro-people dev      # http://localhost:5180
pnpm --filter @nmnmcc/metro-people build
pnpm --filter @nmnmcc/metro-people preview  # http://localhost:5180
```
