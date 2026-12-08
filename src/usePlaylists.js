import { useEffect, useMemo, useState } from 'react'
import { api } from './spotify'

export default function usePlaylists() {
  const [data, setData] = useState({
    playlists: [],
    meId: null,
    loading: true,
    error: '',
  })

  useEffect(() => {
    let active = true
    Promise.all([api.get('/me/playlists?limit=50'), api.get('/me')])
      .then(([playlistsResponse, profileResponse]) => {
        if (!active) return
        const failedResponse = [playlistsResponse, profileResponse]
          .find((response) => response.status < 200 || response.status >= 300)
        if (failedResponse) {
          const message = failedResponse.data?.error?.message
          const error = failedResponse.status === 401 || failedResponse.status === 403
            ? 'Spotify denied playlist access. Sign out and reconnect, then approve the requested permissions.'
            : message || `Could not load playlists (Spotify error ${failedResponse.status}).`
          setData({ playlists: [], meId: null, loading: false, error })
          return
        }

        const items = playlistsResponse.data?.items
        const meId = profileResponse.data?.id
        if (!Array.isArray(items) || !meId) {
          setData({
            playlists: [],
            meId: null,
            loading: false,
            error: 'Spotify returned an incomplete playlist or profile response.',
          })
          return
        }
        setData({ playlists: items, meId, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) {
          setData({
            playlists: [],
            meId: null,
            loading: false,
            error: error?.message || 'Could not connect to Spotify to load playlists.',
          })
        }
      })
    return () => { active = false }
  }, [])

  // Playlists you can add songs to
  const writable = useMemo(
    () => data.playlists.filter((p) => p.owner?.id === data.meId || p.collaborative),
    [data]
  )
  return {
    playlists: data.playlists,
    writable,
    loading: data.loading,
    error: data.error,
  }
}