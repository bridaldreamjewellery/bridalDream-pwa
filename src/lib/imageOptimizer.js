export function isImageFile(file) {
  return Boolean(file && /^image\/(jpeg|png|webp)$/.test(file.type));
}

export async function resizeImage(file, maxSide = 1600, quality = 0.86) {
  if (!isImageFile(file)) throw new Error("Please choose a JPG, PNG or WebP image.");

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  if (!blob) throw new Error("The image could not be prepared.");
  return blob;
}
