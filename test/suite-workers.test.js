import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import test from 'node:test'

const exec = promisify(execFile)
const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const fastifyProfile = new URL('../examples/fastify/profile.js', import.meta.url)

async function setup(t) {
  const cwd = await mkdtemp(fileURLToPath(new URL('../.benchmark-suites-', import.meta.url)))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  const createSuite = (file, source) => writeFile(join(cwd, file), source)
  async function run(files, { workers = 1, snapshots = false, failure = false } = {}) {
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    env.TAP_SNAPSHOT = snapshots ? '1' : '0'
    const execution = exec(process.execPath, [
      cli, '--suite-workers', '--workers', String(workers), '--profile', 'profile.mjs', '--metrics', '--', ...files,
    ], { cwd, env, timeout: 12_000 })
    if (failure) await assert.rejects(execution, error => error.code === 1)
    const { stdout, stderr } = await (failure ? execution.catch(error => error) : execution)
    const report = /^app-test-pool metrics: (.+)$/m.exec(stderr)
    assert.ok(report, stderr)
    return { stdout, ...JSON.parse(report[1]) }
  }
  return { cwd, createSuite, run }
}

const suiteSource = `
export default async (t, { withApp }) => {
  await t.test('writes one order', async child => {
    await withApp(t.name, async ({ url }) => {
      const orders = new URL('/orders', url)
      child.same(await (await fetch(orders)).json(), [])
      const response = await fetch(orders, { method: 'POST' })
      child.matchSnapshot(await response.json(), 'order')
    })
  })
}
`

test('suite workers reuse the app and keep snapshots stable across assignments', async t => {
  const { cwd, createSuite, run } = await setup(t)
  await createSuite('profile.mjs', 'export { default } from ' + JSON.stringify(fastifyProfile.href))
  const files = ['first.mjs', 'other.mjs']
  await Promise.all(files.map(file => createSuite(file, suiteSource)))
  const first = await run(files, { snapshots: true })
  assert.equal(first.workersStarted, 1)
  assert.equal(first.bootstrap.count, 1)
  assert.equal(first.filesCompleted, 2)
  assert.equal(first.reset.count, 2)
  const snapshotDir = join(cwd, 'tap-snapshots', 'workers')
  assert.deepEqual((await readdir(snapshotDir)).sort(), ['first.mjs.test.cjs', 'other.mjs.test.cjs'])
  assert.match(await readFile(join(snapshotDir, 'first.mjs.test.cjs'), 'utf8'), /writes one order/)
  const reordered = await run(files.toReversed(), { workers: 2 })
  assert.equal(reordered.bootstrap.count, 2)
  const selected = await run(['other.mjs'], { workers: 2 })
  assert.equal(selected.filesCompleted, 1)
  assert.doesNotMatch(selected.stdout, /first\.mjs/)
})

test('a failed reset retires the process before the next suite', async t => {
  const { createSuite, run } = await setup(t)
  await createSuite('profile.mjs', `
    import profile from ${JSON.stringify(fastifyProfile.href)}
    export default { ...profile, reset(app, context) {
      if (context.caseName === 'broken') throw new Error('bad cleanup')
      return profile.reset(app, context)
    } }
  `)
  await createSuite('broken.mjs', "export default (t, { withApp }) => withApp('broken', () => t.pass('test body'))")
  await createSuite('safe.mjs', "export default (t, { withApp }) => withApp('safe', () => t.pass('replacement ran'))")
  const result = await run(['broken.mjs', 'safe.mjs'], { failure: true })
  assert.match(result.stdout, /bad cleanup/)
  assert.match(result.stdout, /replacement ran/)
  assert.equal(result.workersStarted, 2)
  assert.equal(result.filesCompleted, 2)
})

test('a crashed worker is replaced for the queued suites', async t => {
  const { createSuite, run } = await setup(t)
  await createSuite('profile.mjs', 'export { default } from ' + JSON.stringify(fastifyProfile.href))
  await createSuite('crash.mjs', 'export default () => process.exit(7)')
  await createSuite('safe.mjs', "export default t => t.pass('replacement ran')")
  const result = await run(['crash.mjs', 'safe.mjs'], { failure: true })
  assert.match(result.stdout, /Suite worker exited with status [0-9]+: crash[.]mjs/)
  assert.match(result.stdout, /replacement ran/)
  assert.equal(result.workersStarted, 2)
  assert.equal(result.filesCompleted, 1)
})
