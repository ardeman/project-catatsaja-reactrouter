import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { Input } from '~/components/base/input'
import { useUserData } from '~/lib/hooks/use-get-user'
import { useUpdateProfile } from '~/lib/hooks/use-update-profile'
import { TUpdateProfileRequest } from '~/lib/types/settings'
import { generalSettingSchema } from '~/lib/validations/settings'

export const Profile = () => {
  const { t } = useTranslation()
  const [disabled, setDisabled] = useState(false)
  const { data: userData } = useUserData()
  const formMethods = useForm<TUpdateProfileRequest>({
    resolver: zodResolver(generalSettingSchema(t)),
    values: {
      displayName: userData?.displayName || '',
    },
  })
  const { handleSubmit, formState } = formMethods
  const onSubmit = handleSubmit(async (data) => {
    setDisabled(true)
    void mutateUpdateProfile(data).then(() => setDisabled(false))
  })

  const { mutate: mutateUpdateProfile, isPending: isUpdateProfilePending } =
    useUpdateProfile()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('settings.profile.title')}
          <Hint
            label={t('actions.about', { name: t('settings.profile.title') })}
          >
            {t('settings.profile.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <FormProvider {...formMethods}>
        <form onSubmit={onSubmit}>
          <CardContent>
            <Input
              label={t('auth.form.displayName.label')}
              name="displayName"
              disabled={disabled}
              placeholder={t('auth.form.displayName.placeholder')}
            />
          </CardContent>
          <CardFooter className="border-t px-6 py-4">
            <Button
              disabled={
                isUpdateProfilePending || disabled || !formState.isDirty
              }
              isLoading={isUpdateProfilePending}
              type="submit"
            >
              {t('form.save')}
            </Button>
          </CardFooter>
        </form>
      </FormProvider>
    </Card>
  )
}
