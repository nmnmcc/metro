import {
  AlertDialog,
  AppBar,
  AppBarButton,
  AppBarToggleButton,
  Button,
  Flyout,
  Hub,
  HubSection,
  Icon,
  Page,
  createPinnedTileStore,
  useTilt,
  usePinnedTiles,
  useToasts,
} from "@nmnmcc/metro";
import type { IconName, PopoverTriggerProps } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import type { Address, Album, Contact, NetworkId, Post } from "./data.js";
import { albums, myPosts, networkName, photo, posts } from "./data.js";
import { exactTime, isoTime, timeAgo } from "./format.js";
import { useNarrow } from "./layout.js";
import { PostCard } from "./posts.js";
import { href, useNavigation } from "./router.js";
import { deleteContact, displayName, findContact, setFavorite, usePeople } from "./store.js";

export const pinStore = createPinnedTileStore({ key: "metro-people-pins" });

export function formatAddress(address: Address): string {
  return [
    address.street,
    [address.city, [address.region, address.postal].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    address.country,
  ]
    .filter(Boolean)
    .join("\n");
}

function handle(contact: Contact): string {
  return `@${`${contact.first}${contact.last}`.toLowerCase().replaceAll(/[^a-z0-9]/gu, "") || contact.id}`;
}

function ActionRow({
  icon,
  label,
  detail,
  ...rest
}: { icon: IconName; label: string; detail: ReactNode } & ({ href: string } | { onClick: () => void })): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  const content = (
    <>
      <span className="people-action-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className="people-action-text">
        <span className="people-action-label">{label}</span>
        <span className="people-action-detail">{detail}</span>
      </span>
    </>
  );
  return "href" in rest ? (
    <a ref={tilt} className="people-action" href={rest.href}>
      {content}
    </a>
  ) : (
    <button type="button" className="people-action" onClick={rest.onClick}>
      {content}
    </button>
  );
}

function actionTrigger(icon: IconName, label: string, detail: ReactNode): (props: PopoverTriggerProps) => ReactElement {
  return (props) => (
    <button {...props} type="button" className="people-action">
      <span className="people-action-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className="people-action-text">
        <span className="people-action-label">{label}</span>
        <span className="people-action-detail">{detail}</span>
      </span>
    </button>
  );
}

function FlyoutAction({
  icon,
  label,
  detail,
  title,
  children,
}: {
  icon: IconName;
  label: string;
  detail: ReactNode;
  title: string;
  children: (close: () => void) => ReactNode;
}): ReactElement {
  return (
    <Flyout title={title} placement="end" trigger={actionTrigger(icon, label, detail)}>
      {children}
    </Flyout>
  );
}

function Actions({ contact }: { contact: Contact }): ReactElement {
  const toasts = useToasts();
  const mobile = contact.phones.find((phone) => phone.kind === "Mobile");
  const homeAddress = contact.addresses.find((address) => address.kind === "Home") ?? contact.addresses[0];
  const chat: NetworkId | undefined = contact.networks.find((network) => network !== "workline");
  return (
    <ul className="people-actions" aria-label="Contact actions">
      {contact.emails.map((email) => (
        <li key={`email-${email.value}`}>
          <ActionRow icon="mail" label="Send email" detail={email.value} href={`mailto:${email.value}`} />
        </li>
      ))}
      {contact.phones.map((phone) => (
        <li key={`phone-${phone.value}`}>
          <ActionRow
            icon="phone"
            label={`Call ${phone.kind.toLowerCase()}`}
            detail={phone.value}
            href={`tel:${phone.value.replaceAll(/[^\d+]/gu, "")}`}
          />
        </li>
      ))}
      {(chat ?? mobile) && (
        <li>
          {chat ? (
            <ActionRow
              icon="comment"
              label="Send message"
              detail={contact.online ? `${networkName(chat)} · Online` : networkName(chat)}
              onClick={() => {
                toasts.show({
                  title: `Message to ${displayName(contact)}`,
                  body: `A ${networkName(chat)} chat would open here.`,
                });
              }}
            />
          ) : (
            mobile && (
              <ActionRow
                icon="comment"
                label="Send message"
                detail={mobile.value}
                href={`sms:${mobile.value.replaceAll(/[^\d+]/gu, "")}`}
              />
            )
          )}
        </li>
      )}
      {homeAddress && (
        <li>
          <FlyoutAction
            icon="map"
            label={`Map ${homeAddress.kind.toLowerCase()} address`}
            detail={homeAddress.street}
            title={`${homeAddress.kind} address`}
          >
            {(close) => (
              <div className="people-flyout-body">
                <p className="people-address">{formatAddress(homeAddress)}</p>
                <Button
                  onClick={() => {
                    void navigator.clipboard.writeText(formatAddress(homeAddress).replaceAll("\n", ", "));
                    close();
                  }}
                >
                  Copy address
                </Button>
              </div>
            )}
          </FlyoutAction>
        </li>
      )}
      {contact.networks.map((network) => (
        <li key={`profile-${network}`}>
          <FlyoutAction
            icon="contact"
            label="View profile"
            detail={networkName(network)}
            title={`${displayName(contact)} on ${networkName(network)}`}
          >
            {() => (
              <div className="people-flyout-body">
                <p className="people-flyout-handle">
                  <NetworkMark network={network} label /> {handle(contact)}
                </p>
                {contact.status && contact.status.network === network ? (
                  <p>
                    “{contact.status.text}” <span className="people-muted">{timeAgo(contact.status.at)}</span>
                  </p>
                ) : (
                  <p className="people-muted">No recent public updates.</p>
                )}
              </div>
            )}
          </FlyoutAction>
        </li>
      ))}
    </ul>
  );
}

