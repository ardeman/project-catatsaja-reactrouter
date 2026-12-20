import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  listReferralShares,
  markReferralPaid,
  TStaffReferralShare,
} from '~/apis/referral'
import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { useToast } from '~/lib/hooks/use-toast'
import { getErrorMessage } from '~/lib/utils/firebase-error'

const rupiah = (language: string, amount: number) =>
  new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)

export const Referrals = () => {
  const { t, i18n } = useTranslation()
  const { toast } = useToast()
  const [shares, setShares] = useState<TStaffReferralShare[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const load = async () => {
    const result = await listReferralShares()
    setShares(result.shares)
  }

  useEffect(() => {
    let isCurrent = true
    void listReferralShares()
      .then((result) => {
        if (isCurrent) setShares(result.shares)
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [toast])

  const pay = async (orderId: string) => {
    try {
      await markReferralPaid(orderId)
      await load()
      toast({ description: t('staff.referrals.paidToast') })
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.referrals.title')}
          <Hint
            label={t('actions.about', { name: t('staff.referrals.title') })}
          >
            {t('staff.referrals.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : shares.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('staff.referrals.empty')}
          </p>
        ) : (
          <ul className="grid gap-3">
            {shares.map((share) => (
              <li
                key={share.orderId}
                className="grid gap-1 rounded-md border p-3 text-sm"
              >
                <p className="font-medium">
                  {share.referrerEmail} · {rupiah(i18n.language, share.share)}
                </p>
                <p className="text-muted-foreground">
                  {t('staff.referrals.buyer', {
                    email: share.buyerEmail,
                    months: share.months,
                  })}
                </p>
                <p>{t(`staff.referrals.status.${share.status}`)}</p>
                {share.status === 'payable' && (
                  <Button
                    type="button"
                    className="w-fit"
                    onClick={() => void pay(share.orderId)}
                  >
                    {t('staff.referrals.markPaid')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
