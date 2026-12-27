import { templateThumbnailPath } from "./template-access";
import type { shopFromRequest } from "./session.server";

/** Call only with templates already authorized for the verified shop. */
export async function templateCards(admin: Awaited<ReturnType<typeof shopFromRequest>>["admin"], templates: { id: string; name: string; thumbnail_url: string | null }[]) {
  const paths = templates.map((t) => templateThumbnailPath(t.id, t.thumbnail_url)).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await admin.storage.from("media").createSignedUrls(paths, 3600);
    for (const image of data ?? []) if (image.path && image.signedUrl) urls.set(image.path, image.signedUrl);
  }
  return templates.map((t) => ({ id: t.id, name: t.name, thumbnail_url: urls.get(t.thumbnail_url ?? "") ?? null }));
}