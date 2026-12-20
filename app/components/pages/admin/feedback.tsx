import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  listFeedbackImages,
  listOpenFeedback,
  reviewFeedback,
  TFeedbackReport,
} from '~/apis/feedback'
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

export const FeedbackReview = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [reports, setReports] = useState<TFeedbackReport[]>([])
  const [images, setImages] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState<string>()

  const load = async () => {
    setReports(await listOpenFeedback())
  }

  useEffect(() => {
    let isCurrent = true
    void listOpenFeedback()
      .then((open) => {
        if (isCurrent) setReports(open)
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      })
    return () => {
      isCurrent = false
    }
  }, [toast])

  const show = async (id: string) => {
    if (Object.hasOwn(images, id)) return
    try {
      const data = await listFeedbackImages(id)
      setImages((current) => ({ ...current, [id]: data }))
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    }
  }

  const review = async (id: string, isValid: boolean) => {
    setBusy(id)
    try {
      await reviewFeedback(id, isValid)
      await load()
      toast({
        description: t(
          isValid ? 'feedback.markedValid' : 'feedback.markedDeclined',
        ),
      })
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('feedback.reviewTitle')}
          <Hint label={t('actions.about', { name: t('feedback.reviewTitle') })}>
            {t('feedback.reviewHint')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {reports.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('feedback.reviewEmpty')}
          </p>
        ) : (
          reports.map((report) => (
            <article
              key={report.id}
              className="grid gap-2 rounded-md border p-3 text-sm"
            >
              <p className="font-medium">{report.title}</p>
              <p className="text-muted-foreground">
                {t(`feedback.kind.${report.kind}`)}
              </p>
              <p>{report.detail}</p>
              {report.imageCount > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-fit"
                  onClick={() => void show(report.id)}
                >
                  {t('feedback.showImages', { count: report.imageCount })}
                </Button>
              )}
              {images[report.id] && (
                <ul className="grid grid-cols-3 gap-2">
                  {images[report.id].map((data) => (
                    <li key={data.slice(0, 24)}>
                      <img
                        src={`data:image/jpeg;base64,${data}`}
                        alt=""
                        className="aspect-square w-full rounded-md object-cover"
                      />
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy === report.id}
                  onClick={() => void review(report.id, true)}
                >
                  {t(
                    report.kind === 'issue'
                      ? 'feedback.markValid'
                      : 'feedback.markSuggestion',
                  )}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy === report.id}
                  onClick={() => void review(report.id, false)}
                >
                  {t('feedback.markDeclined')}
                </Button>
              </div>
            </article>
          ))
        )}
      </CardContent>
    </Card>
  )
}
