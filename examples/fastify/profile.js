import Fastify from 'fastify'
import { defineAppProfile } from 'app-test-pool'

export default defineAppProfile({
  async start() {
    const server = Fastify()
    const orders = []
    server.get('/orders', async () => orders)
    server.post('/orders', async () => {
      orders.push({ id: orders.length + 1 })
      return orders.at(-1)
    })
    const url = await server.listen({ host: '127.0.0.1', port: 0 })
    return { server, orders, url }
  },
  reset({ orders }) {
    orders.length = 0
  },
  stop({ server }) {
    return server.close()
  },
})
