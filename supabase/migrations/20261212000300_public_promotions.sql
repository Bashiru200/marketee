create policy "Visitors see current promotions"
on public.promotions for select to anon, authenticated
using (
  active
  and (starts_at is null or starts_at <= now())
  and (ends_at is null or ends_at > now())
);
