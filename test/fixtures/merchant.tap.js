import t from 'tap'
import { checkOrders } from './orders.js'

t.test('merchant creates the first order', async t => {
  const created = await checkOrders(t)
  t.matchSnapshot(created, 'created order')
})
