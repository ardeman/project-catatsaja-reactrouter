// Pure helpers for reading a link with Gemini (`app/apis/ai/link-content.ts`).

// What Gemini answers when the page has nothing to use.
const NOTHING = 'NO_CONTENT'

// The link as typed or pasted, made whole ("example.com/page" gets https://),
// or undefined when it isn't a web address anyone could open.
export const parseLink = (text: string): string | undefined => {
  const value = text.trim()
  if (!value || /\s/.test(value)) return undefined
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
  let url
  try {
    url = new URL(hasScheme ? value : `https://${value}`)
  } catch {
    return undefined
  }
  const isWeb = url.protocol === 'https:' || url.protocol === 'http:'
  // A name and password in the link must not leave the device.
  if (!isWeb || url.username || url.password) return undefined
  // A public host has a dot and a named top level (no "localhost", no IP).
  return /\.[a-z][a-z\d-]+$/i.test(url.hostname) ? url.href : undefined
}

// Gemini's plain-text answer: a "TITLE: …" line, then the content. (Not JSON,
// as the other features ask for: Google doesn't document JSON answers
// together with reading a link.)
export const parseLinkAnswer = (answer: string, kind: 'text' | 'list') => {
  const unfenced = answer
    .trim()
    .replace(/^```(?:markdown|md|text)?\n([\s\S]*)\n```$/, '$1')
  const match = /^\W*TITLE:\W*?([^\n]*)(?:\n|$)/m.exec(unfenced)
  const title = match ? match[1].replaceAll('*', '').trim() : ''
  const body = (
    match ? unfenced.slice(match.index + match[0].length) : unfenced
  ).trim()
  if (!body || body.includes(NOTHING)) return { title: '', text: '' }
  const text =
    kind === 'list'
      ? body
          .split(/\r?\n/)
          .map((line) =>
            line
              .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
              .replace(/^\[[ x]?\]\s*/i, '')
              .trim(),
          )
          .filter(Boolean)
          .join('\n')
      : // A page's images would load from its site each time the note opens.
        body.replaceAll(/!\[[^\]]*\]\([^)]*\)/g, '').trim()
  return { title, text }
}

// The page's address as a Markdown link, named by its site.
export const toSourceLink = (link: string) => {
  const { hostname } = new URL(link)
  const target = link.replaceAll('(', '%28').replaceAll(')', '%29')
  return `[${hostname.replace(/^www\./, '')}](${target})`
}
