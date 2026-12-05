import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const sampleIntervalMs = 100

async function readPss(pid) {
  try {
    const stats = await readFile('/proc/' + pid + '/smaps_rollup', 'utf8')
    return Number(/^Pss:\s+(\d+) kB$/m.exec(stats)?.[1] ?? 0)
  } catch (error) {
    // A process can exit after ps lists it.
    if (error.code === 'ENOENT' || error.code === 'ESRCH') return 0
    throw error
  }
}

async function sampleTreePss(rootPid) {
  const { stdout } = await exec('/usr/bin/ps', ['-e', '-o', 'pid=,ppid='])
  const children = new Map()
  for (const match of stdout.matchAll(/^\s*(\d+)\s+(\d+)\s*$/gm)) {
    const [, pid, parent] = match
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent).push(pid)
  }
  const tree = [String(rootPid)]
  for (const pid of tree) tree.push(...(children.get(pid) ?? []))
  const memory = await Promise.all(tree.map(readPss))
  return memory.reduce((total, value) => total + value, 0)
}

export async function measureResources(command, args, options) {
  assert.equal(process.platform, 'linux', '--resources requires Linux, procps, GNU time and GNU timeout')
  const cpuPath = join(options.cwd, 'cpu-seconds.txt')
  const execution = exec('/usr/bin/timeout', [
    '--kill-after=5s', (options.timeout / 1000) + 's', '/usr/bin/time', '--format=%U %S', '--output=' + cpuPath,
    '--', command, ...args,
  ], { ...options, env: { ...options.env, LC_ALL: 'C' }, timeout: 0 })

  let wallMs
  let peakTreePssKiB = 0
  let memorySamples = 0
  const startedAt = performance.now()
  const stopSampling = new AbortController()
  const result = execution.finally(() => {
    wallMs = performance.now() - startedAt
    stopSampling.abort()
  })
  const sampler = (async () => {
    while (!stopSampling.signal.aborted) {
      const sample = await sampleTreePss(execution.child.pid)
      if (sample > 0) {
        peakTreePssKiB = Math.max(peakTreePssKiB, sample)
        memorySamples++
      }
      await delay(sampleIntervalMs, undefined, { signal: stopSampling.signal }).catch(error => {
        if (error.name !== 'AbortError') throw error
      })
    }
  })()
  const [completed, sampled] = await Promise.allSettled([result, sampler])
  if (completed.status === 'rejected') throw completed.reason
  if (sampled.status === 'rejected') throw sampled.reason
  const cpu = (await readFile(cpuPath, 'utf8')).trim().split(/\s+/).map(Number)
  assert.ok(cpu.length === 2 && cpu.every(value => Number.isFinite(value) && value >= 0), 'Invalid CPU sample')
  assert.ok(memorySamples > 0, 'No process tree memory samples collected')
  const [cpuUserSeconds, cpuSystemSeconds] = cpu
  return {
    ...completed.value,
    wallMs,
    resources: {
      cpuUserSeconds,
      cpuSystemSeconds,
      cpuSeconds: cpuUserSeconds + cpuSystemSeconds,
      peakTreePssKiB,
      memorySamples,
      sampleIntervalMs,
    },
  }
}
