import { MetaFunction } from 'react-router'

import { TermsOfServicePage } from '~/components/pages/terms-of-service'
import { appName, withPageMeta } from '~/lib/constants/metadata'

export const meta: MetaFunction = () =>
  withPageMeta({
    title: `Terms of service · ${appName}`,
    description: `The terms for using ${appName}.`,
    path: '/terms',
  })

const TermsOfService = () => <TermsOfServicePage />

export default TermsOfService
