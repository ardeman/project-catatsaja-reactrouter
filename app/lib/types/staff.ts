export type TStaffRole = 'owner' | 'admin'

// `staff/{uid}`: who may open the admin and owner pages.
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
}

export type TStaffLookup = {
  account: TStaffAccount
  deliveries: TStaffDelivery[]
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

export type TStaffAudit = {
  id: string
  action: string
  actorEmail: string
  targetEmail?: string
  createdAt?: { seconds: number }
}
