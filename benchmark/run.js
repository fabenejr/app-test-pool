import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { getBenchmarkFramework } from './frameworks.js'
import { measureResources } from './resources.js'

const exec = promisify(execFile)
const standardModes = ['per-case', 'per-file', 'pooled']
const supportedModes = [...standardModes, 'suite-workers']
const { values } = parseArgs({
  options: {
    framework: { type: 'string', default: 'fastify' },
    resources: { type: 'boolean', default: false },
    mode: { type: 'string', multiple: true, default: standardModes },
    files: { type: 'string', default: '6' },
    cases: { type: 'string', default: '4' },
    rounds: { type: 'string', default: '3' },
    jobs: { type: 'string', default: '2' },
    workers: { type: 'string', default: '2' },
    'bootstrap-ms': { type: 'string', default: '150' },
    'timeout-seconds': { type: 'string', default: '120' },
  },
})
const { framework: frameworkId, resources: collectResources, mode: requestedModes, ...numericOptions } = values
if (collectResources && process.platform !== 'linux') throw new Error('--resources requires Linux')
for (const mode of requestedModes) {
  if (!supportedModes.includes(mode)) {
    throw new Error('Unknown benchmark mode: ' + mode + '. Expected ' + supportedModes.join(', '))
  }
}
const modes = [...new Set(requestedModes)]
const framework = getBenchmarkFramework(frameworkId)
const settings = Object.fromEntries(Object.entries(numericOptions).map(([key, value]) => {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < (key === 'bootstrap-ms' ? 0 : 1)) {
    throw new Error('Invalid --' + key + ' value: ' + value)
  }
  return [key, number]
}))
const timeout = settings['timeout-seconds'] * 1000
if (timeout > 2_147_483_647) throw new Error('--timeout-seconds is too large')

const require = createRequire(import.meta.url)
const tapManifest = require.resolve('tap/package.json')
const tapCLI = resolve(dirname(tapManifest), require(tapManifest).bin.tap)
const poolCLI = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const profile = fileURLToPath(new URL('./profile.js', import.meta.url))
const caseModule = new URL('./case.js', import.meta.url).href
const metricPrefix = 'app-test-pool metrics: '

function sum(samples) {
  return samples.reduce((total, sample) => total + sample, 0)
}

function summarize(samples) {
  return { count: samples.length, totalMs: sum(samples), maxMs: Math.max(0, ...samples) }
}

