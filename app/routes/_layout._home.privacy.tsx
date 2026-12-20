import { MetaFunction } from 'react-router'

import { PrivacyPolicyPage } from '~/components/pages/privacy-policy'
import { appName, withPageMeta } from '~/lib/constants/metadata'

export const meta: MetaFunction = () =>
  withPageMeta({
    title: `Privacy policy · ${appName}`,
    description: `How ${appName} handles your data: what is stored, who can read it, end-to-end encryption and the optional AI helpers.`,
    path: '/privacy',
  })

const PrivacyPolicy = () => <PrivacyPolicyPage />

export default PrivacyPolicy
