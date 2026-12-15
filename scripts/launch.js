import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const npm = (...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { stdio: 'inherit' })
const require = createRequire(import.meta.url)
if (
  !existsSync('node_modules/.package-lock.json') ||
  !['vite', 'react', 'fzstd', '@modelcontextprotocol/sdk/server/mcp.js'].every((name) => {
    try {
      return !!require.resolve(name)
    } catch {
      return false
    }
  })
)
  npm('ci')
npm('run', 'build')
if (!process.argv.includes('--no-open')) process.argv.push('--open')
await import('../server/index.js')
