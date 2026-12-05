import { appendFile } from 'node:fs/promises'
import { defineAppProfile } from 'runwarm'
import https from '../../examples/https/profile.js'
import fastify from '../../examples/fastify/profile.js'

const profile = process.env.FIXTURE_FRAMEWORK === 'fastify' ? fastify : https
async function record(event, context) {
  await appendFile(process.env.FIXTURE_LOG, JSON.stringify({ event, pid: process.pid, ...context }) + '\n')
}

export default defineAppProfile({
  async start(context) {
    // Application workers must not see the pool's session credentials.
    const sessionEnv = 'RUNWARM_SOCKET' in process.env || 'RUNWARM_TOKEN' in process.env
    await record('start', { ...context, sessionEnv })
    return profile.start(context)
  },
  async prepare(app, context) {
    await record('prepare', context)
  },
  async reset(app, context) {
    await record('reset', context)
    if (context.caseName === 'broken reset') throw new Error('fixture reset failed')
    await profile.reset(app, context)
  },
  async stop(app) {
    await profile.stop(app)
    await record('stop', {})
  },
})
