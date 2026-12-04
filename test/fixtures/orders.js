import { withApp } from 'app-test-pool'

export async function checkOrders(t) {
  return withApp(t.name, async ({ url }) => {
    const orders = new URL('/orders', url)
    const initial = await fetch(orders)
    t.equal(initial.status, 200)
    t.same(await initial.json(), [])
    const created = await fetch(orders, { method: 'POST' })
    const order = await created.json()
    t.same(order, { id: 1 })
    const final = await fetch(orders)
    t.same(await final.json(), [{ id: 1 }])
    return order
  })
}
