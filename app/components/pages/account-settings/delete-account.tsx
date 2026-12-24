import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Modal } from '~/components/base/modal'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import { useDeleteAccount } from '~/lib/hooks/use-delete-account'
import {
  signInAgainSchema,
  TSignInAgainForm,
} from '~/lib/validations/encryption'

import { SignInAgain } from './sign-in-again'

const consequences = ['items', 'shared', 'plus', 'final'] as const

export const DeleteAccount = () => {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const deletion = useDeleteAccount()
  const form = useForm<TSignInAgainForm>({
    resolver: zodResolver(signInAgainSchema()),
    defaultValues: { password: '' },
  })
  const password = useWatch({ control: form.control, name: 'password' })
  const isSignedIn = deletion.needsPassword
    ? password.length > 0
    : deletion.hasSignedInAgain

  // Stays open while the account is being deleted.
  const close = () => {
    if (deletion.isPending) return
    setIsOpen(false)
    setIsConfirmed(false)
    deletion.clearError()
    form.reset()
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{t('settings.deleteAccount.title')}</CardTitle>
        <CardDescription>
          {t('settings.deleteAccount.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="destructive"
          containerClassName="w-full sm:w-fit"
          onClick={() => setIsOpen(true)}
        >
          {t('settings.deleteAccount.action')}
        </Button>
      </CardContent>

      <Modal
        open={isOpen}
        setOpen={(value) => (value ? setIsOpen(true) : close())}
        title={t('settings.deleteAccount.confirmTitle')}
      >
        <FormProvider {...form}>
          <form
            className="grid gap-4"
            onSubmit={form.handleSubmit((values) =>
              deletion.mutate(values.password),
            )}
          >
            <ul className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">
              {consequences.map((key) => (
                <li key={key}>{t(`settings.deleteAccount.${key}`)}</li>
              ))}
            </ul>
            <SignInAgain update={deletion} />
            <div className="flex items-start gap-2">
              <Checkbox
                id="delete-account-confirmed"
                checked={isConfirmed}
                onCheckedChange={(checked) => setIsConfirmed(checked === true)}
              />
              <Label
                htmlFor="delete-account-confirmed"
                className="text-sm leading-snug font-normal"
              >
                {t('settings.deleteAccount.confirm')}
              </Label>
            </div>
            {deletion.error && (
              <p
                role="alert"
                className="text-sm text-destructive"
              >
                {deletion.error}
              </p>
            )}
            <Button
              type="submit"
              variant="destructive"
              disabled={!isSignedIn || !isConfirmed}
              isLoading={deletion.isPending}
            >
              {t('settings.deleteAccount.submit')}
            </Button>
          </form>
        </FormProvider>
      </Modal>
    </Card>
  )
}
