/*
# Tighten: revoke anon role privileges on Phase 1 tables

1. Plain-English summary
- This app requires sign-in for everything, so the anonymous (not signed in)
  role should hold no table privileges at all. RLS already blocks every row
  from anon, but revoking the grants removes even the ability to attempt
  writes. This is defence in depth only — no behaviour change for signed-in
  users.

2. Security changes
- REVOKE ALL on `projects` and `room_images` from `anon`.
- `authenticated` grants and owner-scoped policies are unchanged.
*/

REVOKE ALL ON projects FROM anon;
REVOKE ALL ON room_images FROM anon;