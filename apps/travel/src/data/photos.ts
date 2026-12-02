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

const captions: Readonly<Record<PhotoKey, string>> = {
  architecture: "A close view of stone steps",
  city: "City skyline on a bright day",
  coast: "Turquoise waves breaking along a rocky coast",
  concert: "A crowd at a concert",
  copenhagen: "Nyhavn's canal houses at sunset",
  desert: "Wind-shaped dunes in the desert",
  flowers: "A close view of spring flowers",
  forest: "Evergreen trees in the mist",
  interior: "A room with modern furniture",
  kyoto: "Arashiyama bamboo grove",
  lisbon: "Rooftops of Alfama above the Tagus",
  madeira: "Cliffs of Ponta de São Lourenço",
  mountain: "A hiker looking out over mountains at sunset",
  night: "City lights seen from above",
  ocean: "Ripples on deep blue water",
  rain: "A lake seen through a rain-streaked window",
  record: "A vinyl record on a turntable",
  seceda: "The Seceda ridge above green pastures",
  storm: "Lightning during a storm",
  studio: "An engineer working at a recording console",
  sunrise: "Golden sunlight reflected on the ocean",
};

function isLocal(key: PhotoKey): key is LocalKey {
  return key in local;
}

export function photoUrl(key: PhotoKey): string {
  return isLocal(key) ? local[key] : sharedPhoto(key);
}

/** Describes the source photo, regardless of its crop or position in a gallery. */
export function photoCaption(key: PhotoKey): string {
  return captions[key];
}

/** A photo and the crop that keeps its subject in view. */
export interface Picture {
  readonly key: PhotoKey;
  /** CSS `object-position` of the crop. */
  readonly focus?: string;
}
