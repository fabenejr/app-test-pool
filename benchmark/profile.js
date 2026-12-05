import { setTimeout } from 'node:timers/promises'
import profile from '../examples/fastify/profile.js'

export default {
  ...profile,
  async start(context) {
    const delay = Number(process.env.BENCHMARK_BOOTSTRAP_MS || 0)
    if (delay > 0) await setTimeout(delay)
    return profile.start(context)
  },
}
