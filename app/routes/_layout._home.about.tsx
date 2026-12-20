import { MetaFunction } from 'react-router'

import { AboutPage } from '~/components/pages/about'
import { appName, withPageMeta } from '~/lib/constants/metadata'

export const meta: MetaFunction = () =>
  withPageMeta({
    title: `About · ${appName}`,
    description: `The story behind ${appName}, who makes it and what it promises: the core stays free, and your data stays yours.`,
    path: '/about',
  })

const About = () => <AboutPage />

export default About
