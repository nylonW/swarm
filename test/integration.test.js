import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { isolatedCity, launch } from '../scripts/fixture.js'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

test(
  'project bridge, approvals, meetings, packaged extension and read-only connector',
  { timeout: 35000 },
  async (t) => {
    const { url, dir, env, close } = await isolatedCity()
    t.after(close)
    env.SWARM_PROJECT = 'demo-1'
    env.SWARM_AGENT = 'demo-1-0'
    env.SWARM_CONNECTOR_PORT = '0'
    env.SWARM_PORT = new URL(url).port
    const post = async (data) => {
      const res = await fetch(url + '/api/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ project: 'demo-1', ...data }),
      })
      const result = await res.json()
      if (!res.ok) throw Error(result.error)
      return result
    }
    async function client(transport) {
      const c = new Client({ name: 'swarm-test', version: '1' })
      await c.connect(transport)
      t.after(() => c.close())
      return c
    }
    const stdio = (entry, options = {}) =>
      client(
        new StdioClientTransport({
          command: process.execPath,
          args: [entry],
          env: { ...env, ...options },
        }),
      )
    const c = await stdio('server/mcp.js')
    const call = async (name, args = {}) => {
      const result = await c.callTool({ name: 'swarm_' + name, arguments: args })
      if (result.isError) throw Error(result.content[0].text)
      return JSON.parse(result.content[0].text)
    }
    const tools = (await c.listTools()).tools
    const widget = tools.find((x) => x.name === 'swarm_office')._meta.ui.resourceUri
    assert.match((await c.readResource({ uri: widget })).contents[0].text, /ui\/initialize/)
    assert.equal((await call('office')).agents.length, 6)
    const draft = await call('update_knowledge', { title: 'Recommended style', body: 'Blue skies' })
    await post({ action: 'knowledge', op: 'review', proposalId: draft.id, accept: true })
    const page = await post({
      action: 'knowledge',
      op: 'save',
      title: 'Release',
      body: 'Test before deploying.',
      pinned: true,
    })
    assert.match((await call('get_context')).direction, /Test before/)
    assert.equal((await call('read_page', { pageId: page.id })).body, page.body)
    await assert.rejects(call('raise_hand', { agentId: 'demo-1-1', title: 'A', body: 'B' }), /identify/)
    await assert.rejects(call('submit_checkpoint', { title: 'Test', body: 'No evidence' }))
    const report = await call('submit_checkpoint', {
      title: 'Test',
      body: 'Done',
      evidence: ['tests passed'],
      progress: 90,
    })
    const command = {
      action: 'decide',
      id: env.SWARM_AGENT,
      reportId: report.reportId,
      message: 'Use version B',
    }
    await assert.rejects(post({ ...command, project: 'demo-2' }), /no longer pending/)
    await post(command)
    await assert.rejects(post(command), /no longer pending/)
    assert.equal((await call('read_report', report)).decision, command.message)
    const people = [
      { project: 'demo-1', id: 'demo-1-0' },
      { project: 'demo-0', id: 'demo-0-0' },
    ]
    const meeting = { action: 'conference', demo: true, message: 'What risks remain?', people }
    await assert.rejects(post({ ...meeting, demo: false }), /unavailable/)
    await assert.rejects(post({ ...meeting, people: [people[0], people[0]] }), /repeated/)
    const { id } = await post(meeting)
    assert.equal((await post({ action: 'minutes', id })).people.filter((p) => p.reply).length, 2)
    const connector = await launch('server/connector.js', env)
    t.after(connector.stop)
    const web = await client(new StreamableHTTPClientTransport(new URL(connector.url)))
    execFileSync(process.execPath, ['scripts/extension.js'])
    const files = unzipSync(readFileSync('release/Swarm.mcpb'))
    assert.equal(new TextDecoder().decode(files.LICENSE), readFileSync('LICENSE', 'utf8'))
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']))
    mkdirSync(join(dir, 'server'))
    for (const file of ['server/mcp.mjs', 'server/widget.html'])
      writeFileSync(join(dir, file), files[file])
    const desktop = await stdio(join(dir, manifest.server.entry_point), {
      SWARM_READ_ONLY: manifest.server.mcp_config.env.SWARM_READ_ONLY,
    })
    for (const reader of [web, desktop]) {
      const visible = (await reader.listTools()).tools
      assert.equal(visible.length, 5)
      assert.ok(visible.every((x) => x.annotations.readOnlyHint))
      assert.equal(
        (await reader.callTool({ name: 'swarm_office', arguments: {} })).structuredContent.name,
        'Swarm HQ',
      )
      assert.ok((await reader.readResource({ uri: widget })).contents[0].text.includes('ui/initialize'))
    }
  },
)
