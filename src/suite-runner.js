import { fork } from 'node:child_process'
import { once } from 'node:events'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import t from 'tap'
import { createRunMetrics } from './metrics.js'

export async function runInSuiteWorkers(profileURL, inputs, size, timeout, printMetrics) {
  const files = [...new Set(inputs.map(input => {
    const file = relative(process.cwd(), resolve(input))
    if (!file || isAbsolute(file) || file === '..' || file.startsWith('..' + sep)) {
      throw new Error('Suite files must be inside the working directory: ' + input)
    }
    return file.split(sep).join('/')
  }))]
  if (!files.length) throw new Error('Pass at least one suite file after --')
  const metrics = createRunMetrics()
  const count = Math.min(size, files.length)
  t.jobs = count
  t.setTimeout(0)
  let next = 0
  let completed = 0
  let interrupted = false
  const processes = new Set()
  const interrupt = () => {
    interrupted = true
    for (const child of processes) child.kill()
  }
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  try {
    await Promise.all(Array.from({ length: count }, (_, index) => supervise(index)))
    t.equal(completed, files.length, 'all requested suites completed')
    return t.passing() ? 0 : 1
  } finally {
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
    t.end()
    if (printMetrics) {
      console.error('app-test-pool metrics: ' + JSON.stringify({ ...metrics.report(), filesCompleted: completed }))
    }
  }

  async function supervise(index) {
    // A poisoned app retires its whole process. Its failed suite stays in the report.
    while (!interrupted && next < files.length) {
      const recycle = await runWorker(index, files[next++])
      if (!recycle) break
    }
  }

  async function runWorker(index, firstFile) {
    const child = fork(new URL('./suite-worker.js', import.meta.url), [profileURL], {
      execArgv: [],
      stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
    })
    processes.add(child)
    child.once('spawn', () => metrics.workerStarted())
    const closed = once(child, 'close').catch(error => {
      t.fail(error.message)
      return [1, null]
    })
    const parsed = t.stdin('worker ' + (index + 1), { tapStream: child.stdout, buffered: true })
    let file = firstFile
    let recycle = false
    let expired = false
    let clock = setTimeout(expire, timeout)

    function expire() {
      expired = true
      child.kill('SIGKILL')
    }

    function send(message) {
      child.send(message, error => { if (error && child.connected) child.kill() })
    }

    child.on('message', message => {
      clearTimeout(clock)
      clock = setTimeout(expire, timeout)
      if (message.ready) {
        send({ file })
      } else if (message.done) {
        completed++
        metrics.observeWorker(message)
        for (const duration of message.resets) metrics.record('reset', duration)
        if (message.poisoned) {
          recycle = true
        } else if (!interrupted && next < files.length) {
          file = files[next++]
          send({ file })
        } else {
          send({ stop: true })
        }
      }
    })

    const [code, signal] = await closed
    clearTimeout(clock)
    processes.delete(child)
    await parsed
    if (expired) t.fail('Suite worker timed out: ' + file)
    else if (signal) t.fail('Suite worker exited on ' + signal + ': ' + file)
    else if (code && !recycle) t.fail('Suite worker exited with status ' + code + ': ' + file)
    // A crashed or timed out worker also needs a replacement for the queued files.
    return recycle || expired || Boolean(code || signal)
  }
}
