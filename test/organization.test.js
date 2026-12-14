import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { organize } from '../server/organization.js'

function worker(id, created, extra = {}) {
  return { id, created, source: 'codex', name: 'Test dashboard', parentId: 'owner', ...extra }
}

test('reassign only vacant desks for equivalent roles, keeping all thread IDs independent', () => {
  const owner = { id: 'owner', name: 'Lead', source: 'codex' }
  const older = worker('old', '2026-01-01', { settled: '2026-01-06' })
  const concurrent = worker('overlap', '2026-01-04', { settled: '2026-01-05' })
  const prior = worker('prior', '2026-01-07', { settled: '2026-01-08' })
  const first = worker('first', '2026-01-09', { source: 'claude', name: 'QA dashboard' })
  const second = worker('second', '2026-01-10')
  const third = worker('third', '2026-01-11')
  const designer = worker('designer', '2026-01-10', { name: 'Design dashboard' })
  const p = organize({
    id: 'alpha',
    agents: [second, third, first, owner, designer],
    past: [prior, older, concurrent],
  })
  assert.equal(p.leadId, 'owner')
  assert.equal(owner.manager, true)
  assert.equal(first.id, 'first')
  assert.equal(first.role, 'QA engineer')
  assert.equal(first.seatId, older.seatId)
  assert.deepEqual(first.predecessors, ['prior', 'old'])
  assert.deepEqual(second.predecessors, ['overlap'])
  assert.deepEqual(third.predecessors, [])
  assert.deepEqual(designer.predecessors, [])
  assert.equal(new Set(p.agents.map((a) => a.seatId)).size, p.agents.length)
  assert.notEqual(older.seatId, concurrent.seatId)
  assert.notEqual(
    organize({ id: 'beta', agents: [worker('old', '2026-01-01')] }).agents[0].seatId,
    older.seatId,
  )
})

test('retain genuine reporting chains, including completed teams and explicit demo labels', () => {
  const manager = { id: 'manager', name: 'A', role: 'Director', department: 'Studio' }
  const lead = { id: 'lead', name: 'B', parentId: 'manager', status: 'Working' }
  const report = {
    id: 'report',
    name: 'C',
    task: 'Plan TikTok campaign',
    parentId: 'lead',
    result: 'Storyboards ready',
  }
  const p = organize({ id: 'demo', demo: true, agents: [lead, manager], past: [report] })
  assert.equal(p.leadId, manager.id)
  assert.equal(manager.role, 'Director')
  assert.equal(manager.department, 'Studio')
  assert.equal(lead.parentId, manager.id)
  assert.equal(lead.manager, true)
  assert.equal(report.department, 'Marketing')
  assert.equal(report.marketing, true)
  assert.equal(report.summary, 'Storyboards ready')
  assert.equal(organize({ id: 'demo', agents: [lead], past: [manager, report] }).leadId, lead.id)
  assert.equal(organize({ id: 'demo', agents: [report], past: [manager, lead] }).leadId, null)
})

test('missing, foreign and cyclic links never invent managers', () => {
  const p = organize({
    id: 'alpha',
    agents: [
      { id: 'a', name: 'Lead', parentId: 'b' },
      { id: 'b', name: 'QA', parentId: 'a' },
      { id: 'c', name: 'Engineer', parentId: 'c' },
      { id: 'd', name: 'Project lead', parentId: 'other-project' },
    ],
  })
  assert.equal(p.leadId, null)
  assert.ok(p.agents.every((a) => !a.manager && !a.parentId))
})