function Profile({ contact }: { contact: Contact }): ReactElement {
  return (
    <section className="people-profile" aria-label="Profile" data-metro-anchor="profile">
      <div className="people-profile-picture">
        <Portrait contact={contact} size={340} className="people-profile-portrait" />
        {contact.status && (
          <p className="people-status">
            <span className="people-status-text">{contact.status.text}</span>
            <span className="people-muted">
              <time dateTime={isoTime(contact.status.at)} title={exactTime(contact.status.at)}>
                {timeAgo(contact.status.at)}
              </time>{" "}
              via {networkName(contact.status.network)}
            </span>
          </p>
        )}
        {(contact.company || contact.jobTitle) && (
          <p className="people-muted people-work">{[contact.jobTitle, contact.company].filter(Boolean).join(", ")}</p>
        )}
      </div>
      <Actions contact={contact} />
    </section>
  );
}

function AboutSection({ contact }: { contact: Contact }): ReactElement | null {
  const rows = [
    ["Company", [contact.jobTitle, contact.company].filter(Boolean).join(", ")],
    ["Nickname", contact.nickname],
    ["Birthday", contact.birthday],
    ["Significant other", contact.significantOther],
    ["Website", contact.website],
    ...contact.addresses.map((address) => [`${address.kind} address`, formatAddress(address)] as const),
    ["Notes", contact.notes],
  ].filter((row) => row[1]);
  if (rows.length === 0) return null;
  return (
    <HubSection header="About" value="about" className="people-about">
      <dl className="people-details">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </HubSection>
  );
}

function ConnectedSection({ contact }: { contact: Contact }): ReactElement {
  const people = usePeople();
  const linked = contact.linked.flatMap((id) => {
    const other = findContact(people, id);
    return other ? [other] : [];
  });
  const accounts = [...new Set([contact.account, ...contact.networks])];
  return (
    <HubSection
      header="Connected to"
      value="connected"
      className="people-connected"
      {...(contact.id !== "me" && { headerLink: <a href={href.link(contact.id)}>Connected to</a> })}
    >
      <ul className="people-profile-list">
        {accounts.map((account) => (
          <li key={account} className="people-profile-item">
            <NetworkMark network={account} />
            <span>
              <span className="people-profile-name">{networkName(account)}</span>
              <span className="people-muted">{account === "mailbox" ? "Saved contact" : handle(contact)}</span>
            </span>
          </li>
        ))}
        {linked.map((other) => (
          <li key={other.id} className="people-profile-item">
            <Icon name="link" />
            <a href={href.contact(other.id)}>
              <span className="people-profile-name">{displayName(other)}</span>
              <span className="people-muted">Linked profile, {networkName(other.account)}</span>
            </a>
          </li>
        ))}
      </ul>
    </HubSection>
  );
}

