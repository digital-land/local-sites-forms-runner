# local-sites-forms-runner

Checkout the repo and run:

- `npm install`
- `npm run dev`

App home page should be running on `http://localhost:3000/` which will re-direct you to the first question of the call for sites journey.

Note: Postcode lookup and geospatial maps will only work after setting `ORDNANCE_SURVEY_API_KEY` and `ORDNANCE_SURVEY_API_SECRET`

# Multi tenant

Add in /etc/hosts:

- `127.0.0.1 borchester.example.gov.uk`
- `127.0.0.1 tpximpact.example.gov.uk`

Then, with the server running (npm run dev), visit:

- http://localhost:3000 — green header (#044918), yellow Borchester logo

- http://borchester.example.gov.uk:3000 — same as above, explicit host match

- http://tpximpact.example.gov.uk:3000 — blue header (#0252bb), white background, TPXimpact logo

## Admin screens database

The admin screens (`ADMIN_ENABLED=true`) store their data in PostgreSQL. Start
the local database with `docker compose up -d postgres`

Tables are created by the SQL files in `src/admin/db/migrations`, which run
automatically when the admin server starts.

In AWS, the database is an RDS instance from `local-plans-infrastructure`
(`modules/postgres`); its connection details reach the app through the
Secrets Manager secret.

# Admin database migrations

Plain `.sql` files are applied in filename order when the admin server starts.
Each runs once, in its own transaction, and is recorded
in the `schema_migrations` table.

- Name files with a zero-padded number first: `0001-master-ref-data.sql`,
  `0002-add-form-roles.sql`.
- Never edit a file once it has been applied in any environment. Add a new
  file instead.

## Running E2E tests

To run E2E tests, ensure the database is up and running, you can do this with docker `docker compose up -d mongodb`, then once you trigger the tests, Playwright will use that container.

Running full E2E test suite
`npm run test:e2e`

Running E2E smoke tests only
`npm run test:e2e:smoke`

For more information on how the E2E tests are set up and run, see [e2e/README.md](e2e/README.md).
