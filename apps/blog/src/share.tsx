import { Button, Radio, RadioGroup, Select, TextField } from "@nmnmcc/metro-controls";
import { SettingsPane } from "@nmnmcc/metro-overlays";
import { useState } from "react";
import type { SubmitEvent, ReactElement } from "react";

import { sourceInitial } from "./item-row.js";
import { thumbnailUrl } from "./library.js";
import type { Category, SavedItem, Thumbnail } from "./library.js";
import { webAddress } from "./location.js";
import { addItem } from "./store.js";

interface SharedPage {
  readonly title: string;
  readonly url: string;
  readonly source: string;
  readonly description: string;
  readonly pictures: readonly Thumbnail[];
}

/** Pages another app might share, so the share target can be tried without leaving the demo. */
const sharedPages: readonly SharedPage[] = [
  {
    title: "Keeping basil alive on a kitchen windowsill",
    url: "https://windowsillgarden.example/basil",
    source: "Windowsill Garden",
    description: "Pinch the tops, water from below, and turn the pot a quarter each week toward the light.",
    pictures: ["flowers", "interior"],
  },
  {
    title: "The night bus map, redrawn by hand",
    url: "https://citylines.example/night-bus-map",
    source: "City Lines",
    description: "Twelve routes, one sheet of paper, and the long argument about where the river should go.",
    pictures: ["night", "city", "architecture"],
  },
  {
    title: "A first winter of cold-water swimming",
    url: "https://tidewater.example/cold-water",
    source: "Tidewater Gazette",
    description: "Start in September, stay in for a minute per degree, and bring a hot drink for afterwards.",
    pictures: ["ocean", "coast", "sunrise"],
  },
  {
    title: "Inside a small record pressing plant",
    url: "https://soundboard.example/pressing-plant",
    source: "Soundboard Review",
    description: "Steam, hydraulic presses and a quality check by ear: how a record is made, one side at a time.",
    pictures: ["record", "studio", "concert"],
  },
];

const noPicture = "none";
const noCategory = "none";

function ShareForm({
  page,
  categories,
  defaultCategory,
  onShared,
}: {
  page: SharedPage;
  categories: readonly Category[];
  defaultCategory: string | null;
  onShared: (item: SavedItem) => void;
}): ReactElement {
  const [title, setTitle] = useState(page.title);
  const [url, setUrl] = useState(page.url);
  const [source, setSource] = useState<string | null>(null);
  const [picture, setPicture] = useState<string>(page.pictures[0] ?? noPicture);
  const [category, setCategory] = useState<string>(defaultCategory ?? noCategory);
  const image = page.pictures.find((name) => name === picture) ?? null;
  const address = webAddress(url);
  const example = address?.href === page.url;
  const sourceValue = source ?? (example ? page.source : "");
  const pageSource = sourceValue.trim() || (address?.hostname ?? "");
  const categoryId = categories.find((entry) => entry.id === category)?.id ?? null;
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!title.trim() || !address) return;
    onShared(
      addItem({
        title,
        url: address.href,
        source: pageSource,
        description: example ? page.description : "",
        image,
        category: categoryId,
      }),
    );
  };
  return (
    <form className="rl-share" onSubmit={submit}>
      <p className="rl-share-from">Shared from your web browser</p>
      <div className="rl-share-preview" aria-hidden="true">
        {image ? (
          <img className="rl-thumb" src={thumbnailUrl(image)} alt="" />
        ) : (
          <span className="rl-thumb rl-thumb--initial">{sourceInitial(pageSource)}</span>
        )}
        <span className="rl-share-preview-text">
          <span className="rl-item-title">{title.trim() || "Untitled page"}</span>
          <span className="rl-item-source">{pageSource}</span>
        </span>
      </div>
      <TextField
        label="Title"
        value={title}
        onValueChange={setTitle}
        onChange={({ currentTarget }) => {
          const { value } = currentTarget;
          currentTarget.setCustomValidity(value && !value.trim() ? "Enter a title." : "");
        }}
        required
        maxLength={140}
      />
      <TextField
        label="Web address"
        type="url"
        value={url}
        onValueChange={setUrl}
        onChange={({ currentTarget }) => {
          const { value } = currentTarget;
          currentTarget.setCustomValidity(
            value && !webAddress(value) ? "Enter a web address beginning with https:// or http://." : "",
          );
        }}
        required
      />
      <TextField label="Source" value={sourceValue} onValueChange={setSource} maxLength={60} />
      <RadioGroup label="Thumbnail" orientation="horizontal" value={picture} onValueChange={setPicture}>
        {page.pictures.map((name, index) => (
          <Radio key={name} value={name}>
            <span className="rl-share-picture">
              <img src={thumbnailUrl(name)} alt="" />
              Picture {index + 1}
            </span>
          </Radio>
        ))}
        <Radio value={noPicture}>None</Radio>
      </RadioGroup>
      <Select
        label="Category"
        value={categoryId ?? noCategory}
        onValueChange={(value) => setCategory(value ?? noCategory)}
        options={[
          { value: noCategory, label: "No category" },
          ...categories.map((entry) => ({ value: entry.id, label: entry.name })),
        ]}
      />
      <div className="rl-share-actions">
        <Button type="submit" variant="accent">
          Add
        </Button>
      </div>
    </form>
  );
}

/**
 * The Reading List share target, as it appears in the Share pane when another app shares a page: a preview, the
 * details Reading List keeps, a picture, a category and Add.
 */
export function SharePane({
  open,
  onOpenChange,
  categories,
  defaultCategory,
  onShared,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: readonly Category[];
  defaultCategory: string | null;
  onShared: (item: SavedItem) => void;
}): ReactElement {
  const [round, setRound] = useState(0);
  const page = sharedPages[round % sharedPages.length] ?? sharedPages[0];
  return (
    <SettingsPane
      title="Share"
      width="wide"
      open={open}
      onOpenChange={onOpenChange}
      onClose={(event) => {
        if (event.target === event.currentTarget && !event.currentTarget.open) setRound((value) => value + 1);
      }}
      backLabel="Close Share"
      className="rl-share-pane"
    >
      <h3 className="rl-share-target">Reading List</h3>
      {page && (
        <ShareForm
          key={round}
          page={page}
          categories={categories}
          defaultCategory={defaultCategory}
          onShared={onShared}
        />
      )}
    </SettingsPane>
  );
}
