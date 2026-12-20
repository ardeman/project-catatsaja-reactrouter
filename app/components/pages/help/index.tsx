import { CircleQuestionMark } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '~/components/ui/button'
import { forgetGuideSeen, helpGuides } from '~/lib/constants/screen-guide'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'

import { HelpContents } from './contents'
import { figures } from './figure'
import { helpSections as sections } from './type'

export const HelpPage = () => {
  const { t } = useTranslation()
  useDocumentTitle(t('navigation.help'))
  return (
    <div className="grid gap-10">
      <div className="grid gap-3">
        <h1 className="text-3xl font-semibold">{t('navigation.help')}</h1>
        <p className="text-lg">{t('help.description')}</p>
      </div>
      <HelpContents />
      {sections.map((key) => {
        const Figure = figures[key]
        const inApp = helpGuides[key]
        return (
          <section
            key={key}
            aria-labelledby={`help-${key}`}
            className="grid gap-4 border-t pt-8"
          >
            <h2
              id={`help-${key}`}
              className="scroll-mt-[calc(var(--help-contents-height,4.5rem)+var(--top-inset)+1rem)] text-xl font-semibold"
            >
              {t(`help.${key}.title`)}
            </h2>
            <p className="text-muted-foreground">
              {t(`help.${key}.description`)}
            </p>
            {Figure && <Figure />}
            <ul className="grid list-disc gap-2 pl-5 leading-relaxed text-muted-foreground marker:text-primary">
              {(
                t(`help.${key}.steps`, { returnObjects: true }) as string[]
              ).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            {inApp && (
              // Opens the page with its guide, even if it was seen before.
              <Button
                asChild
                variant="outline"
                className="glass-surface justify-self-start"
              >
                <Link
                  to={inApp.href}
                  onClick={() => forgetGuideSeen(inApp.guide)}
                >
                  <CircleQuestionMark />
                  {t('guide.showInApp')}
                </Link>
              </Button>
            )}
          </section>
        )
      })}
    </div>
  )
}
