import { withApp } from 'app-test-pool'

await withApp('abandoned client', async ({ workerId }) => {
  await new Promise((resolve, reject) => {
    process.send(workerId, error => {
      if (error) reject(error)
      else process.exit(0)
    })
  })
})
