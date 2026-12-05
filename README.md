# Meny & Inköp

Shared household app for Irina and Patrik, deployed with GitHub Pages and backed by Supabase.

## Access

Each device enters the same randomly generated household code once. The browser remembers it until logout. The code is sent over HTTPS in `x-family-code`; database RLS checks its SHA-256 digest through a narrowly scoped function in the non-exposed `private` schema. The public Supabase key alone does not grant household access. Choosing Irina or Patrik labels the device; it is not authentication.

The household code is not committed to this repository. Do not replace it with a short PIN. `?view=1` does not bypass authentication or grant guest access. Read-only guest sharing is not implemented.

`database/family-access.sql` documents the applied access migration. It is an initial migration, not a repeatedly executable setup script. Its deployment placeholder must be replaced with a digest of a securely generated code. The private configuration table intentionally has no client RLS policy or client table grants.

All database calls check returned errors. Single-row updates/deletes check that a row was returned. Forms are cleared only after successful writes. The app reloads shared data when reopened or brought to the foreground; it does not claim background or continuous realtime synchronization.

## Verify

`tests/connection.cjs` runs integration checks against the configured live Supabase project using two independent DOM/storage sessions. It checks access denial, remembered login, shared shopping writes, purchase/undo, pantry, separate review fields, receipts, safe text rendering, logout and failed writes. Test rows are deleted and the original review fields restored in `finally`.

Run with Node 24, `jsdom@26.1.0`, and the SDK version referenced in `index.html`:

```sh
NODE_USE_ENV_PROXY=1 MATPLAN_SDK_FILE=/path/to/supabase.js MATPLAN_CODE_FILE=/private/path/to/code node tests/connection.cjs
```

The current shopping-to-pantry transfer remains a separate manual action. Automatic, atomic transfer and the other product requirements are separate work; a successful connection test does not mark them implemented.
