alter table public.businesses add column if not exists osm_source_id text;

create table public.osm_business_imports (
  source_id text primary key,
  business_id uuid references public.businesses(id) on delete set null,
  imported_at timestamptz not null default now()
);

alter table public.osm_business_imports enable row level security;
revoke all on public.osm_business_imports from anon, authenticated;
grant select, insert, update on public.osm_business_imports to service_role;

create function public.import_osm_business(listing jsonb)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  source text := listing->>'source_id';
  business uuid;
  listing_category public.businesses.category%type;
begin
  if source is null or source !~ '^(node|way|relation)/[1-9][0-9]*$'
    or nullif(trim(listing->>'name'), '') is null
    or nullif(trim(listing->>'city'), '') is null
    or coalesce(listing->>'state', '') !~ '^[A-Z]{2}$'
    or coalesce(listing->>'category', '') not in ('restaurant', 'food')
    or (nullif(listing->>'phone', '') is null and nullif(listing->>'email', '') is null)
  then
    raise exception 'Invalid OpenStreetMap listing';
  end if;

  -- Serialize imports within a city so overlapping jobs see one another's inserts.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'osm:' || lower(listing->>'city') || ':' || (listing->>'state'), 0
  ));

  insert into public.osm_business_imports (source_id) values (source)
  on conflict do nothing;
  if not found then return false; end if;

  select b.id into business
  from public.businesses b
  where lower(trim(b.city)) = lower(trim(listing->>'city'))
    and upper(trim(b.state)) = listing->>'state'
    and regexp_replace(lower(b.name), '[^[:alnum:]]', '', 'g') =
        regexp_replace(lower(listing->>'name'), '[^[:alnum:]]', '', 'g')
    and (
      nullif(trim(coalesce(b.address, b.street)), '') is null
      or nullif(trim(listing->>'address'), '') is null
      or regexp_replace(lower(coalesce(b.address, b.street)), '[^[:alnum:]]', '', 'g') =
         regexp_replace(lower(listing->>'address'), '[^[:alnum:]]', '', 'g')
      or (abs(b.lat - (listing->>'lat')::double precision) < 0.0003
          and abs(b.lng - (listing->>'lng')::double precision) < 0.0003)
    )
  order by b.created_at
  limit 1;

  if business is not null then
    update public.osm_business_imports set business_id = business where source_id = source;
    return false;
  end if;

  listing_category := listing->>'category';

  insert into public.businesses (
    owner_id, name, category, description, address, street, city, state, zip, phone, email,
    website, lat, lng, status, verified, osm_source_id
  ) values (
    null, listing->>'name',
    listing_category, listing->>'description',
    listing->>'address', listing->>'address', listing->>'city', listing->>'state',
    listing->>'zip', listing->>'phone', listing->>'email', listing->>'website',
    (listing->>'lat')::double precision, (listing->>'lng')::double precision, 'active', false, source
  ) returning id into business;

  update public.osm_business_imports set business_id = business where source_id = source;
  return true;
end;
$$;

revoke all on function public.import_osm_business(jsonb) from public, anon, authenticated;
grant execute on function public.import_osm_business(jsonb) to service_role;
