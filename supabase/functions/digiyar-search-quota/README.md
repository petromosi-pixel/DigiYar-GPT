# DigiYar V9 search quota Edge Function

This function is the authenticated boundary for consuming one Hooshyar search from the user's membership quota.

- Keep `verify_jwt=true`.
- It validates the access token against Supabase Auth's `/auth/v1/user`.
- It invokes `public.consume_membership_search_quota` using the service-role key only inside the Edge Function runtime.
- No service-role key is sent to Vercel or the browser.
- Base: 10 searches per UTC day and 100 per UTC calendar month, without expiry.
- Professional and Commercial: unlimited searches while an active subscription exists.
- Requests fail closed if quota infrastructure is unavailable.

The database table has RLS enabled and no anon/authenticated grants. The RPC is SECURITY INVOKER and EXECUTE is granted only to service_role.
