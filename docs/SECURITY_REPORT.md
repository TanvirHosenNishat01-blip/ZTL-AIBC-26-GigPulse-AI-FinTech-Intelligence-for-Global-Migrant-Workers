# Security report

## Controls that exist in this prototype

- bcrypt password hashes.
- JWT access tokens (30 minutes) and refresh tokens (7 days) with a `typ` claim.
- Role checks on rule writes, cases, batch scoring, model promotion, and admin user edits.
- Worker queries that pass another user's id return 403.
- Coach dashboard reads require `coach_consent`.
- Account references are masked to the last four characters before they are stored.
- Rule text is not executed.
- CORS origins come from configuration.
- A per-IP in-memory rate limit returns 429. It resets when the process restarts.
- Demo deletion requires the phrase `DELETE MY DEMO DATA`, only deactivates a demo user, and refuses `ENV=production`.
- Audit verification fails if a stored payload changes. A test mutates a row and expects `ok: false`.

## STRIDE notes

| Threat | What this demo does | Gap |
| --- | --- | --- |
| Spoofing | Password check and signed tokens | No second factor, no token denylist across processes |
| Tampering | Hash chain detects row edits | The database user can rewrite the chain if they rewrite every later hash |
| Repudiation | Audit actor and action | Clock and actor are whatever the app writes |
| Information disclosure | Ownership checks and masking | One demo organization; analysts can read all synthetic events |
| Denial of service | In-memory rate limit | Not distributed |
| Elevation | Server-side roles | A stolen admin token is full admin until expiry |

The default `JWT_SECRET` in `.env.example` is for local demo use. Replace it before any shared deployment. Nationality, ethnicity, religion, immigration status, and language are rejected as rule or model features.

This is not an independent penetration test.

## V2 additions

Worker sessions receive 403 from `/api/v1/risk/overview`. The UI does not call that route unless the role is analyst or admin. Replay events are marked synthetic and use the same idempotency and scoring path as other events. Preferences reset only the demo preference fields. Hash chaining is still not immutable storage.
