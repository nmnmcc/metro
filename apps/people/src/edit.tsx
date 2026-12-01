import { IconButton, Menu, MenuItem, Page, Select, TextField } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useEffect, useId, useState } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";

import type { Address, Contact, LabeledValue } from "./data.js";
import { accountNames, addressKinds, blankContact, emailKinds, phoneKinds } from "./data.js";
import { useNarrow } from "./layout.js";
import { href, useNavigation } from "./router.js";
import { displayName, findContact, newContactId, peopleState, saveContact, usePeople } from "./store.js";

type OtherField = "jobTitle" | "website" | "significantOther" | "birthday" | "notes";
type NameField = "middle" | "nickname" | "prefix" | "suffix";

const otherFields: readonly { key: OtherField; label: string }[] = [
  { key: "jobTitle", label: "Job title" },
  { key: "website", label: "Website" },
  { key: "significantOther", label: "Significant other" },
  { key: "birthday", label: "Birthday" },
  { key: "notes", label: "Notes" },
];

const nameFields: readonly { key: NameField; label: string }[] = [
  { key: "prefix", label: "Title" },
  { key: "middle", label: "Middle name" },
  { key: "suffix", label: "Suffix" },
  { key: "nickname", label: "Nickname" },
];

const blankAddress: Address = { kind: "Home", street: "", city: "", region: "", postal: "", country: "" };

function draftKey(id: string): string {
  return `metro-people-draft-${id}`;
}

function readDraft(id: string): Contact | null {
  try {
    const raw = sessionStorage.getItem(draftKey(id));
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the draft was written by this page
    return raw ? { ...blankContact, ...(JSON.parse(raw) as Partial<Contact>) } : null;
  } catch {
    return null;
  }
}

function clearDraft(id: string): void {
  try {
    sessionStorage.removeItem(draftKey(id));
  } catch {
    // Nothing to clear without storage.
  }
}

function nextKind(kinds: readonly string[], used: readonly { kind: string }[]): string {
  return kinds.find((kind) => !used.some((item) => item.kind === kind)) ?? kinds.at(-1) ?? "Other";
}

function options(kinds: readonly string[]): { value: string; label: string }[] {
  return kinds.map((kind) => ({ value: kind, label: kind }));
}

function hasContent(contact: Contact): boolean {
  return Boolean(
    contact.first.trim() ||
    contact.last.trim() ||
    contact.company.trim() ||
    contact.nickname.trim() ||
    contact.emails.some((email) => email.value.trim()) ||
    contact.phones.some((phone) => phone.value.trim()),
  );
}

function clean(contact: Contact): Contact {
  return {
    ...contact,
    emails: contact.emails.filter((email) => email.value.trim()),
    phones: contact.phones.filter((phone) => phone.value.trim()),
    addresses: contact.addresses.filter((address) =>
      [address.street, address.city, address.region, address.postal, address.country].some((value) => value.trim()),
    ),
  };
}

function Group({ title, children }: { title: string; children: ReactNode }): ReactElement {
  const id = useId();
  return (
    <section className="people-form-group" aria-labelledby={id}>
      <h2 id={id} className="people-form-heading">
        {title}
      </h2>
      {children}
    </section>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }): ReactElement {
  return (
    <button type="button" className="people-add-field" onClick={onClick}>
      <span aria-hidden="true">+</span> {label}
    </button>
  );
}

