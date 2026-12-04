import t from 'tap'
import { withApp } from 'app-test-pool'
import { checkOrders } from './orders.js'

await t.test('callback and reset failures remain visible', async t => {
  const error = await withApp('broken reset', async () => {
    throw new Error('original failure')
  }).catch(error => error)
  t.type(error, AggregateError)
  t.same(error.errors.map(cause => cause.message), ['original failure', 'fixture reset failed'])
})
await t.test('next case receives a fresh application', checkOrders)
