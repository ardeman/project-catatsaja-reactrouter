import { FormEvent, useEffect, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { DatePicker } from '~/components/base/date-picker'
import { Modal } from '~/components/base/modal'
import { TimePicker } from '~/components/base/time-picker'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { appVersion } from '~/lib/constants/app-version'
import { useGetAppConfig } from '~/lib/hooks/use-get-app-config'
import { useSetStaffMaintenance } from '~/lib/hooks/use-set-staff-maintenance'
import { useToast } from '~/lib/hooks/use-toast'
import { parseDateInput } from '~/lib/utils/date-input'
import { cn } from '~/lib/utils/shadcn'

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

type TSwitchProperties = {
  checked: boolean
  onClick: () => void
  id?: string
  label?: string
  labelledBy?: string
  describedBy?: string
}

const Switch = ({
  checked,
  onClick,
  id,
  label,
  labelledBy,
  describedBy,
}: TSwitchProperties) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    title={label}
    onClick={onClick}
    className={cn(
      'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none motion-reduce:transition-none',
      checked ? 'bg-primary' : 'bg-input dark:bg-input/80',
    )}
  >
    <span
      aria-hidden="true"
      className={cn(
        'size-5 rounded-full shadow-sm transition-transform motion-reduce:transition-none',
        checked
          ? 'translate-x-5 bg-background dark:bg-primary-foreground'
          : 'translate-x-0 bg-background dark:bg-foreground',
      )}
    />
  </button>
)

const MaintenanceForm = ({ onSaved }: { onSaved: () => void }) => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const { data: config } = useGetAppConfig()
  const { mutate, isPending } = useSetStaffMaintenance()
  const [message, setMessage] = useState<string>()
  const [requiresThisVersion, setRequiresThisVersion] = useState<boolean>()
  const formElement = useRef<HTMLFormElement>(null)
  const form = useForm<TUntilForm>({
    defaultValues: untilParts(config.until?.seconds),
  })
  const messageValue = message ?? config.message ?? ''
  // A saved minimum above this tab's version would have stopped this tab, so
  // the saved one is this version or an earlier one.
  const earlierMinimum =
    config.minAppVersion !== undefined && config.minAppVersion < appVersion
      ? config.minAppVersion
      : undefined
  const isRequiringThisVersion =
    requiresThisVersion ?? config.minAppVersion === appVersion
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
    void mutate({
      maintenance: isOn,
      message: messageValue,
      until,
      minAppVersion: isRequiringThisVersion
        ? appVersion
        : (earlierMinimum ?? null),
    }).then((ok) => {
      if (ok) onSaved()
    })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    save(isMaintenanceOn)
  }

  return (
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
          <div className="min-w-44 flex-1">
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
        <div className="flex items-start gap-3">
          <Switch
            checked={isRequiringThisVersion}
            onClick={() => setRequiresThisVersion(!isRequiringThisVersion)}
            id="staff-maintenance-version"
            labelledBy="staff-maintenance-version-label"
            describedBy="staff-maintenance-version-hint"
          />
          <div className="grid gap-1">
            <Label
              id="staff-maintenance-version-label"
              htmlFor="staff-maintenance-version"
              className="cursor-pointer"
            >
              {t('staff.maintenance.requireVersion', { version: appVersion })}
            </Label>
            <p
              id="staff-maintenance-version-hint"
              className="text-xs text-muted-foreground"
            >
              {t('staff.maintenance.requireVersionHint')}
              {earlierMinimum !== undefined &&
                ` ${t('staff.maintenance.requireVersionNow', { version: earlierMinimum })}`}
            </p>
          </div>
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
          <Button
            type="button"
            disabled={isPending}
            isLoading={isPending}
            onClick={() => save(!isMaintenanceOn)}
          >
            {t(
              isMaintenanceOn
                ? 'staff.maintenance.turnOff'
                : 'staff.maintenance.turnOn',
            )}
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}

// Shows whether maintenance is on; switching it opens the settings first, so
// the message and expected end can be set before the app closes.
export const MaintenanceSwitch = () => {
  const { t } = useTranslation()
  const { data: config } = useGetAppConfig()
  const [open, setOpen] = useState(false)
  const isMaintenanceOn = config.maintenance === true

  return (
    <>
      <div className="flex items-center gap-3">
        <Switch
          checked={isMaintenanceOn}
          onClick={() => setOpen(true)}
          label={t('staff.maintenance.title')}
        />
        <span className="text-2xl font-semibold">
          {t(
            isMaintenanceOn
              ? 'staff.overview.maintenanceOn'
              : 'staff.overview.maintenanceOff',
          )}
        </span>
      </div>
      <Modal
        open={open}
        setOpen={setOpen}
        title={t('staff.maintenance.title')}
        description={t('staff.maintenance.description')}
      >
        <MaintenanceForm onSaved={() => setOpen(false)} />
      </Modal>
    </>
  )
}
