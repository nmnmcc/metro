import { CharmsBar, MetroProvider, ShellProvider, useEvent } from "@nmnmcc/metro";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { Reader } from "./reader.js";
import { findDocument } from "./registry.js";
import { SettingsPanes, settingsEntries } from "./settings.js";
import type { SettingsName } from "./settings.js";
import { Start } from "./start.js";
import { closeDocument, touchRecent, useReaderData } from "./store.js";

const home = "#/";
const docPrefix = "#/doc/";
/** Reader's brand red, also the color of its launch tile. */
const brand = "#b4262b";

interface Location {
  readonly hash: string;
  readonly depth: number;
  readonly returnFocus: string | null;
}

function readLocation(): Location {
  const entry: unknown = history.state;
  const depth =
    typeof entry === "object" && entry !== null && "readerDepth" in entry && typeof entry.readerDepth === "number"
      ? entry.readerDepth
      : 0;
  const returnFocus =
    typeof entry === "object" && entry !== null && "readerFocus" in entry && typeof entry.readerFocus === "string"
      ? entry.readerFocus
      : null;
  return {
    hash: window.location.hash || home,
    depth: Number.isSafeInteger(depth) && depth > 0 ? depth : 0,
    returnFocus,
  };
}

function documentId(hash: string): string | null {
  if (!hash.startsWith(docPrefix)) return null;
  try {
    return decodeURIComponent(hash.slice(docPrefix.length));
  } catch {
    return null;
  }
}

function Routes({ onSettings }: { onSettings: (pane: SettingsName | null) => void }): ReactElement {
  const { data } = useReaderData();
  const [location, setLocation] = useState(readLocation);

  useEffect(() => {
    const changed = (): void => {
      setLocation(readLocation());
      onSettings(null);
    };
    window.addEventListener("popstate", changed);
    window.addEventListener("hashchange", changed);
    return () => {
      window.removeEventListener("popstate", changed);
      window.removeEventListener("hashchange", changed);
    };
  }, [onSettings]);

  const navigate = useEvent((hash: string, replace = false) => {
    if (hash === location.hash) return;
    const depth = replace ? location.depth : location.depth + 1;
    if (replace) history.replaceState({ readerDepth: depth }, "", hash);
    else history.pushState({ readerDepth: depth }, "", hash);
    setLocation({ hash, depth, returnFocus: null });
    onSettings(null);
  });

  const id = documentId(location.hash);
  const doc = id === null ? undefined : findDocument(id);

  useEffect(() => {
    if (doc) touchRecent(doc.id);
    else if (location.hash !== home) navigate(home, true);
  }, [doc, location.hash, navigate]);

  const openDocs = data.open.flatMap((entry) => {
    const found = findDocument(entry);
    return found ? [found] : [];
  });

  if (!doc) {
    return (
      <Start
        onOpen={(target, source) => {
          history.replaceState({ readerDepth: location.depth, readerFocus: source }, "", location.hash);
          navigate(`${docPrefix}${encodeURIComponent(target)}`);
        }}
        returnFocus={location.returnFocus}
        back={location.depth > 0 ? () => history.back() : undefined}
      />
    );
  }

  const close = (target: string): void => {
    closeDocument(target);
    if (target !== doc.id) return;
    const next = openDocs.find((entry) => entry.id !== target);
    if (next) navigate(`${docPrefix}${encodeURIComponent(next.id)}`, true);
    else if (location.depth > 0) history.back();
    else navigate(home, true);
  };

  return (
    <Reader
      key={doc.id}
      doc={doc}
      openDocs={openDocs.some((entry) => entry.id === doc.id) ? openDocs : [...openDocs, doc]}
      onSwitch={(target) => navigate(`${docPrefix}${encodeURIComponent(target)}`, true)}
      onClose={close}
      onBrowse={() => navigate(home)}
    />
  );
}

/** Reader: open documents, read them on a dark surround, and keep highlights, notes and bookmarks. */
export default function App(): ReactElement {
  const [pane, setPane] = useState<SettingsName | null>(null);
  const { data } = useReaderData();
  return (
    <MetroProvider accent={brand} theme={data.options.theme} platform="auto" className="reader-app">
      <ShellProvider
        appName="Reader"
        charms={{
          settings: {
            entries: settingsEntries.map(([id, label]) => ({ id, label, onSelect: () => setPane(id) })),
          },
        }}
      >
        <Routes onSettings={setPane} />
        <SettingsPanes pane={pane} onPaneChange={setPane} />
        <CharmsBar />
      </ShellProvider>
    </MetroProvider>
  );
}
