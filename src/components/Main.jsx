import { useEffect, useState } from 'react'
import { api } from '../spotify'
import { useApp } from '../AppContext'
import Page from './Page'
import PlaylistCard from './PlaylistCard'
import TrackRow from './TrackRow'

export default function Main({ view }) {
  const { playlists, searchQuery: query, goRoot } = useApp()
  const [search, setSearch] = useState({ query: '', tracks: [], loading: false, error: '' })

  useEffect(() => {
    const term = query.trim()
    let active = true
    if (!term) return () => { active = false }

    const id = setTimeout(async () => {
      setSearch({ query: term, tracks: [], loading: true, error: '' })
      try {
        const r = await api.get(`/search?type=track&limit=10&q=${encodeURIComponent(term)}`)
        if (r.status >= 400) throw new Error(r.data?.error?.message || 'Could not load search results.')
        if (active) setSearch({ query: term, tracks: r.data?.tracks?.items ?? [], loading: false, error: '' })
      } catch (error) {
        if (active) setSearch({ query: term, tracks: [], loading: false, error: error?.message || 'Could not load search results.' })
      }
    }, 350)
    return () => {
      active = false
      clearTimeout(id)
    }
  }, [query])
  const term = query.trim()
  const tracks = search.query === term ? search.tracks : []

  return (
    <Page>
      {term ? (
        <>
          <h1 className="mb-5 text-2xl font-bold">Search results</h1>
          {search.query !== term || search.loading
            ? <p className="text-sm text-neutral-400">Searching songs…</p>
            : search.error
              ? <p role="alert" className="text-sm text-amber-300">{search.error}</p>
              : tracks.length > 0
                ? <ul>{tracks.map((t) => <li key={t.id}><TrackRow track={t} /></li>)}</ul>
                : <p className="text-sm text-neutral-400">No songs found.</p>}
        </>
      ) : view === 'home' ? (
        <>
          <div className="mb-7">
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-[#67dcf5]">Made for you</p>
            <h1 className="text-4xl font-extrabold tracking-tight">Good evening</h1>
          </div>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-[22px] font-extrabold">Your playlists</h2>
            {playlists.length > 8 && <button className="text-xs font-semibold text-neutral-400 hover:text-white transition-colors cursor-pointer" onClick={() => goRoot("library")}>View all</button>}
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {playlists.slice(0, 8).map((p) => <PlaylistCard key={p.id} playlist={p} />)}
          </div>
        </>
      ) : <p className="text-sm text-neutral-400">Search for a song to get started.</p>}
    </Page>
  )
}