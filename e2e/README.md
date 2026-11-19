# E2E tests

To run the e2e tests make sure you start the database container:

```bash
docker compose up -d mongodb
```

The app saves submissions to the `local-sites-e2e` database (collection
`sites`), so tests never touch your dev data.

- **Locally**: the tests do not start the database, so run the command above
  first. If Mongo is not running, the app waits about 30 seconds on Submit and
  the submit test fails.
- **On GitHub Actions**: a MongoDB container is started for the job and thrown
  away after it.

## Running the tests

**Note:** You do not need `npm run dev`. Playwright starts its own copy of the app.

Run all tests, or only the ones tagged @smoke

```bash
npm run test:e2e
npm run test:e2e:smoke
```

Watch the browser while the tests run

```bash
npx playwright test --headed
```

Open interactive mode, to pick tests and step through them

```bash
npx playwright test --ui
```

Run one file, or one test by (part of) its name

```bash
npx playwright test e2e/boundary-selection.spec.js
npx playwright test -g "using a postcode"
```

Options also work with the npm scripts, after --

```bash
npm run test:e2e:smoke -- --headed
```

Open the report from the last run

```bash
npx playwright show-report
```

## Running on a deployed environment (Dev)

Two environment variables, set on **your machine or the CI runner**, switch the tests from local to the selected deployed environment:

| Variable           | Purpose                                                              |
| ------------------ | -------------------------------------------------------------------- |
| `E2E_BASE_URL`     | URL of the environment to test. If it's empty, the tests run locally |
| `E2E_ENV_PASSWORD` | Password for the environment's login page. Never commit it           |

Set both to run on an environment, for example Dev:

```bash
E2E_BASE_URL=https://<env-url> E2E_ENV_PASSWORD='<password>' npx playwright test
```

What is different from a local run:

- Playwright does **not** start the mock server or the app. It tests the
  deployed site, which calls the real OS, Planning Data and Notify APIs.
- [dev-auth.setup.js](dev-auth.setup.js) logs in on `/dev-auth/login` once
  and saves the session to `playwright/.auth/dev.json` (git ignored). All
  tests reuse it.
- The map is real, so map requests are not faked.
- Tests that need the mock data, the mock server or the test database are
  skipped with `test.skip(isRemote, LOCAL_ONLY)`.

## Useful to know

| File name                   | Purpose                                                                           |
| --------------------------- | --------------------------------------------------------------------------------- |
| `test-support/test.js`      | Use its `test` and `expect` and fakes the map's requests locally                  |
| `test-support/target.js`    | Local or deployed run: `isRemote`, `BASE_URL` and the `LOCAL_ONLY` skip reason    |
| `dev-auth.setup.js`         | Logs in to the Dev environment                                                    |
| `test-support/cfs-steps.js` | One function per form page, plus combined steps such as `stepsToSiteBoundaryPage` |
| `test-support/emails.js`    | `uniqueEmail()` and `getSentEmails()`, to check the emails the app sent           |
| `test-support/database.js`  | Test database settings and `findSubmission()`, to check what the app saved        |

## What Playwright starts for you

When you run the tests locally, [playwright.config.js](../playwright.config.js)
starts two servers, and stops them at the end (locally only, NOT on Dev environment):

1. **The mock server** (port 4010): fake OS Places, Planning Data and GOV.UK
   Notify APIs.
2. **The app** (port 3100): the real app, built from your code with
   `npm run build:server && node .`. It is not a mock. It is set up to call
   the mock server instead of the real APIs, save to the test database, and
   use a test council with fake Notify keys.

**Note:** Port 3100 is used so the tests can run while `npm run dev` is running on 3000.

Things to know when running locally:

- If something is already running on port 3100 or 4010, Playwright uses it
  instead of starting a new one.
- Only the server code is rebuilt. The front-end files come from the last
  `npm run build` (which also runs on `npm install`), so run it again after
  changing client JavaScript or styles.

## GitHub Actions

The `e2e-smoke` job in [test.yml](../.github/workflows/test.yml) only runs tests tagged `@smoke`.

The job is triggered on all pull requests (that point at main) and the tests run alongside the unit tests.

The `e2e-remote` job in [e2e-remote.yml](../.github/workflows/e2e-remote.yml)
runs the tests on Dev after every deploy to Dev ([publish.yml](../.github/workflows/publish.yml)).
It reads `E2E_BASE_URL` (variable) and `E2E_ENV_PASSWORD` (secret) from the
GitHub environment (Settings → Environments → development). You can also run
it by hand from the Actions tab, and pick the environment.

On CI, failed tests are retried up to 2 times, and a running server is never
reused. If the job fails, the HTML report is uploaded as the
`playwright-report-smoke` artifact.
