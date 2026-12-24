import { CardColumns } from '~/components/base/card-columns'

import { Ai } from './ai'
import { Blocked } from './blocked'
import { AccountSettingsProvider } from './context'
import { DeleteAccount } from './delete-account'
import { Email } from './email'
import { ExportData } from './export-data'
import { Google } from './google'
import { Password } from './password'
import { Security } from './security'

export const AccountSettingsPage = () => {
  return (
    <AccountSettingsProvider>
      <CardColumns
        cards={[
          { key: 'email', column: 0, node: <Email /> },
          { key: 'google', column: 1, node: <Google /> },
          { key: 'password', column: 0, node: <Password /> },
          { key: 'security', column: 0, node: <Security /> },
          { key: 'ai', column: 1, node: <Ai /> },
          { key: 'blocked', column: 1, node: <Blocked /> },
          { key: 'export', column: 0, node: <ExportData /> },
          { key: 'delete', column: 1, node: <DeleteAccount /> },
        ]}
      />
    </AccountSettingsProvider>
  )
}
