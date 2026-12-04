// Pure rules for invited brands taking a copy of their approved reel to their own store.

/** Shown above "Approve my reel"; bump the version whenever the wording changes. */
export const RIGHTS_WORDING = "These photos came from your website. By approving, you confirm we can use them in this reel and you can use it on your own store and channels."
export const RIGHTS_WORDING_VERSION = "2026-12-04"

/** Only the person the invite went to (or who filled in the invite form) can claim it. */
export function emailMatches(signedIn: string | null | undefined, allowed: (string | null | undefined)[]): boolean {
  const me = (signedIn ?? "").trim().toLowerCase()
  return !!me && allowed.some((a) => (a ?? "").trim().toLowerCase() === me)
}

/** Where the brand's copy lives: inside its own workspace, one fixed name per invite so retries overwrite. */
export function claimPath(workspaceId: string, outreachId: string, sourcePath: string): string {
  const ext = /\.mp4$/i.test(sourcePath) ? "mp4" : /\.gif$/i.test(sourcePath) ? "gif" : null
  if (!ext) throw new Error("Only MP4 and GIF reels can be copied.")
  return `${workspaceId}/claimed/${outreachId}.${ext}`
}

/** Width/height from a file name like "name_1080x1350.gif"; square when unknown. */
export function sizeFromName(name: string): { w: number; h: number } {
  const m = name.match(/(\d{3,4})x(\d{3,4})/)
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 1080, h: 1080 }
}

/** Copy-ready embed code for the public Aimanté player, keeping the reel's own shape. */
export function embedSnippet(origin: string, reelId: string, size: { w: number; h: number }, title: string): string {
  const pct = Math.round((size.h / size.w) * 10000) / 100
  const safe = title.replace(/[<>"&]/g, "")
  return `<div style="position:relative;width:100%;max-width:${size.w >= size.h ? 640 : 360}px;padding-top:${pct}%"><iframe src="${origin}/embed/reel/${reelId}" title="${safe}" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; fullscreen" loading="lazy"></iframe></div>`
}

/** Products to send now: only ones from the brand's own store, skipping any that already have the reel. */
export function productsToSend(requested: string[], inStore: string[], alreadyAdded: string[]): { send: string[]; rejected: string[] } {
  const store = new Set(inStore)
  const done = new Set(alreadyAdded)
  const uniq = [...new Set(requested)]
  return { send: uniq.filter((id) => store.has(id) && !done.has(id)), rejected: uniq.filter((id) => !store.has(id)) }
}

/** Safe place to return to after connecting a store. */
export function safeClaimReturn(path: unknown): string | null {
  return typeof path === "string" && /^\/app\/claim\/[0-9a-f-]{36}$/.test(path) ? path : null
}
