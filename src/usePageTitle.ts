import { useEffect } from 'react'

/** Sets `document.title` while the calling route is mounted. */
export const usePageTitle = (title: string) => {
  useEffect(() => {
    document.title = title
  }, [title])
}
