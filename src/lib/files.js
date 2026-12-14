import { useEffect, useState } from "react";
import { fileUrl, ID } from "./appwrite";
import { db } from "./db";
import { queueOp } from "./sync";

/*
  Product photos.
  A photo picked in the form is shrunk, kept on the phone (db.files) and put in the
  outbox as an "upload" line. sync.js sends it to the storage bucket when there is
  internet, always BEFORE the product row that points to it. The id is chosen here,
  so the product can name the file even while the phone is still offline.
*/

export const ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_PICKED_BYTES = 30_000_000; // what the camera may give us, before shrinking
const BUCKET_LIMIT = 5_000_000; // maximumFileSize of the bucket
const MAX_SIDE = 1600;

const fail = (message) => Object.assign(new Error(message), { field: "images" });

/** Shrinks a photo to at most 1600px and re-saves it as WebP (JPEG if the browser cannot). */
export async function compressImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw fail(`"${file.name}" is not a JPG, PNG or WebP photo.`);
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw fail(`"${file.name}" could not be opened. Try another photo.`);
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const toBlob = (type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await toBlob("image/webp", 0.86);
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg", 0.88);
  if (!blob) throw fail(`"${file.name}" could not be prepared.`);
  if (blob.size > BUCKET_LIMIT) throw fail(`"${file.name}" is still over 5 MB after shrinking. Use a smaller photo.`);
  return blob;
}

/** Stores the picked photos on the phone and queues their upload. Returns their new file ids, in order. */
export async function stageImages(files) {
  const staged = [];
  for (const file of files) {
    const blob = await compressImage(file);
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    staged.push({ id: ID.unique(), blob, name: `${base}.${blob.type === "image/webp" ? "webp" : "jpg"}` });
  }

  await db.transaction("rw", db.files, db.outbox, async () => {
    for (const s of staged) {
      await db.files.put({ id: s.id, blob: s.blob, name: s.name, type: s.blob.type, size: s.blob.size });
      await queueOp({ table: "files", rowId: s.id, op: "upload", data: {} });
    }
  });
  return staged.map((s) => s.id);
}

/** Picture address for a file id: the copy waiting on the phone, or the one in the bucket. */
export function useFileUrl(id) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!id) {
      setUrl(null);
      return undefined;
    }
    let cancelled = false;
    let local = null;
    db.files.get(id).then((record) => {
      if (cancelled) return;
      if (record?.blob) {
        local = URL.createObjectURL(record.blob);
        setUrl(local);
      } else {
        setUrl(fileUrl(id));
      }
    });
    return () => {
      cancelled = true;
      if (local) URL.revokeObjectURL(local);
    };
  }, [id]);
  return url;
}