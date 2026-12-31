create or replace function public.set_customer_marketing_preference(
  account_email text, account_id uuid, marketing_enabled boolean, unsubscribe_token text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.email_preferences (email, user_id, token, unsubscribed_from, unsubscribed_all, updated_at)
  values (
    account_email, account_id, unsubscribe_token,
    case when marketing_enabled then '{}'::text[] else array['marketing'] end,
    false, now()
  )
  on conflict (email) do update
    set unsubscribed_from = case
      when marketing_enabled then array_remove(coalesce(email_preferences.unsubscribed_from, '{}'::text[]), 'marketing')
      when 'marketing' = any(coalesce(email_preferences.unsubscribed_from, '{}'::text[])) then email_preferences.unsubscribed_from
      else array_append(coalesce(email_preferences.unsubscribed_from, '{}'::text[]), 'marketing')
    end,
    updated_at = now()
    where not coalesce(email_preferences.unsubscribed_all, false);
$$;

revoke all on function public.set_customer_marketing_preference(text, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.set_customer_marketing_preference(text, uuid, boolean, text) to service_role;
