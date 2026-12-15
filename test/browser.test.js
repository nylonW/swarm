import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { isolatedCity } from '../scripts/fixture.js'
import { existsSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { readFile } from 'node:fs/promises'
const browserPath = process.env.CHROMIUM || '/usr/bin/chromium'
test(
  'click into offices, review and direct agents, inspect deliverables and navigate large cities',
  { timeout: 120000, skip: !existsSync(browserPath) },
  async (t) => {
    const { url, close } = await isolatedCity()
    t.after(close)
    const b = await chromium.launch({ executablePath: browserPath })
    t.after(() => b.close())
    const page = await b.newPage({
      viewport: { width: 1366, height: 800 },
      locale: 'en-US',
      timezoneId: 'UTC',
    })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(7500)
    const click = async (name) => page.getByRole('button', { name, exact: true }).first().click()
    const visible = (text) => page.getByText(text, { exact: true }).first().waitFor()
    const enter = async (i) => {
      await page.locator('.building').nth(i).click()
      await page.locator('.office').waitFor()
    }
    await page.goto(url)
    await visible('No local T3 database found.')
    await click('City settings')
    await page.getByText('Demo city', { exact: true }).click()
    await click('Projects')
    assert.equal(await page.locator('.row.project').count(), 6)
    await click('Close')
    await enter(1)
    assert.equal(await page.locator('.stairs').count(), 0)
    assert.equal(await page.getByRole('button', { name: /hire|add project|appearance/i }).count(), 0)
    await page.locator('.desk').last().waitFor()
    assert.equal(await page.locator('.desk').count(), 6)
    await page.locator('.worker:not([data-pose="still"])').first().waitFor()
    assert.equal(await page.locator('.desk .mug').count(), 6)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForFunction(
      () => document.querySelectorAll('.worker[data-pose="still"]').length === 6,
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await click('Handbook')
    await click('New page')
    await page.getByPlaceholder('Page title').fill('Release policy')
    await page.getByLabel('Page content').fill('Test in staging first.')
    await page.getByLabel('Pin as project direction').check()
    await click('Save page')
    await click('Preview agent brief')
    await page
      .getByText(/Test in staging first/)
      .first()
      .waitFor()
    await click('Close')
    await click('Team')
    await page.getByLabel('Recipient').fill('@manager')
    await page
      .getByPlaceholder('Ask for an update or steer the work…')
      .fill('Please summarize the risks.')
    await click('Review message')
    await page.getByText('Milo', { exact: true }).last().waitFor()
    assert.equal(await page.locator('textarea').inputValue(), 'Please summarize the risks.')
    await click('Appreciate')
    assert.match(await page.locator('textarea').inputValue(), /Great work/)
    await click('Close')
    await click('HQ')
    await click('Call HQ meeting')
    await page.locator('.panel input[type=checkbox]').nth(1).check()
    await page.locator('.panel input[type=checkbox]').nth(2).check()
    await page.locator('textarea').fill('Review the pilot.')
    await click('Send agenda · 2')
    await page
      .getByText(/Demo recommendation/)
      .first()
      .waitFor()
    await click('Close')
    const report = await page.request.post(url + '/api/action', {
      data: {
        action: 'report',
        kind: 'checkpoint',
        title: 'Handoff review',
        body: 'Choose the next phase',
        project: 'demo-1',
        id: 'demo-1-0',
        options: ['Start a pilot'],
        evidence: ['tests passed'],
      },
    })
    assert.equal(report.status(), 200)
    await click('Inbox')
    await page.getByText('Handoff review', { exact: true }).click()
    await click('Start a pilot')
    await click('Send decision')
    await page
      .getByText(/Decision ·/)
      .first()
      .waitFor()
    await click('Close')
    await page.locator('.desk').first().click()
    await click('Fire & redirect')
    await page.locator('textarea').fill('Compare a phased migration with an immediate cutover.')
    await click('Replace avatar & redirect')
    await visible('Raised hand')
    await page.locator('textarea').fill('Compare three approaches.')
    await click('Answer')
    await visible('Checkpoint ready')
    await page.getByRole('dialog').getByRole('button', { name: 'Checkpoints', exact: true }).click()
    await visible('Awaiting approval')
    await click('Accept as final')
    await visible('Latest update')
    await page.locator('textarea').fill('Start with a small example.')
    await click('Steer')
    await visible('Checkpoint ready')
    await page.locator('textarea').fill('Check your assumptions!')
    await click('Yell')
    await visible('Correction sent')
    await click('History')
    await page
      .getByText(/Change direction/)
      .first()
      .waitFor()
    await click('Close')
    await click('City')
    await enter(2)
    await page.route('**/api/action', async (route) => {
      const body = route.request().postDataJSON()
      if (body.action !== 'history') return route.continue()
      const posts = Array.from({ length: 3 }, () => ({
        slides: ['First', 'Second', 'Third', 'Fourth', 'Fifth'],
        caption: 'Compare the newest designs',
      }))
      await route.fulfill({
        json: {
          messages: [
            { role: 'assistant', text: '\x60\x60\x60json\n' + JSON.stringify(posts) + '\n\x60\x60\x60' },
          ],
          checkpoints: [],
        },
      })
    })
    await click('Marketing office')
    await page.locator('.panel .row').first().click()
    await visible('TikTok slideshow')
    const download = page.waitForEvent('download', { timeout: 85000 })
    await click('MP4 + slides')
    const zip = unzipSync(await readFile(await (await download).path()))
    assert.equal(Object.keys(zip).length, 7)
    assert.ok(zip['reel.mp4'].length > 10000)
    assert.equal(Buffer.from(zip['reel.mp4']).subarray(4, 8).toString(), 'ftyp')
    const png = new DataView(zip['slide-01.png'].buffer, zip['slide-01.png'].byteOffset)
    assert.equal(png.getUint32(16), 1080)
    assert.equal(png.getUint32(20), 1920)
    await click('Close')
    await page.unroute('**/api/action')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.stairs').first().waitFor()
    assert.equal(await page.locator('.stairs').count(), 2)
    await click('Go to floor 1')
    assert.equal(await page.locator('.level:focus').getAttribute('aria-label'), 'Floor 1')
    await click('Go to floor 2')
    assert.equal(await page.locator('.level:focus').getAttribute('aria-label'), 'Floor 2')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await page.setViewportSize({ width: 1400, height: 840 })
    await page.route('**/api/state', async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      const project = json.projects[0],
        agent = project.agents[0]
      project.agents = Array.from({ length: 600 }, (_, i) => ({
        ...agent,
        id: 'demo-stress-' + i,
        name: 'Agent ' + i,
        seed: i,
      }))
      project.demo = false
      json.projects = [project]
      json.projects.push(
        ...Array.from({ length: 120 }, (_, i) => ({
          ...project,
          id: 'demo-other-' + i,
          name: 'Project ' + i,
          path: '/workspace/folder-' + i,
          agents: [],
          past:
            i === 118
              ? [{ ...agent, project: 'demo-other-118', settled: '2026-01-01', status: 'Settled' }]
              : [],
        })),
      )
      await route.fulfill({ json })
    })
    await page.reload()
    await enter(0)
    await page.locator('.desk').first().waitFor()
    assert.ok((await page.locator('.desk').count()) < 90)
    await page.getByPlaceholder('Find a desk…').fill('Agent 599')
    await visible('Agent 599')
    await click('City')
    assert.equal(await page.locator('.building').count(), 121)
    await click('Projects')
    await page.getByLabel('Find a project').fill('folder-119')
    await page.locator('.project').click()
    await visible('Project 119')
    await visible('No open T3 threads')
    await click('City')
    await click('Enter Project 118')
    await page.locator('.settled').first().click()
    await page.getByText(/Settled Jan/).waitFor()
    assert.equal(await page.locator('textarea').count(), 0)
    assert.deepEqual(errors, [])
  },
)
