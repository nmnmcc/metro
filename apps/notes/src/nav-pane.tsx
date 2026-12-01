import { TextField } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { enterPage, startPanelMotion } from "@nmnmcc/metro-motion";
import { ContextMenu, MenuItem } from "@nmnmcc/metro-overlays";
import { useLayoutEffect, useRef } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";

import { Glyph } from "./glyphs.js";
import type { Notebook, NotePage, NotesData, Section } from "./model.js";
import { locatePage, pageLabel, pageText } from "./model.js";

export interface NavState {
  readonly notebookId: string;
  readonly sectionId: string;
  readonly left: "notebooks" | "sections";
  readonly right: "pages" | "recent" | "search";
  readonly query: string;
}

export type PageCommand = "rename" | "delete" | "subpage" | "pin";
export type GroupCommand = "rename" | "delete" | "color";

export interface NavPaneProps {
  readonly data: NotesData;
  readonly nav: NavState;
  readonly onNav: (nav: NavState) => void;
  /** Narrow screens show one column at a time. */
  readonly column: "both" | "left" | "right";
  readonly currentPageId: string;
  readonly onOpenPage: (pageId: string) => void;
  readonly onShowPages: () => void;
  readonly onBack: (() => void) | null;
  readonly onAddPage: () => void;
  readonly onAddSection: () => void;
  readonly onAddNotebook: () => void;
  readonly onPageCommand: (command: PageCommand, page: NotePage) => void;
  readonly onSectionCommand: (command: GroupCommand, section: Section) => void;
  readonly onNotebookCommand: (command: GroupCommand, notebook: Notebook) => void;
  readonly searchRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  /** How the pane arrives: sliding in from the start edge, entering as a new screen, or not at all. */
  readonly entrance: "panel" | "screen" | null;
}

function sectionStyle(color: string): MetroStyle {
  return { "--section": color };
}

function snippet(text: string, query: string): string {
  const index = text.toLocaleLowerCase().indexOf(query);
  if (index < 0) return text.slice(0, 90);
  const start = Math.max(0, index - 30);
  return `${start > 0 ? "…" : ""}${text.slice(start, index + query.length + 60)}`;
}

function Header({
  back,
  title,
  children,
}: {
  back: { label: string; onClick: () => void } | null;
  title: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <div className="nav-head">
      {back && (
        <button type="button" className="nav-back metro-target" aria-label={back.label} onClick={back.onClick}>
          <span className="nav-back-ring">
            <Icon name="back" />
          </span>
        </button>
      )}
      <h2 className="nav-title" title={title}>
        {title}
      </h2>
      {children}
    </div>
  );
}

