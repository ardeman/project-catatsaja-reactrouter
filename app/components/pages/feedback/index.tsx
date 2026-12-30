import { ImagePlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  listFeedbackImages,
  listMyFeedback,
  submitFeedback,
  TFeedbackKind,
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
import { useScreenGuide } from '~/components/base/screen-guide'
import { useAuthUser } from '~/lib/hooks/use-auth-user'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useToast } from '~/lib/hooks/use-toast'
import { getErrorMessage } from '~/lib/utils/firebase-error'
import { compressFeedbackImage, imageFileAccept } from '~/lib/utils/image'
import { cn } from '~/lib/utils/shadcn'

const MAX_IMAGES = 5

type TAttached = { id: string; name: string; data: string }

export const FeedbackPage = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const { data: user } = useAuthUser()
  useDocumentTitle(t('navigation.reportIssues'))
  useScreenGuide('feedback')
  const inputReference = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<TFeedbackKind>('issue')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [images, setImages] = useState<TAttached[]>([])
  const [dragging, setDragging] = useState(false)
  const [sending, setSending] = useState(false)
  const [reports, setReports] = useState<TFeedbackReport[]>([])
  const [previews, setPreviews] = useState<Record<string, string[]>>({})

  const load = async () => {
    if (!user) return
    setReports(await listMyFeedback(user.uid))
  }

  useEffect(() => {
    if (!user) return
    let isCurrent = true
    void listMyFeedback(user.uid)
      .then((mine) => {
        if (isCurrent) setReports(mine)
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
  }, [user, toast])

  const addFiles = async (files: FileList | File[]) => {
    const room = MAX_IMAGES - images.length
    const chosen = [...files]
      .filter(
        (file) =>
          file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name),
      )
      .slice(0, room)
    if (chosen.length === 0) return
    try {
      const next: TAttached[] = []
      for (const file of chosen) {
        const data = await compressFeedbackImage(file)
        next.push({ id: crypto.randomUUID(), name: file.name, data })
      }
      setImages((current) => [...current, ...next].slice(0, MAX_IMAGES))
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    }
  }

  const send = async () => {
    if (!title.trim() || !detail.trim()) {
      toast({
        variant: 'destructive',
        description: t('feedback.incomplete'),
      })
      return
    }
    setSending(true)
    try {
      const payload = images.map((image) => image.data)
      if (payload.some((data) => data.length === 0 || data.length > 520_000)) {
        toast({
          variant: 'destructive',
          description: t('errors.imageUnreadable'),
        })
        return
      }
      await submitFeedback({
        kind,
        title: title.trim(),
        detail: detail.trim(),
        images: payload,
      })
      setTitle('')
      setDetail('')
      setImages([])
      await load()
      toast({ description: t('feedback.sent') })
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setSending(false)
    }
  }

  const showImages = async (id: string) => {
    if (Object.hasOwn(previews, id)) return
    try {
      const data = await listFeedbackImages(id)
      setPreviews((current) => ({ ...current, [id]: data }))
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4 p-4 md:gap-6 md:p-10">
      <div className="grid gap-2">
        <h1 className="text-3xl font-semibold">{t('feedback.title')}</h1>
        <p className="text-muted-foreground">{t('feedback.description')}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1">
            {t('feedback.formTitle')}
            <Hint label={t('actions.about', { name: t('feedback.formTitle') })}>
              {t('feedback.rewardHint')}
            </Hint>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4">
          <div className="flex flex-wrap gap-2">
            {(['issue', 'suggestion'] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={kind === value ? 'default' : 'secondary'}
                onClick={() => setKind(value)}
              >
                {t(`feedback.kind.${value}`)}
              </Button>
            ))}
          </div>
          <label className="grid grid-cols-1 gap-1 text-sm">
            {t('feedback.titleLabel')}
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              className="h-11 rounded-md border bg-background px-3"
            />
          </label>
          <label className="grid grid-cols-1 gap-1 text-sm">
            {t('feedback.detailLabel')}
            <textarea
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              maxLength={4000}
              rows={6}
              className="rounded-md border bg-background px-3 py-2"
            />
          </label>
          <div
            data-guide="feedback-images"
            onDragEnter={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              void addFiles(event.dataTransfer.files)
            }}
            className={cn(
              'grid grid-cols-1 gap-3 rounded-md border border-dashed p-4',
              dragging && 'border-primary bg-accent',
            )}
          >
            <p className="text-sm text-muted-foreground">
              {t('feedback.drop', { count: MAX_IMAGES })}
            </p>
            <input
              ref={inputReference}
              type="file"
              accept={imageFileAccept}
              multiple
              className="sr-only"
              onChange={(event) => {
                if (event.target.files) void addFiles(event.target.files)
                event.target.value = ''
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="w-fit"
              disabled={images.length >= MAX_IMAGES}
              onClick={() => inputReference.current?.click()}
            >
              <ImagePlus />
              {t('feedback.choose')}
            </Button>
            {images.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {images.map((image) => (
                  <li
                    key={image.id}
                    className="relative"
                  >
                    <img
                      src={`data:image/jpeg;base64,${image.data}`}
                      alt={image.name}
                      className="aspect-square w-full rounded-md object-cover"
                    />
                    <button
                      type="button"
                      aria-label={t('feedback.removeImage', {
                        name: image.name,
                      })}
                      title={t('feedback.removeImage', { name: image.name })}
                      className="absolute top-1 right-1 rounded-full bg-background/90 p-1"
                      onClick={() =>
                        setImages((current) =>
                          current.filter((item) => item.id !== image.id),
                        )
                      }
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button
            type="button"
            isLoading={sending}
            disabled={sending}
            onClick={() => void send()}
            data-guide="feedback-send"
          >
            {t('feedback.send')}
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('feedback.mine')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('feedback.empty')}
            </p>
          ) : (
            reports.map((report) => (
              <article
                key={report.id}
                className="grid gap-2 rounded-md border p-3 text-sm"
              >
                <p className="font-medium">{report.title}</p>
                <p className="text-muted-foreground">
                  {t(`feedback.kind.${report.kind}`)} ·{' '}
                  {t(`feedback.status.${report.status}`)}
                  {report.rewardDays
                    ? ` · ${t('feedback.rewarded', { days: report.rewardDays })}`
                    : ''}
                </p>
                <p>{report.detail}</p>
                {report.imageCount > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-fit"
                    onClick={() => void showImages(report.id)}
                  >
                    {t('feedback.showImages', { count: report.imageCount })}
                  </Button>
                )}
                {previews[report.id] && (
                  <ul className="grid grid-cols-3 gap-2">
                    {previews[report.id].map((data) => (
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
              </article>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
