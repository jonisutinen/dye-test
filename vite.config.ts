import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// The preview server sends the same headers as production, so the tests run under the real CSP.
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[]
}
// Link previews need a full address. Vercel names the production host for every build.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = { name: 'site', transformIndexHtml: (html: string) => html.replaceAll('%SITE%', host ? `https://${host}` : '') }

export default defineConfig({
  plugins: [vue(), site],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  preview: { headers: Object.fromEntries(headers[0]!.headers.map((h) => [h.key, h.value])) },
})
