import { AppBar, AppBarButton, Hub, HubSection, Page } from "@nmnmcc/metro";
import type { ReactElement, RefObject } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import { PhotosSection, PostsSection } from "./contact.js";
import { myPosts, networkName, notifications } from "./data.js";
import { exactTime, isoTime, timeAgo } from "./format.js";
import { HeaderLinks } from "./home.js";
import { useNarrow } from "./layout.js";
import { href, useNavigation } from "./router.js";
import { displayName, findContact, usePeople } from "./store.js";

function revealNotification(link: HTMLAnchorElement): void {
  const list = link.closest("ul");
  if (!list || list.clientHeight >= list.scrollHeight) return;
  const { top, bottom } = link.getBoundingClientRect();
  const viewport = list.getBoundingClientRect();
  if (top < viewport.top) list.scrollTop += top - viewport.top;
  else if (bottom > viewport.bottom) list.scrollTop += bottom - viewport.bottom;
}

function Notifications(): ReactElement {
  const people = usePeople();
  const items = notifications.flatMap((item) => {
    if (!people.settings.connected.includes(item.network)) return [];
    const actor = findContact(people, item.actor);
    return actor ? [{ item, actor }] : [];
  });
  return (
    <HubSection header="Notifications" value="notifications" className="people-notifications">
      {items.length > 0 ? (
        <ul className="people-notification-list">
          {items.map(({ item, actor }) => (
            <li key={item.id}>
              <a
                className="people-notification"
                href={href.contact(actor.id)}
                data-metro-focus={`notification-${item.id}`}
                onFocus={(event) => revealNotification(event.currentTarget)}
              >
                <Portrait contact={actor} size={60} />
                <span className="people-notification-text">
                  <span>
                    <strong>{displayName(actor)}</strong> {item.text}
                  </span>
                  <span className="people-muted">
                    <time dateTime={isoTime(item.at)} title={exactTime(item.at)}>
                      {timeAgo(item.at)}
                    </time>{" "}
                    via <NetworkMark network={item.network} label />
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="people-muted">You&apos;re all caught up.</p>
      )}
    </HubSection>
  );
}

export function MePage({ pageRef }: { pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const { me } = people;
  const name = displayName(me);
  const mine = myPosts.filter((item) => people.settings.connected.includes(item.network));
  const status = me.status && people.settings.connected.includes(me.status.network) ? me.status : undefined;

  return (
    <>
      <Page
        ref={pageRef}
        className={narrow ? "people-page people-me people-page--narrow" : "people-page people-me"}
        title={name}
        appTitle="People"
        animate={false}
        axis={narrow ? "vertical" : "responsive"}
        back={navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined}
        utilities={<HeaderLinks />}
      >
        <title>{`${name} - People`}</title>
        <Hub label={name} orientation={narrow ? "vertical" : "horizontal"} className="people-contact-hub">
          <section className="people-profile people-profile--me" aria-label="Profile" data-metro-anchor="profile">
            <div className="people-profile-picture">
              <Portrait contact={me} size={340} className="people-profile-portrait" />
              {status && (
                <p className="people-status">
                  <span className="people-status-text">{status.text}</span>
                  <span className="people-muted">
                    <time dateTime={isoTime(status.at)} title={exactTime(status.at)}>
                      {timeAgo(status.at)}
                    </time>{" "}
                    via {networkName(status.network)}
                  </span>
                </p>
              )}
            </div>
            <ul className="people-actions" aria-label="Your accounts">
              {me.networks.map((network) => (
                <li key={network} className="people-action people-action--static">
                  <span className="people-action-icon" aria-hidden="true">
                    <NetworkMark network={network} />
                  </span>
                  <span className="people-action-text">
                    <span className="people-action-label">{networkName(network)}</span>
                    <span className="people-action-detail">
                      {people.settings.connected.includes(network) ? "Connected" : "Not connected"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <Notifications />
          <PostsSection items={mine} owner="You" />
          <PhotosSection owner="me" />
        </Hub>
      </Page>
      <AppBar label="Profile commands" triggerLabel="Show profile commands" triggerPlacement="corner">
        <AppBarButton icon="edit" label="Edit" onClick={() => navigation.navigate(href.edit("me"))} />
      </AppBar>
    </>
  );
}