export function NavPane({
  data,
  nav,
  onNav,
  column,
  currentPageId,
  onOpenPage,
  onShowPages,
  onBack,
  onAddPage,
  onAddSection,
  onAddNotebook,
  onPageCommand,
  onSectionCommand,
  onNotebookCommand,
  searchRef,
  entrance,
}: NavPaneProps): ReactElement {
  const paneRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = paneRef.current;
    if (!element || !entrance) return;
    if (entrance === "panel") {
      const motion = startPanelMotion(element, "start", true);
      return () => motion.cancel();
    }
    const controller = new AbortController();
    void enterPage([element], { signal: controller.signal });
    return () => controller.abort();
  }, [entrance]);
  const notebook = data.notebooks.find((entry) => entry.id === nav.notebookId) ?? data.notebooks[0];
  const section = notebook?.sections.find((entry) => entry.id === nav.sectionId) ?? notebook?.sections[0];
  const listRef = useRef<HTMLUListElement>(null);
  const query = nav.query.trim().toLocaleLowerCase();

  const left =
    nav.left === "notebooks" || !notebook ? (
      <section className="nav-column nav-column--left" aria-label="Notebooks">
        <Header back={null} title="Notebooks" />
        <div className="nav-scroll">
          <button
            type="button"
            className="nav-row nav-row--recent"
            aria-current={nav.right === "recent" ? "true" : undefined}
            onClick={() => {
              onNav({ ...nav, right: "recent" });
              onShowPages();
            }}
          >
            <Icon name="clock" />
            <span className="nav-row-name">Recent notes</span>
          </button>
          <ul className="nav-list">
            {data.notebooks.map((entry) => (
              <li key={entry.id}>
                <ContextMenu
                  label={`${entry.name} notebook`}
                  items={
                    <>
                      <MenuItem onClick={() => onNotebookCommand("rename", entry)}>Rename notebook</MenuItem>
                      <MenuItem onClick={() => onNotebookCommand("color", entry)}>Change color</MenuItem>
                      <MenuItem onClick={() => onNotebookCommand("delete", entry)} disabled={data.notebooks.length < 2}>
                        Delete notebook
                      </MenuItem>
                    </>
                  }
                >
                  <button
                    type="button"
                    className="nav-row nav-row--notebook"
                    style={sectionStyle(entry.color)}
                    aria-current={entry.id === notebook?.id ? "true" : undefined}
                    onClick={() =>
                      onNav({
                        ...nav,
                        notebookId: entry.id,
                        sectionId: entry.sections[0]?.id ?? "",
                        left: "sections",
                        right: "pages",
                      })
                    }
                  >
                    <span className="nav-notebook-cover" aria-hidden="true">
                      <Glyph name="notebook" />
                    </span>
                    <span className="nav-row-name">{entry.name}</span>
                    <span className="nav-row-count">
                      {entry.sections.length} {entry.sections.length === 1 ? "section" : "sections"}
                    </span>
                  </button>
                </ContextMenu>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" className="nav-add" onClick={onAddNotebook}>
          <Icon name="add" />
          Notebook
        </button>
      </section>
    ) : (
      <section className="nav-column nav-column--left" aria-label={`${notebook.name} sections`}>
        <Header
          back={{ label: "Notebooks", onClick: () => onNav({ ...nav, left: "notebooks" }) }}
          title={notebook.name}
        />
        <div className="nav-scroll">
          <ul className="nav-list">
            {notebook.sections.map((entry) => (
              <li key={entry.id}>
                <ContextMenu
                  label={`${entry.name} section`}
                  items={
                    <>
                      <MenuItem onClick={() => onSectionCommand("rename", entry)}>Rename section</MenuItem>
                      <MenuItem onClick={() => onSectionCommand("color", entry)}>Change color</MenuItem>
                      <MenuItem
                        onClick={() => onSectionCommand("delete", entry)}
                        disabled={notebook.sections.length < 2}
                      >
                        Delete section
                      </MenuItem>
                    </>
                  }
                >
                  <button
                    type="button"
                    className="nav-row nav-row--section"
                    style={sectionStyle(entry.color)}
                    aria-current={entry.id === section?.id && nav.right === "pages" ? "true" : undefined}
                    onClick={() => {
                      onNav({ ...nav, sectionId: entry.id, right: "pages", query: "" });
                      onShowPages();
                    }}
                  >
                    <span className="nav-tab" aria-hidden="true" />
                    <span className="nav-row-name">{entry.name}</span>
                  </button>
                </ContextMenu>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" className="nav-add" onClick={onAddSection}>
          <Icon name="add" />
          Section
        </button>
      </section>
    );

  let rightTitle = section?.name ?? "";
  let rightBody: ReactNode = null;
  if (nav.right === "recent") {
    rightTitle = "Recent notes";
    const pages = data.recent.flatMap((id) => {
      const found = locatePage(data, id);
      return found ? [found] : [];
    });
    rightBody = (
      <ul className="nav-list nav-list--pages" ref={listRef}>
        {pages.map(({ page, section: home, notebook: book }) => (
          <li key={page.id}>
            <button
              type="button"
              className="nav-page nav-page--detailed"
              style={sectionStyle(home.color)}
              aria-current={page.id === currentPageId ? "page" : undefined}
              onClick={() => onOpenPage(page.id)}
            >
              <span className="nav-page-title">{pageLabel(page)}</span>
              <span className="nav-page-detail">
                {book.name} › {home.name}
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  } else if (nav.right === "search") {
    rightTitle = "Search";
    const results = query
      ? data.notebooks.flatMap((book) =>
          book.sections.flatMap((home) =>
            home.pages.flatMap((page) => {
              const text = pageText(page);
              const hit =
                pageLabel(page).toLocaleLowerCase().includes(query) || text.toLocaleLowerCase().includes(query);
              return hit ? [{ page, home, book, text }] : [];
            }),
          ),
        )
      : [];
    rightBody = (
      <>
        <TextField
          ref={searchRef}
          className="nav-search"
          type="search"
          label="Search all notebooks"
          value={nav.query}
          onValueChange={(value) => onNav({ ...nav, query: value })}
        />
        <output className="nav-results">
          {query
            ? results.length === 0
              ? "No pages found."
              : `${results.length} ${results.length === 1 ? "page" : "pages"} found`
            : ""}
        </output>
        <ul className="nav-list nav-list--pages">
          {results.map(({ page, home, book, text }) => (
            <li key={page.id}>
              <button
                type="button"
                className="nav-page nav-page--detailed"
                style={sectionStyle(home.color)}
                aria-current={page.id === currentPageId ? "page" : undefined}
                onClick={() => onOpenPage(page.id)}
              >
                <span className="nav-page-title">{pageLabel(page)}</span>
                <span className="nav-page-detail">
                  {book.name} › {home.name}
                </span>
                <span className="nav-page-snippet">{snippet(text, query)}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (section) {
    rightBody = (
      <ul className="nav-list nav-list--pages" ref={listRef}>
        {section.pages.map((page, index) => (
          <li key={page.id} data-subpage={page.subpage || undefined}>
            <ContextMenu
              label={`${pageLabel(page)} page`}
              items={
                <>
                  <MenuItem onClick={() => onPageCommand("rename", page)}>Rename page</MenuItem>
                  <MenuItem onClick={() => onPageCommand("subpage", page)} disabled={index === 0 && !page.subpage}>
                    {page.subpage ? "Promote subpage" : "Make subpage"}
                  </MenuItem>
                  <MenuItem onClick={() => onPageCommand("pin", page)}>
                    {page.pinned ? "Unpin from Start" : "Pin to Start"}
                  </MenuItem>
                  <MenuItem onClick={() => onPageCommand("delete", page)}>Delete page</MenuItem>
                </>
              }
            >
              <button
                type="button"
                className="nav-page"
                aria-current={page.id === currentPageId ? "page" : undefined}
                onClick={() => onOpenPage(page.id)}
              >
                <span className="nav-page-title">{pageLabel(page)}</span>
                {page.pinned && <Icon name="pin" label="Pinned" className="nav-page-pin" />}
              </button>
            </ContextMenu>
          </li>
        ))}
      </ul>
    );
  }

  const right = (
    <section
      className="nav-column nav-column--right"
      aria-label={nav.right === "pages" ? `${rightTitle} pages` : rightTitle}
      style={nav.right === "pages" && section ? sectionStyle(section.color) : undefined}
      data-mode={nav.right}
    >
      <Header
        back={
          column === "right" && onBack
            ? { label: nav.right === "pages" ? `${notebook?.name ?? ""} sections` : "Notebooks", onClick: onBack }
            : null
        }
        title={rightTitle}
      >
        <button
          type="button"
          className="nav-tool metro-target"
          aria-label={nav.right === "search" ? "Close search" : "Search all notebooks"}
          aria-pressed={nav.right === "search"}
          onClick={() => {
            if (nav.right === "search") onNav({ ...nav, right: "pages", query: "" });
            else {
              onNav({ ...nav, right: "search" });
              onShowPages();
              requestAnimationFrame(() => searchRef.current?.focus());
            }
          }}
        >
          <Icon name={nav.right === "search" ? "close" : "search"} />
        </button>
      </Header>
      <div className="nav-scroll">{rightBody}</div>
      {nav.right === "pages" && (
        <button type="button" className="nav-add" onClick={onAddPage}>
          <Icon name="add" />
          Page
        </button>
      )}
    </section>
  );

  return (
    <nav ref={paneRef} id="notes-nav" className="nav" aria-label="Notebooks, sections and pages" data-column={column}>
      {column !== "right" && left}
      {column !== "left" && right}
    </nav>
  );
}
