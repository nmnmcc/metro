import { findActivity, rasterizeActivity } from "./activities.js";
import type { PaintEngine } from "./engine/engine.js";
import { isPhotoName, photoCanvas } from "./files.js";
import type { Painting, PaintingFiles } from "./store.js";

export { copyPicture, pictureName, pngBlob, savePicture, thumbnailBlob } from "./files.js";

/** Puts the activity's line art, the saved layers or the photo onto a new surface. */
export async function prepareSurface(
  engine: PaintEngine,
  painting: Painting,
  files: PaintingFiles | null,
  active: () => boolean,
): Promise<void> {
  const { origin, width, height } = painting;
  if (origin.kind === "activity") {
    const activity = findActivity(origin.id);
    const art = activity ? rasterizeActivity(activity, width, height) : null;
    if (art && active()) engine.setLineArt(art);
  }
  if (files) {
    await engine.load(files.data);
  } else if (origin.kind === "photo" && isPhotoName(origin.id)) {
    const photo = await photoCanvas(origin.id, width, height);
    if (active()) engine.setPhoto(photo);
  }
}
