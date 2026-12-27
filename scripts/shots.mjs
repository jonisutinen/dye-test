// Takes the review screenshots. Usage: node scripts/shots.mjs <outdir>  (needs `npm run preview`)
import { chromium, webkit, devices } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = process.argv[2] ?? 'naytto'
const url = process.env.URL ?? 'http://localhost:4631/'
mkdirSync(out, { recursive: true })
const phone = await webkit.launch()
const desk = await chromium.launch()
const fitting = async (page, slot, name) => {
  await page.click(`[data-slot="${slot}"]`)
  await page.locator('dialog[open]').getByRole('button', { name }).click()
}
for (const scheme of ['light', 'dark']) {
  for (const [kind, browser, opts] of [
    ['desktop', desk, { viewport: { width: 1440, height: 900 } }],
    ['iphone', phone, { ...devices['iPhone 14'], viewport: { width: 390, height: 844 } }],
  ]) {
    const page = await (await browser.newContext({ ...opts, colorScheme: scheme })).newPage()
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
    page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()))
    const shot = (n, full = false) => page.screenshot({ path: `${out}/${kind}-${scheme}-${n}.png`, fullPage: full })
    await page.goto(url)
    await page.waitForTimeout(1500)
    await shot('1-first-seconds')
    await page.getByText('One email did that.').waitFor()
    await shot('2-leak')
    await page.click('[data-slot="tool:send"]')
    await page.waitForTimeout(150)
    await shot('3-fittings')
    await page.keyboard.press('Escape')
    await page.goto(url + '#level-2'); await page.reload()
    await fitting(page, 'in:inbox', /Phrase filter/)
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Run the day' }).click()
    await page.getByText('Stopped at Email').first().waitFor()
    await page.waitForTimeout(400)
    await shot('4-filter-stops-one')
    await page.getByText(/dye got out|Dye got out/).first().waitFor()
    await shot('5-lost')
    await page.goto(url + '#level-8'); await page.reload()
    await page.waitForTimeout(300)
    await shot('6-level-8')
    for (const [s, n] of [['in:form', /Separate reader/], ['tool:files', /Ask me first/], ['tool:cancel', /Shuts on dye/], ['tool:pay', /Ask me first/]]) await fitting(page, s, n)
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Run the day' }).click()
    await page.waitForTimeout(200)
    await page.getByRole('button', { name: 'Skip ahead' }).click()
    await page.getByText('Every job done').first().waitFor()
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(200)
    await shot('7-solved')
    await shot('8-full', true)
    await page.context().close()
  }
}
await phone.close(); await desk.close()
