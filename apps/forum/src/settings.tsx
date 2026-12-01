import { Button, Select, Switch, TextField } from "@nmnmcc/metro-controls";
import { SettingsPane } from "@nmnmcc/metro-overlays";
import { useState } from "react";
import type { ReactElement } from "react";

import type { AccountId } from "./model.js";
import { accounts } from "./seed.js";
import { resetMailbox, updateSettings, useMail } from "./store.js";
import type { DownloadMode } from "./store.js";

export type SettingsPage = "accounts" | `account:${AccountId}` | "options" | "about" | "privacy";

const downloadOptions: readonly { value: DownloadMode; label: string }[] = [
  { value: "arrive", label: "as items arrive" },
  { value: "15", label: "every 15 minutes" },
  { value: "30", label: "every 30 minutes" },
  { value: "60", label: "hourly" },
  { value: "manual", label: "manually" },
];

const themeOptions = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

function isDownloadMode(value: string | null): value is DownloadMode {
  return downloadOptions.some((option) => option.value === value);
}

function AccountSettings({ account }: { account: AccountId }): ReactElement {
  const mail = useMail();
  const owner = accounts.find(({ id }) => id === account)?.owner;
  return (
    <div className="mail-settings">
      <p className="mail-settings-address">{owner?.address}</p>
      <TextField
        label="Account name"
        value={mail.settings.accountNames[account]}
        maxLength={40}
        onValueChange={(name) =>
          updateSettings((settings) => ({ ...settings, accountNames: { ...settings.accountNames, [account]: name } }))
        }
      />
      <Select
        label="Download new email"
        options={downloadOptions}
        value={mail.settings.download[account]}
        onValueChange={(value) => {
          if (isDownloadMode(value)) {
            updateSettings((settings) => ({ ...settings, download: { ...settings.download, [account]: value } }));
          }
        }}
      />
      <Switch
        label="Show email notifications for this account"
        checked={mail.settings.notifications[account]}
        onCheckedChange={(checked) =>
          updateSettings((settings) => ({
            ...settings,
            notifications: { ...settings.notifications, [account]: checked },
          }))
        }
      />
    </div>
  );
}

function Options(): ReactElement {
  const mail = useMail();
  const { settings } = mail;
  const [account, setAccount] = useState<AccountId>("lumen");
  return (
    <div className="mail-settings">
      <Select
        label="Theme"
        options={themeOptions}
        value={settings.theme}
        onValueChange={(value) => {
          if (value === "system" || value === "light" || value === "dark") {
            updateSettings((current) => ({ ...current, theme: value }));
          }
        }}
      />
      <Select
        label="Account"
        options={accounts.map(({ id }) => ({ value: id, label: settings.accountNames[id] }))}
        value={account}
        onValueChange={(value) => {
          if (value === "lumen" || value === "harbor") setAccount(value);
        }}
      />
      <Switch
        label="Show email notifications for this account"
        checked={settings.notifications[account]}
        onCheckedChange={(checked) =>
          updateSettings((current) => ({
            ...current,
            notifications: { ...current.notifications, [account]: checked },
          }))
        }
      />
      <Switch
        label="Automatically download external images and style formats"
        checked={settings.autoImages}
        onCheckedChange={(checked) => updateSettings((current) => ({ ...current, autoImages: checked }))}
      />
      <Switch
        label="Use an email signature"
        checked={settings.signatureOn}
        onCheckedChange={(checked) => updateSettings((current) => ({ ...current, signatureOn: checked }))}
      />
      <TextField
        label="Signature"
        multiline
        rows={3}
        maxLength={400}
        disabled={!settings.signatureOn}
        value={settings.signature}
        onValueChange={(signature) => updateSettings((current) => ({ ...current, signature }))}
      />
    </div>
  );
}

/** The Settings charm entries: Accounts, Options, About and Privacy. */
export function MailSettings({
  page,
  onPageChange,
}: {
  page: SettingsPage | null;
  onPageChange: (page: SettingsPage | null) => void;
}): ReactElement {
  const mail = useMail();
  const open = page !== null;
  const accountPage: AccountId | null =
    page === "account:lumen" ? "lumen" : page === "account:harbor" ? "harbor" : null;
  const title =
    page === "accounts"
      ? "Accounts"
      : accountPage
        ? mail.settings.accountNames[accountPage]
        : page === "options"
          ? "Options"
          : page === "about"
            ? "About"
            : "Privacy";
  return (
    <SettingsPane
      title={title}
      open={open}
      onOpenChange={(next) => {
        if (!next) onPageChange(null);
      }}
      onBack={accountPage ? () => onPageChange("accounts") : undefined}
      className="mail-settings-pane"
    >
      {page === "accounts" && (
        <div className="mail-settings">
          <ul className="mail-settings-accounts">
            {accounts.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  className="mail-settings-account metro-target metro-press"
                  onClick={() => onPageChange(`account:${account.id}`)}
                >
                  <span className="mail-settings-account-name">{mail.settings.accountNames[account.id]}</span>
                  <span className="mail-settings-address">{account.owner.address}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mail-settings-note">
            The accounts in this demo are fictional, so you can&apos;t add another one.
          </p>
        </div>
      )}
      {accountPage && <AccountSettings account={accountPage} />}
      {page === "options" && <Options />}
      {page === "about" && (
        <div className="mail-settings">
          <p className="mail-settings-strong">Mail</p>
          <p>Version 1.0</p>
          <p>
            A study of a classic touch-first mail app, made with Metro for the web. All people, companies and messages
            in it are fictional.
          </p>
          <Button onClick={resetMailbox}>Reset the mailbox</Button>
        </div>
      )}
      {page === "privacy" && (
        <div className="mail-settings">
          <p>
            Mail keeps your messages, drafts and settings in this browser only. Nothing is sent anywhere: messages you
            send are moved to Sent items on this device.
          </p>
          <p>
            Pictures in messages from people you don&apos;t know aren&apos;t downloaded until you ask, so senders
            can&apos;t tell when you read their mail.
          </p>
        </div>
      )}
    </SettingsPane>
  );
}
