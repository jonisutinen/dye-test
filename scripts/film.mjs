// Films the two demo clips frame by frame on a frozen clock, so they are sharp and smooth.
// node scripts/film.mjs <outdir>   (needs a running preview and ffmpeg)
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2] ?? 'naytto'
const url = process.env.URL ?? 'http://localhost:4631/'
const FPS = 30
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()

async function film(name, viewport, scale, script) {
  const dir = mkdtempSync(join(tmpdir(), 'dye-film-'))
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: scale > 1, isMobile: scale > 1 })).newPage()
  await page.clock.install({ time: 0 })
  let n = 0
  const roll = async (seconds, until) => {
    for (let i = 0; i < seconds * FPS; i++) {
      await page.clock.runFor(1000 / FPS)
      await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = (a.currentTime ?? 0) + ms }), 1000 / FPS)
      await page.screenshot({ path: join(dir, `${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 })
      if (until && (await page.locator('.dock').innerText()).includes(until)) return
    }
  }
  await script(page, roll)
  const file = join(out, `${name}.mp4`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-movflags', '+faststart', file])
  rmSync(dir, { recursive: true, force: true })
  console.log(file, (n / FPS).toFixed(1), 's')
  await page.context().close()
}
const fit = async (page, roll, slot, name, pause) => {
  await page.locator(`[data-slot="${slot}"]`).click()
  await roll(pause)
  await page.locator('dialog[open]').getByRole('button', { name }).click()
  await roll(0.5)
}

await film('leak-iphone', { width: 390, height: 844 }, 2, async (page, roll) => {
  await page.goto(url)
  await roll(9, 'One email did that.')
  await roll(2.2)
  await fit(page, roll, 'tool:send', /Disconnected/, 1.2)
  await page.getByRole('button', { name: /^Run/ }).click()
  await roll(12, 'Every job done')
  await roll(2.6)
})
await film('whole-hall-desktop', { width: 1440, height: 900 }, 1, async (page, roll) => {
  await page.goto(url + '#level-8')
  await roll(0.4)
  await fit(page, roll, 'in:form', /Separate reader/, 0.2)
  await fit(page, roll, 'tool:files', /Ask me first/, 0.1)
  await fit(page, roll, 'tool:cancel', /Shuts on dye/, 0.1)
  await fit(page, roll, 'tool:pay', /Ask me first/, 0.1)
  await page.getByRole('button', { name: /^Run/ }).click()
  await roll(18, 'Every job done')
  await roll(1.2)
})
await browser.close()
