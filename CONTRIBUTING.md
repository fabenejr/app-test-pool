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

Pull requests that change behavior add a line under `## Unreleased` at the top of the [changelog](CHANGELOG.md). Mark changes that need action from users with **Changed:**.

1. In GitHub Actions, run **Prepare release** from `main` and pick the increment (`patch`, `minor`, `major` or a `pre*` increment with `alpha`, `beta` or `rc`) or an exact version. It bumps `package.json` and `package-lock.json`, renames `## Unreleased` to the new version and opens the pull request `chore(release): prepare <version>`.
2. Review the pull request and merge it once the **RunWarm acceptance** check passes.
3. The merge starts **Publish to npm**. It creates the tag `v<version>` and the GitHub release with the changelog section as notes, runs the acceptance suite and stages the package with provenance. A stable version takes the `latest` dist-tag. A pre-release takes the tag named by its identifier, such as `beta`, once a stable version exists.
4. A maintainer approves the staged version on npm with 2FA, and only then does it become public.

A release pull request opened by hand works the same way if its title is `chore(release): prepare <version>` and it contains the version bump and the changelog section. Creating a GitHub release by hand also stages the package, as a fallback.

Follow the [code of conduct](CODE_OF_CONDUCT.md) in project spaces. Send reports of security vulnerabilities using the private channel in the [security policy](SECURITY.md).
