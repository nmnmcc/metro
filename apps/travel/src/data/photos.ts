import { photo as sharedPhoto } from "@metro-demo/photos";

import copenhagen from "../photos/copenhagen.jpg";
import kyoto from "../photos/kyoto.jpg";
import lisbon from "../photos/lisbon.jpg";
import madeira from "../photos/madeira.jpg";
import seceda from "../photos/seceda.jpg";

type SharedKey = Parameters<typeof sharedPhoto>[0];
type LocalKey = "copenhagen" | "kyoto" | "lisbon" | "madeira" | "seceda";
export type PhotoKey = SharedKey | LocalKey;

const local: Readonly<Record<LocalKey, string>> = { copenhagen, kyoto, lisbon, madeira, seceda };

function isLocal(key: PhotoKey): key is LocalKey {
  return key in local;
}

export function photoUrl(key: PhotoKey): string {
  return isLocal(key) ? local[key] : sharedPhoto(key);
}

/** A photo and the crop that keeps its subject in view. */
export interface Picture {
  readonly key: PhotoKey;
  /** CSS `object-position` of the crop. */
  readonly focus?: string;
}
