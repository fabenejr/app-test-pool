import { defineAppProfile } from './client.js'

const [profileURL, workerId] = process.argv.slice(2)
const profile = defineAppProfile((await import(profileURL)).default)
const context = { workerId }
let app

process.once('disconnect', () => process.exit(1))
process.on('message', async ({ action, caseName }) => {
  try {
    if (action === 'prepare') {
      app ??= await profile.start(context)
      const url = new URL(app.url)
      if (!['http:', 'https:'].includes(url.protocol) || url.hostname !== '127.0.0.1') {
        throw new Error('Profile must expose an HTTP or HTTPS URL on 127.0.0.1')
      }
      await profile.prepare?.(app, { workerId, caseName })
      process.send({ url: url.href, workerId })
    } else if (action === 'reset') {
      await profile.reset(app, { workerId, caseName })
      process.send({ ok: true })
    } else if (action === 'stop') {
      if (app) await profile.stop(app)
      process.send({ ok: true })
    }
  } catch (error) {
    process.send({ error: String(error?.message ?? error).slice(0, 1024) })
  }
})
