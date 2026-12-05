import { withApp } from 'runwarm'

await withApp('abandoned client', async ({ workerId }) => {
  await new Promise((resolve, reject) => {
    process.send(workerId, error => {
      if (error) reject(error)
      else process.exit(0)
    })
  })
})
