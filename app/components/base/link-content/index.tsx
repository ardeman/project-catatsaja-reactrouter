import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { Markdown } from '~/components/base/markdown'
import { Modal } from '~/components/base/modal'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useReadLinkContent } from '~/lib/hooks/use-read-link-content'
import { TLinkContent } from '~/lib/types/ai'
import { parseLink } from '~/lib/utils/link-content'

import { TProperties } from './type'

// Has Gemini open a public web page and write it as a tidy note or as list
// items. Only the link is sent, once the button is pressed, and the result is
// previewed before it is inserted. Opened through `useAiConsent`, so the
// notice comes first.
export const LinkContent = (properties: TProperties) => {
  const { open, setOpen, onInsert, hint, kind = 'text' } = properties
  const { t } = useTranslation()
  const linkId = useId()
  const errorId = useId()
  const { mutate: read, isPending } = useReadLinkContent()
  const [value, setValue] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)
  const [result, setResult] = useState<TLinkContent & { link: string }>()
  // Raised when the dialog closes, so the answer to an earlier link is dropped.
  const visit = useRef(0)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    // The dialog is drawn in a portal, but its events still reach the
    // note's or list's own form.
    event.stopPropagation()
    if (isPending) return
    const link = parseLink(value)
    setIsInvalid(!link)
    if (!link) return
    const current = visit.current
    const answer = await read(link, kind)
    if (answer && visit.current === current) setResult({ ...answer, link })
  }

  const close = () => {
    visit.current += 1
    setValue('')
    setIsInvalid(false)
    setResult(undefined)
    setOpen(false)
  }

  const handleInsert = () => {
    if (!result) return
    onInsert(result)
    close()
  }

  return (
    <Modal
      open={open}
      setOpen={(next) => {
        if (!(typeof next === 'function' ? next(open) : next)) close()
      }}
      title={t('linkContent.title')}
      description={t(`linkContent.description.${kind}`)}
    >
      {result ? (
        <div className="grid gap-3">
          <div className="grid max-h-[50dvh] gap-2 overflow-y-auto overscroll-contain rounded-lg border p-3">
            {result.title && <p className="font-semibold">{result.title}</p>}
            {kind === 'list' ? (
              <ul className="grid list-disc gap-1 pl-5 text-sm wrap-break-word">
                {result.text.split('\n').map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            ) : (
              <Markdown className="text-sm wrap-break-word">
                {result.text}
              </Markdown>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t('linkContent.check')} {hint}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setResult(undefined)}
            >
              {t('linkContent.again')}
            </Button>
            <Button onClick={handleInsert}>{t('linkContent.insert')}</Button>
          </div>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="grid gap-2">
            <Label htmlFor={linkId}>{t('linkContent.label')}</Label>
            <Input
              id={linkId}
              type="url"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://"
              value={value}
              maxLength={2000}
              readOnly={isPending}
              onChange={(event) => {
                setValue(event.target.value)
                setIsInvalid(false)
              }}
              aria-invalid={isInvalid}
              aria-describedby={errorId}
            />
            <p
              id={errorId}
              role="alert"
              className="text-sm text-destructive empty:hidden"
            >
              {isInvalid && t('linkContent.invalid')}
            </p>
          </div>
          <p
            role="status"
            aria-live="polite"
            className="text-xs text-muted-foreground"
          >
            {t(isPending ? 'linkContent.working' : 'linkContent.ready')}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={close}
            >
              {t('form.cancel')}
            </Button>
            <Button
              type="submit"
              isLoading={isPending}
              disabled={isPending || !value.trim()}
            >
              {t('linkContent.read')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
