# SmartHire account end-to-end tests

Run with `bun run test:e2e`. For local runs, Playwright starts the app on port 8080 unless it is already running. Install the browser once with `bunx playwright install chromium` if your machine does not already have it.

The tests use real accounts and the connected database; they do not mock authentication or database responses. Create and confirm dedicated candidate and recruiter accounts through the app before setting their test credentials. The profile checks verify that signup created each profile, save a new name and headline through the app, and reload the page to confirm those values are read back.

Set these variables in the test environment; never put passwords in source files or commit them:

- `SMARTHIRE_E2E_CANDIDATE_EMAIL` and `SMARTHIRE_E2E_CANDIDATE_PASSWORD`
- `SMARTHIRE_E2E_RECRUITER_EMAIL` and `SMARTHIRE_E2E_RECRUITER_PASSWORD`
- `SMARTHIRE_E2E_ADMIN_PASSWORD` for `shivakumar10j.20@gmail.com`
- Optional `SMARTHIRE_E2E_BASE_URL` when testing a running deployment instead of the local app

The administrator test uses the designated initial administrator account and verifies access to the registered-profile view. The candidate test also verifies that a non-administrator is denied that view. No test creates, promotes, or deletes users. Profile tests change `full_name` and `headline`, so only use dedicated candidate and recruiter test accounts.

If the credentials for a test are missing, Playwright reports that test as skipped. A skipped test is not a pass.