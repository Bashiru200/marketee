create table public.newsletter_signups (
  email text primary key,
  locale text not null check (locale in ('en', 'fr')),
  signed_up_at timestamptz not null default now()
);
alter table public.newsletter_signups enable row level security;
revoke all on public.newsletter_signups from anon, authenticated;
grant select, insert on public.newsletter_signups to service_role;
