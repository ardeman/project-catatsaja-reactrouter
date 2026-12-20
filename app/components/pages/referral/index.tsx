import { Copy, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ensureReferralCode, getMyReferral, TMyReferral } from '~/apis/referral'
import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { useScreenGuide } from '~/components/base/screen-guide'
import { Button as UIButton } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { useAuthUser } from '~/lib/hooks/use-auth-user'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useToast } from '~/lib/hooks/use-toast'
import { getErrorMessage } from '~/lib/utils/firebase-error'
import { referralLink } from '~/lib/utils/referral'

const shareTargets = (link: string, title: string, text: string) => {
  const url = encodeURIComponent(link)
  const message = encodeURIComponent(text)
  return [
    {
      key: 'whatsapp',
      href: `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`,
    },
    {
      key: 'telegram',
      href: `https://t.me/share/url?url=${url}&text=${message}`,
    },
    { key: 'x', href: `https://x.com/intent/post?text=${message}&url=${url}` },
    {
      key: 'facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    },
    {
      key: 'email',
      href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${link}`)}`,
    },
  ] as const
}

const rupiah = (language: string, amount: number) =>
  new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)

export const ReferralPage = () => {
  const { t, i18n } = useTranslation()
  const { toast } = useToast()
  const { data: user } = useAuthUser()
  useDocumentTitle(t('navigation.referral'))
  useScreenGuide('referral')
  const [data, setData] = useState<TMyReferral>()
  const [isLoading, setIsLoading] = useState(true)
  // Firefox and some desktop browsers have no share sheet: a menu of apps
  // takes its place.
  const [canShareNatively] = useState(() => 'share' in navigator)

  useEffect(() => {
    if (!user) return
    let isCurrent = true
    void (async () => {
      try {
        await ensureReferralCode()
        const referral = await getMyReferral()
        if (isCurrent) setData(referral)
      } catch (error: unknown) {
        if (!isCurrent) return
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    })()
    return () => {
      isCurrent = false
    }
  }, [user, toast])

  const link = data?.code ? referralLink(data.code) : ''

  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      toast({ description: t('referral.copied') })
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    }
  }

  const share = async () => {
    if (!link) return
    try {
      await navigator.share({
        title: t('referral.shareTitle'),
        text: t('referral.shareText'),
        url: link,
      })
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      await copy()
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4 p-4 md:gap-6 md:p-10">
      <div className="grid gap-2">
        <h1 className="text-3xl font-semibold">{t('referral.title')}</h1>
        <p className="text-muted-foreground">{t('referral.description')}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1">
            {t('referral.linkTitle')}
            <Hint label={t('actions.about', { name: t('referral.linkTitle') })}>
              {t('referral.linkHint')}
            </Hint>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p
            className="rounded-md border bg-muted/40 px-3 py-2 text-sm break-all"
            data-guide="referral-link"
          >
            {isLoading ? t('loading') : link || '—'}
          </p>
          <div className="flex flex-wrap gap-2">
            {canShareNatively ? (
              <Button
                type="button"
                onClick={() => void share()}
                disabled={!link}
                data-guide="referral-share"
              >
                <Share2 />
                {t('referral.share')}
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <UIButton
                    type="button"
                    disabled={!link}
                    data-guide="referral-share"
                  >
                    <Share2 />
                    {t('referral.share')}
                  </UIButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="glass-surface"
                >
                  {shareTargets(
                    link,
                    t('referral.shareTitle'),
                    t('referral.shareText'),
                  ).map(({ key, href }) => (
                    <DropdownMenuItem
                      key={key}
                      asChild
                    >
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t(`referral.targets.${key}`)}
                      </a>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() => void copy()}
              disabled={!link}
            >
              <Copy />
              {t('referral.copy')}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('referral.rewardsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <p>{t('referral.rewardsDays', { days: data?.days ?? 7 })}</p>
          <p>{t('referral.rewardsShare', { percent: data?.percent ?? 20 })}</p>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-muted-foreground">{t('referral.invited')}</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {data?.invited ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t('referral.rewarded')}
              </dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {data?.rewarded ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('referral.holding')}</dt>
              <dd className="font-semibold tabular-nums">
                {rupiah(i18n.language, data?.holding ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('referral.payable')}</dt>
              <dd className="font-semibold tabular-nums">
                {rupiah(i18n.language, data?.payable ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('referral.paid')}</dt>
              <dd className="font-semibold tabular-nums">
                {rupiah(i18n.language, data?.paid ?? 0)}
              </dd>
            </div>
          </dl>
          {data?.people.length ? (
            <ul className="grid gap-1">
              {data.people.map((person, index) => (
                <li key={`${person.name}-${index}`}>
                  {person.name || t('referral.someone')}
                  {' · '}
                  {t(
                    person.rewarded
                      ? 'referral.personRewarded'
                      : 'referral.personWaiting',
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{t('referral.empty')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
