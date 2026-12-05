#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { startCoordinator } from '../src/coordinator.js'
import { createRunMetrics } from '../src/metrics.js'

async function main(args) {
  const separator = args.indexOf('--')
  const { values } = parseArgs({
    args: separator < 0 ? args : args.slice(0, separator),
    options: {
      profile: { type: 'string' },
      workers: { type: 'string', default: '1' },
      metrics: { type: 'boolean' },
      'suite-workers': { type: 'boolean' },
      'suite-timeout-ms': { type: 'string', default: '30000' },
      help: { type: 'boolean' },
    },
  })
  const usage = 'Usage: runwarm --profile ./profile.js [--workers 2] [--metrics] -- [tap arguments]\n' +
    '       runwarm --suite-workers --profile ./profile.js [--workers 2] [--suite-timeout-ms 30000] -- suite.js ...'
  if (values.help) { console.log(usage); return 0 }
  const size = Number(values.workers)
  if (!values.profile || !Number.isSafeInteger(size) || size < 1) throw new Error(usage)
  const profileURL = pathToFileURL(resolve(values.profile)).href
  if (values['suite-workers']) {
    const timeout = Number(values['suite-timeout-ms'])
    if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) throw new Error(usage)
    const { runInSuiteWorkers } = await import('../src/suite-runner.js')
    return runInSuiteWorkers(profileURL, args.slice(separator < 0 ? args.length : separator + 1), size, timeout, values.metrics)
  }
  const require = createRequire(import.meta.url)
  const tapManifest = require.resolve('tap/package.json', { paths: [process.cwd(), import.meta.dirname] })
  const tapCLI = resolve(dirname(tapManifest), require(tapManifest).bin.tap)
  const metrics = values.metrics ? createRunMetrics() : undefined
  const pool = await startCoordinator(profileURL, size, metrics)
  const runner = spawn(process.execPath, [tapCLI, ...(separator < 0 ? [] : args.slice(separator + 1))], {
    stdio: 'inherit', env: { ...process.env, ...pool.env },
  })
  const interrupt = () => runner.kill('SIGINT')
  const terminate = () => runner.kill('SIGTERM')
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', terminate)
  try {
    const [code, signal] = await once(runner, 'close')
    return code ?? (signal === 'SIGINT' ? 130 : 1)
  } finally {
    try {
      await pool.close()
    } finally {
      process.off('SIGINT', interrupt)
      process.off('SIGTERM', terminate)
      if (metrics) console.error('app-test-pool metrics: ' + JSON.stringify(metrics.report()))
    }
  }
}

main(process.argv.slice(2)).then(code => { process.exitCode = code }).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
