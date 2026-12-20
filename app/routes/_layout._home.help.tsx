import { MetaFunction } from 'react-router'

import { HelpPage } from '~/components/pages/help'
import { appName, withPageMeta } from '~/lib/constants/metadata'

export const meta: MetaFunction = () =>
  withPageMeta({
    title: `How to use · ${appName}`,
    description: `How to use ${appName}: notes, tasks, finances, health logs, medicines, sharing, encryption and the AI helpers.`,
    path: '/help',
  })

const Help = () => <HelpPage />

export default Help
