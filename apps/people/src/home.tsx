import {
  AppBar,
  AppBarButton,
  AppBarToggleButton,
  GroupedList,
  Hub,
  HubSection,
  Icon,
  Page,
  PanRegion,
  SearchField,
  SemanticZoom,
  useTilt,
} from "@nmnmcc/metro";
import type { ItemGroup, SearchResultSuggestion, SearchSuggestion } from "@nmnmcc/metro";
import { useMemo, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import type { Contact } from "./data.js";
import { useNarrow } from "./layout.js";
import { href, useNavigation } from "./router.js";
import { useOpenSettings } from "./settings.js";
import { displayName, groupKey, patch, updateSettings, usePeople, visibleContacts } from "./store.js";

const letters = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];

export function useContactGroups(): { favorites: Contact[]; groups: ItemGroup<Contact>[]; all: Contact[] } {
  const people = usePeople();
  return useMemo(() => {
    const all = visibleContacts(people);
    const order = people.settings.sortBy;
    return {
      all,
      favorites: all.filter((contact) => contact.favorite),
      groups: letters.map((letter) => ({
        key: letter,
        label: letter,
        items: all.filter((contact) => groupKey(contact, order) === letter),
      })),
    };
  }, [people]);
}

function suggestion(contact: Contact): SearchResultSuggestion {
  const result: SearchResultSuggestion = {
    kind: "result",
    id: contact.id,
    text: displayName(contact),
    detail: [contact.company, contact.emails[0]?.value].find(Boolean) ?? "",
  };
  return contact.portrait ? patch(result, { image: contact.portrait }) : result;
}

function searchText(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/\p{Mark}/gu, "")
    .toLowerCase();
}

export function matchingContacts(contacts: readonly Contact[], query: string): Contact[] {
  const text = searchText(query.trim());
  if (!text) return [];
  return contacts.filter((contact) =>
    [
      displayName(contact),
      contact.company,
      contact.jobTitle,
      contact.nickname,
      ...contact.emails.map((email) => email.value),
    ].some((value) => searchText(value).includes(text)),
  );
}

export function PeopleSearch(): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const [query, setQuery] = useState(navigation.route.name === "search" ? navigation.route.query : "");
  const suggestions = useMemo<SearchSuggestion[]>(
    () => matchingContacts(visibleContacts(people), query).slice(0, 6).map(suggestion),
    [people, query],
  );
  return (
    <SearchField
      className="people-search"
      id="people-search"
      aria-label="Search people"
      placeholder="Search"
      value={query}
      onValueChange={setQuery}
      suggestions={suggestions}
      suggestionsLabel="Contacts"
      onQuerySubmit={(text) => {
        if (text.trim()) navigation.navigate(href.search(text.trim()));
      }}
      onResultSelect={(result) => navigation.navigate(href.contact(result.id))}
    />
  );
}

export function HeaderLinks(): ReactElement {
  const navigation = useNavigation();
  const current = navigation.route.name;
  return (
    <nav className="people-header-links" aria-label="People">
      <a
        href={href.whatsNew}
        aria-current={current === "whats-new" ? "page" : undefined}
        data-metro-focus="nav-whats-new"
      >
        What&apos;s new
      </a>
      <a href={href.me} aria-current={current === "me" ? "page" : undefined} data-metro-focus="nav-me">
        Me
      </a>
    </nav>
  );
}

export function ContactTile({ contact }: { contact: Contact }): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  const name = displayName(contact);
  return (
    <a
      ref={tilt}
      className="people-tile"
      href={href.contact(contact.id)}
      data-people-cell=""
      data-metro-anchor={`contact-${contact.id}`}
      data-metro-focus={`contact-${contact.id}`}
    >
      <Portrait contact={contact} size={80} />
      <span className="people-tile-text">
        <span className="people-tile-name">{name}</span>
        <span className="people-tile-meta">
          <NetworkMark network={contact.account} />
          {contact.online && <span className="people-online">Online</span>}
        </span>
      </span>
    </a>
  );
}

function FavoriteTile({ contact }: { contact: Contact }): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  return (
    <a
      ref={tilt}
      className="people-favorite"
      href={href.contact(contact.id)}
      data-metro-anchor={`favorite-${contact.id}`}
      data-metro-focus={`favorite-${contact.id}`}
    >
      <Portrait contact={contact} size={250} />
      <span className="people-favorite-name">{displayName(contact)}</span>
    </a>
  );
}

function LetterOverview({ groups, favorites }: { groups: ItemGroup<Contact>[]; favorites: number }): ReactElement {
  return (
    <PanRegion label="Jump to a letter" orientation="horizontal" className="people-overview">
      <ul className="people-letters">
        <li>
          <button
            type="button"
            className="people-letter people-letter--favorites"
            data-metro-anchor="favorites"
            disabled={favorites === 0}
            aria-label="Favorites"
          >
            <Icon name="favorite" />
          </button>
        </li>
        {groups.map((group) => (
          <li key={group.key}>
            <button
              type="button"
              className="people-letter"
              data-metro-anchor={group.key}
              disabled={group.items.length === 0}
              aria-label={
                group.items.length === 0 ? `${group.key}, no contacts` : `${group.key}, ${group.items.length} contacts`
              }
            >
              {group.key}
            </button>
          </li>
        ))}
      </ul>
    </PanRegion>
  );
}

