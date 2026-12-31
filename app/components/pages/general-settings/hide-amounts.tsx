import { useTranslation } from 'react-i18next'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import { useHideAmounts } from '~/lib/hooks/use-hide-amounts'

// Hiding money amounts on this browser, for a screen someone else can see.
export const HideAmounts = () => {
  const { t } = useTranslation()
  const [hidden, setHidden] = useHideAmounts()

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('settings.hideAmounts.title')}
          <Hint
            label={t('actions.about', {
              name: t('settings.hideAmounts.title'),
            })}
          >
            {t('settings.hideAmounts.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-2">
          <Checkbox
            id="hide-amounts"
            checked={hidden}
            onCheckedChange={(checked) => setHidden(checked === true)}
          />
          <Label
            htmlFor="hide-amounts"
            className="text-sm leading-snug font-normal"
          >
            {t('settings.hideAmounts.label')}
          </Label>
        </div>
      </CardContent>
    </Card>
  )
}
