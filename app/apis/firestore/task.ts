import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'

import { auth } from '~/lib/configs/firebase'
import { firestore } from '~/lib/configs/firestore'
import { TLiveSubscription } from '~/lib/types/common'
import {
  TCreateTaskRequest,
  TPinTaskRequest,
  TTaskPermissionRequest,
  TTaskResponse,
  TUpdateTaskRequest,
} from '~/lib/types/task'

import {
  createShared,
  setDeleted,
  setSharedPermission,
  subscribeShared,
  subscribeSharedOne,
  unlinkShared,
  updateShared,
} from './shared-document'

export const createTask = (data: TCreateTaskRequest) =>
  createShared('tasks', data)

export const updateTask = (data: TUpdateTaskRequest) => {
  const { id, ...rest } = data
  return updateShared('tasks', id, rest)
}

export const pinTask = async (data: TPinTaskRequest) => {
  const { task, isPinned } = data
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const pinnedBy = new Set(task.pinnedBy || [])
  if (isPinned) {
    pinnedBy.add(auth.currentUser.uid)
  } else {
    pinnedBy.delete(auth.currentUser.uid)
  }

  const reference = doc(firestore, 'tasks', task.id)
  return await updateDoc(reference, {
    pinnedBy: [...pinnedBy],
  })
}

const schedulesOf = async (id: string) => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  return getDocs(collection(firestore, 'tasks', id, 'pushSchedule'))
}

// The list stays, hidden from lists, and its due-date pushes stop.
export const trashTask = async (task: TTaskResponse) => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  if (!auth?.currentUser) throw new Error('No user is currently signed in.')
  const schedules = await schedulesOf(task.id)
  const batch = writeBatch(firestore)
  batch.update(doc(firestore, 'tasks', task.id), {
    deletedAt: serverTimestamp(),
  })
  for (const schedule of schedules.docs) batch.delete(schedule.ref)
  await batch.commit()
  return task
}

export const restoreTask = (task: Pick<TTaskResponse, 'id'>) =>
  setDeleted('tasks', task.id, false)

export const deleteTask = async (task: TTaskResponse) => {
  const { id } = task
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'tasks', id)
  const schedules = await schedulesOf(id)
  const batch = writeBatch(firestore)
  for (const schedule of schedules.docs) batch.delete(schedule.ref)
  batch.delete(reference)
  await batch.commit()
  return task
}

export const unlinkTask = (task: TTaskResponse) => unlinkShared('tasks', task)

export const setTaskPermission = (form: TTaskPermissionRequest) =>
  setSharedPermission('tasks', form.task, form.uid, form.permission, {
    allowPlain: form.allowPlain,
  })

export const subscribeToTasks: TLiveSubscription<TTaskResponse[]> = (
  uid,
  onData,
  onError,
) => subscribeShared<TTaskResponse>('tasks', uid, onData, onError)

export const subscribeToTask = (
  id: string,
  uid: string,
  onData: (data: TTaskResponse | undefined) => void,
  onError: (error: unknown) => void,
) => subscribeSharedOne<TTaskResponse>('tasks', id, uid, onData, onError)
