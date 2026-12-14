import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createTools } from './agent-tools.js'
await createTools({ readonly: process.env.SWARM_READ_ONLY === '1' }).connect(new StdioServerTransport())
