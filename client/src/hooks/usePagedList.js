import { useCallback, useEffect, useState } from 'react'
import api, { parseApiError } from '../api/client.js'

/*
  Loads one page of a list from the server (admin panel, M12).
  params: the filters (search, role, page, ...); changing them reloads the list.
  Returns { data, error, loading, reload }. data: whatever the server sent ({ ..., page, pages, total }).
  The previous page stays on screen while the next one loads (loading = true).
*/
export default function usePagedList(url, params) {
  const [result, setResult] = useState({ request: null, data: null, error: '' })
  const [version, setVersion] = useState(0) // bumped by reload()
  const paramsKey = JSON.stringify(params)
  const request = `${url}?${paramsKey}#${version}`

  useEffect(() => {
    let cancelled = false
    api
      .get(url, { params: JSON.parse(paramsKey) })
      .then((res) => !cancelled && setResult({ request, data: res.data, error: '' }))
      .catch((err) => !cancelled && setResult((r) => ({ ...r, request, error: parseApiError(err).message })))
    return () => {
      cancelled = true
    }
  }, [url, paramsKey, request])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return { data: result.data, error: result.error, loading: result.request !== request, reload }
}
