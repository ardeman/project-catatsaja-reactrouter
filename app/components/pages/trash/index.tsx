import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { ConfirmDelete } from '~/components/base/confirm-delete'
import { useScreenGuide } from '~/components/base/screen-guide'
import { isTrashExpired, trashDays } from '~/lib/constants/trash'
import { useDeleteTrash } from '~/lib/hooks/use-delete-trash'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useEncryptionSession } from '~/lib/hooks/use-encryption-session'
import { useGetTrash } from '~/lib/hooks/use-get-trash'
import { useRestoreTrash } from '~/lib/hooks/use-restore-trash'
import { TTrashItem } from '~/lib/types/trash'

const dayMs = 24 * 60 * 60 * 1000

const daysLeft = (deletedAtSeconds: number) =>
  Math.max(
    0,
    trashDays - Math.floor((Date.now() - deletedAtSeconds * 1000) / dayMs),
  )

export const TrashPage = () => {
  const { t, i18n } = useTranslation()
  const { data: items, isLoading } = useGetTrash()
  const { mutate: restore, isPending: isRestoring } = useRestoreTrash()
  const { mutate: remove, isPending: isRemoving } = useDeleteTrash()
  const encryption = useEncryptionSession()
  const [removing, setRemoving] = useState<TTrashItem>()
  useDocumentTitle(t('navigation.trash'))
  useScreenGuide('trash')

  useEffect(() => {
    if (!items) return
    for (const item of items) {
      if (isTrashExpired(item.deletedAt.seconds)) void remove(item, true)
    }
  }, [items, remove])

  const visible = (items ?? []).filter(
    (item) => !isTrashExpired(item.deletedAt.seconds),
  )

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 md:gap-6 md:p-10 xl:max-w-6xl">
      <div className="grid gap-2">
        <h1 className="text-3xl font-semibold">{t('navigation.trash')}</h1>
        <p className="text-muted-foreground">
          {t('trash.description', { days: trashDays })}
        </p>
      </div>
      {encryption.status === 'locked' && (
        <p className="text-sm text-muted-foreground">{t('trash.locked')}</p>
      )}
      <Card data-guide="trash-list">
        <CardHeader>
          <CardTitle>{t('trash.list')}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('loading')}</p>
          ) : visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('trash.empty')}</p>
          ) : (
            <ul className="grid divide-y">
              {visible.map((item) => (
                <li
                  key={`${item.collection}/${item.id}`}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {item.title || t('trash.untitled')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t(`trash.kinds.${item.collection}`)}
                      {' · '}
                      {t('trash.daysLeft', {
                        count: daysLeft(item.deletedAt.seconds),
                      })}
                      {' · '}
                      {new Date(
                        item.deletedAt.seconds * 1000,
                      ).toLocaleDateString(i18n.language)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      disabled={isRestoring || isRemoving}
                      onClick={() => void restore(item)}
                    >
                      {t('trash.restore')}
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={isRestoring || isRemoving}
                      onClick={() => setRemoving(item)}
                    >
                      {t('trash.remove')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <ConfirmDelete
        open={!!removing}
        setOpen={(open) => {
          if (!open) setRemoving(undefined)
        }}
        item={t(
          removing ? `trash.kinds.${removing.collection}` : 'trash.untitled',
        )}
        confirmLabel={t('trash.remove')}
        onConfirm={() => {
          if (removing) void remove(removing)
        }}
      />
    </div>
  )
}
