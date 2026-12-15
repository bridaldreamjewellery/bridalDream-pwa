/*
  The compressor. Turns any photo into a WebP of about 80 KB.

  How it gets there:
    1. Start at the biggest size (1600 px on the long side).
    2. Search for the highest WebP quality that still fits under the target.
    3. If that quality would look poor (below GOOD_QUALITY), try a smaller size
       and search again. Sizes: 1600, 1400, 1200, 1000, 800, 640.
*/

export const TARGET_BYTES = 80 * 1024; // 80 KB
export const MAX_SIDE = 1600;

const SIDES = [1600, 1400, 1200, 1000, 800, 640];
const MAX_QUALITY = 0.92;
const GOOD_QUALITY = 0.6; // below this we prefer a smaller picture to a blurry one
const MIN_QUALITY = 0.3;
const SEARCH_STEPS = 6;

export function isImageFile(file) {
  return Boolean(file && /^image\/(jpeg|png|webp)$/.test(file.type));
}

/** Reads a photo the way the camera meant it (phone photos often carry a "rotate me" flag). */
export function decodeImage(file) {
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

function toWebp(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== "image/webp") reject(new Error("This browser cannot save WebP photos."));
        else resolve(blob);
      },
      "image/webp",
      quality
    );
  });
}

function draw(source, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

/** Best quality for one canvas size that stays under `target` bytes. */
async function fitQuality(canvas, target) {
  const top = await toWebp(canvas, MAX_QUALITY);
  if (top.size <= target) return { blob: top, quality: MAX_QUALITY, fits: true };

  const bottom = await toWebp(canvas, MIN_QUALITY);
  if (bottom.size > target) return { blob: bottom, quality: MIN_QUALITY, fits: false };

  let best = { blob: bottom, quality: MIN_QUALITY };
  let lo = MIN_QUALITY;
  let hi = MAX_QUALITY;
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const mid = (lo + hi) / 2;
    const blob = await toWebp(canvas, mid);
    if (blob.size <= target) {
      best = { blob, quality: mid };
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return { ...best, fits: true };
}

/**
 * Compresses anything the canvas can draw (an ImageBitmap or a canvas).
 * Returns { blob, bytes, width, height, quality, fits }.
 */
export async function compressSource(source, { targetBytes = TARGET_BYTES, maxSide = MAX_SIDE } = {}) {
  const longest = Math.max(source.width, source.height);
  const seen = new Set();
  let bestFit = null;
  let last = null;

  for (const side of SIDES.filter((s) => s <= maxSide)) {
    const scale = Math.min(1, side / longest);
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));
    const size = `${width}x${height}`;
    if (seen.has(size)) continue; // a small photo gives the same size for every step
    seen.add(size);

    const attempt = { ...(await fitQuality(draw(source, width, height), targetBytes)), width, height };
    attempt.bytes = attempt.blob.size;
    last = attempt;

    if (attempt.fits) {
      if (attempt.quality >= GOOD_QUALITY) return attempt;
      if (!bestFit || attempt.quality > bestFit.quality) bestFit = attempt;
    }
  }
  return bestFit ?? last;
}

/** Compresses a photo file. */
export async function compressImage(file, options) {
  if (!isImageFile(file)) throw new Error("Please choose a JPG, PNG or WebP image.");
  const bitmap = await decodeImage(file);
  try {
    return await compressSource(bitmap, options);
  } finally {
    bitmap.close?.();
  }
}

/** Kept for older code that imported it: returns just the WebP blob. */
export async function resizeImage(file, maxSide = MAX_SIDE) {
  return (await compressImage(file, { maxSide })).blob;
}