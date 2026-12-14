// Tests and documentation must never connect to the operator's city.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

export async function launch(entry, env) {
  const child = spawn(process.execPath, [entry], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  const output = createInterface({ input: child.stdout })
  const exited = once(child, 'exit')
  const stop = async () => {
    if (child.exitCode === null && !child.signalCode) child.kill()
    await exited
  }
  try {
    const line = await Promise.race([
      once(output, 'line', { signal: AbortSignal.timeout(15000) }),
      exited,
    ])
    const url = String(line[0]).match(/http:\/\/127\.0\.0\.1:\d+(?:\/mcp)?$/)?.[0]
    if (!url) throw Error('Failed to start ' + entry)
    return { url, stop }
  } catch (error) {
    child.kill()
    throw error
  }
}
export async function isolatedCity() {
  const dir = await mkdtemp(join(tmpdir(), 'swarm-fixture-'))
  const env = {
    ...process.env,
    T3CODE_HOME: dir,
    SWARM_DATA: dir,
    CODEX_HOME: dir,
    CLAUDE_CONFIG_DIR: dir,
    PORT: '0',
  }
  const cleanup = () => rm(dir, { recursive: true, force: true })
  try {
    const { url, stop } = await launch('server/index.js', env)
    return {
      url,
      env,
      dir,
      async close() {
        await stop()
        await cleanup()
      },
    }
  } catch (error) {
    await cleanup()
    throw error
  }
}
