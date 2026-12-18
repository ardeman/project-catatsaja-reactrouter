import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore'

import { firestore } from '~/lib/configs/firestore'
import { TStaffAudit, TStaffResponse, TStaffRole } from '~/lib/types/staff'

const asRole = (value: unknown): TStaffRole | undefined =>
  value === 'owner' || value === 'admin' ? value : undefined

const asStaff = (
  uid: string,
  data: Record<string, unknown> | undefined,
): TStaffResponse | undefined => {
  const role = asRole(data?.role)
  if (!role) return
  return {
    uid,
    role,
    email: String(data?.email ?? ''),
    displayName: String(data?.displayName ?? ''),
  }
}

// The signed-in person's staff entry, live. Missing means they are not staff.
export const subscribeToStaff = (
  uid: string,
  onData: (staff: TStaffResponse | undefined) => void,
  onError: (error: unknown) => void,
) => {
  if (!firestore) {
    onData(undefined)
    return () => {}
  }
  return onSnapshot(
    doc(firestore, 'staff', uid),
    (snap) => onData(asStaff(uid, snap.data())),
    onError,
  )
}

// Everyone named as staff. Only the owner may list this collection.
export const subscribeToStaffMembers = (
  onData: (members: TStaffResponse[]) => void,
  onError: (error: unknown) => void,
) => {
  if (!firestore) {
    onData([])
    return () => {}
  }
  return onSnapshot(
    collection(firestore, 'staff'),
    (snap) =>
      onData(
        snap.docs
          .map((document) => asStaff(document.id, document.data()))
          .filter((member) => member !== undefined)
          .toSorted((a, b) => a.email.localeCompare(b.email)),
      ),
    onError,
  )
}

// Recent staff actions. Only the owner may read them.
export const subscribeToStaffAudit = (
  onData: (entries: TStaffAudit[]) => void,
  onError: (error: unknown) => void,
) => {
  if (!firestore) {
    onData([])
    return () => {}
  }
  return onSnapshot(
    query(
      collection(firestore, 'staffAudit'),
      orderBy('createdAt', 'desc'),
      limit(30),
    ),
    (snap) =>
      onData(
        snap.docs
          .map((document) => {
            const data = document.data()
            return {
              id: document.id,
              action: String(data.action ?? ''),
              actorEmail: String(data.actorEmail ?? ''),
              targetEmail:
                typeof data.targetEmail === 'string'
                  ? data.targetEmail
                  : undefined,
              createdAt: data.createdAt,
            }
          })
          .toSorted(
            (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0),
          ),
      ),
    onError,
  )
}
