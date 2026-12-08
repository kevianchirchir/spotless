import { midImage } from '../spotify'
import { useApp } from '../AppContext'

export default function PlaylistCard({ playlist }) {
  const { go } = useApp()
  return (
    <button onClick={() => go({ view: 'playlist', playlist })}
      className="card-surface flex flex-col gap-3 rounded-xl p-3.5 text-left">
      <img src={midImage(playlist.images)} loading="lazy" decoding="async"
        className="aspect-square w-full rounded-md bg-neutral-800 object-cover" alt="" />
      <b className="truncate text-sm">{playlist.name}</b>
    </button>
  )
}