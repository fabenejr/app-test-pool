# Contributing

Use Node.js 22.12 or later. From the repository root, run `npm ci` to install the locked dependencies and `npm test` to run the acceptance suite.

For changes to the worker lifecycle, include an acceptance test that exercises the public CLI or `withApp`. The fixtures under `test/fixtures/` run as real node-tap files. Include the relevant OS, Node.js version and reproduction steps when reporting a bug.

Write documentation, commit subjects and pull request descriptions in English. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) and keep each commit focused on one change.

| Example subject | Kind of change |
| --- | --- |
| `feat(pool): support multiple application profiles` | New behavior |
| `fix(pool): release the worker when a client disconnects` | Bug fix |
| `chore(deps): update the node-tap dependency` | Dependency maintenance |
| `test(pool): cover concurrent reservations` | Test coverage |
| `docs: explain how to reset application state` | Documentation |

In the pull request, describe the change, the reason for it and how you tested it.
