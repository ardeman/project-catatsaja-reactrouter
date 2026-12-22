import { Wallet } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'

import { Collection } from '~/components/base/collection'
import { Modal } from '~/components/base/modal'
import { Share } from '~/components/base/share'
import { useGetFinances } from '~/lib/hooks/use-get-finances'
import { useShareFinance } from '~/lib/hooks/use-share-finance'
import { useUpdateArchive } from '~/lib/hooks/use-update-archive'
import {
  THandleDeletePermission,
  THandleSetPermission,
} from '~/lib/types/common'
import { knownEntries, summaryOf } from '~/lib/utils/finance-analysis'

import { Card } from './card'
import { useFinance } from './context'

export const List = () => {
  const { t } = useTranslation()
  const {
    openConfirmation,
    setOpenConfirmation,
    openShare,
    setOpenShare,
    selectedConfirmation,
    handleConfirm,
    selectedFinance,
    handleCreateFinance,
  } = useFinance()
  const { data: financesData, isLoading } = useGetFinances()
  const { mutate: mutateShare } = useShareFinance()
  const { mutate: archive } = useUpdateArchive()
  const sharedFinance = financesData?.find(
    (item) => item.id === selectedFinance?.id,
  )

  const handleShare = (parameters: THandleSetPermission) => {
    if (!sharedFinance) return
    return mutateShare({ ...parameters, finance: sharedFinance })
  }

  const handleUnshare = (parameters: Pick<THandleDeletePermission, 'uid'>) => {
    if (!sharedFinance) return
    mutateShare({ ...parameters, permission: 'delete', finance: sharedFinance })
  }

  return (
    <>
      <Collection
        collection="finances"
        items={financesData}
        isLoading={isLoading}
        layout="masonry"
        icon={Wallet}
        emptyTitle={t('finances.empty.title')}
        emptyDescription={t('finances.empty.description')}
        createLabel={t('finances.add')}
        onCreate={handleCreateFinance}
        getSearchText={(finance) =>
          [
            finance.title,
            ...knownEntries(finance).flatMap((entry) => [
              entry.description,
              t(`finances.form.category.${entry.category}.label`),
            ]),
            ...(finance.summary?.descriptions ?? []),
          ].join(' ')
        }
        renderCard={(finance, className) => (
          <Card
            finance={finance}
            key={finance.id}
            className={className}
          />
        )}
      />
      <Modal
        open={openConfirmation}
        setOpen={setOpenConfirmation}
        handleConfirm={handleConfirm}
        confirmLabel={t(`actions.${selectedConfirmation?.kind}`)}
        variant="destructive"
        {...(selectedConfirmation &&
          !selectedConfirmation.detail.isArchived && {
            description: t('form.archiveInstead.description'),
            secondaryLabel: t('form.archiveInstead.action'),
            handleSecondary: () => {
              setOpenConfirmation(false)
              void archive('finances', selectedConfirmation.detail.id, true)
            },
          })}
        title={
          <Trans
            i18nKey={`form.${selectedConfirmation?.kind}`}
            values={{ item: t('finances.title') }}
            components={{ span: <span className="text-primary" /> }}
          />
        }
      >
        {selectedConfirmation?.detail.title && (
          <p className="text-xl">{selectedConfirmation.detail.title}</p>
        )}
        <p className="text-muted-foreground">
          {t('finances.entries', {
            count: selectedConfirmation
              ? summaryOf(selectedConfirmation.detail).count
              : 0,
          })}
        </p>
      </Modal>

      <Modal
        open={openShare}
        setOpen={setOpenShare}
        title={
          <Trans
            i18nKey="form.share"
            values={{ item: t('finances.title') }}
            components={{ span: <span className="text-primary" /> }}
          />
        }
      >
        <Share
          path={`/finances/${selectedFinance?.id}`}
          collection="finances"
          id={selectedFinance?.id}
          write={sharedFinance?.permissions?.write || []}
          read={sharedFinance?.permissions?.read || []}
          invited={sharedFinance?.invites}
          handleShare={handleShare}
          handleUnshare={handleUnshare}
        />
      </Modal>
    </>
  )
}
