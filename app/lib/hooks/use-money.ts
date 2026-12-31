import { useTranslation } from 'react-i18next'

import { useUserData } from '~/lib/hooks/use-get-user'
import { useHideAmounts } from '~/lib/hooks/use-hide-amounts'
import { TFinanceCurrency } from '~/lib/types/finance'
import { formatCurrency, getDefaultCurrencyFormat } from '~/lib/utils/parser'

// Formats amounts with the person's own currency format (settings). When
// this browser hides amounts, every number becomes the same mask.
export const useMoney = () => {
  const { t } = useTranslation()
  const { data: userData } = useUserData()
  const [hidden] = useHideAmounts()
  const format = userData?.currencyFormat ?? getDefaultCurrencyFormat()

  return (amount: number, currency: TFinanceCurrency, isSigned = false) => {
    if (hidden) return t('finances.hiddenAmount')
    const text = formatCurrency({ amount: Math.abs(amount), format, currency })
    if (!isSigned || amount === 0) return text
    return `${amount < 0 ? '−' : '+'}${text}`
  }
}
