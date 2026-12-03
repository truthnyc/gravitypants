create table public.brand_outreach (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  brand text not null,
  website text not null,
  contact text not null default '',
  offer text not null default 'try_app' check (offer in ('try_app','aimante_preview')),
  status text not null default 'drafted' check (status in ('drafted','sent','replied','accepted','declined','onboarded')),
  summary text not null default '',
  angle text not null default '',
  notes text not null default '',
  brand_slug text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.brand_outreach to authenticated;
grant all on public.brand_outreach to service_role;
alter table public.brand_outreach enable row level security;
create policy "Staff manage outreach" on public.brand_outreach for all to authenticated
  using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));
create index brand_outreach_created_idx on public.brand_outreach (created_at desc);