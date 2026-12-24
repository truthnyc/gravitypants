/** Widths of the smaller copies kept beside each homepage photo, smallest first. */
export const SIZED_WIDTHS = [320, 640] as const;
export type SizedWidth = (typeof SIZED_WIDTHS)[number];
/** The largest copy; covers a 300px slot on sharp screens. */
export const SIZED_WIDTH: SizedWidth = 640;

/** The copy width a request asked for, or null when it is not one we keep. */
export function sizedWidth(value: string | null): SizedWidth | null {
  return SIZED_WIDTHS.find((w) => String(w) === value) ?? null;
}

/** Storage path of a smaller copy of a homepage photo (name is "<id>.<ext>"). */
export function sizedPhotoPath(name: string, width: SizedWidth = SIZED_WIDTH) {
  return `homepage/sized/${name.replace(/\.[^.]+$/, "")}-${width}.webp`;
}

const sizable = (src: string) => src.startsWith("/site-photo/") && !src.includes("?");

/** The address of the smaller copy for photos served by /site-photo; any other address is returned unchanged. */
export function sizedPhotoSrc(src: string, width: SizedWidth = SIZED_WIDTH) {
  return sizable(src) ? `${src}?w=${width}` : src;
}

/** Every kept width for the browser to choose from; undefined for photos that have no smaller copies. */
export function sizedPhotoSrcSet(src: string) {
  return sizable(src) ? SIZED_WIDTHS.map((w) => `${src}?w=${w} ${w}w`).join(", ") : undefined;
}

/** Shrinks an uploaded photo in the browser; null when the browser cannot read or encode it. */
export async function shrinkPhoto(file: File, width: SizedWidth = SIZED_WIDTH): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, width / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b && b.type === "image/webp" ? b : null), "image/webp", 0.82));
  } catch {
    return null;
  }
}
