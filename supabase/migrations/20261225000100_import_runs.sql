create table public.business_import_runs (
  id uuid primary key,
  started_at timestamptz not null,
  finished_at timestamptz,
  results jsonb not null default '[]'
);
alter table public.business_import_runs enable row level security;
revoke all on public.business_import_runs from public, anon, authenticated;
grant select on public.business_import_runs to authenticated;
grant insert, update, select on public.business_import_runs to service_role;
create policy "Business managers can read import summaries"
on public.business_import_runs for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin
    and (p.admin_role = 'super_admin' or to_jsonb(p.admin_permissions) ? 'manage_businesses'))
);
