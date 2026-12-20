# Tenfold · internal TestFlight only

The existing Tenfold iOS workflow still builds and tests without signing on push.
Only the repository owner can start the internal job, from main, via Run workflow.
It waits for both existing jobs. Use a new dispatch, not a rerun. Leave the default
`checks` selected unless deliberately performing the following steps:

- `sign`: archive for distribution, export using a temporary manual copy of
  Internal.plist and verify the signed IPA. No App Store Connect API key needed.
- `validate`: repeat signing, check the app record with a scoped read-only token,
  and validate with Apple. This contacts Apple but does not upload a build for testing.
- `upload`: repeat validation and upload the same IPA only on success. Choose an
  unused positive 1–4 digit build number. Before retrying, check App Store Connect
  for that number; processing, test access and installation are separate steps.

Use only approved Actions secret inputs. Never paste credentials into dispatch
fields, workflow source, git, public logs, issues, or build artifacts.
Signing inputs: TENFOLD_PROFILE_B64 and TENFOLD_P12_B64 (single-line base64),
TENFOLD_P12_PASSWORD (export password). For Apple lookup/validation and upload:
TENFOLD_P8 (original PEM text), TENFOLD_KEY_ID, TENFOLD_ISSUER_ID, TENFOLD_APP_ID
(numeric App Store Connect ID). No Mac login password is used.
The hosted Mac uses an isolated temporary keychain, and discards the IPA.
No invitation, group-management or public review step is included.

Offline policy tests from tenfold/ios:
`python3 Release/test_internal.py` and `node --test Release/deliver.test.mjs`.
These exercise synthetic identities only; a real signing run is still required.
