# E2E mocks

Fake versions of the external services the app uses, so e2e tests never call
real APIs.

There are two types of mock because the app talks to external services in two
separate ways:

| Where the call is made                                        | How it's mocked                                                                                               | File                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------- |
| By the app's server (OS Places, Planning Data, GOV.UK Notify) | A local mock server runs on port 4010. The app is configured to use it via env vars in `playwright.config.js` | `server.js`, `routes/` |
| By the map in the browser (OS map tiles, fonts, map search)   | Playwright handles the request directly in the browser                                                        | `browser-routes.js`    |

Fake responses live in `fixtures/<service>/<name>.json`.

Playwright starts the mock server for you. To run it on its own:

```bash
node e2e/mocks/server.js
```

## Writing tests

Import `test` and `expect` from `e2e/test-support/test.js`, not from
`@playwright/test`. This sets up the map mocks, and fails the test if the
browser tries to call an external website.

## Special inputs

Most requests get the normal fake response. These inputs return something
different:

| Service   | Input              | Response           |
| --------- | ------------------ | ------------------ |
| OS Places | Postcode `ZZ1 1ZZ` | No addresses found |
| OS Places | Postcode `ZZ9 9ZZ` | Server error (500) |

## Adding a service

1. Create `routes/<service>.js` with its routes (copy an existing one)
2. Add its responses to `fixtures/<service>/`
3. Register it in `server.js` with a prefix, e.g. `/my-service`
4. Point the app at it in `playwright.config.js`, e.g.
   `MY_SERVICE_URL: \`${MOCK_SERVER_URL}/my-service\``

Any request the mock server doesn't know about gets a `501` response and a
`No mock for ...` warning in the output.
