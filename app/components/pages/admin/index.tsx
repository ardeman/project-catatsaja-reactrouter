import { useTranslation } from 'react-i18next'
import { Navigate, useSearchParams } from 'react-router'

import { LoadingSpinner } from '~/components/base/loading-spinner'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useGetStaff } from '~/lib/hooks/use-get-staff'

import { FeedbackReview } from './feedback'
import { Lookup } from './lookup'

export const AdminPage = () => {
  const { t } = useTranslation()
  const [searchParameters] = useSearchParams()
  const { data: staff, isLoading } = useGetStaff()
  useDocumentTitle(t('navigation.admin'))

  if (isLoading) return <LoadingSpinner />
  if (!staff)
    return (
      <Navigate
        to="/notes"
        replace
      />
    )

  return (
    <div className="flex min-h-fit flex-1 flex-col gap-4 p-4 md:gap-8 md:p-10">
      <div className="mx-auto grid w-full max-w-4xl gap-2 xl:max-w-6xl">
        <h1 className="text-3xl font-semibold">{t('navigation.admin')}</h1>
        <p className="text-muted-foreground">{t('staff.admin.description')}</p>
      </div>
      <div className="mx-auto grid w-full max-w-4xl items-start gap-6 xl:max-w-6xl">
        <Lookup key={searchParameters.get('email') ?? ''} />
        <FeedbackReview />
      </div>
    </div>
  )
}
