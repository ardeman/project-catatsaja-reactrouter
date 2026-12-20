import { MetaFunction } from 'react-router'

import { LandingPage } from '~/components/pages/landing'
import { appName, withPageMeta } from '~/lib/constants/metadata'

const title = `${appName}: notes, checklists, money and health in one place`
const description =
  "Write notes, keep checklists, track money in any currency and your family's health, end-to-end encrypted, and share them with the people you choose, on your phone and your computer. In English and Bahasa Indonesia."

// Rendered into the landing page's HTML at build time, for search engines
// and link previews.
export const meta: MetaFunction = () =>
  withPageMeta({ title, description, path: '/' })

const Landing = () => <LandingPage />

export default Landing
