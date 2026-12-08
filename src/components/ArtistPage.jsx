import { useGet, midImage } from '../spotify'
import { useApp } from '../AppContext'
import Page from './Page'
import Icon from './Icon'
import TrackRow from './TrackRow'

export default function ArtistPage({ id }) {
  const { player } = useApp()
  const artist = useGet(`/artists/${id}`)
  const name = artist.data?.name
  const songs = useGet(name ? `/search?type=track&limit=10&q=${encodeURIComponent(`artist:"${name}"`)}` : null)
  const albums = useGet(`/artists/${id}/albums?include_groups=album,single&limit=10`)

  if (artist.loading) return <Page><p className="text-sm text-neutral-400">Loading…</p></Page>
  if (!artist.data) return <Page><p className="text-sm text-neutral-400">Could not load this artist.</p></Page>

  const a = artist.data
  const tracks = (songs.data?.tracks?.items ?? []).filter((t) => t.artists.some((x) => x.id === id))
  const releases = albums.status === 200 ? albums.data?.items ?? [] : []

  return (
    <Page>
      <header className="mb-6 flex items-end gap-5">
        <img src={midImage(a.images)} className="hero-art size-40 shrink-0 rounded-full bg-neutral-800 object-cover" alt="" />
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase text-neutral-300">Artist</div>
          <h1 className="truncate text-4xl font-extrabold">{a.name}</h1>
          {a.genres?.length > 0 && <div className="mt-1 text-sm text-neutral-300">{a.genres.slice(0, 3).join(', ')}</div>}
        </div>
      </header>

      <button onClick={() => player.playContext(a.uri)} aria-label="Play artist"
        className="accent-button mb-6 grid size-12 place-items-center rounded-full text-black">
        <Icon name="play" />
      </button>

      {tracks.length > 0 && (
        <>
          <h2 className="mb-3 text-[22px] font-extrabold">Songs</h2>
          <ul className="mb-8">
            {tracks.map((t) => <li key={t.id}><TrackRow track={t} /></li>)}
          </ul>
        </>
      )}

      {releases.length > 0 && (
        <>
          <h2 className="mb-3 text-[22px] font-extrabold">Albums and singles</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {releases.map((r) => (
              <button key={r.id} onClick={() => player.playContext(r.uri)}
                className="card-surface flex flex-col gap-3 rounded-xl p-3.5 text-left">
                <img src={midImage(r.images)} loading="lazy" decoding="async"
                  className="aspect-square w-full rounded-md bg-neutral-800 object-cover" alt="" />
                <span className="min-w-0">
                  <b className="block truncate text-sm">{r.name}</b>
                  <span className="text-xs text-neutral-400">{r.release_date?.slice(0, 4)}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Page>
  )
}