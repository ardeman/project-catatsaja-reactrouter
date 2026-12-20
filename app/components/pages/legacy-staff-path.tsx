import { Navigate, useLocation } from 'react-router'

// Old bookmarks to /admin and /owner, including ?email= from the account list.
export const LegacyStaffPath = (properties: { to: string }) => {
  const { search } = useLocation()
  return (
    <Navigate
      to={`${properties.to}${search}`}
      replace
    />
  )
}
