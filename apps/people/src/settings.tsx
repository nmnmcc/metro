import { Button, MetroProvider, Radio, RadioGroup, SettingsPane, Switch, useCharms } from "@nmnmcc/metro";
import { createContext, use, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { NetworkMark } from "./avatar.js";
import { networks } from "./data.js";
import { href, useNavigation } from "./router.js";
import { updateSettings, usePeople } from "./store.js";

export type SettingsEntryId = "options" | "accounts" | "about" | "privacy";

const titles: Record<SettingsEntryId, string> = {
  options: "Options",
  accounts: "Accounts",
  about: "About",
  privacy: "Privacy",
};

const entryIds: readonly SettingsEntryId[] = ["options", "accounts", "about", "privacy"];

const SettingsContext = createContext<((entry: SettingsEntryId) => void) | null>(null);

export function useOpenSettings(): (entry: SettingsEntryId) => void {
  const open = use(SettingsContext);
  if (!open) throw new Error("Settings need the settings host.");
  return open;
}

function Options(): ReactElement {
  const { settings } = usePeople();
  const shown = networks.filter((network) => settings.connected.includes(network.id));
  return (
    <div className="people-settings">
      <RadioGroup
        label="Sort list by"
        name="sort"
        value={settings.sortBy}
        onValueChange={(value) => updateSettings({ sortBy: value === "last" ? "last" : "first" })}
      >
        <Radio value="first">First name</Radio>
        <Radio value="last">Last name</Radio>
      </RadioGroup>
      <RadioGroup
        label="Theme"
        name="theme"
        value={settings.theme}
        onValueChange={(value) => updateSettings({ theme: value === "light" || value === "dark" ? value : "system" })}
      >
        <Radio value="system">Use system setting</Radio>
        <Radio value="light">Light</Radio>
        <Radio value="dark">Dark</Radio>
      </RadioGroup>
      <section className="people-settings-group" aria-labelledby="people-show-networks">
        <h3 id="people-show-networks" className="people-settings-heading">
          Show contacts from
        </h3>
        <p className="people-settings-note">Contacts you added yourself are always shown.</p>
        {shown.map((network) => (
          <Switch
            key={network.id}
            label={network.name}
            checked={!settings.hiddenNetworks.includes(network.id)}
            onCheckedChange={(checked) =>
              updateSettings({
                hiddenNetworks: checked
                  ? settings.hiddenNetworks.filter((item) => item !== network.id)
                  : [...settings.hiddenNetworks, network.id],
              })
            }
          />
        ))}
      </section>
    </div>
  );
}

function Accounts(): ReactElement {
  const { settings, me } = usePeople();
  return (
    <div className="people-settings">
      <p className="people-settings-note">
        Your contacts, updates and photos come from the accounts you connect. New contacts are saved to Mailbox.
      </p>
      <ul className="people-accounts">
        <li className="people-account">
          <NetworkMark network="mailbox" />
          <span className="people-account-text">
            <span className="people-account-name">Mailbox</span>
            <span className="people-account-detail">{me.emails[0]?.value}</span>
          </span>
        </li>
        {networks.map((network) => {
          const connected = settings.connected.includes(network.id);
          return (
            <li key={network.id} className="people-account">
              <NetworkMark network={network.id} />
              <span className="people-account-text">
                <span className="people-account-name">{network.name}</span>
                <span className="people-account-detail">{connected ? "Connected" : network.description}</span>
              </span>
              <Button
                aria-label={`${connected ? "Disconnect" : "Connect"} ${network.name}`}
                onClick={() =>
                  updateSettings({
                    connected: connected
                      ? settings.connected.filter((item) => item !== network.id)
                      : [...settings.connected, network.id],
                  })
                }
              >
                {connected ? "Disconnect" : "Connect"}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function About(): ReactElement {
  return (
    <div className="people-settings">
      <p className="people-settings-app">People</p>
      <p className="people-settings-note">Version 1.0.2611</p>
      <p>
        Keep all your contacts in one place, see what they&apos;re up to on the networks you connect, and get in touch
        in a click.
      </p>
      <p className="people-settings-note">A Metro design study. All names, posts and networks are fictional.</p>
    </div>
  );
}

function Privacy(): ReactElement {
  return (
    <div className="people-settings">
      <p>
        People keeps your contacts, favorites, pins and comments in this browser&apos;s local storage. Nothing is sent
        anywhere.
      </p>
      <p>
        Disconnecting an account removes its contacts and updates from People. Contacts you added to Mailbox stay until
        you delete them.
      </p>
      <p className="people-settings-note">Clear this site&apos;s data in your browser to remove everything.</p>
    </div>
  );
}

export function SettingsHost({ children }: { children: ReactNode }): ReactElement {
  const [open, setOpen] = useState<SettingsEntryId | null>(null);
  const navigation = useNavigation();
  const entries = useMemo(
    () =>
      entryIds.map((id) => ({
        id,
        label: titles[id],
        onSelect: () => setOpen(id),
      })),
    [],
  );
  useCharms({
    settings: { entries },
    search: {
      placeholder: "Search people",
      onSearch: (query) => navigation.navigate(href.search(query)),
    },
  });

  return (
    <SettingsContext value={setOpen}>
      {children}
      {entryIds.map((id) => (
        <SettingsPane
          key={id}
          title={titles[id]}
          open={open === id}
          onOpenChange={(next) => setOpen((current) => (next ? id : current === id ? null : current))}
        >
          {id === "options" && <Options />}
          {id === "accounts" && <Accounts />}
          {id === "about" && <About />}
          {id === "privacy" && <Privacy />}
        </SettingsPane>
      ))}
    </SettingsContext>
  );
}

export function ThemedProvider({ children }: { children: ReactNode }): ReactElement {
  const { theme } = usePeople().settings;
  return (
    <MetroProvider theme={theme} accent="#d24726" className="people-app">
      {children}
    </MetroProvider>
  );
}
