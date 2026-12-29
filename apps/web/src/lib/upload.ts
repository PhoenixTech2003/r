"use client";

import { puzzleImageProblem, puzzleImageSize } from "@r/shared";
import type { Id } from "./api";

const MAX_AVATAR_PX = 512;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export type ProcessedAvatar = {
  blob: Blob;
  previewUrl: string;
  mimeType: string;
};

/**
 * Center-crops and downscales a picked image file to a 512x512 square JPEG/WebP
 * on an offscreen canvas so mobile/desktop browsers never upload huge raw files.
 */
export async function processAvatarFile(file: File): Promise<ProcessedAvatar> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That photo is too large. Choose one under 15 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Couldn't read that image. Try another photo."));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.floor((img.naturalWidth - side) / 2);
    const sy = Math.floor((img.naturalHeight - side) / 2);
    const target = Math.min(side, MAX_AVATAR_PX);

    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Couldn't process that image in this browser.");
    }
    ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);

    const mimeType = "image/jpeg";
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Couldn't compress your photo. Try again."))),
        mimeType,
        0.82,
      );
    });
    const previewUrl = URL.createObjectURL(blob);
    return { blob, previewUrl, mimeType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export type ProcessedPhoto = { blob: Blob; previewUrl: string; width: number; height: number };

/**
 * Shrinks a photo for a puzzle, keeping its shape. Drawing it again also drops
 * hidden details like where it was taken.
 */
export async function processPuzzlePhoto(file: File): Promise<ProcessedPhoto> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = objectUrl;
    await img.decode().catch(() => {
      throw new Error("Couldn't read that image. Try another photo.");
    });
    const problem = puzzleImageProblem(img.naturalWidth, img.naturalHeight);
    if (problem) throw new Error(problem);
    const { width, height } = puzzleImageSize(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't process that image in this browser.");
    // JPEG has no transparency; without this, see-through areas turn black.
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("Couldn't compress your photo. Try again.");
    return { blob, previewUrl: URL.createObjectURL(blob), width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Uploads a processed image blob to Convex storage and returns its storage id. */
export async function uploadImageBlob(uploadUrl: string, blob: Blob, mimeType = "image/jpeg") {
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": mimeType },
    body: blob,
  });
  if (!res.ok) throw new Error("Couldn't upload your photo. Try again.");
  const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
  return storageId;
}
