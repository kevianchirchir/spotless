import { useEffect, useState } from 'react'

const call = (m, p, b) => window.pywebview.api.call(m, p, b)

export const api = {
  get: (p) => call('GET', p),
  put: (p, b) => call('PUT', p, b),
  post: (p, b) => call('POST', p, b),
  delete: (p, b) => call('DELETE', p, b),
}

export const smallImage = (imgs) => imgs?.at(-1)?.url
export const midImage = (imgs) => (imgs?.[1] ?? imgs?.[0])?.url
export const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

export function useGet(path) {
  const [res, setRes] = useState({ path, loading: true, status: 0, data: null })
  useEffect(() => {
    if (!path) return
    let alive = true
    api.get(path).then((r) => alive && setRes({ path, loading: false, ...r }))
    return () => { alive = false }
  }, [path])
  if (!path) return { loading: false, status: 0, data: null }
  return res.path === path ? res : { loading: true, status: 0, data: null }
}