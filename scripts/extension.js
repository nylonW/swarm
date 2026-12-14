import { rolldown } from 'rolldown'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'fflate'

const manifest = {
  manifest_version: '0.3',
  name: 'swarm-office',
  display_name: 'Swarm Office',
  version: '0.2.0',
  description:
    'Read one local Swarm project, its office, reports and approved handbook in Claude Desktop.',
  author: { name: 'Swarm' },
  server: {
    type: 'node',
    entry_point: 'server/mcp.mjs',
    mcp_config: {
      command: 'node',
      args: ['${__dirname}/server/mcp.mjs'],
      env: {
        SWARM_READ_ONLY: '1',
        SWARM_PROJECT: '${user_config.project}',
        SWARM_PORT: '${user_config.port}',
      },
    },
  },
  user_config: {
    project: {
      type: 'string',
      title: 'Swarm project',
      description: 'Exact project folder or ID from the Swarm Team panel',
      required: true,
    },
    port: {
      type: 'number',
      title: 'Local Swarm port',
      description: 'Port shown at startup',
      default: 5173,
      min: 1,
      max: 65535,
      required: true,
    },
  },
}
const build = await rolldown({ input: 'server/mcp.js', platform: 'node' })
const { output } = await build.generate({
  format: 'esm',
  codeSplitting: false,
  minify: true,
  banner: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
})
await build.close()
if (output.length !== 1 || !output[0].code) throw Error('Expected single MCP bundle')
const files = {
  LICENSE: readFileSync('LICENSE'),
  'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
  'server/mcp.mjs': strToU8(output[0].code),
  'server/widget.html': readFileSync('server/widget.html'),
}
for (const path of Object.keys(output[0].modules)) {
  const name = path.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
  if (!name) continue
  for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const key = 'licenses/' + name + '/' + file
    if (files[key]) break
    try {
      files[key] = readFileSync('node_modules/' + name + '/' + file)
      break
    } catch {}
  }
}
mkdirSync('release', { recursive: true })
writeFileSync('release/Swarm.mcpb', zipSync(files))
console.log('Packaged release/Swarm.mcpb')