export function PostsSection({ items, owner }: { items: readonly Post[]; owner: string }): ReactElement {
  return (
    <HubSection header="What's new" value="whats-new" className="people-contact-posts">
      {items.length > 0 ? (
        <div className="people-post-columns">
          {items.map((item) => (
            <PostCard key={item.id} post={item} showAuthor={false} />
          ))}
        </div>
      ) : (
        <p className="people-muted">{owner} hasn&apos;t posted anything recently.</p>
      )}
    </HubSection>
  );
}

function AlbumTile({ album }: { album: Album }): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  const [cover = "coast"] = album.photos;
  return (
    // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the album title and count spans name the link
    <a ref={tilt} className="people-album" href={href.album(album.id)} data-metro-focus={`album-${album.id}`}>
      <img src={photo(cover)} alt="" loading="lazy" decoding="async" draggable={false} />
      <span className="people-album-text">
        <span className="people-album-title">{album.title}</span>
        <span className="people-album-count">{album.photos.length} photos</span>
      </span>
    </a>
  );
}

export function PhotosSection({ owner }: { owner: string }): ReactElement | null {
  const owned = albums.filter((album) => album.owner === owner);
  if (owned.length === 0) return null;
  return (
    <HubSection header="Photos" value="photos" className="people-photos">
      <div className="people-album-grid">
        {owned.map((album) => (
          <AlbumTile key={album.id} album={album} />
        ))}
      </div>
    </HubSection>
  );
}

export function ContactPage({ id, pageRef }: { id: string; pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const toasts = useToasts();
  const pinned = usePinnedTiles(pinStore);
  const [confirmDelete, setConfirmDelete] = useState(false);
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
        <div className="people-empty">
          <p>This contact may have been deleted or is no longer shared with you.</p>
          <a href={href.home}>Go to People</a>
        </div>
      </Page>
    );
  }

  const name = displayName(contact);
  const isPinned = pinned.some((tile) => tile.id === contact.id);
  const contactPosts = posts.filter((item) => item.author === contact.id);

  return (
    <>
      <Page
        ref={pageRef}
        className={narrow ? "people-page people-contact people-page--narrow" : "people-page people-contact"}
        title={name}
        appTitle="People"
        animate={false}
        axis={narrow ? "vertical" : "responsive"}
        back={{ label: "Back", onBack: navigation.back }}
      >
        <Hub label={name} orientation={narrow ? "vertical" : "horizontal"} className="people-contact-hub">
          <Profile contact={contact} />
          <ConnectedSection contact={contact} />
          <AboutSection contact={contact} />
          <PostsSection items={contactPosts} owner={contact.first || name} />
          <PhotosSection owner={contact.id} />
        </Hub>
      </Page>
      <AppBar
        label="Contact commands"
        triggerLabel="Show contact commands"
        start={
          <>
            <AppBarToggleButton
              icon={contact.favorite ? "star-fill" : "star"}
              label="Favorite"
              checked={contact.favorite}
              onCheckedChange={(checked) => setFavorite(contact.id, checked)}
            />
            <AppBarToggleButton
              icon={isPinned ? "unpin" : "pin"}
              label={isPinned ? "Unpin from Start" : "Pin to Start"}
              checked={isPinned}
              onCheckedChange={(checked) => {
                if (checked) {
                  pinStore.pin({ id: contact.id, name, arguments: href.contact(contact.id), size: "medium" });
                  toasts.show({ title: "Pinned to Start", body: name });
                } else pinStore.unpin(contact.id);
              }}
            />
          </>
        }
      >
        <AppBarButton icon="edit" label="Edit" onClick={() => navigation.navigate(href.edit(contact.id))} />
        <AppBarButton icon="link" label="Link" onClick={() => navigation.navigate(href.link(contact.id))} />
        <AppBarButton icon="delete" label="Delete" onClick={() => setConfirmDelete(true)} />
      </AppBar>
      <AlertDialog
        title={`Delete ${name}?`}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        actions={[
          {
            label: "Delete",
            onAction: () => {
              pinStore.unpin(contact.id);
              deleteContact(contact.id);
              navigation.navigate(href.home, { replace: true });
            },
          },
          { label: "Cancel" },
        ]}
        defaultAction={0}
        cancelAction={1}
      >
        {contact.account === "mailbox"
          ? "This contact will be deleted from People and from your Mailbox account."
          : `This contact will be removed from People. You'll still be connected on ${networkName(contact.account)}.`}
      </AlertDialog>
    </>
  );
}

export { myPosts };
