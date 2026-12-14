-- 0007: The link-name trigger calls a helper in the private schema, which only some roles may use.
-- Run it with the owner's rights so salons can be created by any allowed path.
alter function private.set_slug() security definer;
