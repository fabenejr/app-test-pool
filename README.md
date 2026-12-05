<h1 align="center">RunWarm</h1>

<p align="center"><strong>Keep your application running between integration tests.</strong></p>

<p align="center">
  <a href="package.json"><img alt="Project version" src="https://img.shields.io/github/package-json/v/fabenejr/runwarm?label=version"></a>
  <a href="https://github.com/fabenejr/runwarm/actions/workflows/benchmark.yml"><img alt="Benchmark CI status" src="https://github.com/fabenejr/runwarm/actions/workflows/benchmark.yml/badge.svg"></a>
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

When integration tests start the same app in every file, they repeat the work of loading routes, opening connections and preparing dependencies. RunWarm keeps a bounded set of applications running and resets their state between test cases. It works with any Node.js HTTP or HTTPS application, with ready-made examples for NestJS, Fastify and Express.

| <a href="https://nodejs.org/"><img src="https://nodejs.org/static/logos/nodejsHex.svg" alt="Node.js" width="52"></a> | <a href="https://tapjs.org/"><img src="https://tapjs.org/static/small-logo.png" alt="node-tap" width="62"></a> | <a href="examples/nestjs/profile.js"><img src="https://cdn.simpleicons.org/nestjs" alt="NestJS" width="52"></a> | <a href="examples/fastify/profile.js"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/fastify/ffffff"><img src="https://cdn.simpleicons.org/fastify/000000" alt="Fastify" width="52"></picture></a> | <a href="examples/express/profile.js"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/express/ffffff"><img src="https://cdn.simpleicons.org/express/000000" alt="Express" width="52"></picture></a> |
| :---: | :---: | :---: | :---: | :---: |
| **Node.js** | **node-tap** | **NestJS** | **Fastify** | **Express** |

## Two levels of reuse

