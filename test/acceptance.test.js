import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import selfsigned from 'selfsigned'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const exec = promisify(execFile)
async function runSuite(t, framework, workers, files) {
  const dir = await mkdtemp(join(tmpdir(), 'app-test-pool-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const log = join(dir, 'events.jsonl')
  const env = { ...process.env, FIXTURE_FRAMEWORK: framework, FIXTURE_LOG: log }
  delete env.NODE_TEST_CONTEXT
  if (framework === 'https') {
    const pair = await selfsigned.generate([{ name: 'commonName', value: 'localhost' }], {
      algorithm: 'sha256',
      extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }],
    })
    env.EXAMPLE_TLS_CERT = join(dir, 'cert.pem')
    env.EXAMPLE_TLS_KEY = join(dir, 'key.pem')
    env.NODE_EXTRA_CA_CERTS = env.EXAMPLE_TLS_CERT
    await writeFile(env.EXAMPLE_TLS_CERT, pair.cert)
    await writeFile(env.EXAMPLE_TLS_KEY, pair.private, { mode: 0o600 })
  }
  try {
    await exec(process.execPath, [
      'bin/run.js', '--profile', 'test/fixtures/audited-profile.js', '--workers', String(workers),
      '--', '--jobs=2', '--disable-coverage', '--reporter=tap',
      ...files.map(file => 'test/fixtures/' + file + '.tap.js'),
    ], { timeout: 60_000, env })
  } catch (error) {
    throw new Error([error.message, error.stdout, error.stderr].join('\n'), { cause: error })
  }
  return (await readFile(log, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
}

for (const framework of ['https', 'fastify']) {
  test(framework + ' reuses one app across two TAP files and resets each case', async t => {
    const events = await runSuite(t, framework, 1, ['customer', 'merchant'])
    assert.deepEqual(events.map(row => row.event), ['start', 'prepare', 'reset', 'prepare', 'reset', 'stop'])
    assert.equal(new Set(events.map(row => row.pid)).size, 1)
    assert.equal(new Set(events.filter(row => row.event === 'prepare').map(row => row.caseName)).size, 2)
  })
}

test('a failed reset retires the worker', async t => {
  const events = await runSuite(t, 'fastify', 1, ['recovery'])
  const starts = events.filter(row => row.event === 'start')
  assert.equal(starts.length, 2)
  assert.notEqual(starts[0].workerId, starts[1].workerId)
})

test('two workers handle overlapping clients', async t => {
  const events = await runSuite(t, 'fastify', 2, ['concurrency'])
  assert.equal(new Set(events.filter(row => row.event === 'start').map(row => row.pid)).size, 2)
})

test('a disconnected client releases the slot and forces a fresh worker', async t => {
  const events = await runSuite(t, 'fastify', 1, ['disconnect'])
  assert.deepEqual(events.map(row => row.event), ['start', 'prepare', 'start', 'prepare', 'reset', 'stop'])
})
