import { FormEvent, useEffect, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { DatePicker } from '~/components/base/date-picker'
import { Hint } from '~/components/base/hint'
import { TimePicker } from '~/components/base/time-picker'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { useGetAppConfig } from '~/lib/hooks/use-get-app-config'
import { useSetStaffMaintenance } from '~/lib/hooks/use-set-staff-maintenance'
import { useToast } from '~/lib/hooks/use-toast'
import { parseDateInput } from '~/lib/utils/date-input'

type TUntilForm = {
  untilDate: string
  untilTime: string
}

const untilParts = (seconds?: number): TUntilForm => {
  if (!seconds) return { untilDate: '', untilTime: '' }
  const date = new Date(seconds * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    untilDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    untilTime: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  }
}

const untilIso = (date: string, time: string) => {
  if (!date) return null
  if (parseDateInput(date, 'YYYY-MM-DD') !== date) return
  const stamp = new Date(`${date}T${time === '' ? '00:00' : time}`)
  if (Number.isNaN(stamp.getTime())) return
  return stamp.toISOString()
}

export const Maintenance = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const { data: config } = useGetAppConfig()
  const { mutate, isPending } = useSetStaffMaintenance()
  const [message, setMessage] = useState<string>()
  const [minAppVersion, setMinAppVersion] = useState<string>()
  const formElement = useRef<HTMLFormElement>(null)
  const form = useForm<TUntilForm>({
    defaultValues: { untilDate: '', untilTime: '' },
  })
  const messageValue = message ?? config.message ?? ''
  const versionValue =
    minAppVersion ??
    (config.minAppVersion === undefined ? '' : String(config.minAppVersion))
  const isMaintenanceOn = config.maintenance === true
  const untilSeconds = config.until?.seconds
  const isUntilDirty = form.formState.isDirty

  useEffect(() => {
    if (isUntilDirty) return
    form.reset(untilParts(untilSeconds))
  }, [form, isUntilDirty, untilSeconds])

  const save = (isOn: boolean) => {
    // Turn on and off are not submit, so an unfinished date still has to
    // stop the save the same way Save does.
    if (formElement.current && !formElement.current.reportValidity()) return
    const until = untilIso(
      form.getValues('untilDate'),
      form.getValues('untilTime'),
    )
    if (until === undefined) {
      toast({
        variant: 'destructive',
        description: t('errors.staffInvalid'),
      })
      return
    }
    const version = versionValue.trim()
    void mutate({
      maintenance: isOn,
      message: messageValue,
      until,
      minAppVersion: version ? Number(version) : null,
    }).then((ok) => {
      if (!ok) return
      setMessage(undefined)
      setMinAppVersion(undefined)
      form.reset(form.getValues())
    })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    save(isMaintenanceOn)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.maintenance.title')}
          <Hint
            label={t('actions.about', { name: t('staff.maintenance.title') })}
          >
            {t('staff.maintenance.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <FormProvider {...form}>
          <form
            ref={formElement}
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
            <div className="flex flex-wrap items-start gap-2.5">
              <div className="w-44">
                <DatePicker
                  name="untilDate"
                  label={t('staff.maintenance.until')}
                />
              </div>
              <div className="w-36">
                <TimePicker
                  name="untilTime"
                  label={t('staff.maintenance.time')}
                />
              </div>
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
        </FormProvider>
      </CardContent>
    </Card>
  )
}
