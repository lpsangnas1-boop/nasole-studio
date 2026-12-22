import { defineConfig, loadEnv } from 'vite'
import { sharePages } from './scripts/share-pages.ts'

// The public address, from SITE_URL or from the host that builds the site.
const host = process.env
const site =
  loadEnv('production', process.cwd(), 'SITE_').SITE_URL ||
  host.VERCEL_PROJECT_PRODUCTION_URL ||
  (host.NETLIFY && host.URL) ||
  ''

export default defineConfig({
  plugins: [sharePages(site)],
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vendor',
              test: /node_modules[\\/]three[\\/]/,
              priority: 20,
            },
            {
              name: 'gsap-vendor',
              test: /node_modules[\\/]gsap[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
