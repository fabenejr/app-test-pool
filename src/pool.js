import { fork } from 'node:child_process'
import { randomUUID } from 'node:crypto'

function startWorker(profileURL) {
  const workerId = randomUUID()
  const child = fork(new URL('./worker.js', import.meta.url), [profileURL, workerId], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    execArgv: [],
  })
  let dead = false
  const closed = new Promise(resolve => child.once('close', () => { dead = true; resolve() }))
  // Async fork failures are also reported to any pending command.
  child.on('error', () => {})

  function command(action, caseName) {
    if (dead || !child.connected) return Promise.reject(new Error('Worker unavailable'))
    return new Promise((resolve, reject) => {
      function finish(error, value) {
        clearTimeout(timer)
        child.off('message', onMessage)
        child.off('exit', onExit)
        child.off('error', onError)
        if (error) reject(error)
        else resolve(value)
      }
      const onMessage = message => finish(message.error ? new Error(message.error) : null, message)
      const onExit = () => finish(new Error('Worker exited during ' + action))
      const onError = error => finish(error)
      const timer = setTimeout(() => finish(new Error('Worker timeout during ' + action)), 30_000)
      child.once('message', onMessage)
      child.once('exit', onExit)
      child.once('error', onError)
      child.send({ action, caseName }, error => { if (error) finish(error) })
    })
  }

  async function discard() {
    if (!dead) child.kill('SIGKILL')
    await closed
  }

  return { command, discard, get alive() { return child.connected && !dead } }
}

export class Pool {
  constructor(profileURL, size) {
    this.profileURL = profileURL
    this.slots = Array.from({ length: size }, () => ({ busy: false, worker: null }))
    this.waiters = []
    this.closing = false
  }

  async acquire(signal) {
    signal.throwIfAborted()
    if (this.closing) throw new Error('Pool is closing')
    const slot = this.slots.find(candidate => !candidate.busy)
    if (slot) {
      slot.busy = true
      return slot
    }
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject }
      const abort = () => {
        this.waiters = this.waiters.filter(item => item !== waiter)
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
      waiter.detach = () => signal.removeEventListener('abort', abort)
      this.waiters.push(waiter)
    })
  }

  async prepare(slot, caseName) {
    if (!slot.worker?.alive) slot.worker = startWorker(this.profileURL)
    return slot.worker.command('prepare', caseName)
  }

  release(slot) {
    const waiter = this.waiters.shift()
    if (!waiter) { slot.busy = false; return }
    waiter.detach()
    waiter.resolve(slot)
  }

  async close() {
    this.closing = true
    for (const waiter of this.waiters.splice(0)) {
      waiter.detach()
      waiter.reject(new Error('Pool is closing'))
    }
    await Promise.all(this.slots.map(async ({ worker, busy }) => {
      if (!worker) return
      try {
        if (worker.alive && !busy) await worker.command('stop')
      } finally {
        await worker.discard()
      }
    }))
  }
}
