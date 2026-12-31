-- Enforce the same rule for inserts from mobile, web, and concurrent sessions.
create unique index if not exists saved_businesses_user_id_business_id_key
  on public.saved_businesses (user_id, business_id);

create unique index if not exists reviews_business_id_user_id_key
  on public.reviews (business_id, user_id);
