import { FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { ConfirmDelete } from '~/components/base/confirm-delete'
import { Hint } from '~/components/base/hint'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useGetStaffMembers } from '~/lib/hooks/use-get-staff-members'
import { useSetStaffAdmin } from '~/lib/hooks/use-set-staff-admin'
import { TStaffResponse } from '~/lib/types/staff'

export const Admins = () => {
  const { t } = useTranslation()
  const { data: members } = useGetStaffMembers(true)
  const { mutate, isPending } = useSetStaffAdmin()
  const [email, setEmail] = useState('')
  const [removing, setRemoving] = useState<TStaffResponse>()

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void mutate(email, true).then((ok) => {
      if (ok) setEmail('')
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.admins.title')}
          <Hint label={t('actions.about', { name: t('staff.admins.title') })}>
            {t('staff.admins.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form
          className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
          onSubmit={onSubmit}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="staff-admin-email">
              {t('auth.form.email.label')}
            </Label>
            <Input
              id="staff-admin-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('auth.form.email.placeholder')}
              required
            />
          </div>
          <Button
            type="submit"
            disabled={!email || isPending}
            isLoading={isPending}
          >
            {t('staff.admins.add')}
          </Button>
        </form>
        <ul className="grid gap-2">
          {(members ?? []).map((member) => (
            <li
              key={member.uid}
              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {member.displayName || member.email}
                </p>
                <p className="truncate text-muted-foreground">
                  {member.email} · {t(`staff.role.${member.role}`)}
                </p>
              </div>
              {member.role === 'admin' && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setRemoving(member)}
                >
                  {t('staff.admins.remove')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
      <ConfirmDelete
        open={removing !== undefined}
        setOpen={(next) => {
          const isOpen =
            typeof next === 'function' ? next(removing !== undefined) : next
          if (!isOpen) setRemoving(undefined)
        }}
        item={removing?.email ?? ''}
        confirmLabel={t('staff.admins.remove')}
        onConfirm={() => {
          if (removing) void mutate(removing.email, false)
        }}
      />
    </Card>
  )
}
