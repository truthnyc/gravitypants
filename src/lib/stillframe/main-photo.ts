// The photo a slide actually shows at the reel's main size. Photos are independent by size, so the
// main size's own photo wins over the slide's base photo; movement stays shared on the base.
import { frameForFormat } from "./format-settings";
import type { Format, Frame, PhotoSettings } from "./types";

export function mainPhoto(frame: { photo?: unknown; format_overrides?: unknown }, primaryFormat: string | null | undefined): Partial<PhotoSettings> {
  const base = (frame.photo ?? {}) as Partial<PhotoSettings>;
  if (!primaryFormat) return base;
  return (frameForFormat({ ...frame, photo: base } as unknown as Frame, primaryFormat as Format).photo ?? base) as Partial<PhotoSettings>;
}
