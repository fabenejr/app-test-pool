# app-test-pool

Reuse a running HTTP application across [node-tap](https://tapjs.org/) test files. Each file still runs in its own test process and owns its assertions and snapshots. The pool gives each test case exclusive access to an application worker and waits for the profile to reset it before handing it to the next case.

## Quick start

Clone the repository and run the acceptance suite with Node.js 22.12 or later.

```sh
git clone https://github.com/fabenejr/app-test-pool.git
cd app-test-pool
npm ci
npm test
```

To see two TAP files share a single Fastify application, run this from the repository root.

```sh
node bin/run.js --profile examples/fastify/profile.js --workers 1 -- --jobs=2 --disable-coverage test/fixtures/customer.tap.js test/fixtures/merchant.tap.js
```

`--workers` limits the number of running applications. Arguments after `--` go to node-tap, where `--jobs` limits concurrent test files. This example uses one application worker for two concurrent files. Each file creates the first order in an empty store and checks its own snapshot.

## Write a test

```js
import t from 'tap'
import { withApp } from 'app-test-pool'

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

Export the result of `defineAppProfile` as the default export of the module passed to `--profile`. The pool loads one profile per run. The repository includes working profiles for [Fastify](examples/fastify/profile.js) and [Node.js HTTPS](examples/https/profile.js).

| Hook | Responsibility |
| --- | --- |
| `start({ workerId })` | Start the server on an available port on `127.0.0.1`. Wait until it can accept requests, then return an object containing its `url` and any resources the other hooks need. |
| `prepare(app, { workerId, caseName })` | Optionally set up fixtures before the test receives the application. |
| `reset(app, { workerId, caseName })` | Drain outstanding work and restore the initial state, including after a test callback throws. |
| `stop(app)` | Close the server and release its resources during normal shutdown. |

Each worker gets a fresh UUID. A profile can use it to isolate database schemas or queues across workers. Include caches and fakes in the reset, and arrange cleanup for external resources that can outlive a crashed worker.

The HTTPS example reads PEM files from `EXAMPLE_TLS_CERT` and `EXAMPLE_TLS_KEY`. Its acceptance test generates a temporary certificate and configures trust in the child processes with `NODE_EXTRA_CA_CERTS`.

## How the pool works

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

## Status and roadmap

The acceptance suite launches the node-tap CLI and checks worker PIDs, clean state between files, concurrent reservations, failed resets and client disconnections. Coverage for the external application process and dependency tracking for `tap --changed` are still open work.

- Benchmark per-case, per-file and pooled startup on a real CI suite. Measure total runtime, bootstrap count, queue wait, reset time and peak memory.
- Exercise a database-backed profile with background jobs, including recovery after a worker exits abruptly.
- Integrate application coverage and changed-file tracking. Evaluate multiple profiles per run and in-process access against concrete test suites.

## Benchmark

Run the same Fastify test cases with a fresh application per case, a fresh application per file, and a shared application pool. All three modes use the same test files, TAP concurrency, HTTP requests, assertions and application profile.

```sh
npm run --silent benchmark -- --files 6 --cases 4 --rounds 3 --jobs 2 --workers 2 --bootstrap-ms 150
```

The fixture adds a configurable delay to model application startup. Use `--bootstrap-ms 0` to measure the fixture without that delay. The benchmark rotates the order of the modes across rounds and emits JSON with each run and a summary. Each run checks the bootstrap and reset counts. Wall time includes launching the runner, running the tests and shutting down the applications.

For an existing suite, pass `--metrics` before the `--` separator. The CLI writes one line starting with `app-test-pool metrics: ` to stderr after shutdown. The JSON report includes total duration, workers started, completed bootstrap hooks, time waiting to acquire a slot, reset round-trip time and the highest peak RSS reported by any individual application process. The local baselines include the TAP test process in their RSS because they start the application in that process. Compare the figures as per-process measurements. The workflow saves a benchmark report for Linux and Windows.

## Contributing

See the [contributing guide](CONTRIBUTING.md) for the development setup and commit conventions.

## License

[MIT](LICENSE) © 2026 Paulo Fabene.
