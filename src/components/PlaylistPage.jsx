import { useGet, midImage, api } from '../spotify'
import { useState } from 'react'
import { useApp } from '../AppContext'
import Page from './Page'
import Icon from './Icon'
import TrackRow from './TrackRow'

export default function PlaylistPage({ playlist }) {
  const { player, writable } = useApp()
  const { loading, status, data } = useGet(`/playlists/${playlist.id}/items?limit=50`)
  const [removedPositions, setRemovedPositions] = useState([])
  const [removingPosition, setRemovingPosition] = useState(null)
  const [removeError, setRemoveError] = useState('')
  const canEdit = writable.some((item) => item.id === playlist.id)
  const tracks = (data?.items ?? [])
    .map((entry, position) => ({ track: entry.item ?? entry.track, position }))
    .filter(({ track, position }) => track?.uri?.startsWith('spotify:track:') && !removedPositions.includes(position))

  const removeTrack = async ({ track, position }) => {
    setRemovingPosition(position)
    setRemoveError('')
    try {
      const response = await api.delete(`/playlists/${playlist.id}/items`, {
        items: [{ uri: track.uri }],
      })
      if (response.status < 200 || response.status >= 300) {
        throw new Error(response.data?.error?.message || 'Could not remove this song from the playlist.')
      }
      setRemovedPositions((current) => [...current, position])
    } catch (error) {
      setRemoveError(error?.message || 'Could not remove this song from the playlist.')
    } finally {
      setRemovingPosition(null)
    }
  }

  return (
    <Page>
      <header className="mb-6 flex items-end gap-5">
        <img src={midImage(playlist.images)} className="hero-art size-40 shrink-0 rounded-xl bg-neutral-800 object-cover" alt="" />
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase text-neutral-300">Playlist</div>
          <h1 className="truncate text-4xl font-extrabold">{playlist.name}</h1>
          <div className="mt-1 text-sm text-neutral-300">{playlist.owner?.display_name}</div>
        </div>
      </header>

      <button onClick={() => player.playContext(playlist.uri)} aria-label="Play playlist"
        className="accent-button mb-6 grid size-12 place-items-center rounded-full text-black">
        <Icon name="play" />
      </button>

      {loading && <p className="text-sm text-neutral-400">Loading…</p>}
      {!loading && status !== 200 && (
        <p className="text-sm text-neutral-400">
          Spotify only shares the songs in playlists you own or collaborate on.
        </p>
      )}
      {!loading && status === 200 && tracks.length === 0 && <p className="text-sm text-neutral-400">No songs yet.</p>}
      {removeError && <p role="alert" className="mb-3 text-sm text-amber-300">{removeError}</p>}
      <ul>
        {tracks.map(({ track, position }) => (
          <li key={`${track.id}-${position}`}>
            <TrackRow
              track={track}
              context={playlist.uri}
              onRemove={canEdit ? () => removeTrack({ track, position }) : undefined}
              removeLabel={`Remove ${track.name} from ${playlist.name}`}
              removeDisabled={removingPosition === position}
            />
          </li>
        ))}
      </ul>
    </Page>
  )
}