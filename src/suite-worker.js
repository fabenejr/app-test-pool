import { randomUUID } from 'node:crypto'
import { on } from 'node:events'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import t from 'tap'
import { defineAppProfile } from './client.js'

const [profileURL] = process.argv.slice(2)
const profile = defineAppProfile((await import(profileURL)).default)
const workerId = randomUUID()
let app
let poisoned = false
const disconnected = () => process.exit(1)
process.once('disconnect', disconnected)
t.setTimeout(0)

await t.test('suites', async group => {
  // TAP unrefs its subprocess IPC channel when the root test registers.
  process.channel.ref()
  const commands = on(process, 'message')
  try {
    process.send({ ready: true })
    for await (const [task] of commands) {
      if (task.stop) break
      const { file } = task
      const resets = []
      let bootstrapMs
      let pending = Promise.resolve()

      async function useApp(caseName, run) {
        if (poisoned) throw new Error('Application reset failed')
        if (!app) {
          const startedAt = performance.now()
          try {
            app = await profile.start({ workerId })
            bootstrapMs = performance.now() - startedAt
            const url = new URL(app.url)
            if (!['http:', 'https:'].includes(url.protocol) || url.hostname !== '127.0.0.1') {
              throw new Error('Profile must expose an HTTP or HTTPS URL on 127.0.0.1')
            }
          } catch (error) {
            poisoned = true
            throw error
          }
        }
        const context = { workerId, caseName }
        try {
          await profile.prepare?.(app, context)
        } catch (error) {
          poisoned = true
          throw error
        }
        let callbackError
        let callbackFailed = false
        try {
          return await run({ url: app.url, workerId })
        } catch (error) {
          callbackFailed = true
          callbackError = error
          throw error
        } finally {
          const startedAt = performance.now()
          try {
            await profile.reset(app, context)
          } catch (error) {
            poisoned = true
            if (callbackFailed) throw new AggregateError([callbackError, error], 'Test and cleanup failed')
            throw error
          } finally {
            resets.push(performance.now() - startedAt)
          }
        }
      }

      const withApp = (name, run) => {
        const result = pending.then(() => useApp(name, run))
        pending = result.catch(() => {})
        return result
      }
      await group.test(file, { snapshotFile: resolve('tap-snapshots', 'workers', file + '.test.cjs') }, async suite => {
        try {
          const { default: register } = await import(pathToFileURL(resolve(file)))
          if (typeof register !== 'function') throw new TypeError('Suite must export a default register function')
          await register(suite, { withApp })
        } finally {
          await pending
          if (poisoned) suite.fail('Application worker could not be reused')
        }
      })
      process.send({ done: true, poisoned, bootstrapMs, resets, maxRssKiB: process.resourceUsage().maxRSS })
      if (poisoned) break
    }
  } finally {
    await commands.return()
    try {
      if (app) await profile.stop(app)
    } finally {
      process.off('disconnect', disconnected)
      if (process.connected) process.disconnect()
    }
  }
})
