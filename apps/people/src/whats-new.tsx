import { Icon, Menu, MenuCheckboxItem, MenuSeparator, Page, PanRegion, useMediaQuery } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import type { ReactElement, RefObject } from "react";

import type { NetworkId, Post } from "./data.js";
import { networks, posts } from "./data.js";
import { HeaderLinks } from "./home.js";
import { useNarrow } from "./layout.js";
import { PostCard } from "./posts.js";
import { useNavigation } from "./router.js";
import { usePeople } from "./store.js";

function filterTrigger(name: string): (props: PopoverTriggerProps) => ReactElement {
  return (props) => (
    <button {...props} type="button" className="people-filter" aria-label={`Show updates from: ${name}`}>
      {name}
      <Icon name="down" />
    </button>
  );
}

function Feed({ items, vertical }: { items: readonly Post[]; vertical: boolean }): ReactElement {
  return (
    <PanRegion
      label="Updates from your contacts"
      orientation={vertical ? "vertical" : "horizontal"}
      className="people-feed-pan"
      contentClassName="people-feed-row"
    >
      <div className="people-feed">
        {items.map((item) => (
          <PostCard key={item.id} post={item} />
        ))}
      </div>
    </PanRegion>
  );
}

export function WhatsNewPage({
  pageRef,
  network,
  onNetworkChange,
}: {
  pageRef: RefObject<HTMLElement | null>;
  network: NetworkId | null;
  onNetworkChange: (network: NetworkId | null) => void;
}): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const short = useMediaQuery("(height < 30rem)");
  const vertical = narrow || short;
  const connected = networks.filter((entry) => people.settings.connected.includes(entry.id));
  const selected = connected.find((entry) => entry.id === network);
  const visible = posts.filter(
    (item) =>
      people.settings.connected.includes(item.network) &&
      people.contacts.some((contact) => contact.id === item.author) &&
      (!selected || item.network === selected.id),
  );
  const filterName = selected?.name ?? "All";

  return (
    <Page
      ref={pageRef}
      className={vertical ? "people-page people-whats-new people-page--narrow" : "people-page people-whats-new"}
      title="What's new"
      appTitle="People"
      animate={false}
      axis={vertical ? "vertical" : "responsive"}
      back={navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined}
      utilities={
        <>
          <Menu placement="bottom" trigger={filterTrigger(filterName)}>
            <MenuCheckboxItem checked={!selected} onCheckedChange={() => onNetworkChange(null)}>
              All
            </MenuCheckboxItem>
            <MenuSeparator />
            {connected.map((entry) => (
              <MenuCheckboxItem
                key={entry.id}
                checked={selected?.id === entry.id}
                onCheckedChange={() => onNetworkChange(entry.id)}
              >
                {entry.name}
              </MenuCheckboxItem>
            ))}
          </Menu>
          <HeaderLinks />
        </>
      }
    >
      <title>What&apos;s new - People</title>
      {visible.length > 0 ? (
        <Feed key={selected?.id} items={visible} vertical={vertical} />
      ) : (
        <div className="people-empty">
          <p>
            {connected.length === 0
              ? "Connect to a network to see what your contacts are up to."
              : `There's nothing new from ${selected?.name ?? "your networks"} right now.`}
          </p>
        </div>
      )}
    </Page>
  );
}