function median(samples) {
  const sorted = samples.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

async function measure(cwd, files, mode) {
  const pooled = mode === 'pooled'
  const grouped = mode === 'suite-workers'
  const tapArgs = ['--jobs=' + settings.jobs, '--disable-coverage', '--reporter=terse', ...files]
  const args = grouped
    ? [poolCLI, '--suite-workers', '--profile', profile, '--workers', String(settings.workers), '--metrics',
      '--', ...files.map(file => file.replace(/\.test\.mjs$/, '.suite.mjs'))]
    : pooled
    ? [poolCLI, '--profile', profile, '--workers', String(settings.workers), '--metrics', '--', ...tapArgs]
    : [tapCLI, ...tapArgs]
  const env = {
    ...process.env,
    BENCHMARK_FRAMEWORK: frameworkId,
    BENCHMARK_MODE: mode,
    BENCHMARK_CASES: String(settings.cases),
    BENCHMARK_BOOTSTRAP_MS: String(settings['bootstrap-ms']),
  }
  delete env.NODE_TEST_CONTEXT
  delete env.TAP
  const startedAt = performance.now()
  const execute = collectResources ? measureResources : exec
  const execution = await execute(process.execPath, args, { cwd, env, timeout, maxBuffer: 8 * 1024 * 1024 }).catch(error => {
    const details = [error.message, error.stdout, error.stderr].filter(Boolean).join('\n')
    throw new Error(framework.name + ' ' + mode + ' benchmark failed\n' + details, { cause: error })
  })
  const { stderr, wallMs = performance.now() - startedAt } = execution
  const run = { mode, wallMs, testProcesses: files.length }
  if (execution.resources) run.resources = execution.resources
  if (pooled || grouped) {
    const line = stderr.split(/\r?\n/).find(line => line.startsWith(metricPrefix))
    assert.ok(line, 'Missing pool metrics')
    const metrics = JSON.parse(line.slice(metricPrefix.length))
    assert.ok(metrics.bootstrap.count >= 1 && metrics.bootstrap.count <= settings.workers)
    assert.equal(metrics.workersStarted, metrics.bootstrap.count)
    if (pooled) assert.equal(metrics.queueWait.count, settings.files * settings.cases)
    if (grouped) {
      assert.equal(metrics.filesCompleted, settings.files)
      run.testProcesses = metrics.workersStarted
    }
    assert.equal(metrics.reset.count, settings.files * settings.cases)
    return { ...run, ...metrics }
  }

  const samples = await Promise.all(files.map(async (_, index) =>
    JSON.parse(await readFile(join(cwd, 'sample-' + index + '.json'), 'utf8'))))
  const bootstrap = summarize(samples.flatMap(sample => sample.bootstrap))
  const reset = summarize(samples.flatMap(sample => sample.reset))
  assert.equal(bootstrap.count, mode === 'per-file' ? settings.files : settings.files * settings.cases)
  assert.equal(reset.count, settings.files * settings.cases)
  return {
    ...run, bootstrap, reset,
    maxAppProcessRssKiB: Math.max(...samples.map(sample => sample.maxAppProcessRssKiB)),
  }
}

const cwd = await mkdtemp(fileURLToPath(new URL('../.benchmark-', import.meta.url)))
try {
  await writeFile(join(cwd, 'package.json'), '{"name":"runwarm-benchmark","private":true}\n')
  const files = Array.from({ length: settings.files }, (_, index) => 'order-' + index + '.test.mjs')
  await Promise.all(files.map((file, index) => writeFile(join(cwd, file),
    'import { runFile } from ' + JSON.stringify(caseModule) + '\nawait runFile(' + index + ')\n')))
  if (modes.includes('suite-workers')) {
    await Promise.all(files.map(file => writeFile(join(cwd, file.replace(/\.test\.mjs$/, '.suite.mjs')),
      'export { registerOrders as default } from ' + JSON.stringify(caseModule) + '\n')))
  }
  const runs = []
  for (let round = 0; round < settings.rounds; round++) {
    for (let offset = 0; offset < modes.length; offset++) {
      const mode = modes[(round + offset) % modes.length]
      runs.push({ round: round + 1, ...await measure(cwd, files, mode) })
    }
  }
  const summary = modes.map(mode => {
    const samples = runs.filter(run => run.mode === mode)
    const resources = collectResources ? {
      medianCpuSeconds: median(samples.map(run => run.resources.cpuSeconds)),
      medianPeakTreePssKiB: median(samples.map(run => run.resources.peakTreePssKiB)),
    } : undefined
    return {
      mode,
      medianWallMs: median(samples.map(run => run.wallMs)),
      medianBootstraps: median(samples.map(run => run.bootstrap.count)),
      medianTestProcesses: median(samples.map(run => run.testProcesses)),
      medianBootstrapTotalMs: median(samples.map(run => run.bootstrap.totalMs)),
      medianQueueWaitTotalMs: mode === 'pooled' ? median(samples.map(run => run.queueWait.totalMs)) : null,
      medianResetTotalMs: median(samples.map(run => run.reset.totalMs)),
      maxAppProcessRssKiB: Math.max(...samples.map(run => run.maxAppProcessRssKiB)),
      resources,
    }
  })
  console.log(JSON.stringify({
    framework: {
      id: frameworkId,
      name: framework.name,
      version: require(framework.packageName + '/package.json').version,
    },
    settings, node: process.version, tap: require(tapManifest).version, platform: process.platform, summary, runs,
  }, null, 2))
} finally {
  await rm(cwd, { recursive: true, force: true })
}
