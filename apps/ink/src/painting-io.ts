import { findActivity, rasterizeActivity } from "./activities.js";
import type { PaintEngine } from "./engine/engine.js";
import { isPhotoName, photoCanvas, pngBlob, thumbnailBlob } from "./files.js";
import { putPainting } from "./store.js";
import type { Painting, PaintingFiles } from "./store.js";

export { copyPicture, pictureName, pngBlob, savePicture } from "./files.js";

const writes = new Map<string, Promise<Blob>>();

export function saveSnapshot(painting: Painting, engine: PaintEngine): Promise<Blob> {
  const capture = Promise.all([engine.serialize(), engine.pixels()]).then(async ([data, image]) => {
    const [thumbnail, picture] = await Promise.all([thumbnailBlob(image), pngBlob(image)]);
    return { data, thumbnail, picture };
  });
  const work = Promise.allSettled([writes.get(painting.id), capture]).then(async ([, snapshot]) => {
    if (snapshot.status === "rejected")
      throw new Error("Paint could not capture the painting.", { cause: snapshot.reason });
    const { data, thumbnail, picture } = snapshot.value;
    await putPainting({ ...painting, thumbnail }, { data, picture });
    return picture;
  });
  writes.set(painting.id, work);
  const clear = (): void => {
    if (writes.get(painting.id) === work) writes.delete(painting.id);
  };
  void work.then(clear, clear);
  return work;
}

export async function waitForSnapshot(id: string): Promise<void> {
  await writes.get(id)?.catch(() => null);
}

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
    if (!(await engine.load(files.data)) && active()) throw new Error("Paint could not restore the saved layers.");
  } else if (origin.kind === "photo" && isPhotoName(origin.id)) {
    const photo = await photoCanvas(origin.id, width, height);
    if (active()) engine.setPhoto(photo);
  }
}
