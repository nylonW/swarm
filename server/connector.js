// Deliberately separate from the local application and its command API.
import { createServer } from 'node:http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { createTools } from './agent-tools.js'
if (!process.env.SWARM_PROJECT)
  throw Error('Set SWARM_PROJECT to a single project ID or folder before starting the connector.')
const port = Number(process.env.SWARM_CONNECTOR_PORT || 5174)
const http = createServer(async (req, res) => {
  const boundPort = req.socket.localPort
  if (
    !['127.0.0.1:' + boundPort, 'localhost:' + boundPort].includes(req.headers.host) ||
    req.headers.origin ||
    req.url !== '/mcp'
  )
    return res.writeHead(403).end()
  if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end()
  const server = createTools({ readonly: true })
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  res.once('close', () => server.close().catch(() => {}))
  try {
    await server.connect(transport)
    await transport.handleRequest(req, res)
  } catch {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
}).listen(port, '127.0.0.1', () =>
  console.log('Swarm read-only MCP at http://127.0.0.1:' + http.address().port + '/mcp'),
)
