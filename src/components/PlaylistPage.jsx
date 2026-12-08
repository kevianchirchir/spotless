import { useGet, midImage } from '../spotify'
import { useApp } from '../AppContext'
import Page from './Page'
import Icon from './Icon'
import TrackRow from './TrackRow'

export default function PlaylistPage({ playlist }) {
  const { player } = useApp()
  const { loading, status, data } = useGet(`/playlists/${playlist.id}/items?limit=50`)
  const tracks = (data?.items ?? [])
    .map((i) => i.item ?? i.track)
    .filter((t) => t?.uri?.startsWith('spotify:track:'))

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
      <ul>
        {tracks.map((t, i) => (
          <li key={`${t.id}-${i}`}><TrackRow track={t} context={playlist.uri} /></li>
        ))}
      </ul>
    </Page>
  )
}