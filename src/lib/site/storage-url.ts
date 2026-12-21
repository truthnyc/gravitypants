/** True only for a file link in this project's own storage, so public routes never fetch an address a member typed in. */
export function isOwnStorageUrl(url: string | null | undefined, base: string | undefined = process.env["SUPABASE_URL"]): url is string {
  if (!url || !base) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.origin === new URL(base).origin && u.pathname.startsWith("/storage/v1/object/");
  } catch {
    return false;
  }
}
