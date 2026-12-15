/*
  The image editor. One call takes a picked photo, applies any edits
  (rotate, square crop) and hands it to the compressor.

    const out = await editImage(file);                      // just compress
    const out = await editImage(file, { rotate: 90 });      // turn right, then compress
    const out = await editImage(file, { square: true });    // centre crop, then compress

  out = { blob, name, bytes, width, height, quality, fits }
*/
import { compressSource, decodeImage, isImageFile, TARGET_BYTES } from "./imageOptimizer";

export { TARGET_BYTES };
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024; // what may be picked; it is shrunk straight away

export const formatBytes = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** Returns a plain-language problem, or null when the photo can be used. */
export function checkPhoto(file) {
  if (!isImageFile(file)) return `"${file.name}" is not a JPG, PNG or WebP photo.`;
  if (file.size > MAX_SOURCE_BYTES) return `"${file.name}" is too large (over ${formatBytes(MAX_SOURCE_BYTES)}).`;
  return null;
}

function applyEdits(bitmap, { rotate = 0, square = false }) {
  const turn = ((rotate % 360) + 360) % 360;
  if (!turn && !square) return bitmap;

  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (square) {
    const side = Math.min(sw, sh);
    sx = (sw - side) / 2;
    sy = (sh - side) / 2;
    sw = sh = side;
  }

  const sideways = turn === 90 || turn === 270;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? sh : sw;
  canvas.height = sideways ? sw : sh;
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turn * Math.PI) / 180);
  ctx.drawImage(bitmap, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  return canvas;
}

const webpName = (name = "photo") => `${name.replace(/\.[^.]+$/, "") || "photo"}.webp`;

export async function editImage(file, edits = {}) {
  const problem = checkPhoto(file);
  if (problem) throw new Error(problem);

  const bitmap = await decodeImage(file);
  try {
    const result = await compressSource(applyEdits(bitmap, edits));
    return { ...result, name: webpName(file.name) };
  } finally {
    bitmap.close?.();
  }
}