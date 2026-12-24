/** Width of the smaller copy kept beside each homepage photo; covers a 300px slot on sharp screens. */
export const SIZED_WIDTH = 640;

/** Storage path of the smaller copy of a homepage photo (name is "<id>.<ext>"). */
export function sizedPhotoPath(name: string) {
  return `homepage/sized/${name.replace(/\.[^.]+$/, "")}-${SIZED_WIDTH}.webp`;
}

/** The address of the smaller copy for photos served by /site-photo; any other address is returned unchanged. */
export function sizedPhotoSrc(src: string) {
  return src.startsWith("/site-photo/") && !src.includes("?") ? `${src}?w=${SIZED_WIDTH}` : src;
}

/** Shrinks an uploaded photo in the browser; null when the browser cannot read or encode it. */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, SIZED_WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b && b.type === "image/webp" ? b : null), "image/webp", 0.82));
  } catch {
    return null;
  }
}
