import type { Id } from "./api";

/** Uploads a local image to Convex storage and returns its storage id. */
export async function uploadImage(uploadUrl: string, localUri: string, mimeType = "image/jpeg") {
  const file = await fetch(localUri);
  const blob = await file.blob();
  const res = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": mimeType }, body: blob });
  if (!res.ok) throw new Error("Couldn't upload your photo. Try again.");
  const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
  return storageId;
}
