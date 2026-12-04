import t from 'tap'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { withApp } from 'app-test-pool'

t.test('disconnect releases a poisoned lease', async t => {
  const child = fork(new URL('./abandon.js', import.meta.url), {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'], execArgv: [],
  })
  const [worker, exit] = await Promise.all([once(child, 'message'), once(child, 'exit')])
  t.equal(exit[0], 0)
  await withApp('next client', async ({ workerId }) => {
    t.not(workerId, worker[0])
  })
})
