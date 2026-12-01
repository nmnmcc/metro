import { Icon, Menu, MenuCheckboxItem, MenuSeparator, Page, PanRegion } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useState } from "react";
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

export function Feed({ items, label }: { items: readonly Post[]; label: string }): ReactElement {
  const narrow = useNarrow();
  return (
    <PanRegion
      label={label}
      orientation={narrow ? "vertical" : "horizontal"}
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

export function WhatsNewPage({ pageRef }: { pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const [filter, setFilter] = useState<NetworkId | "all">("all");
  const connected = networks.filter((network) => people.settings.connected.includes(network.id));
  const visible = posts.filter(
    (item) =>
      people.settings.connected.includes(item.network) &&
      people.contacts.some((contact) => contact.id === item.author) &&
      (filter === "all" || item.network === filter),
  );
  const filterName = filter === "all" ? "All" : (networks.find((network) => network.id === filter)?.name ?? "All");

  return (
    <Page
      ref={pageRef}
      className={narrow ? "people-page people-whats-new people-page--narrow" : "people-page people-whats-new"}
      title="What's new"
      appTitle="People"
      animate={false}
      axis={narrow ? "vertical" : "responsive"}
      back={navigation.canGoBack ? { label: "Back", onBack: navigation.back } : undefined}
      utilities={
        <>
          <Menu placement="bottom" trigger={filterTrigger(filterName)}>
            <MenuCheckboxItem checked={filter === "all"} onCheckedChange={() => setFilter("all")}>
              All
            </MenuCheckboxItem>
            <MenuSeparator />
            {connected.map((network) => (
              <MenuCheckboxItem
                key={network.id}
                checked={filter === network.id}
                onCheckedChange={() => setFilter(network.id)}
              >
                {network.name}
              </MenuCheckboxItem>
            ))}
          </Menu>
          <HeaderLinks />
        </>
      }
    >
      <title>What&apos;s new - People</title>
      {visible.length > 0 ? (
        <Feed items={visible} label="Updates from your contacts" />
      ) : (
        <div className="people-empty">
          <p>
            {connected.length === 0
              ? "Connect to a network to see what your contacts are up to."
              : `There's nothing new from ${filter === "all" ? "your networks" : filterName} right now.`}
          </p>
        </div>
      )}
    </Page>
  );
}
