<h1 align="center">RunWarm</h1>

<p align="center"><strong>A node-tap plugin that keeps your application running between integration tests.</strong></p>

<p align="center">
  <a href="package.json"><img alt="Project version" src="https://img.shields.io/github/package-json/v/fabenejr/runwarm?label=version"></a>
  <a href="https://github.com/fabenejr/runwarm/actions/workflows/acceptance.yml"><img alt="Acceptance tests status" src="https://github.com/fabenejr/runwarm/actions/workflows/acceptance.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/fabenejr/runwarm"></a>
</p>

<p align="center">
  <a href="https://nodejs.org/"><img alt="Supported Node.js version" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffabenejr%2Frunwarm%2Fmain%2Fpackage.json&amp;query=%24.engines.node&amp;label=Node.js&amp;logo=nodedotjs&amp;logoColor=white&amp;color=339933"></a>
  <a href="https://tapjs.org/"><img alt="node-tap version used in tests" src="https://img.shields.io/github/package-json/dependency-version/fabenejr/runwarm/dev/tap?label=node-tap"></a>
  <a href="examples/fastify/profile.js"><img alt="Fastify version used in the example" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffabenejr%2Frunwarm%2Fmain%2Fpackage-lock.json&amp;query=%24%5B%27packages%27%5D%5B%27node_modules%2Ffastify%27%5D%5B%27version%27%5D&amp;label=Fastify%20example&amp;logo=fastify&amp;logoColor=white&amp;color=222222"></a>
  <a href="examples/express/profile.js"><img alt="Express version used in the example" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffabenejr%2Frunwarm%2Fmain%2Fpackage-lock.json&amp;query=%24%5B%27packages%27%5D%5B%27node_modules%2Fexpress%27%5D%5B%27version%27%5D&amp;label=Express%20example&amp;logo=express&amp;logoColor=white&amp;color=222222"></a>
  <a href="examples/nestjs/profile.js"><img alt="NestJS version used in the example" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffabenejr%2Frunwarm%2Fmain%2Fpackage-lock.json&amp;query=%24%5B%27packages%27%5D%5B%27node_modules%2F%40nestjs%2Fcore%27%5D%5B%27version%27%5D&amp;label=NestJS%20example&amp;logo=nestjs&amp;logoColor=white&amp;color=E0234E"></a>
  <a href="examples/https/profile.js"><img alt="selfsigned version used for TLS test certificates" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffabenejr%2Frunwarm%2Fmain%2Fpackage-lock.json&amp;query=%24%5B%27packages%27%5D%5B%27node_modules%2Fselfsigned%27%5D%5B%27version%27%5D&amp;label=selfsigned&amp;color=64748b"></a>
</p>

<p align="center">
  <img alt="Two separate test files share a running application worker. The worker's application state resets between uses." src="docs/assets/warm-worker-pool.webp" width="800">
</p>

When integration tests start the same app in every file, they repeat the work of loading routes, opening connections and preparing dependencies. RunWarm is a node-tap plugin: the tap runner keeps a bounded set of applications running, hands one to each test case through `t.withApp()` and resets its state afterwards. It works with any Node.js HTTP or HTTPS application, with ready-made examples for NestJS, Fastify and Express.

| <a href="https://nodejs.org/"><img src="https://nodejs.org/static/logos/nodejsHex.svg" alt="Node.js" width="52"></a> | <a href="https://tapjs.org/"><img src="https://tapjs.org/static/small-logo.png" alt="node-tap" width="62"></a> | <a href="examples/nestjs/profile.js"><img src="https://cdn.simpleicons.org/nestjs" alt="NestJS" width="52"></a> | <a href="examples/fastify/profile.js"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/fastify/ffffff"><img src="https://cdn.simpleicons.org/fastify/000000" alt="Fastify" width="52"></picture></a> | <a href="examples/express/profile.js"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/express/ffffff"><img src="https://cdn.simpleicons.org/express/000000" alt="Express" width="52"></picture></a> |
| :---: | :---: | :---: | :---: | :---: |
| **Node.js** | **node-tap** | **NestJS** | **Fastify** | **Express** |

## Quick start

RunWarm needs Node.js 22.12.0 or later and node-tap 21.8.1 or later. It is not on npm yet, so build a tarball from a clone with `npm pack` and install it in your project.

```sh
npm install --save-dev ./runwarm-0.1.0-alpha.0.tgz
npx tap plugin add runwarm/plugin
npx tap --disable-coverage --app-profile=profile.js
```

On Windows, `tap plugin add` needs permission to create symlinks (developer mode or an elevated shell).

## Write a test

