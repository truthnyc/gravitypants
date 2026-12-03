import { getRequestHeader } from '@tanstack/react-start/server'
import { supabaseAdmin } from '@/integrations/supabase/client.server'

export async function allowBrandRequest() {
  const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-real-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const salt = process.env['LOVABLE_API_KEY']
  if (!salt) throw new Error('Submission protection unavailable')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:brand-request:${ip}`))
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const { data, error } = await supabaseAdmin.rpc('consume_brand_request_limit', { _visitor_hash: hash })
  if (error) throw new Error('Submission protection unavailable')
  return data === true
}

/** Separate, looser bucket for invite-link checks (20/hour per visitor) so guessing tokens is impractical. */
export async function allowInviteCheck() {
  const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-real-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const salt = process.env['LOVABLE_API_KEY']
  if (!salt) return false
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:invite-check:${ip}`))
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const { data, error } = await supabaseAdmin.rpc('consume_invite_check_limit', { _visitor_hash: hash })
  return !error && data === true
}

/** Production invite hosts; anything else (Lovable previews, localhost) is a test visit and never counted. */
const PRODUCTION_HOSTS = new Set(['aimante.co', 'www.aimante.co'])
export function isTestInviteRequest() {
  const host = (getRequestHeader('x-forwarded-host') ?? getRequestHeader('host') ?? '').split(':')[0]?.toLowerCase() ?? ''
  return !PRODUCTION_HOSTS.has(host)
}
