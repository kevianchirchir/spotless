import { smallImage } from '../spotify'
import { useApp } from '../AppContext'
import Icon from './Icon'

export default function Sidebar() {
  const { page, goRoot, go, playlists, playlistsLoading, playlistsError, player } = useApp()
  const playingUri = player.state?.context?.uri

  const nav = (id, label, icon) => (
    <button onClick={() => goRoot(id)}
      className={`nav-button flex items-center gap-3 rounded-lg px-3 py-2.5 text-left font-semibold hover:text-white ${
        page.view === id ? 'active' : 'text-neutral-400'
      }`}>
      <Icon name={icon} className="size-[22px] shrink-0" />
      {label}
    </button>
  )

  return (
    <aside className="glass-panel flex w-60 shrink-0 flex-col gap-1 rounded-2xl p-4">
      {nav('home', 'Home', 'home')}
      {nav('library', 'Your Library', 'library')}

      <h2 className="mt-4 px-2 text-xs font-bold uppercase tracking-wide text-neutral-500">Playlists</h2>
      <ul className="-mx-2 mt-1 min-h-0 flex-1 overflow-y-auto">
        {playlistsLoading && <li className="px-2 py-2 text-xs text-neutral-500">Loading playlists…</li>}
        {playlistsError && <li role="alert" className="px-2 py-2 text-xs leading-5 text-amber-300">{playlistsError}</li>}
        {!playlistsLoading && !playlistsError && playlists.length === 0 && (
          <li className="px-2 py-2 text-xs text-neutral-500">No playlists found.</li>
        )}
        {playlists.map((p) => (
          <li key={p.id}>
            <button onClick={() => go({ view: 'playlist', playlist: p })}
              className="playlist-nav flex w-full items-center gap-3 rounded-lg p-2 text-left">
              <img src={smallImage(p.images)} width="40" height="40" loading="lazy" decoding="async"
                className="size-10 shrink-0 rounded bg-neutral-800 object-cover" alt="" />
              <span className={`truncate text-sm ${playingUri === p.uri ? 'text-[#28dbff]' : ''}`}>{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}