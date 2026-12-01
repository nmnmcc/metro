# Mail

A study of the Windows 8.1 Mail app built with Metro for the web. Two fictional accounts (Lumen and Harbor Studio) hold realistic, made-up mail: conversations with attachments, newsletters, social notifications, junk, drafts and sent items. Photos come from `apps/shared/photos`; everything else is drawn with CSS and Remix Icon.

## What it covers

- **Folder pane** (dark, accent-tinted): account name and address, Inbox with its unread count, Favorites (people), Quick views (Flagged, Newsletters, Social updates), a Folders page (Drafts, Sent items, Outbox, Junk, Deleted items, Archive and user folders) and an account switcher at the bottom.
- **Message list**: sender, subject, a preview line and the date (time today, weekday this week, then a short date). Unread mail has an accent bar and an accent subject. Flag, attachment and importance marks; hover shows a check box plus Flag and Delete; Ctrl/Shift-click, right-click and Space select several messages.
- **Reading pane**: subject, sender picture, To/Cc, the full date, attachment tiles, blocked external pictures with a Download pictures link, Junk and draft banners. New, Respond (Reply, Reply all, Forward) and Delete sit at the top end.
- **Bottom app bar** (right-click or the corner entry point): Select all, Move (switches the folder pane into a Move to picker), Sweep, Junk / Not junk, Mark read / unread and Flag at the start; Pin to Start and Sync at the end.
- **Compose**: full-screen. From, To and Cc with contact suggestions, Show more for Bcc and Priority, subject and message, Send and Delete draft at the top end. The app bar has Font, Bold, Italic, Underline, Text color, Emoji, Hyperlink, Attachments (file picker), Undo, Redo and More. Drafts save on their own and show in Drafts; sent mail passes through Outbox into Sent items.
- **Settings charm**: Accounts (name, download schedule, notifications), Options (theme, notifications, external images, signature), About and Privacy.
- **Light and dark themes**: the app follows the system by default; Options → Theme picks Use system setting, Light or Dark and is saved locally. The folder pane stays dark and accent-tinted in both themes.
- **Keyboard**: Ctrl+N new, Ctrl+R reply, Ctrl+Shift+R reply all, Ctrl+F forward, Delete, Insert flag, Ctrl+Q read, Ctrl+U unread, Ctrl+J junk, F5 sync, Ctrl+Enter send, arrow keys in the list.

## Layouts

| Width | Layout |
| --- | --- |
| 1024 px and wider | Folder pane, message list and reading pane side by side. |
| 501–1023 px | Message list and reading pane; Folders opens the folder pane. |
| 500 px and narrower, and phones | One column: folders → list → message, with Back. |

Everything is kept in `localStorage` under `metro-mail.v1`. About → Reset the mailbox starts over.

## Run

```sh
pnpm --filter @nmnmcc/metro-forum dev       # http://localhost:5176
pnpm --filter @nmnmcc/metro-forum build
pnpm --filter @nmnmcc/metro-forum test:e2e
```
