import api, { parseApiError } from '../api/client.js'

/*
  Download a file from the API. A plain <a href> cannot send the login token, so the file is
  fetched with axios (which adds it) and then saved through a temporary link.
  Throws an Error with the server's message if the download is refused.
*/
export async function downloadFile(path, fallbackName) {
  let res
  try {
    res = await api.get(path, { responseType: 'blob' })
  } catch (err) {
    // With responseType "blob" an error message also arrives as a Blob: read it as JSON
    const body = err.response?.data
    if (body instanceof Blob) {
      const message = await body
        .text()
        .then((text) => JSON.parse(text).message)
        .catch(() => null)
      if (message) throw new Error(message)
    }
    throw new Error(parseApiError(err).message)
  }

  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? fallbackName
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