| Mode | What stays warm | Trade-offs |
| --- | --- | --- |
| [**Application pool**](#quick-start) (default) | The application | Coverage and `--changed` do not yet follow the application process. node-tap still runs each file in its own process with its own snapshots |
| [**Suite workers**](#experimental-suite-workers) (`--suite-workers`, experimental) | The application and the test process | Also gives up per-file process isolation, TAP CLI discovery, existing snapshot keys, coverage and `--changed` |

### 1,000 test files

![Bar chart for 1,000 test files. Against a new application per case, the application pool cuts wall time from 685 to 495 seconds and CPU time from 2,280 to 1,618 seconds with similar peak memory. Against the application pool, suite workers cut wall time from 410 to 5.3 seconds, CPU time from 1,352 to 18 seconds and peak memory from 2,045 to 975 MiB.](docs/assets/benchmark-1000-files.png)

| Comparison | Wall time | CPU time | Peak memory (PSS) |
| --- | --- | --- | --- |
| New app per case → application pool | 685 → 495 s (**−28%**) | 2,280 → 1,618 s (**−29%**) | 1,973 → 1,979 MiB (about the same) |
| Application pool → suite workers | 410 → 5.3 s (**−99%**) | 1,352 → 18 s (**−99%**) | 2,045 → 975 MiB (**−52%**) |

The pool saves application startups: 8 instead of 1,000. node-tap still launches 1,000 test processes, and that is where most of the remaining cost is. Suite workers run the same files in 8 processes.

Read these figures with their limits. Each row is one round from its own GitHub Actions run, so the pool's timings differ between rows and the two percentages should not be multiplied. The cases are very small and use an in-memory store, which makes process and module startup dominate. Suites that spend their time in a database, queue or external service will save much less. [Method and full results](#benchmarks)

## Quick start

Clone the repository and run the acceptance suite with Node.js 22.12.0 or later and npm 11. If your Node.js installation ships with npm 10, use `npx --yes --package npm@11.19.1 -- npm ci` to install the locked dependencies.

```sh
git clone https://github.com/fabenejr/runwarm.git
cd runwarm
npm ci
npm test
```

To see two TAP files share a single Fastify application, run this from the repository root.

```sh
node bin/run.js --profile examples/fastify/profile.js --workers 1 -- --jobs=2 --disable-coverage test/fixtures/customer.tap.js test/fixtures/merchant.tap.js
```

`--workers` limits the number of running applications. Arguments after `--` go to node-tap, where `--jobs` limits concurrent test files. This example uses one application worker for two concurrent files. Each file creates the first order in an empty store and checks its own snapshot.

The same command works with `examples/nestjs/profile.js` and `examples/express/profile.js`. RunWarm is not published to npm yet, so run it from a clone for now.

## Write a test

```js
import t from 'tap'
import { withApp } from 'runwarm'

t.test('a new customer has no orders', async t => {
  await withApp(t.name, async ({ url }) => {
    const response = await fetch(new URL('/orders', url))
    t.equal(response.status, 200)
    t.same(await response.json(), [])
  })
})
```

Await all requests and background operations owned by the test before its callback returns. The callback also receives a `workerId` for diagnostics.

## Define an application profile

Export the result of `defineAppProfile` as the default export of the module passed to `--profile`. The pool loads one profile per run. The repository includes working profiles for [Fastify](examples/fastify/profile.js), [Express](examples/express/profile.js), [NestJS](examples/nestjs/profile.js), and [Node.js HTTPS](examples/https/profile.js).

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
  CLI --> TAP[node-tap]
  CLI --> Pool[Pool coordinator]
  TAP --> Test[Test file]
  Test -->|Reserve and release over loopback TCP| Pool
  Pool -->|Lifecycle commands over IPC| Worker[Application worker]
  Test -->|HTTP or HTTPS| Worker
  Worker --> Profile[Application profile and resources]
```

The coordinator starts workers on demand and queues callers in arrival order when all workers are busy. Each reservation uses a dedicated, authenticated control connection. Test requests go directly to the application. If preparation or reset fails, or the client disconnects during a reservation, the coordinator discards the affected worker. Lifecycle commands time out after 30 seconds.

## Experimental suite workers

Pass `--suite-workers` to reuse both the application and the Node.js process that runs each suite. A shared queue assigns the next file whenever a worker finishes. Each worker runs files sequentially and starts its application on the first reservation. The same application profile and reset hooks apply. A failed bootstrap, preparation or reset, a crash or a suite timeout fails the affected suite and retires its worker before queued files are assigned to a replacement.

Each file exports a registration function that receives a TAP subtest and a scoped application helper. Save this example as `test/orders.suite.mjs`.

```js
export default async function register(t, { withApp }) {
  await t.test('lists orders', async test => {
    await withApp(test.name, async ({ url }) => {
      const response = await fetch(new URL('/orders', url))
      test.equal(response.status, 200)
      test.same(await response.json(), [])
    })
  })
}
```

```sh
node bin/run.js --suite-workers --profile examples/fastify/profile.js --workers 4 -- test/orders.suite.mjs
```

Pass explicit JavaScript suite paths after `--`. The mode emits TAP grouped by worker. Snapshots use `tap-snapshots/workers/` with a file-specific key. Set `TAP_SNAPSHOT=1` to write them. Globals and imported module state persist for the whole worker lifetime, so scope test doubles and reset shared state explicitly. Use the regular runner for suites that rely on TAP CLI discovery, per-file process isolation, existing per-file snapshot keys, coverage or `--changed`. Use `--suite-timeout-ms` to adjust the limit for each suite.

## Benchmarks

### Application pool with 10, 100 and 1,000 files

The stress suite puts one NestJS case in each TAP file. The cold baseline starts a fresh application for every case. RunWarm reuses a pool of up to eight application workers. In both modes, node-tap still launches one test process per file and runs up to eight files concurrently. Each workload measures both modes on the same GitHub Actions runner without a simulated startup delay.

![Wall time, CPU time and sampled peak memory for 10, 100 and 1,000 TAP files. RunWarm uses less wall and CPU time at all three sizes, and the absolute saving grows with the suite. Peak memory stays close across the two modes.](docs/assets/benchmark-stress.png)

Each cell shows **new app per case / RunWarm pool**.

| Test files | Rounds | App starts | Wall time | CPU time | Peak memory (PSS) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 3 | 10 / 7 | 7.32 / 6.83 s | 22.35 / 20.16 s | 1,889 / 1,819 MiB |
| 100 | 3 | 100 / 8 | 49.54 / 37.36 s | 172.03 / 127.13 s | 1,888 / 1,933 MiB |
| 1,000 | 1 | 1,000 / 8 | 684.99 / 495.23 s | 2280.02 / 1617.76 s | 1,973 / 1,979 MiB |

At 1,000 files, RunWarm used 27.7% less wall time and 29.0% less CPU time. The sampled memory peak was 0.3% higher. The wall-time saving grew from 0.50 seconds at 10 files to 189.76 seconds at 1,000 files, and both modes stayed near 2 GiB of peak memory with concurrency capped at eight TAP jobs. Absolute timings vary between hosted runners, so compare the two modes within a row. [Stress benchmark reports](https://github.com/fabenejr/runwarm/actions/runs/47523643292)

Run one workload locally on Linux.

```sh
npm run --silent benchmark -- --framework nestjs --files 1000 --cases 1 --rounds 1 \
  --jobs 8 --workers 8 --bootstrap-ms 0 --mode per-case --mode pooled --resources --timeout-seconds 900
```

Use **Application pool benchmark → Run workflow → stress** to run all three workloads on GitHub Actions. The 10- and 100-file results report the median of three rounds. The 1,000-file result records one round. Each job saves its JSON report as an artifact.

### Suite workers with 100 and 1,000 files

Use **Application pool benchmark → Run workflow → suite-workers** to compare eight application workers with eight workers that also execute the tests. Both modes use real HTTP requests, one NestJS case per file, the same fixture and reset hook, and up to eight concurrent cases. The test-process count covers the processes that execute cases. CPU time and peak memory cover the full process tree, including the coordinator.

![Wall time, CPU time and sampled peak memory for 100 and 1,000 files, comparing the application pool with suite workers. Suite workers are lower on all three measures at both sizes. The exact values follow in the table.](docs/assets/benchmark-suite-workers.png)

Each cell shows **application pool / suite workers**. The 100-file result is the median of three rounds. The 1,000-file result is one round.

| Files | Test processes | App starts | Wall time | CPU time | Peak memory (PSS) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 100 / 8 | 6 / 8 | 43.85 / 2.44 s | 149.59 / 8.32 s | 1,922 / 631 MiB |
| 1,000 | 1,000 / 8 | 8 / 8 | 410.32 / 5.34 s | 1351.65 / 17.81 s | 2,045 / 975 MiB |

The 1,000-file run completed all cases and reset the application after each one. The fixture uses an in-memory order store and performs three HTTP requests per case. Its timings show process and module startup costs for small cases. Suites that spend more time in a database, queue or external service will have a different balance. [Suite-worker benchmark reports](https://github.com/fabenejr/runwarm/actions/runs/47523640489)

```sh
npm run --silent benchmark -- --framework nestjs --files 100 --cases 1 --rounds 3 \
  --jobs 8 --workers 8 --bootstrap-ms 0 --mode pooled --mode suite-workers --resources --timeout-seconds 900
```

### Frameworks

The benchmark runs the same HTTP cases on Fastify, Express and NestJS. Each framework runs with a fresh application per case, a fresh application per file, and a shared RunWarm pool.

![Grouped bar chart of median elapsed time for per-case, per-file and pooled startup across Fastify, Express and NestJS. The exact values follow in the table.](docs/assets/framework-benchmarks.png)

| Framework | Per case | Per file | RunWarm pool | Less time vs. per file |
| --- | ---: | ---: | ---: | ---: |
| Fastify 5.12.8 | 3.27 s | 3.20 s | **2.99 s** | 6.4% |
| Express 5.3.0 | 2.90 s | 2.90 s | **2.85 s** | 1.4% |
| NestJS 11.2.12 | 4.15 s | 4.01 s | **3.44 s** | 14.2% |

These are medians of three rounds per mode on GitHub Actions Ubuntu, with Node.js 24.22.3, 24 cases across six files, two TAP jobs and up to two pooled workers. Each framework ran in a separate CI job. The fixtures use an in-memory store with no injected startup delay. Compare the modes within each framework. The observed Express difference was about 41 ms. All three frameworks recorded 24, six and two starts in the respective modes. [Linux and Windows benchmark reports](https://github.com/fabenejr/runwarm/actions/runs/47518962853)

```sh
npm run --silent benchmark -- --framework fastify --bootstrap-ms 0
npm run --silent benchmark -- --framework express --bootstrap-ms 0
npm run --silent benchmark -- --framework nestjs --bootstrap-ms 0
```

Use `--bootstrap-ms 150` to add a fixed startup delay. The benchmark rotates the order of the modes across rounds and emits JSON with each run and a summary. Each run checks the bootstrap and reset counts. Wall time includes launching the runner, running the tests and shutting down the applications.

### Scaling and resource use

The Linux scaling run compares six and 30 files at four cases per file, yielding 24 and 120 cases. It keeps TAP concurrency, the worker limit and startup settings fixed. Changing the file count matters because the per-file baseline already amortizes startup across cases in a single file.

![Percentage change from the per-file baseline for wall time, CPU time and peak memory at 24 and 120 cases. The pool saves more time and CPU at 120 cases and uses more peak memory in both workloads.](docs/assets/benchmark-scaling-resources.png)

Each cell shows **per-file bootstrap / RunWarm pool**. The measurements are medians of three rounds.

| Framework | Cases | Wall time | CPU time | Peak memory |
| --- | ---: | ---: | ---: | ---: |
| Fastify | 24 | 3.59 / 3.46 s | 8.18 / 7.71 s | 559 / 621 MiB |
| Fastify | 120 | 15.62 / 13.83 s | 37.68 / 32.98 s | 600 / 639 MiB |
| Express | 24 | 4.42 / 4.36 s | 9.88 / 9.57 s | 538 / 602 MiB |
| Express | 120 | 19.18 / 18.12 s | 45.77 / 42.72 s | 577 / 630 MiB |
| NestJS | 24 | 4.95 / 4.28 s | 11.45 / 9.72 s | 639 / 645 MiB |
| NestJS | 120 | 21.88 / 17.09 s | 53.62 / 41.25 s | 652 / 672 MiB |

At 120 cases, the pool reduced median wall time by 5.5% to 21.9% and CPU time by 6.7% to 23.1%, while the sampled memory peak rose by 3.1% to 9.2%. The per-file mode started 30 applications and the pool started two. These fixtures use in-memory state. Connection pools, background jobs and project-specific cleanup can change the trade-off. [Scaling benchmark reports](https://github.com/fabenejr/runwarm/actions/runs/47519610512)

- **CPU time** is the user plus system CPU time reported by GNU `time` for the command and its reaped descendants. Parallel work can accumulate more CPU seconds than wall-clock seconds.
- **Peak memory** is the largest sampled sum of proportional set size (PSS) across the process tree, including the TAP runner, test processes, coordinator and application workers. PSS gives each process a proportional share of shared pages. The 100 ms sampling interval may miss short spikes. [Linux procfs documentation](https://docs.kernel.org/filesystems/proc.html)

To reproduce the scaling run on Linux with procps, GNU `time` and GNU `timeout` installed, select a framework and run both workloads.

```sh
npm run --silent benchmark -- --framework nestjs --files 6 --bootstrap-ms 0 --resources
npm run --silent benchmark -- --framework nestjs --files 30 --bootstrap-ms 0 --resources
```

### Run metrics

For an existing suite, pass `--metrics` before the `--` separator. The CLI writes one line starting with `app-test-pool metrics: ` to stderr after shutdown. The JSON report includes total duration, workers started, completed bootstrap hooks, time waiting to acquire a slot, reset round-trip time and the highest peak RSS reported by any individual application process. The local baselines include the TAP test process in their RSS because they start the application in that process. Compare the figures as per-process measurements. The workflow saves a benchmark report for Linux and Windows.

## Status and roadmap

RunWarm is an early alpha (`0.1.0-alpha.0`). The acceptance suite launches the CLI and checks worker PIDs, clean state between files, concurrent reservations, failed resets, client disconnections and replacement of crashed suite workers.

- Publish a first pre-release to npm.
- Measure a real CI suite with a database-backed profile and background jobs, including recovery after a worker exits abruptly.
- Collect application coverage and track changed files for `tap --changed`.
- Evaluate multiple profiles per run.

## Contributing

See the [contributing guide](CONTRIBUTING.md) for the development setup and commit conventions.

## License

[MIT](LICENSE) © 2026 Paulo Fabene.
