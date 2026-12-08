import { smallImage } from '../spotify'
import { useApp } from '../AppContext'
import Icon from './Icon'
import ArtistLinks from './ArtistLinks'
import AddToPlaylist from './AddToPlaylist'

export default function TrackRow({ track, context, onRemove, removeLabel, removeDisabled = false }) {
  const { player, go } = useApp()
  return (
    <div className="track-row group flex items-center gap-3 rounded-lg p-2">
      <button onClick={() => player.playTrack(track.uri, context)} aria-label={`Play ${track.name}`}
        className="relative size-10 shrink-0 overflow-hidden rounded bg-neutral-800">
        <img src={smallImage(track.album?.images)} width="40" height="40" loading="lazy" decoding="async"
          className="size-10 object-cover" alt="" />
        <span className="absolute inset-0 grid place-items-center bg-black/60 text-white opacity-0 group-hover:opacity-100">
          <Icon name="play" className="size-4" />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <button onClick={() => go({ view: 'track', id: track.id })}
          className="block max-w-full truncate text-left text-sm hover:underline">
          {track.name}
        </button>
        <ArtistLinks artists={track.artists} className="text-xs" />
      </div>
      {onRemove && (
        <button
          onClick={() => onRemove(track)}
          disabled={removeDisabled}
          aria-label={removeLabel || `Remove ${track.name}`}
          title={removeLabel || `Remove ${track.name}`}
          className="rounded-full p-2 text-neutral-500 transition hover:bg-red-400/10 hover:text-red-300 disabled:cursor-wait disabled:opacity-50"
        >
          <Icon name="trash" className="size-4" />
        </button>
      )}
      <AddToPlaylist uri={track.uri} />
    </div>
  )
}