function EmptyContacts({ onlineOnly }: { onlineOnly: boolean }): ReactElement {
  const openSettings = useOpenSettings();
  return (
    <div className="people-empty">
      {onlineOnly ? (
        <p>No one you know is online right now.</p>
      ) : (
        <>
          <p>You don&apos;t have any contacts yet.</p>
          <p>
            <button type="button" className="people-text-button" onClick={() => openSettings("accounts")}>
              Connect to a network
            </button>{" "}
            or <a href={href.create}>add a contact</a>.
          </p>
        </>
      )}
    </div>
  );
}

function WideContacts({ groups, favorites }: { groups: ItemGroup<Contact>[]; favorites: Contact[] }): ReactElement {
  const [zoomedOut, setZoomedOut] = useState(false);
  const filled = groups.filter((group) => group.items.length > 0);
  return (
    <SemanticZoom
      className="people-zoom"
      label="Contacts by letter"
      axis="responsive"
      zoomedOut={zoomedOut}
      onZoomedOutChange={setZoomedOut}
      zoomOutLabel="Show letters"
      overview={<LetterOverview groups={groups} favorites={favorites.length} />}
    >
      <Hub label="All contacts" orientation="horizontal" className="people-home-hub">
        {favorites.length > 0 && (
          <HubSection header="Favorites" value="favorites" className="people-favorites">
            <div className="people-favorite-grid">
              {favorites.map((contact) => (
                <FavoriteTile key={contact.id} contact={contact} />
              ))}
            </div>
          </HubSection>
        )}
        {filled.map((group) => (
          <HubSection
            key={group.key}
            value={group.key}
            className="people-letter-group"
            header={group.label}
            onHeaderClick={() => setZoomedOut(true)}
          >
            <div className="people-contact-grid">
              {group.items.map((contact) => (
                <ContactTile key={contact.id} contact={contact} />
              ))}
            </div>
          </HubSection>
        ))}
      </Hub>
    </SemanticZoom>
  );
}

interface ContactRow {
  readonly key: string;
  readonly contact: Contact;
}

function NarrowContacts({ groups, favorites }: { groups: ItemGroup<Contact>[]; favorites: Contact[] }): ReactElement {
  const { restoredFocus } = useNavigation();
  const all = useMemo<ItemGroup<ContactRow>[]>(
    () =>
      [{ key: "favorites", label: "Favorites", items: favorites }, ...groups].map((group) => ({
        key: group.key,
        label: group.label ?? group.key,
        items: group.items.map((contact) => ({
          key: `${group.key === "favorites" ? "favorite" : "contact"}-${contact.id}`,
          contact,
        })),
      })),
    [favorites, groups],
  );
  return (
    <GroupedList<ContactRow>
      className="people-narrow-list"
      aria-label="All contacts"
      groups={all}
      getKey={(row) => row.key}
      getLabel={({ contact }) => displayName(contact)}
      selectionMode="none"
      hideEmptyGroups
      initialItemKey={restoredFocus}
      jumpListLayout="grid"
      groupMessages={{ jumpList: "Jump to a letter", header: (label) => `${label}, show letters` }}
      renderGroupHeader={(group) =>
        group.key === "favorites" ? <Icon name="favorite" label="Favorites" /> : group.label
      }
      renderJumpListItem={(group) =>
        group.key === "favorites" ? <Icon name="favorite" label="Favorites" /> : group.label
      }
      getItemHref={({ contact }) => href.contact(contact.id)}
      renderItem={({ contact }) => (
        <span className="people-row">
          <Portrait contact={contact} size={60} />
          <span className="people-tile-text">
            <span className="people-tile-name">{displayName(contact)}</span>
            <span className="people-tile-meta">
              <NetworkMark network={contact.account} />
              {contact.online && <span className="people-online">Online</span>}
            </span>
          </span>
        </span>
      )}
    />
  );
}

export function HomePage({ pageRef }: { pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const narrow = useNarrow();
  const people = usePeople();
  const openSettings = useOpenSettings();
  const { groups, favorites, all } = useContactGroups();
  const { onlineOnly } = people.settings;

  return (
    <>
      <Page
        ref={pageRef}
        className={narrow ? "people-page people-home people-page--narrow people-page--fill" : "people-page people-home"}
        title="People"
        appTitle="People"
        animate={false}
        axis={narrow ? "vertical" : "responsive"}
        utilities={
          <>
            <HeaderLinks />
            <PeopleSearch />
          </>
        }
      >
        {all.length === 0 ? (
          <EmptyContacts onlineOnly={onlineOnly} />
        ) : narrow ? (
          <NarrowContacts groups={groups} favorites={favorites} />
        ) : (
          <WideContacts groups={groups} favorites={favorites} />
        )}
      </Page>
      <AppBar
        label="People commands"
        triggerLabel="Show commands"
        triggerPlacement="corner"
        create={<AppBarButton icon="add" label="New contact" href={href.create} />}
      >
        <AppBarToggleButton
          icon="filter"
          label="Online only"
          checked={onlineOnly}
          onCheckedChange={(checked) => updateSettings({ onlineOnly: checked })}
        />
        <AppBarButton icon="link" label="Connect" onClick={() => openSettings("accounts")} />
      </AppBar>
    </>
  );
}
