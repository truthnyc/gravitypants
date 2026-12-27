import type { SupabaseClient } from '@supabase/supabase-js'
import { inviteLiveSlug } from './invite-state'

type OutreachRef = { id: string; brand_slug: string | null; rights_confirmed_at: string | null }

/**
 * Live brand page slug for each invitation whose reel is really public.
 * The brand is the page staff approval linked to the invitation's application,
 * else the page recorded on the invitation itself.
 */
export async function inviteLivePages(admin: SupabaseClient<any, any, any>, rows: OutreachRef[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const consented = rows.filter((r) => r.rights_confirmed_at)
  if (!consented.length) return out
  const { data: requests } = await admin.from('brand_requests').select('outreach_id, created_brand_id').in('outreach_id', consented.map((r) => r.id)).not('created_brand_id', 'is', null)
  const brandIdByOutreach = new Map<string, string>()
  for (const r of (requests ?? []) as { outreach_id: string; created_brand_id: string }[]) brandIdByOutreach.set(r.outreach_id, r.created_brand_id)
  const ids = [...new Set(brandIdByOutreach.values())]
  const slugs = [...new Set(consented.filter((r) => !brandIdByOutreach.has(r.id) && r.brand_slug).map((r) => r.brand_slug as string))]
  type Brand = { id: string; slug: string; status: string }
  const brands: Brand[] = []
  if (ids.length) brands.push(...((await admin.from('directory_brands').select('id, slug, status').in('id', ids)).data ?? []) as Brand[])
  if (slugs.length) brands.push(...((await admin.from('directory_brands').select('id, slug, status').in('slug', slugs)).data ?? []) as Brand[])
  const liveBrandIds = brands.filter((b) => b.status === 'live').map((b) => b.id)
  const reels = new Map<string, number>()
  if (liveBrandIds.length) {
    const [site, dir] = await Promise.all([
      admin.from('site_reels').select('brand_id').in('brand_id', liveBrandIds).eq('published', true),
      admin.from('directory_reels').select('brand_id').in('brand_id', liveBrandIds).eq('status', 'live'),
    ])
    for (const r of [...(site.data ?? []), ...(dir.data ?? [])] as { brand_id: string }[]) reels.set(r.brand_id, (reels.get(r.brand_id) ?? 0) + 1)
  }
  for (const r of consented) {
    const linked = brandIdByOutreach.get(r.id)
    const b = linked ? brands.find((x) => x.id === linked) : brands.find((x) => x.slug === r.brand_slug)
    const slug = inviteLiveSlug(true, b ? { brandStatus: b.status, slug: b.slug, liveReels: reels.get(b.id) ?? 0 } : null)
    if (slug) out.set(r.id, slug)
  }
  return out
}
