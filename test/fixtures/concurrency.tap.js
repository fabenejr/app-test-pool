import t from 'tap'
import { withApp } from 'app-test-pool'

t.test('two independent leases can overlap', async t => {
  const firstReady = Promise.withResolvers()
  const secondReady = Promise.withResolvers()
  await Promise.all([
    withApp('first client', async ({ workerId }) => {
      firstReady.resolve(workerId)
      t.not(await secondReady.promise, workerId)
    }),
    withApp('second client', async ({ workerId }) => {
      secondReady.resolve(workerId)
      t.not(await firstReady.promise, workerId)
    }),
  ])
})
