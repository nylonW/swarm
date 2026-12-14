import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { isolatedCity } from './fixture.js'

const city = await isolatedCity()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage({
    viewport: { width: 1366, height: 862 },
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'UTC',
  })
  page.setDefaultTimeout(7500)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const save = async (name, locator) => {
    await page.evaluate(() => document.fonts.ready)
    await page.mouse.move(0, 0)
    await locator.screenshot({
      path: 'docs/images/' + name + '.png',
      animations: 'disabled',
      caret: 'hide',
    })
  }
  await mkdir('docs/images', { recursive: true })
  await page.goto(city.url)
  await click('City settings')
  await page.getByText('Demo city', { exact: true }).click()
  await page.getByRole('button', { name: 'Enter Swarm HQ' }).waitFor()
  await page.waitForFunction(() => document.querySelectorAll('.scene .npc').length > 0)
  await save('city', page.locator('.app'))
  await click('Enter Swarm HQ')
  await page.locator('.desk').last().waitFor()
  await save('office', page.locator('.tower'))
  await page.setViewportSize({ width: 1280, height: 850 })
  await page.locator('.desk').first().click()
  await page.getByText(/I would open one office/).waitFor()
  await save('review', page.locator('.panel'))
  await click('Close')
  await click('HQ')
  await page.getByText('Headquarters', { exact: true }).waitFor()
  await save('headquarters', page.locator('.panel'))
} finally {
  await browser?.close()
  await city.close()
}
