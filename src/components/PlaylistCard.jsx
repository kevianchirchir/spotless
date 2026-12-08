import { midImage } from '../spotify'
import { useApp } from '../AppContext'

export default function PlaylistCard({ playlist, compact = false }) {
  const { go } = useApp()
  return (
    <button onClick={() => go({ view: 'playlist', playlist })}
      className={`card-surface flex flex-col text-left ${compact ? 'gap-2 rounded-lg p-2.5' : 'gap-3 rounded-xl p-3.5'}`}>
      <img src={midImage(playlist.images)} loading="lazy" decoding="async"
        className="aspect-square w-full rounded-md bg-neutral-800 object-cover" alt="" />
      <b className={`truncate ${compact ? 'text-xs' : 'text-sm'}`}>{playlist.name}</b>
    </button>
  )
}