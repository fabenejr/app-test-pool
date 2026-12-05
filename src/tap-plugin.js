// node-tap plugin. The tap runner hosts the application pool and
// test files reach it through t.withApp().
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { withApp } from './client.js'
import { startCoordinator } from './coordinator.js'
import { createRunMetrics } from './metrics.js'

export const config = {
  'app-profile': {
    type: 'string',
    description: 'Module whose default export is a RunWarm application profile',
  },
  'app-workers': {
    type: 'number',
    default: 1,
    description: 'Maximum number of warm application workers',
  },
  'app-metrics': {
    type: 'boolean',
    description: 'Print pool metrics to stderr when the run ends',
  },
  'app-timeout': {
    type: 'number',
    default: 30,
    description: 'Seconds each profile hook may take before its worker is discarded',
  },
}

function host(t) {
  const profile = process.env.TAP_APP_PROFILE
  if (!profile) return
  const size = Number(process.env.TAP_APP_WORKERS || 1)
  if (!Number.isSafeInteger(size) || size < 1) throw new Error('app-workers must be a positive integer')
  const timeoutMs = Number(process.env.TAP_APP_TIMEOUT || 30) * 1000
  // setTimeout() treats delays above 2^31 - 1 ms as 1 ms.
  if (!(timeoutMs > 0 && timeoutMs <= 2_147_483_647)) {
    throw new Error('app-timeout must be a positive number of seconds up to 2147483')
  }
  const file = resolve(profile)
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('app-profile not found: ' + file)
  }
  const metrics = process.env.TAP_APP_METRICS === '1' ? createRunMetrics() : undefined

  // Plugins load synchronously and the runner copies process.env right after,
  // so the address and token are chosen here instead of read back from listen().
  const dir = process.platform === 'win32' ? undefined : mkdtempSync(join(tmpdir(), 'runwarm-'))
  const path = dir ? join(dir, 'pool.sock') : '\\\\.\\pipe\\runwarm-' + randomBytes(16).toString('hex')
  const token = randomBytes(32).toString('hex')
  process.env.RUNWARM_SOCKET = path
  process.env.RUNWARM_TOKEN = token

  const pool = startCoordinator(pathToFileURL(file).href, size, metrics, { path, token, timeoutMs })
  // Reported from the teardown below.
  pool.catch(() => {})

  // The teardown plugin may not be applied yet while this plugin is loading.
  queueMicrotask(() => t.t.teardown(async () => {
    try {
      await (await pool).close()
    } finally {
      if (dir) rmSync(dir, { recursive: true, force: true })
      if (metrics) process.stderr.write('runwarm metrics: ' + JSON.stringify(metrics.report()) + '\n')
    }
  }))
}

// The test file followed by the names of the test and its parents, so cases with
// the same name in different files stay apart. tap's own fullname also includes
// the name of the root test, which is always "TAP".
function caseName(test) {
  const names = []
  let root = test
  for (; root.parent; root = root.parent) names.unshift(root.name)
  const suffix = ' > ' + root.name
  const file = root.fullname.endsWith(suffix) ? root.fullname.slice(0, -suffix.length) : root.fullname
  return [file, ...names].join(' > ')
}

export function plugin(t, opts) {
  if (opts?.context === Symbol.for('tap.isRunner')) host(t)
  return {
    withApp(run) {
      return withApp(caseName(t.t), run)
    },
  }
}
