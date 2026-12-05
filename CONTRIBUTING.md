# Contributing

Use Node.js 22.12.0 or later and npm 11. From the repository root, run `npm ci` to install the locked dependencies and `npm test` to run the acceptance suite. If your Node.js installation ships with npm 10, run `npx --yes --package npm@11.19.1 -- npm ci`.

For changes to the worker lifecycle, include an acceptance test that exercises the plugin through `t.withApp` or `withApp`. The tests pack RunWarm, install it in a temporary project and run real node-tap files, so they need network access. On Windows they also need permission to create symlinks and are skipped without it. Include the relevant OS, Node.js version and reproduction steps when reporting a bug.

Write documentation, commit subjects and pull request descriptions in English. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) and keep each commit focused on one change.

| Example subject | Kind of change |
| --- | --- |
| `feat(pool): support multiple application profiles` | New behavior |
| `fix(pool): release the worker when a client disconnects` | Bug fix |
| `chore(deps): update the node-tap dependency` | Dependency maintenance |
| `test(pool): cover concurrent reservations` | Test coverage |
| `docs: explain how to reset application state` | Documentation |

In the pull request, describe the change, the reason for it and how you tested it.

Open a pull request against `main` and wait for the **RunWarm acceptance** check to pass. The acceptance tests run on Linux and Windows. Merge commits, squash and rebase are all available. Squash is a good default for a single change, and the squash title should follow the commit convention above.

Follow the [code of conduct](CODE_OF_CONDUCT.md) in project spaces. Send reports of security vulnerabilities using the private channel in the [security policy](SECURITY.md).
