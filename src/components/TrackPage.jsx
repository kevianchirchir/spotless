import { useGet, midImage, mmss } from '../spotify'
import { useApp } from '../AppContext'
import Page from './Page'
import Icon from './Icon'
import ArtistLinks from './ArtistLinks'
import AddToPlaylist from './AddToPlaylist'

export default function TrackPage({ id }) {
  const { player } = useApp()
  const { loading, data: t } = useGet(`/tracks/${id}`)

  if (loading) return <Page><p className="text-sm text-neutral-400">Loading…</p></Page>
  if (!t) return <Page><p className="text-sm text-neutral-400">Could not load this song.</p></Page>

  return (
    <Page>
      <header className="mb-6 flex items-end gap-5">
        <img src={midImage(t.album?.images)} className="hero-art size-48 shrink-0 rounded-xl bg-neutral-800 object-cover" alt="" />
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase text-neutral-300">Song</div>
          <h1 className="text-4xl font-extrabold">{t.name}</h1>
          <ArtistLinks artists={t.artists} className="mt-2 text-sm text-neutral-300" />
          <div className="mt-1 text-sm text-neutral-400">
            {t.album?.name} · {t.album?.release_date?.slice(0, 4)} · {mmss(t.duration_ms)}
          </div>
        </div>
      </header>
      <div className="flex items-center gap-3">
        <button onClick={() => player.playTrack(t.uri)} aria-label="Play song"
          className="accent-button grid size-12 place-items-center rounded-full text-black">
          <Icon name="play" />
        </button>
        <AddToPlaylist uri={t.uri} />
      </div>
    </Page>
  )
}