function ValueRows({
  title,
  kinds,
  type,
  values,
  onChange,
}: {
  title: string;
  kinds: readonly string[];
  type: "email" | "tel";
  values: readonly LabeledValue[];
  onChange: (values: LabeledValue[]) => void;
}): ReactElement {
  const rows = values.length > 0 ? values : [{ kind: kinds[0] ?? "Other", value: "" }];
  const set = (index: number, change: Partial<LabeledValue>): void =>
    onChange(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));
  return (
    <Group title={title}>
      {rows.map((row, index) => (
        <div className="people-form-row" key={`${title}-${index.toString()}`}>
          <Select
            className="people-form-kind"
            aria-label={`${title} ${index + 1} type`}
            options={options(kinds)}
            value={row.kind}
            onValueChange={(kind) => set(index, { kind: kind ?? row.kind })}
          />
          <TextField
            aria-label={`${title} ${index + 1}`}
            type={type}
            autoComplete={type === "email" ? "email" : "tel"}
            value={row.value}
            onValueChange={(value) => set(index, { value })}
          />
          {rows.length > 1 && (
            <IconButton
              icon="close"
              label={`Remove ${title.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(rows.filter((_, at) => at !== index))}
            />
          )}
        </div>
      ))}
      <AddButton label={title} onClick={() => onChange([...rows, { kind: nextKind(kinds, rows), value: "" }])} />
    </Group>
  );
}

function AddressRows({
  values,
  onChange,
}: {
  values: readonly Address[];
  onChange: (values: Address[]) => void;
}): ReactElement {
  const set = (index: number, change: Partial<Address>): void =>
    onChange(values.map((row, at) => (at === index ? { ...row, ...change } : row)));
  return (
    <Group title="Address">
      {values.map((address, index) => (
        <fieldset className="people-form-address" key={`address-${index.toString()}`}>
          <legend className="people-visually-hidden">Address {index + 1}</legend>
          <div className="people-form-row">
            <Select
              className="people-form-kind"
              aria-label={`Address ${index + 1} type`}
              options={options(addressKinds)}
              value={address.kind}
              onValueChange={(kind) => set(index, { kind: kind ?? address.kind })}
            />
            <IconButton
              icon="close"
              label={`Remove address ${index + 1}`}
              onClick={() => onChange(values.filter((_, at) => at !== index))}
            />
          </div>
          <TextField
            label="Street"
            multiline
            rows={2}
            value={address.street}
            onValueChange={(street) => set(index, { street })}
          />
          <TextField label="City" value={address.city} onValueChange={(city) => set(index, { city })} />
          <div className="people-form-pair">
            <TextField
              label="State/Province"
              value={address.region}
              onValueChange={(region) => set(index, { region })}
            />
            <TextField
              label="Zip/Postal code"
              value={address.postal}
              onValueChange={(postal) => set(index, { postal })}
            />
          </div>
          <TextField
            label="Country/Region"
            value={address.country}
            onValueChange={(country) => set(index, { country })}
          />
        </fieldset>
      ))}
      <AddButton
        label="Address"
        onClick={() =>
          onChange([...values, { ...blankAddress, kind: nextKind(addressKinds, values), country: "United States" }])
        }
      />
    </Group>
  );
}

function addOtherTrigger(props: PopoverTriggerProps): ReactElement {
  return (
    <button {...props} type="button" className="people-add-field">
      <span aria-hidden="true">+</span> Other info
    </button>
  );
}

export function EditPage({ id, pageRef }: { id: string | null; pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const people = usePeople();
  const navigation = useNavigation();
  const narrow = useNarrow();
  const existing = id === null ? undefined : findContact(people, id);
  const storageId = id ?? "new";
  const [draft, setDraft] = useState<Contact>(() => readDraft(storageId) ?? existing ?? blankContact);
  const [shownName, setShownName] = useState(() => nameFields.some((field) => draft[field.key]));
  const [shownOther, setShownOther] = useState<readonly OtherField[]>(() =>
    otherFields.filter((field) => draft[field.key]).map((field) => field.key),
  );

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey(storageId), JSON.stringify(draft));
    } catch {
      // Drafts are a convenience; editing works without storage.
    }
  }, [draft, storageId]);

  const set = <K extends keyof Contact>(key: K, value: Contact[K]): void =>
    setDraft((current) => ({ ...current, [key]: value }));
  const canSave = hasContent(draft);
  const title = id === null ? "New contact" : "Edit contact info";
  const editable = existing?.account !== undefined && existing.account !== "mailbox" ? existing.account : null;

  const cancel = (): void => {
    clearDraft(storageId);
    navigation.back();
  };
  const save = (): void => {
    if (!canSave) return;
    const cleaned = clean(draft);
    const contact = id === null ? { ...cleaned, id: newContactId(peopleState(), cleaned) } : cleaned;
    saveContact(contact);
    clearDraft(storageId);
    navigation.navigate(contact.id === "me" ? href.me : href.contact(contact.id), { replace: true });
  };

  if (id !== null && !existing) {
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

  return (
    <Page
      ref={pageRef}
      className="people-page people-edit"
      title={title}
      appTitle="People"
      animate={false}
      axis="vertical"
      utilities={
        <div className="people-edit-commands">
          <IconButton icon="save" label="Save" showLabel type="submit" form="people-edit-form" disabled={!canSave} />
          <IconButton icon="close" label="Cancel" showLabel onClick={cancel} />
        </div>
      }
    >
      <title>{`${title} - People`}</title>
      <form
        id="people-edit-form"
        className={narrow ? "people-form people-form--narrow" : "people-form"}
        aria-label={title}
        onSubmit={(event) => {
          event.preventDefault();
          if (event.currentTarget.reportValidity()) save();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.target instanceof HTMLInputElement) cancel();
        }}
      >
        <div className="people-form-column">
          <Group title="Account">
            {id === null ? (
              <Select
                aria-label="Account"
                options={[{ value: "mailbox", label: `${accountNames.mailbox} (${people.me.emails[0]?.value ?? ""})` }]}
                value={draft.account}
                onValueChange={() => set("account", "mailbox")}
              />
            ) : (
              <p className="people-form-static">
                {accountNames[draft.account]}
                {editable && <span className="people-muted"> · Changes are saved in People only</span>}
              </p>
            )}
          </Group>
          <Group title="Name">
            <TextField
              label="First name"
              autoComplete="given-name"
              value={draft.first}
              onValueChange={(value) => set("first", value)}
            />
            <TextField
              label="Last name"
              autoComplete="family-name"
              value={draft.last}
              onValueChange={(value) => set("last", value)}
            />
            {shownName ? (
              nameFields.map((field) => (
                <TextField
                  key={field.key}
                  label={field.label}
                  value={draft[field.key]}
                  onValueChange={(value) => set(field.key, value)}
                />
              ))
            ) : (
              <AddButton label="Name details" onClick={() => setShownName(true)} />
            )}
          </Group>
          <Group title="Company">
            <TextField
              aria-label="Company"
              autoComplete="organization"
              value={draft.company}
              onValueChange={(value) => set("company", value)}
            />
          </Group>
        </div>
        <div className="people-form-column">
          <ValueRows
            title="Email"
            kinds={emailKinds}
            type="email"
            values={draft.emails}
            onChange={(values) => set("emails", values)}
          />
          <ValueRows
            title="Phone"
            kinds={phoneKinds}
            type="tel"
            values={draft.phones}
            onChange={(values) => set("phones", values)}
          />
        </div>
        <div className="people-form-column">
          <AddressRows values={draft.addresses} onChange={(values) => set("addresses", values)} />
          <Group title="Other info">
            {otherFields
              .filter((field) => shownOther.includes(field.key))
              .map((field) => (
                <TextField
                  key={field.key}
                  label={field.label}
                  multiline={field.key === "notes"}
                  rows={field.key === "notes" ? 4 : 1}
                  type={field.key === "website" ? "url" : "text"}
                  value={draft[field.key]}
                  onValueChange={(value) => set(field.key, value)}
                />
              ))}
            {shownOther.length < otherFields.length && (
              <Menu placement="bottom" trigger={addOtherTrigger}>
                {otherFields
                  .filter((field) => !shownOther.includes(field.key))
                  .map((field) => (
                    <MenuItem key={field.key} onClick={() => setShownOther((current) => [...current, field.key])}>
                      {field.label}
                    </MenuItem>
                  ))}
              </Menu>
            )}
          </Group>
        </div>
      </form>
      <p className="people-visually-hidden" aria-live="polite">
        {canSave
          ? ""
          : `Enter a name, email address or phone number to save ${existing ? displayName(existing) : "this contact"}.`}
      </p>
    </Page>
  );
}
