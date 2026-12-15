# Rules for this folder
- Admin: `/admin` under `_authenticated/admin/` gated by `checkAdmin`; every admin read/action is a server fn in `src/lib/stillframe/admin.functions.ts` that checks `is_platform_admin()` before using the service-role client, and logs to `admin_audit_log` — never trust hidden buttons.
- Support editing: time-boxed `support_sessions` rows grant write RLS via `has_support_session()`; a trigger logs each write. Other workspaces' ads open read-only in the normal editor.
- Admin templates: system templates use versioned drafts, JSON crop/logo settings copied into ads, renderAt previews, and central plan gates.
- Instagram posting: staff-only `instagram-publish.functions.ts` posts via the Gravity Pants custom Graph API connector after an explicit confirm; `admin_audit_log` `instagram.published` rows block double posts.
- Admin panels: staff review sections on `/admin/directory` share the `Panel` collapsible and start closed so the page opens short; a panel's search box stays in its header row and typing opens the panel.
- Admin settings pages: sections use shared `CollapsibleCard` (closed by default, content kept mounted so unsaved edits survive).
- Staff team invites: `adminTeamInvite`/`adminTeamInviteChange` insert through the service client after the staff check, so the `invite_seat_check` trigger still enforces plan seats and the one-team rule; input and error wording live in `team-invite.ts`, and the accept flow is the customer one.
