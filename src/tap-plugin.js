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
}

function host(t) {
  const profile = process.env.TAP_APP_PROFILE
  if (!profile) return
  const size = Number(process.env.TAP_APP_WORKERS || 1)
  if (!Number.isSafeInteger(size) || size < 1) throw new Error('app-workers must be a positive integer')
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

  const pool = startCoordinator(pathToFileURL(file).href, size, metrics, { path, token })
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

export function plugin(t, opts) {
  if (opts?.context === Symbol.for('tap.isRunner')) host(t)
  return {
    withApp(run) {
      return withApp(t.t.name, run)
    },
  }
}
