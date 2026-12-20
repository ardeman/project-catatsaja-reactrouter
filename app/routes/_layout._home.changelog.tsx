import { MetaFunction } from 'react-router'

import { ChangelogPage } from '~/components/pages/changelog'
import { appName, withPageMeta } from '~/lib/constants/metadata'

export const meta: MetaFunction = () =>
  withPageMeta({
    title: `Changelog · ${appName}`,
    description: `What's new in ${appName}: new features, improvements and fixes.`,
    path: '/changelog',
  })

const Changelog = () => <ChangelogPage />

export default Changelog
