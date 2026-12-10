# HTML email option for the Admin Marketing Hub

Adds a content choice (Standard / Custom HTML / Saved template) to the existing Gmail and Campaign Monitor senders. No new email provider. Every current safeguard stays: staff-only checks, final approval dialog, requestId audit claim against duplicates, sender name + mailing address, Known contact footer exception (Gmail only), Cc validation, outreach threading and reply sync.

## Prerequisites (you, not code)
- Reconnect the Gmail connection in Lovable connector settings using hello@gravitypants.com (it currently returns "Mail service not enabled"). The Gmail send step can't be verified until this is done.
- Sending-domain checklist for gravitypants.com:
  - SPF: one TXT record that includes Google (`_spf.google.com`) and Campaign Monitor (`_spf.createsend.com`). There can only be one SPF record.
  - DKIM: turn on Google Workspace DKIM (google._domainkey) and add Campaign Monitor's DKIM record for the domain.
  - DMARC: `_dmarc` TXT, starting at `p=none` with a reporting address, then tighten.
  - Campaign Monitor: verify gravitypants.com as a sending domain so the From address matches it.

## Phase 1 — Content source + sanitizer (both providers)
- A content selector in MarketingEmailSend and MarketingCampaignSend: **Standard** (the current branded wrapper, unchanged), **Custom HTML** (paste or upload an .html file), **Saved template**.
- A shared "prepare" step runs on save and again on the server before sending, never trusting the browser copy:
  - removes script, iframe, object/embed, form/input, base and meta refresh tags, every on* attribute, `javascript:` and `data:` links (except `data:` images, which are flagged), and external JS;
  - requires https for every img src and href (mailto: and the merge field `{{reel_link}}` are allowed); http links block sending;
  - inlines CSS from style blocks;
  - warnings: total size over ~100 KB (Gmail cuts off long emails), images without alt text;
  - always builds a plain-text version (multipart/alternative).
- Required footer: always added after custom HTML (mailing address; Campaign Monitor's unsubscribe tag). Leaving it out is only possible with Known contact on Gmail, same as today.
- Campaign Monitor: the prepared HTML is stored with the existing review record and served through the current hosted-content link with its short-lived hashed token, so the exact-HTML preflight compares it unchanged.

## Phase 2 — Merge fields, previews, test send
- Fields: `{{first_name}}`, `{{brand_name}}`, `{{reel_link}}`, `{{sender_name}}`. Filled from the outreach row and sender settings, and editable in the form. A list shows which fields are still empty; Approve stays disabled, and the server rejects the send, while any field is empty or unknown.
- Campaign Monitor list sends: only `{{sender_name}}` and fixed values are allowed (one email goes to the whole list); per-person fields are blocked with an explanation.
- Previews: sandboxed iframes (`sandbox=""`, no scripts) at desktop (~600px email width) and phone (375px) widths, used in both the editor and the final approval dialog.
- "Send test to me": sends through Gmail only to the signed-in staff member's own email address, with "[TEST]" in the subject, its own approval and its own audit entry (`marketing_email_test`). It never updates outreach status or threads.
- Delivery guidance next to the selector: Gmail = personal 1:1 introductions; Campaign Monitor = list sends with unsubscribe and tracking.

## Phase 3 — Saved templates
- A staff-only table: name, subject, html (stored after sanitizing), created_by, updated_by, created_at, updated_at. Create / edit / duplicate / delete in a "Templates" panel in Marketing. No templates are seeded.

## Phase 4 (optional, later) — Send one by one
- Pick a short list of outreach brands plus a saved introduction template. Each recipient is shown in turn with filled fields and gets its own approval and requestId.
- Daily Gmail cap (setting, default 30). "N of 30 sent today" is counted from the audit log on the server, and sends are refused once the cap is reached.

## Technical details
Migrations
- `marketing_email_templates` (uuid id, name, subject, html, created_by/updated_by uuid, timestamps; GRANT to authenticated/service_role; RLS using `is_platform_admin()` for all commands; updated_at trigger).
- Phase 4: `gmail_daily_cap int default 30` on the existing marketing settings row.

Files
- New `src/lib/stillframe/marketing-html.ts` (sanitize, inline CSS, https check, size/alt warnings, `htmlToText`, `mergeFields`/`unfilledFields`, `withRequiredFooter`). This is shared by the browser and the server, using a parser that works on Workers (e.g. `linkedom` or htmlparser2 + a small CSS inliner). The server-runtime rules will be checked before choosing.
- `marketing-send.ts`: `marketingRawEmail` takes `{ kind: "standard" | "html", html }`; multipart text+html; footer logic shared.
- `admin.functions.ts`: extend `marketingSendInput`, `adminSendMarketingEmail`, `adminReviewCampaign` / `adminSendCampaign` with `contentKind`, `html`, `templateId`; re-sanitize on the server; new `adminSendTestEmail`, template CRUD functions (staff-checked); Phase 4 cap check.
- `src/routes/api/public/marketing-campaign.$id.ts`: serve the stored prepared HTML for html reviews.
- `MarketingEmailSend.tsx`, `MarketingCampaignSend.tsx`, new `MarketingHtmlEditor.tsx`, `EmailPreviewFrames.tsx`, `MarketingTemplates.tsx`; `routes/_authenticated/admin/marketing.tsx`.
- Tests: `tests/marketing-html.test.ts` (script/event stripping, https enforcement, size warning, alt warning, text part), merge-field validation, footer presence (Gmail with/without Known contact, CM unsubscribe), approval + duplicate requestId for custom HTML on both providers (extend `marketing.test.ts`, `marketing-campaign*.test.ts`), template CRUD denied to non-staff.
- Verification: signed-in staff check of desktop/phone previews and the approval dialog; no real email except one test to the staff address that you've approved. roadmap.md updated under "Admin Marketing Hub". Not published.

## Open questions
1. Test sends: is Gmail-only fine, or should Campaign Monitor also get a "send test to me" (CM's own test-send)?
2. Should `{{first_name}}` come from the outreach contact name (often empty → blocks sending), or should there be a fallback like "there"? The plan blocks sending with no fallback.
3. Should saved templates also hold a preferred provider (Gmail / Campaign Monitor), or stay provider-neutral?
