import { puzzleImageProblem, puzzleImageSize } from "@r/shared";
import { ImageFormat, Skia } from "@shopify/react-native-skia";
import type { Id } from "./api";

export type PuzzlePhoto = { bytes: Uint8Array; width: number; height: number };

/**
 * Shrinks a photo for a puzzle, keeping its shape. Drawing it again also drops
 * hidden details like where it was taken.
 */
export async function preparePuzzlePhoto(uri: string): Promise<PuzzlePhoto> {
  const unreadable = "Couldn't read that image. Try another photo.";
  const data = await Skia.Data.fromURI(uri).catch(() => {
    throw new Error(unreadable);
  });
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error(unreadable);
  const problem = puzzleImageProblem(image.width(), image.height());
  if (problem) throw new Error(problem);
  const { width, height } = puzzleImageSize(image.width(), image.height());
  const surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height);
  if (!surface) throw new Error("Couldn't prepare your photo. Try again.");
  const canvas = surface.getCanvas();
  // JPEG has no transparency; without this, see-through areas turn black.
  canvas.clear(Skia.Color("#FFFFFF"));
  canvas.drawImageRect(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, width, height),
    Skia.Paint(),
  );
  surface.flush();
  // The snapshot lives on the graphics chip until it's copied out for encoding.
  const bytes = surface.makeImageSnapshot().makeNonTextureImage()?.encodeToBytes(ImageFormat.JPEG, 85);
  if (!bytes?.length) throw new Error("Couldn't prepare your photo. Try again.");
  return { bytes, width, height };
}

export async function uploadPuzzlePhoto(uploadUrl: string, photo: PuzzlePhoto) {
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": "image/jpeg" },
    body: photo.bytes as unknown as BodyInit,
  });
  if (!res.ok) throw new Error("Couldn't upload your photo. Try again.");
  const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
  return storageId;
}
