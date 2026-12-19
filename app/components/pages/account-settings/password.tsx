import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { Input } from '~/components/base/input'
import { PasswordToggle } from '~/components/base/password-toggle'
import { useAuthUser } from '~/lib/hooks/use-auth-user'
import { useUpdatePassword } from '~/lib/hooks/use-update-password'
import { TChangePasswordRequest } from '~/lib/types/user'
import { changePasswordSchema } from '~/lib/validations/user'

import { useAccountSettings } from './context'

export const Password = () => {
  const { disabled, setDisabled } = useAccountSettings()
  const { t } = useTranslation(['common', 'zod'])
  const { data: authData } = useAuthUser()
  const [passwordType, setPasswordType] = useState('password')
  const userPasswordProvider = authData?.providerData.find(
    (provider) => provider.providerId === 'password',
  )
  const formMethods = useForm<TChangePasswordRequest>({
    resolver: zodResolver(changePasswordSchema(t)),
    defaultValues: {
      currentPassword: '',
      password: '',
      confirmPassword: '',
    },
  })
  const { handleSubmit, formState, reset } = formMethods
  const { mutate: mutateUpdatePassword, isPending: isUpdatePasswordPending } =
    useUpdatePassword()

  const onSubmit = handleSubmit(async (data) => {
    setDisabled(true)
    const isChanged = await mutateUpdatePassword(data)
    setDisabled(false)
    if (isChanged) reset()
  })

  const togglePassword = () => {
    setPasswordType((previous) =>
      previous === 'password' ? 'text' : 'password',
    )
  }

  const passwordToggle = () => (
    <PasswordToggle
      isVisible={passwordType === 'text'}
      onToggle={togglePassword}
      disabled={disabled}
    />
  )

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('settings.password.title')}
          {userPasswordProvider && (
            <Hint
              label={t('actions.about', {
                name: t('settings.password.title'),
              })}
            >
              {t('settings.password.description')}
            </Hint>
          )}
        </CardTitle>
        {!userPasswordProvider && (
          <CardDescription>{t('settings.password.googleOnly')}</CardDescription>
        )}
      </CardHeader>
      {userPasswordProvider && (
        <FormProvider {...formMethods}>
          <form onSubmit={onSubmit}>
            <CardContent className="grid gap-4">
              <Input
                label={t('settings.password.form.current')}
                name="currentPassword"
                autoComplete="current-password"
                inputClassName="pr-[52px]"
                type={passwordType}
                required
                disabled={disabled}
                rightNode={passwordToggle()}
              />
              <Input
                label={t('settings.password.form.next')}
                name="password"
                autoComplete="new-password"
                inputClassName="pr-[52px]"
                type={passwordType}
                required
                disabled={disabled}
                rightNode={passwordToggle()}
              />
              <Input
                label={t('auth.form.confirmPassword.label')}
                name="confirmPassword"
                autoComplete="new-password"
                inputClassName="pr-[52px]"
                type={passwordType}
                required
                disabled={disabled}
                rightNode={passwordToggle()}
              />
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
              <Button
                disabled={
                  isUpdatePasswordPending || disabled || !formState.isDirty
                }
                isLoading={isUpdatePasswordPending}
                type="submit"
              >
                {t('form.save')}
              </Button>
            </CardFooter>
          </form>
        </FormProvider>
      )}
    </Card>
  )
}
