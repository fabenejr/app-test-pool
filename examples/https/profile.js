import { createServer } from 'node:https'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { defineAppProfile } from 'app-test-pool'

export default defineAppProfile({
  async start() {
    const orders = []
    const key = await readFile(process.env.EXAMPLE_TLS_KEY)
    const cert = await readFile(process.env.EXAMPLE_TLS_CERT)
    const server = createServer({ key, cert }, (req, res) => {
      res.setHeader('content-type', 'application/json')
      if (req.url !== '/orders') {
        res.writeHead(404).end()
      } else if (req.method === 'GET') {
        res.end(JSON.stringify(orders))
      } else if (req.method === 'POST') {
        orders.push({ id: orders.length + 1 })
        res.end(JSON.stringify(orders.at(-1)))
      } else {
        res.writeHead(405).end()
      }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return { orders, server, url: 'https://127.0.0.1:' + server.address().port }
  },
  reset({ orders }) {
    orders.length = 0
  },
  async stop({ server }) {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  },
})
