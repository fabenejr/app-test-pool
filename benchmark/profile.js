import { setTimeout } from 'node:timers/promises'
import { getBenchmarkFramework } from './frameworks.js'

const framework = getBenchmarkFramework(process.env.BENCHMARK_FRAMEWORK ?? 'fastify')
const { default: profile } = await framework.load()
export default {
  ...profile,
  async start(context) {
    const delay = Number(process.env.BENCHMARK_BOOTSTRAP_MS || 0)
    if (delay > 0) await setTimeout(delay)
    return profile.start(context)
  },
}
