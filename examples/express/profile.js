import { once } from 'node:events'
import express from 'express'
import { defineAppProfile } from 'runwarm'

export default defineAppProfile({
  async start() {
    const app = express()
    const orders = []
    app.get('/orders', (_request, response) => response.json(orders))
    app.post('/orders', (_request, response) => {
      const order = { id: orders.length + 1 }
      orders.push(order)
      response.json(order)
    })
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return { server, orders, url: 'http://127.0.0.1:' + server.address().port }
  },
  reset({ orders }) {
    orders.length = 0
  },
  stop({ server }) {
    return new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve())
    })
  },
})