```js
import t from 'tap'

t.test('a new customer has no orders', t => t.withApp(async ({ url }) => {
  const response = await fetch(new URL('/orders', url))
  t.equal(response.status, 200)
  t.same(await response.json(), [])
}))
```

Await all requests and background operations owned by the test before the callback returns. The callback also receives a `workerId` for diagnostics. The case name passed to the profile hooks is the name of `t`. Outside a `t`, or to name the case yourself, import `withApp(caseName, callback)` from `runwarm`.

## Options

Pass them on the command line or set them in `.taprc`.

| Option | Default | Purpose |
| --- | --- | --- |
| `app-profile` | none | Module whose default export is the application profile. The plugin stays idle without it |
| `app-workers` | `1` | Maximum number of running applications |
| `app-metrics` | off | Write one `runwarm metrics: {...}` JSON line to stderr when the run ends |

```yaml
app-profile: test/profile.js
app-workers: 4
disable-coverage: true
```

`app-workers` limits running applications and tap's `--jobs` limits concurrent test files.

The metrics report includes total duration, workers started, completed bootstrap hooks, time waiting for a worker, reset round-trip time and the highest peak RSS of any application process.

## Define an application profile

Export the result of `defineAppProfile` as the default export of the module named by `app-profile`. The pool loads one profile per run. The repository includes working profiles for [Fastify](examples/fastify/profile.js), [Express](examples/express/profile.js), [NestJS](examples/nestjs/profile.js), and [Node.js HTTPS](examples/https/profile.js).

| Hook | Responsibility |
| --- | --- |
| `start({ workerId })` | Start the server on an available port on `127.0.0.1`. Wait until it can accept requests, then return an object containing its `url` and any resources the other hooks need. |
| `prepare(app, { workerId, caseName })` | Optionally set up fixtures before the test receives the application. |
| `reset(app, { workerId, caseName })` | Drain outstanding work and restore the initial state, including after a test callback throws. |
| `stop(app)` | Close the server and release its resources during normal shutdown. |

Each worker gets a fresh UUID. A profile can use it to isolate database schemas or queues across workers. Include caches and fakes in the reset, and arrange cleanup for external resources that can outlive a crashed worker.

The HTTPS example reads PEM files from `EXAMPLE_TLS_CERT` and `EXAMPLE_TLS_KEY`. Its acceptance test generates a temporary certificate and configures trust in the child processes with `NODE_EXTRA_CA_CERTS`.

### How the pool works

```mermaid
flowchart LR
  subgraph Runner[tap runner]
    Plugin[RunWarm plugin and pool coordinator]
  end
  Runner --> Test[Test file]
  Test -->|Reserve and release over a local socket| Plugin
  Plugin -->|Lifecycle commands over IPC| Worker[Application worker]
  Test -->|HTTP or HTTPS| Worker
  Worker --> Profile[Application profile and resources]
```

The runner listens on a Unix socket in a private temporary directory, or on a named pipe on Windows, with a random token for each run. Workers start on demand and callers queue in arrival order when all are busy. Test requests go directly to the application. If preparation or reset fails, or the client disconnects during a reservation, the coordinator discards the affected worker. Lifecycle commands time out after 30 seconds.

## Limitations

- Coverage and `--changed` do not follow the application process.
- Each run loads one profile.
- node-tap still runs every test file in its own process. RunWarm saves application startups, not test process startups.
- Interrupting the runner behaves as in plain node-tap, which can wait for the test timeout before exiting. If the runner is killed, workers exit without running `stop`.

## Benchmarks

The benchmark packs RunWarm, installs it in a temporary project, adds the plugin and runs the same HTTP cases with a new application per case, a new application per file and the pool.

```sh
npm run --silent benchmark -- --framework fastify --bootstrap-ms 0
```

`--framework` accepts `fastify`, `express` and `nestjs`. `--resources` adds CPU and memory sampling on Linux with procps, GNU `time` and GNU `timeout`. Published figures will be added after the plugin has been measured on GitHub Actions.

## Status and roadmap

RunWarm is an early alpha (`0.1.0-alpha.0`). The acceptance suite installs the package as a user would and covers reuse and reset, concurrent reservations, failing profiles, crashed workers, disconnected clients and interrupted runs.

- Publish the first pre-release to npm.
- Publish benchmark results for the plugin.
- Measure a real CI suite with a database-backed profile and background jobs.
- Collect application coverage and track changed files for `tap --changed`.
- Evaluate multiple profiles per run.

## Contributing

See the [contributing guide](CONTRIBUTING.md) for the development setup and commit conventions.

## License

[MIT](LICENSE) © 2026 Paulo Fabene.
