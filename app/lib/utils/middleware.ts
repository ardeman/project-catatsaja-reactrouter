import { User } from 'firebase/auth'
import { NavigateFunction, type Location } from 'react-router'

import { authActionPage, authPages, protectedPages } from '~/lib/configs/page'
import { readStartPage } from '~/lib/constants/navigation'
import { extractPathSegment } from '~/lib/utils/parser'

type TProperties = {
  navigate: NavigateFunction
  location: Location
  user?: User | null
  // Running as the installed app: the landing page is not part of it.
  isStandalone?: boolean
}

export const middleware = (properties: TProperties) => {
  const { navigate, location, user, isStandalone } = properties
  const { pathname, search } = location
  const extractedPath = extractPathSegment(pathname)

  if (!user && protectedPages.has(extractedPath)) {
    const url = `/auth/sign-in?redirect=${encodeURIComponent(
      pathname + search,
    )}`
    return navigate(url, { replace: true })
  }

  if (isStandalone && pathname === '/' && !user) {
    return navigate('/auth/sign-in', { replace: true })
  }

  if (!user || pathname === authActionPage || !authPages.has(extractedPath)) {
    return
  }

  const redirect = new URLSearchParams(search).get('redirect')
  const url = redirect || `/${readStartPage()}`
  return navigate(url, { replace: true })
}
