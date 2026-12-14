import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('T3 owns every project and desk, Swarm only directs existing threads', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'swarm-unit-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  process.env.SWARM_DATA = root
  process.env.T3CODE_HOME = root
  process.env.T3_BIN = join(root, 'fake-t3')
  writeFileSync(
    process.env.T3_BIN,
    `#!/usr/bin/env node
 const fs=require('node:fs')
 fs.appendFileSync(process.env.SWARM_DATA+'/calls',JSON.stringify({args:process.argv.slice(2),text:fs.readFileSync(0,'utf-8')})+'\\n')
 console.log(JSON.stringify({threadId:'worker'}))`,
    { mode: 0o700 },
  )
  const calls = () =>
    readFileSync(join(root, 'calls'), 'utf-8')
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
  mkdirSync(join(root, 'userdata'))
  const db = new DatabaseSync(join(root, 'userdata', 'statev2.sqlite'))
  db.exec(`CREATE TABLE projection_projects(project_id,title,workspace_root,created_at,archived_at,deleted_at);
 INSERT INTO projection_projects VALUES('alpha','Alpha','/alpha','today',null,null),('beta','Beta','/beta','today',null,null);
 CREATE TABLE orchestration_v2_projection_threads(thread_id,project_id,title,provider_instance_id,payload_json,updated_at,archived_at,deleted_at,created_at);
 INSERT INTO orchestration_v2_projection_threads VALUES('worker','alpha','Planner','codex','{"modelSelection":{"model":"gpt-6.3-astra"}}','',null,null,'');
 CREATE TABLE orchestration_v2_projection_runs(run_id,thread_id,status,ordinal,requested_at);
 INSERT INTO orchestration_v2_projection_runs VALUES('r1','worker','running',1,''),('r2','worker','cancelled',2,'');
 CREATE TABLE orchestration_v2_projection_messages(thread_id,run_id,role,created_at,payload_json);
 CREATE TABLE orchestration_v2_projection_runtime_requests(thread_id,status,kind,runtime_request_id,created_at);
 CREATE TABLE orchestration_v2_projection_turn_items(thread_id,type,run_id,updated_at,payload_json);
 CREATE TABLE orchestration_v2_projection_checkpoints(thread_id,status,captured_at,payload_json);
 INSERT INTO projection_projects VALUES('scratch','No project','${root}/scratch','today',null,null),('gone','Archived','/archive','today','yesterday',null);
 INSERT INTO orchestration_v2_projection_checkpoints VALUES('worker','saved','today','{"files":[{"path":"index.html","additions":1}]}');
 INSERT INTO orchestration_v2_projection_turn_items VALUES('worker','todo_list','r1','today','{"steps":[{"status":"in_progress","text":"Planning"}]}');`)
  const { snapshot, action } = await import('../server/store.js')
  const { vendor } = await import('../server/t3.js')
  assert.deepEqual(['gemini-4-neon', 'claudeAgent', 'gpt', 'gemini', 'local'].map(vendor), [
    'NEON',
    'Claude',
    'OpenAI',
    'Gemini',
    'Other',
  ])
  const current = () => snapshot().projects.find((p) => p.id === 'alpha')
  const before = current().agents[0]
  assert.equal(before.status, 'Working')
  const agent = { project: 'alpha', id: 'worker' }
  await action({ ...agent, action: 'redirect', message: 'Research alternatives before writing.' })
  assert.deepEqual(calls()[0].args, ['thread', 'send', 'worker', '-', '--json'])
  assert.match(calls()[0].text, /Research alternatives/)
  assert.match(calls()[0].text, /CHECKPOINT/)
  assert.equal(current().agents[0].id, before.id)
  assert.notEqual(current().agents[0].seed, before.seed)
  const history = await action({ ...agent, action: 'history' })
  assert.equal(history.steps[0].text, 'Planning')
  assert.equal(history.checkpoints[0].files[0].path, 'index.html')
  assert.deepEqual(
    snapshot()
      .projects.filter((p) => !p.demo)
      .map((p) => p.id)
      .sort(),
    ['alpha', 'beta', 'scratch'],
  )
  await action({ ...agent, action: 'yell', message: 'Fix this first.' })
  assert.match(calls().at(-1).text, /Urgent correction.*Fix this first/)
  await action({ ...agent, action: 'message', message: 'Please verify.' })
  assert.equal(calls().at(-1).text, 'Please verify.')
  for (const actionName of ['add', 'hire', 'appearance', 'campaign', 'meet', 'note'])
    await assert.rejects(action({ ...agent, action: actionName }), /Unsupported action/)
  assert.equal(calls().length, 3)
  db.exec(`UPDATE orchestration_v2_projection_runs SET status='completed' WHERE run_id='r1';
 INSERT INTO orchestration_v2_projection_runs VALUES('r3','worker','completed',3,'2999');
 INSERT INTO orchestration_v2_projection_messages VALUES('worker','r3','assistant','1','{"text":"[QUESTION] Which option?"}')`)
  assert.equal(current().agents[0].status, 'Question')
  await action({ ...agent, action: 'answer', run: 'r3', message: 'Compare both.' })
  assert.equal(calls().at(-1).text, 'Compare both.')
  db.exec(
    `UPDATE orchestration_v2_projection_messages SET payload_json='{"text":"[CHECKPOINT] Draft 1"}'`,
  )
  assert.equal(current().agents[0].status, 'Review')
  await assert.rejects(action({ ...agent, action: 'approve', run: 'r1' }), /checkpoint has changed/)
  await action({ ...agent, action: 'finish', run: 'r3' })
  assert.equal(current().agents[0].status, 'Idle')
  await assert.rejects(
    action({ ...agent, action: 'redirect', project: 'beta', message: 'No cross-project changes' }),
  )
  db.exec(`INSERT INTO orchestration_v2_projection_runtime_requests VALUES('worker','pending','user_input','req1','today');
  INSERT INTO orchestration_v2_projection_turn_items VALUES('worker','user_input_request','r3','today','{"requestId":"req1","questions":[{"id":"q","question":"Which?","options":[{"label":"A"}]}]}');`)
  assert.equal(current().agents[0].status, 'Question')
  const pending = await action({ ...agent, action: 'history' })
  assert.equal(pending.questions[0].options[0].label, 'A')
  await assert.rejects(action({ ...agent, action: 'message', message: 'Test' }), /current T3 question/)
  await assert.rejects(
    action({ ...agent, action: 'answer', run: 'r3', requestId: 'old', message: 'Test' }),
  )
  await action({ ...agent, action: 'answer', run: 'r3', requestId: pending.requestId, message: 'A' })
  assert.equal(calls().at(-1).text, 'A')
  db.exec(`UPDATE orchestration_v2_projection_runtime_requests SET kind='command_approval';
  INSERT INTO orchestration_v2_projection_threads VALUES('new','alpha','TikTok marketing','claude','{}','today',null,null,'today');`)
  assert.ok(current().agents.find((a) => a.id === 'new').marketing)
  await assert.rejects(action({ ...agent, action: 'message', message: 'Test' }), /approval/)
  db.exec(
    `UPDATE orchestration_v2_projection_threads SET payload_json='{"settledAt":"2026-01-01"}' WHERE thread_id='worker'`,
  )
  assert.equal(current().agents.length, 1)
  assert.equal(current().past[0].id, 'worker')
  await assert.rejects(action({ ...agent, action: 'redirect', message: 'Test' }), /unavailable/)
  assert.equal((await action({ ...agent, action: 'history' })).checkpoints.length, 1)
  assert.ok(calls().every((c) => c.args.join(' ') === 'thread send worker - --json'))
  db.exec(`UPDATE orchestration_v2_projection_threads SET payload_json='{}' WHERE thread_id='worker';
  DELETE FROM orchestration_v2_projection_runtime_requests;`)
  await action({
    action: 'knowledge',
    op: 'save',
    project: 'alpha',
    title: 'Release policy',
    body: 'Verify in staging first',
    pinned: true,
  })
  const report = await action({
    ...agent,
    action: 'report',
    kind: 'checkpoint',
    title: 'Ready to ship',
    body: 'All green',
    evidence: ['test.log'],
  })
  await action({ ...agent, action: 'message', message: 'Check the release.' })
  assert.match(calls().at(-1).text, /Verify in staging first/)
  db.exec("INSERT INTO orchestration_v2_projection_runs VALUES('r4','worker','running',4,'3000')")
  const count = calls().length
  const decision = { ...agent, action: 'decide', reportId: report.id, message: 'Please continue.' }
  await assert.rejects(action(decision), /assignment changed/)
  await action({ ...decision, local: true })
  assert.equal(calls().length, count)
  db.close()
})
