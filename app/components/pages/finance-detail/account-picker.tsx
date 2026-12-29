import { Wallet } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/base/select'
import { Label } from '~/components/ui/label'

import { TAccountChoice } from './type'

const NONE = '__none'

type TProperties = {
  accounts: TAccountChoice[]
  value?: string
  onChange: (account?: string) => void
  className?: string
}

// The account money goes out of or into: its balance changes with the entry.
// Shows nothing when the book has no accounts.
export const AccountPicker = ({
  accounts,
  value,
  onChange,
  className,
}: TProperties) => {
  const { t } = useTranslation()
  const id = useId()
  if (accounts.length === 0) return
  const current = accounts.some((account) => account.id === value)
    ? value
    : NONE

  return (
    <div className={className}>
      {/* The entry form makes every label a block, so the row is a span. */}
      <Label id={id}>
        <span className="flex items-center gap-1">
          <Wallet
            aria-hidden="true"
            className="size-3.5"
          />
          {t('finances.form.account.label')}
        </span>
      </Label>
      <Select
        value={current}
        onValueChange={(next) => {
          // Radix reports "" when the option list changes under it.
          if (!next) return
          onChange(next === NONE ? undefined : next)
        }}
      >
        <SelectTrigger
          aria-labelledby={id}
          title={t('finances.form.account.hint')}
          className="mt-1"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>
            {t('finances.form.account.none')}
          </SelectItem>
          {accounts.map((account) => (
            <SelectItem
              key={account.id}
              value={account.id}
            >
              {account.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
