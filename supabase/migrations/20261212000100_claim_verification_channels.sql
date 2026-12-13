alter table public.claim_otps
  add column channel text not null default 'sms' check (channel in ('sms', 'email'));

alter table public.business_claims
  add column verification_channel text check (verification_channel in ('sms', 'email'));

alter table public.claim_otps enable row level security;
revoke all on public.claim_otps from anon, authenticated;

create function public.set_claim_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.claim_otps otp
  using public.businesses business
  where business.id = otp.business_id
    and otp.business_id = new.business_id
    and otp.user_id = new.user_id
    and otp.verified
    and otp.expires_at > now()
    and business.owner_id is null
  returning otp.channel into new.verification_channel;

  if new.verification_channel is null then
    raise exception 'Verify a listed contact before submitting a claim';
  end if;

  new.phone_verified := new.verification_channel = 'sms';
  return new;
end;
$$;

revoke all on function public.set_claim_verification() from public;

create trigger set_claim_verification
before insert on public.business_claims
for each row execute function public.set_claim_verification();
