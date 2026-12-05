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

## Releases

RunWarm follows [semantic versioning](https://semver.org/). Until 1.0.0, a minor version (0.3.0) can change options or profile hook behavior and a patch version (0.2.1) only fixes bugs. Pre-releases use an identifier such as `0.3.0-beta.1`.

1. Open a pull request titled `chore(release): prepare <version>` that sets the version in `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version` and turns the changelog's pending entries into a section for that version. Mark changes that need action from users with **Changed:**.
2. After it merges, create a GitHub release from `main` with the tag `v<version>` and the changelog section as notes. Tick "Set as a pre-release" only for versions with a pre-release identifier.
3. The `Publish to npm` workflow checks that the tag and the pre-release flag match `package.json`, runs the acceptance suite and stages the package with provenance. A stable version takes the `latest` dist-tag. A pre-release takes the tag named by its identifier, such as `beta`, once a stable version exists.
4. A maintainer approves the staged version on npm with 2FA, and only then does it become public.

Follow the [code of conduct](CODE_OF_CONDUCT.md) in project spaces. Send reports of security vulnerabilities using the private channel in the [security policy](SECURITY.md).
