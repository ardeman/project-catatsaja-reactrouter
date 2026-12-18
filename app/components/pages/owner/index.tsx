import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'

import { LoadingSpinner } from '~/components/base/loading-spinner'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useGetStaff } from '~/lib/hooks/use-get-staff'

import { Accounts } from './accounts'
import { Admins } from './admins'
import { Audit } from './audit'
import { Maintenance } from './maintenance'
import { Overview } from './overview'

export const OwnerPage = () => {
  const { t } = useTranslation()
  const { data: staff, isLoading } = useGetStaff()
  useDocumentTitle(t('navigation.owner'))

  if (isLoading) return <LoadingSpinner />
  if (staff?.role !== 'owner')
    return (
      <Navigate
        to={staff ? '/admin' : '/notes'}
        replace
      />
    )

  return (
    <div className="flex min-h-fit flex-1 flex-col gap-4 p-4 md:gap-8 md:p-10">
      <div className="mx-auto grid w-full max-w-4xl gap-2">
        <h1 className="text-3xl font-semibold">{t('navigation.owner')}</h1>
        <p className="text-muted-foreground">{t('staff.owner.description')}</p>
      </div>
      <div className="mx-auto grid w-full max-w-4xl gap-4">
        <Overview />
        <Accounts />
        <Maintenance />
        <Admins />
        <Audit />
      </div>
    </div>
  )
}
