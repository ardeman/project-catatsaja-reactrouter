import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { Input } from '~/components/base/input'
import { PasswordToggle } from '~/components/base/password-toggle'
import { useConfirmPasswordReset } from '~/lib/hooks/use-confirm-password-reset'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useGetActionCode } from '~/lib/hooks/use-get-action-code'
import { TResetPasswordRequest } from '~/lib/types/user'
import { resetPasswordSchema } from '~/lib/validations/user'

import { ActionCard, ActionChecking, ContinueLink } from './action-card'
import { ActionFailed } from './action-failed'
import { TResetPasswordProperties } from './type'

export const ResetPassword = (properties: TResetPasswordProperties) => {
  const { oobCode } = properties
  const { t } = useTranslation(['common', 'zod'])
  useDocumentTitle(t('auth.action.resetPassword.title'))
  const [passwordType, setPasswordType] = useState('password')
  const { data, error, isLoading } = useGetActionCode(oobCode)
  const { mutate, isPending, isSuccess } = useConfirmPasswordReset()
  const formMethods = useForm<TResetPasswordRequest>({
    resolver: zodResolver(resetPasswordSchema(t)),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  })

  if (isLoading) {
    return <ActionChecking title={t('auth.action.resetPassword.title')} />
  }

  if (error || !data) {
    return (
      <ActionFailed
        description={error ?? t('errors.unknown')}
        canRequestNew
      />
    )
  }

  if (isSuccess) {
    return (
      <ActionCard
        title={t('auth.action.resetPassword.done.title')}
        description={t('auth.action.resetPassword.done.description')}
        footer={<ContinueLink />}
      />
    )
  }

  const onSubmit = formMethods.handleSubmit(async ({ password }) => {
    await mutate({ oobCode, password })
  })
  const togglePassword = () => {
    setPasswordType((previous) =>
      previous === 'password' ? 'text' : 'password',
    )
  }

  return (
    <ActionCard
      title={t('auth.action.resetPassword.title')}
      description={
        <Trans
          i18nKey="auth.action.resetPassword.description"
          values={{ email: data.email }}
          components={{ span: <strong className="text-foreground" /> }}
        />
      }
    >
      <FormProvider {...formMethods}>
        <form
          noValidate
          onSubmit={onSubmit}
          className="space-y-6"
        >
          {/* Lets password managers save the new password for this account. */}
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={data.email}
            readOnly
            hidden
          />
          <Input
            label={t('auth.action.resetPassword.newPassword')}
            name="password"
            autoComplete="new-password"
            inputClassName="pr-[52px]"
            type={passwordType}
            required
            disabled={isPending}
            rightNode={
              <PasswordToggle
                isVisible={passwordType === 'text'}
                onToggle={togglePassword}
                disabled={isPending}
              />
            }
          />
          <Input
            label={t('auth.form.confirmPassword.label')}
            name="confirmPassword"
            autoComplete="new-password"
            inputClassName="pr-[52px]"
            type={passwordType}
            required
            disabled={isPending}
            rightNode={
              <PasswordToggle
                isVisible={passwordType === 'text'}
                onToggle={togglePassword}
                disabled={isPending}
              />
            }
          />
          <Button
            disabled={isPending}
            isLoading={isPending}
            type="submit"
          >
            {t('auth.action.resetPassword.submit')}
          </Button>
        </form>
      </FormProvider>
    </ActionCard>
  )
}
