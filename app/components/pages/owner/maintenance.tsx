import { FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { useGetAppConfig } from '~/lib/hooks/use-get-app-config'
import { useSetStaffMaintenance } from '~/lib/hooks/use-set-staff-maintenance'

const localValue = (seconds?: number) => {
  if (!seconds) return ''
  const date = new Date(seconds * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const Maintenance = () => {
  const { t } = useTranslation()
  const { data: config } = useGetAppConfig()
  const { mutate, isPending } = useSetStaffMaintenance()
  const [message, setMessage] = useState<string>()
  const [until, setUntil] = useState<string>()
  const [minAppVersion, setMinAppVersion] = useState<string>()
  const messageValue = message ?? config.message ?? ''
  const untilValue = until ?? localValue(config.until?.seconds)
  const versionValue =
    minAppVersion ??
    (config.minAppVersion === undefined ? '' : String(config.minAppVersion))
  const isMaintenanceOn = config.maintenance === true

  const save = (isOn: boolean) => {
    const version = versionValue.trim()
    void mutate({
      maintenance: isOn,
      message: messageValue,
      until: untilValue ? new Date(untilValue).toISOString() : null,
      minAppVersion: version ? Number(version) : null,
    }).then((ok) => {
      if (!ok) return
      setMessage(undefined)
      setUntil(undefined)
      setMinAppVersion(undefined)
    })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    save(isMaintenanceOn)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('staff.maintenance.title')}</CardTitle>
        <CardDescription>{t('staff.maintenance.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-3"
          onSubmit={onSubmit}
        >
          <p className="text-sm">
            {t(
              isMaintenanceOn
                ? 'staff.maintenance.onNow'
                : 'staff.maintenance.offNow',
            )}
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="staff-maintenance-message">
              {t('staff.maintenance.message')}
            </Label>
            <Textarea
              id="staff-maintenance-message"
              value={messageValue}
              maxLength={280}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="staff-maintenance-until">
              {t('staff.maintenance.until')}
            </Label>
            <Input
              id="staff-maintenance-until"
              type="datetime-local"
              value={untilValue}
              onChange={(event) => setUntil(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="staff-maintenance-version">
              {t('staff.maintenance.minAppVersion')}
            </Label>
            <Input
              id="staff-maintenance-version"
              type="number"
              min={1}
              step={1}
              value={versionValue}
              onChange={(event) => setMinAppVersion(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="secondary"
              disabled={isPending}
              isLoading={isPending}
            >
              {t('form.save')}
            </Button>
            {isMaintenanceOn ? (
              <Button
                type="button"
                disabled={isPending}
                isLoading={isPending}
                onClick={() => save(false)}
              >
                {t('staff.maintenance.turnOff')}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={isPending}
                isLoading={isPending}
                onClick={() => save(true)}
              >
                {t('staff.maintenance.turnOn')}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
