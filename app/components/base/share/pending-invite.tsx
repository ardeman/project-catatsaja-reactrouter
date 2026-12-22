import { Mail, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/base/select'
import { Avatar, AvatarFallback } from '~/components/ui/avatar'
import { Button } from '~/components/ui/button'
import { TParametersPendingInvite } from '~/lib/types/common'

// Someone invited by email who has no account yet (or has just made one).
export const PendingInvite = (parameters: TParametersPendingInvite) => {
  const {
    invite,
    handleSetPermission,
    handleDelete,
    handleShareLink,
    handleSend,
  } = parameters
  const { t } = useTranslation('common')
  const isClaimed = !!invite.uid
  const isNotEmailed =
    invite.emailStatus === 'skipped' || invite.emailStatus === 'failed'
  const status = t(
    isClaimed
      ? 'form.invite.joined'
      : isNotEmailed
        ? 'form.invite.notEmailed'
        : invite.emailStatus === 'sent'
          ? 'form.invite.emailed'
          : 'form.invite.emailing',
  )

  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <Avatar className="h-9 w-9">
        <AvatarFallback>
          <Mail className="h-5 w-5" />
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-16 flex-1 flex-col justify-center">
        <p className="truncate">{invite.email}</p>
        <p
          title={t('form.invite.hint')}
          className="truncate text-xs text-amber-700 dark:text-amber-400"
        >
          {status}
        </p>
        <button
          type="button"
          onClick={isClaimed ? handleSend : handleShareLink}
          className="w-fit text-left text-xs text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {t(isClaimed ? 'form.invite.sendNow' : 'form.invite.shareLink')}
        </button>
      </div>
      <div className="flex min-w-0 items-center gap-x-2">
        <Select
          onValueChange={(value: 'read' | 'write') =>
            handleSetPermission(value)
          }
          value={invite.permission}
        >
          <SelectTrigger className="w-fit min-w-16 gap-2 [&>span]:truncate">
            <SelectValue placeholder={t('form.permissions.select')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="read">
              {t('form.permissions.readOnly')}
            </SelectItem>
            <SelectItem value="write">{t('form.permissions.write')}</SelectItem>
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          aria-label={t('form.invite.cancel', { email: invite.email })}
          title={t('form.invite.cancel', { email: invite.email })}
          onClick={handleDelete}
        >
          <Trash className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
