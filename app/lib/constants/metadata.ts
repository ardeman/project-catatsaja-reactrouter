import { LinksFunction, MetaDescriptor, MetaFunction } from 'react-router'

export const appName = 'Catat Saja'
// Where people write about their data (privacy policy).
export const contactEmail = 'mail@ardeman.com'
// Icons come from scripts/icon/logo.svg (`pnpm generate:icons`). The app
// and the browser tab follow the app's theme with the logo that stands out
// on it: the dark tile on light pages, the light tile on dark ones (the tab's
// icon is set by ThemeHead and ThemeProvider, like theme-color;
// /favicon.ico is the fallback). Installed icons stay dark; iOS rounds its
// full-bleed one itself.
export const logos = { light: '/logo-dark.svg', dark: '/logo-light.svg' }
export const favicons = {
  light: '/favicon-32x32.png',
  dark: '/favicon-32x32-light.png',
}
const appleIcon = '/apple-touch-icon.png'
export const author = 'Ardeman'
// The author's portfolio, linked from the About page.
export const authorUrl = 'https://ardeman.com'
// Browser and installed-app bars match the page background.
export const themeColor = '#ffffff'
export const themeColors = { light: themeColor, dark: '#0c0a09' }
export const appDescription =
  'Write notes, keep checklists, track your money and health, and share them with the people you choose.'
export const siteUrl = 'https://catatsaja.ardeman.com'
// Landscape picture for chat and social previews (`pnpm generate:og`).
// A square icon is shown as a huge tile in those previews.
const ogImage = `${siteUrl}/og.png`
const ogImageAlt =
  'Catat Saja: notes, checklists, money and health on the landing page'
const manifest = '/site.webmanifest'
export const githubUser = 'ardeman'
export const githubRepository = 'project-catatsaja-reactrouter'

// Tags every page needs; a route's own `meta` replaces the root's, so
// routes with their own meta add these through `withAppMeta`.
const appMeta: MetaDescriptor[] = [
  { name: 'author', content: author },
  // Installed on an iPhone or iPad home screen, open without browser bars.
  { name: 'mobile-web-app-capable', content: 'yes' },
  { name: 'apple-mobile-web-app-capable', content: 'yes' },
  { name: 'apple-mobile-web-app-title', content: appName },
  // The status bar is see-through in both themes, so the page runs under it
  // and iOS blurs it softly there (content starts below that, `--top-inset`
  // in tailwind.css). iOS reads this only from the page's
  // first HTML, never from a tag a script adds.
  {
    name: 'apple-mobile-web-app-status-bar-style',
    content: 'black-translucent',
  },
]

export const withAppMeta = (routeMeta: MetaDescriptor[]): MetaDescriptor[] => [
  ...routeMeta,
  ...appMeta,
]

// Open Graph and Twitter tags so a pasted link shows the title, the
// description and the landscape picture, not the square app icon.
const linkPreviewMeta = (
  title: string,
  description: string,
  url: string,
): MetaDescriptor[] => [
  { property: 'og:type', content: 'website' },
  { property: 'og:site_name', content: appName },
  { property: 'og:url', content: url },
  { property: 'og:title', content: title },
  { property: 'og:description', content: description },
  { property: 'og:image', content: ogImage },
  { property: 'og:image:type', content: 'image/png' },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  { property: 'og:image:alt', content: ogImageAlt },
  { name: 'twitter:card', content: 'summary_large_image' },
  { name: 'twitter:title', content: title },
  { name: 'twitter:description', content: description },
  { name: 'twitter:image', content: ogImage },
]

// Title, description, canonical URL and link-preview tags for a public page.
export const withPageMeta = ({
  title,
  description,
  path,
}: {
  title: string
  description: string
  path: string
}): MetaDescriptor[] => {
  const url = `${siteUrl}${path === '/' ? '/' : path}`
  return withAppMeta([
    { title },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: url },
    ...linkPreviewMeta(title, description, url),
  ])
}

export const meta: MetaFunction = () =>
  withAppMeta([
    { title: appName },
    { name: 'description', content: appDescription },
    ...linkPreviewMeta(appName, appDescription, `${siteUrl}/`),
  ])

export const links: LinksFunction = () => [
  { rel: 'apple-touch-icon', href: appleIcon },
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap',
  },
  {
    rel: 'manifest',
    href: manifest,
  },
]
