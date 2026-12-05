// Creates a throwaway project that consumes RunWarm like a user would: packed,
// installed and added with `tap plugin add`. The tap plugin build rewrites files
// under node_modules, so it never runs inside this repository.
import { exec as execCallback } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const exec = promisify(execCallback)
const root = fileURLToPath(new URL('../../', import.meta.url))

export async function createProject() {
  const dir = await mkdtemp(join(tmpdir(), 'runwarm-project-'))
  const remove = () => rm(dir, { recursive: true, force: true, maxRetries: 5 })
  // Fixed command lines run through the shell so npm and npx resolve on Windows.
  const run = async (command, cwd = dir) => {
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    try {
      return await exec(command, { cwd, env, timeout: 600_000, maxBuffer: 16 * 1024 * 1024 })
    } catch (error) {
      throw new Error([error.message, error.stdout, error.stderr].join('\n'), { cause: error })
    }
  }
  try {
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
    for (const path of ['examples', 'benchmark', 'tap-snapshots', 'test/fixtures']) {
      await cp(join(root, path), join(dir, path), { recursive: true })
    }
    await run(`npm pack --pack-destination "${dir}"`, root)
    const tarball = (await readdir(dir)).find(name => name.endsWith('.tgz'))
    await writeFile(join(dir, 'package.json'), JSON.stringify({
      private: true,
      type: 'module',
      devDependencies: { ...manifest.devDependencies, runwarm: 'file:' + tarball },
      overrides: manifest.overrides,
    }))
    await run('npm install --no-audit --no-fund')
    await run('npx tap plugin add runwarm/plugin')
    const tapManifest = JSON.parse(await readFile(join(dir, 'node_modules/tap/package.json'), 'utf8'))
    return { dir, remove, tap: join(dir, 'node_modules/tap', tapManifest.bin.tap) }
  } catch (error) {
    await remove()
    throw error
  }
}
