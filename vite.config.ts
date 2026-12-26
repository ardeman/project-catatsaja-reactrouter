import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

// Identifies this build. The app compares it with `/version.json` from the
// server to tell people a newer version has been deployed.
const buildId = process.env.GITHUB_SHA ?? String(Date.now())

const versionFile = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  applyToEnvironment: (environment) => environment.name === 'client',
  writeBundle({ dir: directory = 'build/client' }) {
    writeFileSync(
      path.join(directory, 'version.json'),
      JSON.stringify({ buildId }),
    )
  },
})

// Writes the build's /assets/ files into the service worker, which stores
// them all on install so every page opens offline. The animated emojis are
// left out: they are many megabytes, and a card shows its still emoji without
// them.
const precacheList = (): Plugin => ({
  name: 'precache-list',
  apply: 'build',
  applyToEnvironment: (environment) => environment.name === 'client',
  writeBundle({ dir: directory = 'build/client' }, bundle) {
    const isAnimatedEmoji = (file: string) => {
      const output = bundle[file]
      return (
        output.type === 'asset' &&
        output.originalFileNames.some((name) =>
          name.includes('assets/animated-emojis/'),
        )
      )
    }
    const files = Object.keys(bundle)
      .filter((file) => file.startsWith('assets/') && !isAnimatedEmoji(file))
      .map((file) => `/${file}`)
      .toSorted((a, b) => a.localeCompare(b))
    const workerPath = path.join(directory, 'sw.js')
    const placeholder = 'const PRECACHE = []'
    const worker = readFileSync(workerPath, 'utf8')
    if (!worker.includes(placeholder))
      throw new Error(`${placeholder} is missing from public/sw.js`)
    writeFileSync(
      workerPath,
      worker.replace(
        placeholder,
        () => `const PRECACHE = ${JSON.stringify(files)}`,
      ),
    )
  },
})

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), versionFile(), precacheList()],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
    // Milkdown uses Vue internally; keep Vue's default feature flags explicit.
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Shared icons and UI primitives otherwise become dozens of tiny
          // requests on public pages. Keep feature modules dynamically split.
          groups: [
            {
              name: 'icons',
              test: /node_modules[\\/]lucide-react[\\/]/,
            },
            {
              name: 'ui-primitives',
              test: /node_modules[\\/](@radix-ui|@floating-ui)[\\/]/,
            },
            {
              name: 'public-ui',
              test: /app[\\/]components[\\/](?:ui[\\/](?:button|card|dialog|dropdown-menu|label)\.tsx|base[\\/](?:card|category-bar|category-icon|health-status|sex-icon|loading-spinner|logo|modal|mode-toggle|language-selector|install-app|preview-card)[\\/])/,
            },
          ],
        },
      },
    },
  },
  // Development: scan every route at start-up, so all dependencies are
  // prepared before the first page loads. Otherwise opening a page that
  // uses a new one makes the dev server rebuild and reload mid-load (and a
  // first visit on a fresh checkout, as in CI, comes up empty).
  optimizeDeps: {
    entries: ['app/entry.client.tsx', 'app/root.tsx', 'app/routes/**/*.tsx'],
  },
})
