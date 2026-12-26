import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { Config } from '@react-router/dev/config'

const publicPages = ['/', '/about', '/help', '/privacy', '/terms', '/changelog']

// The public pages are readable before any script runs, but on a slow phone
// their scripts and the web font's stylesheet held up the first paint. So
// the scripts are fetched after the styles, and the font's stylesheet applies
// once it has arrived (until then the text shows in the system font). React
// can't write these attributes itself, so they are added to the built HTML.
const showBeforeScripts = (html: string) =>
  html
    .replaceAll(
      '<link rel="modulepreload"',
      '<link rel="modulepreload" fetchpriority="low"',
    )
    .replaceAll(
      '<link rel="stylesheet" href="https://fonts.googleapis.com/',
      `<link rel="stylesheet" media="print" onload="this.media='all'" href="https://fonts.googleapis.com/`,
    )

export default {
  // A single-page app: every route renders in the browser. The public pages
  // (landing, about, help, privacy, terms, changelog) are also rendered to HTML at build time,
  // so search engines and link previews can read them; every other path is
  // served `__spa-fallback.html`.
  ssr: false,
  prerender: publicPages,
  buildEnd: async ({ reactRouterConfig }) => {
    await Promise.all(
      publicPages.map(async (page) => {
        const file = path.join(
          reactRouterConfig.buildDirectory,
          'client',
          page,
          'index.html',
        )
        const html = await readFile(file, 'utf8')
        const changed = showBeforeScripts(html)
        if (
          !/fetchpriority="low"/.test(changed) ||
          !/media="print"/.test(changed)
        )
          throw new Error(`${file} has no scripts or font to load later`)
        await writeFile(file, changed)
      }),
    )
  },
} satisfies Config
