import { useEffect, useState } from 'react'
import { api } from '../spotify'
import { useApp } from '../AppContext'
import Page from './Page'
import PlaylistCard from './PlaylistCard'
import TrackRow from './TrackRow'

export default function Library() {
  const { playlists } = useApp()
  const [filter, setFilter] = useState('')
  const [liked, setLiked] = useState(null)
  const [removingId, setRemovingId] = useState(null)
  const [removeError, setRemoveError] = useState('')

  useEffect(() => {
    api.get('/me/tracks?limit=20').then((r) =>
      setLiked(r.status === 200 ? r.data.items.map((i) => i.track) : [])
    )
  }, [])

  const shown = playlists.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))

  const removeLiked = async (track) => {
    setRemovingId(track.id)
    setRemoveError('')
    try {
      const response = await api.delete(`/me/library?uris=${encodeURIComponent(track.uri)}`)
      if (response.status < 200 || response.status >= 300) {
        throw new Error(response.data?.error?.message || 'Could not remove this song from your liked songs.')
      }
      setLiked((current) => current.filter((item) => item.id !== track.id))
    } catch (error) {
      setRemoveError(error?.message || 'Could not remove this song from your liked songs.')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <Page>
      <h1 className="mb-5 text-3xl font-extrabold">Your Library and Liked Songs</h1>
      <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter playlists"
        className="search-input mb-6 w-full max-w-sm rounded-full px-5 py-2.5 outline-none placeholder:text-neutral-400" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
        {shown.map((p) => <PlaylistCard key={p.id} playlist={p} compact />)}
      </div>
      {!shown.length && <p className="text-sm text-neutral-400">No playlists found.</p>}

      <h2 className="mb-3 mt-9 text-[22px] font-extrabold">Liked songs</h2>
      {removeError && <p role="alert" className="mb-3 text-sm text-amber-300">{removeError}</p>}
      {liked === null && <p className="text-sm text-neutral-400">Loading…</p>}
      {liked?.length === 0 && <p className="text-sm text-neutral-400">Nothing here yet.</p>}
      <ul>
        {liked?.map((t) => (
          <li key={t.id}>
            <TrackRow
              track={t}
              onRemove={removeLiked}
              removeLabel={`Remove ${t.name} from liked songs`}
              removeDisabled={removingId === t.id}
            />
          </li>
        ))}
      </ul>
    </Page>
  )
}