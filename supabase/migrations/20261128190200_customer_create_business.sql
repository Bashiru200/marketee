create or replace function public.create_customer_business(
  listing_name text, listing_category text, listing_description text, listing_address text,
  listing_city text, listing_state text, listing_phone text, listing_website text,
  listing_lat double precision, listing_lng double precision
)
returns table (listing_id uuid, listing_status text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  business uuid;
  result_status text;
begin
  if actor is null then raise exception 'Sign in to list a business'; end if;
  if coalesce(length(trim(listing_name)), 0) not between 2 and 100
    or coalesce(length(trim(listing_city)), 0) not between 2 and 80
    or coalesce(listing_state, '') !~ '^[A-Z]{2}$'
    or coalesce(listing_category, '') not in ('restaurant','food','beauty','fashion','herbs','services','music','crafts','nightlife')
    or coalesce(length(trim(listing_description)), 0) not between 10 and 2000
    or coalesce(length(listing_address), 0) > 180
    or coalesce(length(listing_phone), 0) > 40
    or coalesce(length(listing_website), 0) > 500
    or (listing_website is not null and listing_website !~ '^https?://')
    or (listing_lat is null) <> (listing_lng is null)
    or listing_lat not between -90 and 90 or listing_lng not between -180 and 180
  then raise exception 'Check the listing details'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 0));

  select b.id, b.status::text into business, result_status from public.businesses b
    where b.owner_id = actor and lower(b.name) = lower(trim(listing_name))
      and lower(b.city) = lower(trim(listing_city)) and b.state = listing_state
      and coalesce(lower(b.address), '') = coalesce(lower(trim(listing_address)), '')
    order by b.created_at limit 1;

  if business is null then
    insert into public.businesses (owner_id, name, category, description, street, address, city, state, phone, website, lat, lng)
    values (actor, trim(listing_name), listing_category, trim(listing_description), listing_address,
      listing_address, trim(listing_city), listing_state, listing_phone, listing_website, listing_lat, listing_lng)
    returning id, status::text into business, result_status;
  end if;

  update public.profiles set
    business_id = coalesce(business_id, business),
    role = case when role = 'customer' then 'owner' else role end
    where id = actor;

  return query select business, result_status;
end;
$$;

revoke all on function public.create_customer_business(text,text,text,text,text,text,text,text,double precision,double precision) from public, anon;
grant execute on function public.create_customer_business(text,text,text,text,text,text,text,text,double precision,double precision) to authenticated;