test('T3 native tasks, provider handoffs, worktree paths, plans, progress and completed work', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'swarm-org-'))
  const previous = process.env.T3CODE_HOME
  process.env.T3CODE_HOME = root
  mkdirSync(join(root, 'userdata'))
  const db = new DatabaseSync(join(root, 'userdata', 'statev2.sqlite'))
  t.after(() => {
    db.close()
    if (previous === undefined) delete process.env.T3CODE_HOME
    else process.env.T3CODE_HOME = previous
    rmSync(root, { recursive: true, force: true })
  })
  db.exec(`CREATE TABLE projection_projects(project_id,title,workspace_root,created_at,archived_at,deleted_at);
    INSERT INTO projection_projects VALUES('alpha','Alpha','/alpha','today',null,null);
    CREATE TABLE orchestration_v2_projection_threads(thread_id,project_id,title,provider_instance_id,payload_json,updated_at,archived_at,deleted_at,created_at);
    INSERT INTO orchestration_v2_projection_threads VALUES
    ('owner','alpha','Ship release','codex','{"activeProviderThreadId":"pt1","worktreePath":"/worktrees/feature"}','2026-01-03',null,null,'2026-01-01'),
    ('native','alpha','Compare designs','codex','{}','2026-01-03',null,null,'2026-01-02'),
    ('done','alpha','API tests','claude','{"settledAt":"2026-01-03"}','2026-01-03',null,null,'2026-01-02'),
    ('fork','alpha','Side task','codex','{"lineage":{"relationshipToParent":"fork","parentThreadId":"owner"}}','2026-01-03',null,null,'2026-01-02'),
    ('child','alpha','Research','claude','{"lineage":{"relationshipToParent":"subagent","parentThreadId":"owner"}}','2026-01-03',null,null,'2026-01-02');
    CREATE TABLE orchestration_v2_projection_runs(run_id,thread_id,status,ordinal,requested_at);
    INSERT INTO orchestration_v2_projection_runs VALUES('r1','owner','running',1,'2026-01-01');
    CREATE TABLE orchestration_v2_projection_messages(thread_id,run_id,role,created_at,payload_json);
    INSERT INTO orchestration_v2_projection_messages VALUES
      ('owner','r1','user','2026-01-01','{"text":"Deliver a release"}'),
      ('owner','r1','assistant','2026-01-02','{"text":"Validating tests"}'),
      ('done','r2','assistant','2026-01-03','{"text":"Tests passed"}');
    CREATE TABLE orchestration_v2_projection_runtime_requests(thread_id,status,kind,runtime_request_id,created_at);
    CREATE TABLE orchestration_v2_projection_turn_items(thread_id,type,run_id,updated_at,payload_json);
    INSERT INTO orchestration_v2_projection_turn_items VALUES('owner','todo_list','r1','2026-01-01','{"steps":[{"status":"in_progress","text":"Deploy"}]}');
    CREATE TABLE orchestration_v2_projection_checkpoints(thread_id,status,captured_at,payload_json);
    CREATE TABLE orchestration_v2_projection_provider_threads(thread_id,payload_json);
    INSERT INTO orchestration_v2_projection_provider_threads VALUES
      ('owner','{"id":"pt1","nativeThreadRef":{"nativeId":"id1"},"contextUsage":{"usedTokens":550},"updatedAt":"2026-01-01"}'),
      ('owner','{"id":"pt2","nativeThreadRef":{"nativeId":"id2"},"updatedAt":"2026-01-02"}');
    CREATE TABLE orchestration_v2_projection_subagents(thread_id,child_thread_id,origin,status,payload_json,updated_at);
    INSERT INTO orchestration_v2_projection_subagents VALUES
      ('owner','native','provider_native','completed','{"result":"Old result"}','2026-01-01'),
      ('owner','native','provider_native','running','{"nativeTaskRef":{"nativeId":"call_test:id3"},"prompt":"Compare designs","progress":"Checking two variants"}','2026-01-03'),
      ('owner','done','app_owned','completed','{"prompt":"Test API","result":"Tests passed"}','2026-01-03');`)
  const { live, history } = await import('../server/t3.js')
  const { projects, exclude, error } = live()
  assert.equal(error, null)
  assert.deepEqual(exclude, new Set(['id1', 'id2', 'id3']))
  const p = organize(projects[0])
  assert.equal(p.leadId, 'owner')
  assert.equal(p.agents.length, 4)
  const find = (id) => p.agents.find((a) => a.id === id)
  const owner = find('owner')
  assert.equal(owner.worktreePath, '/worktrees/feature')
  assert.equal(owner.nativeId, 'id1')
  assert.equal(owner.usage, 550)
  assert.equal(owner.plan[0].text, 'Deploy')
  assert.equal(owner.task, 'Deliver a release')
  assert.equal(owner.summary, 'Validating tests')
  assert.equal(find('fork').parentId, null)
  assert.equal(find('child').parentId, 'owner')
  const native = find('native')
  assert.equal(native.status, 'Working')
  assert.equal(native.parentId, 'owner')
  assert.equal(native.nativeId, 'id3')
  assert.equal(native.result, '')
  assert.equal(native.reportProgress, 'Checking two variants')
  assert.match(native.readonlyReason, /manager/)
  assert.equal(p.past[0].result, 'Tests passed')
  assert.equal(p.past[0].parentId, 'owner')
  assert.match(p.past[0].readonlyReason, /ended/)
  assert.equal(history('done').messages[0].text, 'Tests passed')
})
