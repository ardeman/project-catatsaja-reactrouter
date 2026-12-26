import { StickyNote } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'

import { Collection } from '~/components/base/collection'
import { Modal } from '~/components/base/modal'
import { Share } from '~/components/base/share'
import { useGetNoteList } from '~/lib/hooks/use-get-note-list'
import { useShareNote } from '~/lib/hooks/use-share-note'
import { useUpdateArchive } from '~/lib/hooks/use-update-archive'
import {
  THandleDeletePermission,
  THandleSetPermission,
} from '~/lib/types/common'
import { toPlainText } from '~/lib/utils/parser'

import { Card } from './card'
import { useNote } from './context'

export const List = () => {
  const { t } = useTranslation()
  const {
    openConfirmation,
    setOpenConfirmation,
    openShare,
    setOpenShare,
    selectedConfirmation,
    handleConfirm,
    selectedNote,
    handleCreateNote,
  } = useNote()
  const { data: notesData, isComplete, isLoading } = useGetNoteList()
  const { mutate: mutateShare } = useShareNote()
  const { mutate: archive } = useUpdateArchive()
  const sharedNote = notesData?.find((item) => item.id === selectedNote?.id)

  const handleShare = (parameters: THandleSetPermission) => {
    if (!sharedNote) return
    return mutateShare({ ...parameters, note: sharedNote })
  }

  const handleUnshare = (parameters: Pick<THandleDeletePermission, 'uid'>) => {
    if (!sharedNote) return
    mutateShare({ ...parameters, permission: 'delete', note: sharedNote })
  }

  return (
    <>
      <Collection
        collection="notes"
        items={notesData}
        isLoading={isLoading}
        isComplete={isComplete}
        layout="masonry"
        icon={StickyNote}
        emptyTitle={t('notes.empty.title')}
        emptyDescription={t('notes.empty.description')}
        createLabel={t('notes.add')}
        onCreate={handleCreateNote}
        getSearchText={(note) => `${note.title} ${toPlainText(note.content)}`}
        renderCard={(note, className) => (
          <Card
            note={note}
            key={note.id}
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
              void archive('notes', selectedConfirmation.detail.id, true)
            },
          })}
        title={
          <Trans
            i18nKey={`form.${selectedConfirmation?.kind}`}
            values={{ item: t('notes.title') }}
            components={{ span: <span className="text-primary" /> }}
          />
        }
      >
        {selectedConfirmation?.detail.title && (
          <p className="text-xl">{selectedConfirmation.detail.title}</p>
        )}
        {selectedConfirmation?.detail.content && (
          <p className="line-clamp-3 text-muted-foreground">
            {toPlainText(selectedConfirmation.detail.content)}
          </p>
        )}
      </Modal>

      <Modal
        open={openShare}
        setOpen={setOpenShare}
        title={
          <Trans
            i18nKey="form.share"
            values={{ item: t('notes.title') }}
            components={{ span: <span className="text-primary" /> }}
          />
        }
      >
        <Share
          path={`/notes/${selectedNote?.id}`}
          collection="notes"
          id={selectedNote?.id}
          write={sharedNote?.permissions?.write || []}
          read={sharedNote?.permissions?.read || []}
          invited={sharedNote?.invites}
          handleShare={handleShare}
          handleUnshare={handleUnshare}
        />
      </Modal>
    </>
  )
}
