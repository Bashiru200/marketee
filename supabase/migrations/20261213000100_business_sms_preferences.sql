-- Trusted SMS provider imports only. One current preference per E.164 number.
-- On STOP, upsert opted_out_at even if the listing was deleted.
create table public.business_sms_preferences (
  phone text primary key check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  business_id uuid references public.businesses(id) on delete set null,
  consented_at timestamptz,
  opted_out_at timestamptz,
  evidence text not null check (length(trim(evidence)) > 0),
  check (consented_at is not null or opted_out_at is not null)
);
alter table public.business_sms_preferences enable row level security;
revoke all on public.business_sms_preferences from public, anon, authenticated;
grant select, insert, update on public.business_sms_preferences to service_role;
