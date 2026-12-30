export type TStaffRole = 'owner' | 'admin'

// `staff/{uid}`: who may open Find account and Manage site.
export type TStaffResponse = {
  uid: string
  role: TStaffRole
  email: string
  displayName: string
}

// An account as the staff pages show it: never item content.
export type TStaffAccount = {
  uid: string
  email: string
  displayName: string
  photoURL: string
  createdAt: string | null
  encrypted: boolean
  plan: 'plus' | null
  planEndsAt: string | null
  staffRole: TStaffRole | null
  // Absent until the staff Functions that count usage are deployed.
  lastSignInAt?: string | null
  // Absent until the staff Functions that read it are deployed.
  lastAccessAt?: string | null
  usage?: {
    notes: number
    tasks: number
    finances: number
    healthLogs: number
    aiThisMonth?: number
    aiTotal?: number
    aiLastUsedAt?: string | null
  }
}

export type TStaffDelivery = {
  orderId: string
  months: number
  paidAt: string
  planEndsAt: string
  // Set once the owner recorded a refund.
  refundedAt?: string | null
}

// An account's invites: who invited it, whom it invited, and its shares of
// their Plus purchases.
export type TStaffReferral = {
  code: string | null
  invitedBy: { email: string; rewarded: boolean } | null
  invited: {
    uid: string
    email: string
    displayName: string
    photoURL: string
    createdAt: string | null
    rewarded: boolean
  }[]
  shares: {
    orderId: string
    buyerEmail: string
    months: number
    share: number
    status: 'holding' | 'payable' | 'paid' | 'void'
    payableAt: string | null
  }[]
  holding: number
  payable: number
  paid: number
}

export type TStaffLookup = {
  account: TStaffAccount
  deliveries: TStaffDelivery[]
  // Absent until the staff Functions that read invites are deployed.
  referral?: TStaffReferral
}

export type TStaffAccountSort =
  | 'priority'
  | 'newest'
  | 'oldest'
  | 'name'
  | 'email'
  | 'recent'
  | 'plus'
  | 'usage'

export const staffAccountPageSizes = [5, 10, 20, 50] as const

export type TStaffAccountPageSize = (typeof staffAccountPageSizes)[number]

export type TStaffAccountPage = {
  accounts: TStaffAccount[]
  nextCursor: string | null
}

export type TStaffOverview = {
  accounts: number
  plus: number
  maintenance: boolean
  // Absent until the staff Functions that count these are deployed.
  notes?: number
  tasks?: number
  finances?: number
  healthLogs?: number
  ai?: number
}

export type TStaffOverviewMetric =
  | 'accounts'
  | 'plus'
  | 'withoutPlus'
  | 'content'
  | 'notes'
  | 'tasks'
  | 'books'
  | 'health'
  | 'ai'

export type TStaffOverviewDay = {
  date: string
  accounts: number
  plus: number
  withoutPlus: number
  notes: number
  tasks: number
  finances: number
  healthLogs: number
  ai: number
}

export type TStaffOverviewHistory = {
  days: TStaffOverviewDay[]
}

export type TStaffAudit = {
  id: string
  action: string
  actorEmail: string
  targetEmail?: string
  createdAt?: { seconds: number }
}
