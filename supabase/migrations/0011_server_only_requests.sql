-- 0011 (security review fix): request_booking returns the secret confirm code so the server can email it.
-- If visitors could call it directly, they could read the code and confirm without owning the email.
-- Only the server (service_role, secret key kept on the server) may call it, and withdraw.
-- Confirm and request_details stay public: they need the secret code, which only arrives by email.

revoke all on function public.request_booking(text, uuid, timestamptz, text, text, text) from public, anon, authenticated;
grant execute on function public.request_booking(text, uuid, timestamptz, text, text, text) to service_role;

revoke all on function public.withdraw_booking_request(text) from public, anon, authenticated;
grant execute on function public.withdraw_booking_request(text) to service_role;
