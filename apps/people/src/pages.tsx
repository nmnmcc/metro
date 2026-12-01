import { Button, FlipView, Page } from "@nmnmcc/metro";
import { useMemo } from "react";
import type { ReactElement, RefObject } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import { albums, networkName, photo } from "./data.js";
import { ContactTile, PeopleSearch } from "./home.js";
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
  const text = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      visibleContacts(people).filter((contact) =>
        [
          displayName(contact),
          contact.company,
          contact.jobTitle,
          contact.nickname,
          ...contact.emails.map((email) => email.value),
        ].some((value) => value.toLowerCase().includes(text)),
      ),
    [people, text],
  );
  return (
    <Page
      ref={pageRef}
      className="people-page people-search-page"
      title={`Results for “${query}”`}
      appTitle="People"
      animate={false}
      back={{ label: "Back", onBack: navigation.back }}
      utilities={<PeopleSearch />}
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
  if (!album) {
    return (
      <Page
        ref={pageRef}
        className="people-page"
        title="Album not found"
        animate={false}
        back={{ label: "Back", onBack: navigation.back }}
      >
        <p className="people-empty">This album is no longer shared with you.</p>
      </Page>
    );
  }
  return (
    <Page
      ref={pageRef}
      className="people-page people-album-page"
      title={album.title}
      appTitle={owner ? displayName(owner) : "People"}
      animate={false}
      back={{ label: "Back", onBack: navigation.back }}
    >
      <title>{`${album.title} - People`}</title>
      <p className="people-muted people-album-owner">
        {owner && (album.owner === "me" ? "Your photos" : displayName(owner))} · {album.photos.length} photos
      </p>
      <FlipView
        className="people-flip"
        label={album.title}
        items={album.photos}
        getKey={(name, at) => `${name}-${at.toString()}`}
        defaultValue={Math.min(index, album.photos.length - 1)}
        indicator
        positionLabel={(position, total) => `Photo ${position} of ${total}`}
        renderItem={(name) => <img className="people-flip-photo" src={photo(name)} alt="" draggable={false} />}
      />
    </Page>
  );
}

export function LinkPage({ id, pageRef }: { id: string; pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const contact = findContact(people, id);
  if (!contact || id === "me") {
    return (
      <Page
        ref={pageRef}
        className="people-page"
        title="Contact not found"
        animate={false}
        back={{ label: "Back", onBack: navigation.back }}
      >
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
      back={{ label: "Back", onBack: navigation.back }}
    >
      <title>{`Linked profiles for ${name} - People`}</title>
      <div className="people-link-columns">
        <section aria-labelledby="people-linked-heading">
          <h2 id="people-linked-heading" className="people-section-title">
            {name}
          </h2>
          <p className="people-muted">Profiles that are linked show up as one contact.</p>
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
                <Button onClick={() => setLinked(contact.id, other.id, false)}>Unlink</Button>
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
                  <Button onClick={() => setLinked(contact.id, other.id, true)}>Link</Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="people-muted">
              We couldn&apos;t find any other profiles that might belong to {contact.first || name}.
            </p>
          )}
          <Button variant="accent" onClick={navigation.back}>
            Done
          </Button>
        </section>
      </div>
    </Page>
  );
}
