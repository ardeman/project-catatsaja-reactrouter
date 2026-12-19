import { Dispatch, SetStateAction } from 'react'
import { Trans, useTranslation } from 'react-i18next'

import { Modal } from '~/components/base/modal'

type TProperties = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  item: string
  confirmLabel?: string
  onConfirm: () => void
}

// Asks before stored data is removed. The confirm button stays destructive.
export const ConfirmDelete = ({
  open,
  setOpen,
  item,
  confirmLabel,
  onConfirm,
}: TProperties) => {
  const { t } = useTranslation()

  return (
    <Modal
      open={open}
      setOpen={setOpen}
      title={
        <Trans
          i18nKey="form.delete"
          values={{ item }}
          components={{ span: <span className="text-primary" /> }}
        />
      }
      handleConfirm={() => {
        onConfirm()
        setOpen(false)
      }}
      confirmLabel={confirmLabel ?? t('actions.delete')}
      variant="destructive"
    >
      {item}
    </Modal>
  )
}
