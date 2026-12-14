const [op, id] = process.argv.slice(2)
const url = 'http://127.0.0.1:' + (process.env.SWARM_PORT || process.env.PORT || 5173)
const { projects, integration } = await (await fetch(url + '/api/state')).json()
if (op === 'list') {
  console.table(
    projects
      .filter((p) => !p.demo)
      .map(({ id, name, path, agents }) => ({ id, name, path, agents: agents.length })),
  )
} else if (op === 'config') {
  const p = projects.find((p) => p.id === id || p.path === id)
  if (!p) throw Error('Choose a project ID from list.')
  console.log(
    JSON.stringify(
      {
        name: 'swarm',
        projectId: p.id,
        server: {
          command: integration.command,
          args: [integration.entry],
          env: { SWARM_PROJECT: p.id, SWARM_PORT: new URL(url).port },
          enabled: true,
        },
      },
      null,
      2,
    ),
  )
} else if (op === 'tool') {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  if (!projects.some((p) => p.id === id)) throw Error('Choose a project ID from list.')
  const client = new Client({ name: 'swarm-cli', version: '0.2.0' })
  await client.connect(
    new StdioClientTransport({
      command: integration.command,
      args: [integration.entry],
      env: { ...process.env, SWARM_PROJECT: id, SWARM_PORT: new URL(url).port },
    }),
  )
  try {
    const [name, input] = process.argv.slice(4)
    const result = name
      ? await client.callTool({ name, arguments: JSON.parse(input || '{}') })
      : await client.listTools()
    if (result.isError) throw Error(result.content[0].text)
    console.log(
      JSON.stringify(
        name ? JSON.parse(result.content[0].text) : result.tools.map((t) => t.name),
        null,
        2,
      ),
    )
  } finally {
    await client.close()
  }
} else
  throw Error(
    'Use list, config PROJECT_ID or tool PROJECT_ID [NAME [JSON]]. Manage the roster in your coding tool.',
  )
