import { Button, FlipView, Link, Page } from "@nmnmcc/metro";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ReactElement, RefObject } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import { albums, networkName, photo, photoDescriptions } from "./data.js";
import { ContactTile, PeopleSearch, matchingContacts } from "./home.js";
import { moveBetweenCells, useNarrow } from "./layout.js";
import { href, useNavigation } from "./router.js";
import { displayName, findContact, setLinked, usePeople, visibleContacts } from "./store.js";

export function SearchPage({
  query,
  pageRef,
}: {
  query: string;
  pageRef: RefObject<HTMLElement | null>;
}): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const results = useMemo(() => matchingContacts(visibleContacts(people), query), [people, query]);
  return (
    <Page
      ref={pageRef}
      className={narrow ? "people-page people-search-page people-page--narrow" : "people-page people-search-page"}
      title={`Results for “${query}”`}
      appTitle="People"
      animate={false}
      back={navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined}
      utilities={
        <>
          {!navigation.canGoBack && <Link href={href.home}>All contacts</Link>}
          <PeopleSearch />
        </>
      }
    >
      <title>{`Results for ${query} - People`}</title>
      <output className="people-result-count">
        {results.length === 1 ? "1 contact" : `${results.length} contacts`}
      </output>
      {results.length > 0 ? (
        <div className={narrow ? "people-result-list" : "people-result-grid"} onKeyDown={moveBetweenCells}>
          {results.map((contact) => (
            <ContactTile key={contact.id} contact={contact} />
          ))}
        </div>
      ) : (
        <p className="people-empty">No results for “{query}”. Check the spelling or try a different name.</p>
      )}
    </Page>
  );
}

export function AlbumPage({
  id,
  index,
  pageRef,
}: {
  id: string;
  index: number;
  pageRef: RefObject<HTMLElement | null>;
}): ReactElement {
  const navigation = useNavigation();
  const people = usePeople();
  const album = albums.find((item) => item.id === id);
  const owner = album ? findContact(people, album.owner) : undefined;
  const back = navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined;
  if (!album || !owner || (owner.account !== "mailbox" && !people.settings.connected.includes(owner.account))) {
    return (
      <Page
        ref={pageRef}
        className="people-page"
        title="Album not found"
        animate={false}
        back={back}
        utilities={!back && <Link href={href.home}>People</Link>}
      >
        <title>Album not found - People</title>
        <p className="people-empty">This album is no longer shared with you.</p>
      </Page>
    );
  }
  return (
    <Page
      ref={pageRef}
      className="people-page people-album-page"
      title={album.title}
      appTitle={displayName(owner)}
      animate={false}
      back={back}
      utilities={
        !back && (
          <Link href={album.owner === "me" ? href.me : href.contact(album.owner)}>
            {album.owner === "me" ? "Me" : displayName(owner)}
          </Link>
        )
      }
    >
      <title>{`${album.title} - People`}</title>
      <p className="people-muted people-album-owner">
        {album.owner === "me" ? "Your photos" : displayName(owner)} · {album.photos.length} photos
      </p>
      <FlipView
        className="people-flip"
        label={album.title}
        items={album.photos}
        getKey={(name, at) => `${name}-${at.toString()}`}
        defaultValue={Math.min(index, album.photos.length - 1)}
        indicator
        positionLabel={(position, total) => `Photo ${position} of ${total}`}
        renderItem={(name) => (
          <img className="people-flip-photo" src={photo(name)} alt={photoDescriptions[name]} draggable={false} />
        )}
      />
    </Page>
  );
}

export function LinkPage({ id, pageRef }: { id: string; pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const contact = findContact(people, id);
  const nextFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    const target = nextFocus.current;
    if (target === null) return;
    nextFocus.current = null;
    const page = pageRef.current;
    const button = page?.querySelector<HTMLElement>(`[data-metro-focus="${CSS.escape(target)}"]`);
    (button ?? page?.querySelector<HTMLElement>("[data-people-link-done]"))?.focus();
  });

  const changeLink = (other: string, linked: boolean): void => {
    nextFocus.current = `${linked ? "unlink" : "link"}-${other}`;
    setLinked(id, other, linked);
  };

  const back = navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined;
  if (!contact || id === "me") {
    return (
      <Page
        ref={pageRef}
        className="people-page"
        title="Contact not found"
        animate={false}
        back={back}
        utilities={!back && <Link href={href.home}>All contacts</Link>}
      >
        <title>Contact not found - People</title>
        <p className="people-empty">This contact may have been deleted.</p>
      </Page>
    );
  }
  const linked = contact.linked.flatMap((other) => {
    const found = findContact(people, other);
    return found ? [found] : [];
  });
  const suggestions = people.contacts.filter(
    (other) =>
      other.id !== contact.id &&
      !contact.linked.includes(other.id) &&
      ((contact.last && other.last === contact.last) ||
        (contact.first && other.first === contact.first) ||
        (contact.company && other.company === contact.company)),
  );
  const name = displayName(contact);
  return (
    <Page
      ref={pageRef}
      className="people-page people-link-page"
      title="Linked profiles"
      appTitle="People"
      animate={false}
      back={back}
      utilities={!back && <Link href={href.contact(id)}>{name}</Link>}
    >
      <title>{`Linked profiles for ${name} - People`}</title>
      <div className="people-link-columns">
        <section aria-labelledby="people-linked-heading">
          <h2 id="people-linked-heading" className="people-section-title">
            {name}
          </h2>
          <p className="people-muted">Linked profiles appear in the contact’s Connected to section.</p>
          <ul className="people-link-list">
            <li className="people-link-row">
              <Portrait contact={contact} size={60} />
              <span className="people-link-text">
                <span>{name}</span>
                <NetworkMark network={contact.account} label />
              </span>
            </li>
            {linked.map((other) => (
              <li key={other.id} className="people-link-row">
                <Portrait contact={other} size={60} />
                <span className="people-link-text">
                  <a href={href.contact(other.id)}>{displayName(other)}</a>
                  <NetworkMark network={other.account} label />
                </span>
                <Button
                  aria-label={`Unlink ${displayName(other)}`}
                  data-metro-focus={`unlink-${other.id}`}
                  onClick={() => changeLink(other.id, false)}
                >
                  Unlink
                </Button>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="people-suggested-heading">
          <h2 id="people-suggested-heading" className="people-section-title">
            Suggested profiles
          </h2>
          {suggestions.length > 0 ? (
            <ul className="people-link-list">
              {suggestions.map((other) => (
                <li key={other.id} className="people-link-row">
                  <Portrait contact={other} size={60} />
                  <span className="people-link-text">
                    <span>{displayName(other)}</span>
                    <span className="people-muted">{networkName(other.account)}</span>
                  </span>
                  <Button
                    aria-label={`Link ${displayName(other)}`}
                    data-metro-focus={`link-${other.id}`}
                    onClick={() => changeLink(other.id, true)}
                  >
                    Link
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="people-muted">
              We couldn&apos;t find any other profiles that might belong to {contact.first || name}.
            </p>
          )}
          <Button variant="accent" data-people-link-done="" onClick={() => navigation.returnTo(href.contact(id))}>
            Done
          </Button>
        </section>
      </div>
    </Page>
  );
}
