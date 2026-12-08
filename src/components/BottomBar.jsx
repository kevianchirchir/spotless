import { useEffect, useRef, useState } from 'react'
import { smallImage } from '../spotify'
import { mmss } from '../spotify'
import { useApp } from '../AppContext'
import Icon from './Icon'
import ArtistLinks from './ArtistLinks'
import AddToPlaylist from './AddToPlaylist'
import { spotifyVolumeToSlider } from '../volume'

export default function BottomBar() {
  const { player, go } = useApp()
  const { state, notice, toggle, next, prev, toggleShuffle, toggleRepeat, setVolume, seek } = player
  const [clock, setClock] = useState(0)
  const [seekPreview, setSeekPreview] = useState(null)
  const seeking = useRef(false)
  const track = state?.item
  const duration = track?.duration_ms ?? 0
  const elapsed = Math.min(
    duration,
    Math.max(
      0,
      (state?.progress_ms ?? 0) +
        (state?.is_playing ? Math.max(0, clock - (state?._receivedAt ?? clock)) : 0),
    ),
  )
  const sliderValue = seekPreview && seekPreview.trackId === track?.id ? seekPreview.position : elapsed
  const playedPercent = duration ? Math.min(100, Math.max(0, (sliderValue / duration) * 100)) : 0
  const volumeSliderValue = spotifyVolumeToSlider(state?.device?.volume_percent ?? 0)
  const small = 'control-button p-2 hover:text-white'
  const tone = (on) => (on ? 'text-[#28dbff]' : 'text-neutral-400')

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])

  const finishSeek = (value) => {
    if (!seeking.current || !duration) return
    seeking.current = false
    setSeekPreview(null)
    seek(Number(value))
  }

  return (
    <footer className="player-footer grid h-28 shrink-0 grid-cols-[minmax(0,1fr)_minmax(240px,2fr)_minmax(0,1fr)] items-center rounded-2xl px-4">
      <div className="flex min-w-0 items-center gap-3">
        {track && (
          <>
            <img src={smallImage(track.album?.images)} width="52" height="52" decoding="async"
              className="size-[52px] shrink-0 rounded-md" alt="" />
            <div className="min-w-0">
              <button onClick={() => go({ view: 'track', id: track.id })}
                className="block max-w-full truncate text-left text-sm hover:underline">
                {track.name}
              </button>
              <ArtistLinks artists={track.artists} className="text-xs" />
            </div>
            <AddToPlaylist uri={track.uri} up />
          </>
        )}
      </div>

      <div className="flex min-w-0 flex-col items-center gap-1">
        <div className="flex items-center gap-1">
          <button onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={!!state?.shuffle_state}
            className={`${small} ${tone(state?.shuffle_state)}`}><Icon name="shuffle" /></button>
          <button onClick={prev} aria-label="Previous" className={`${small} text-neutral-400`}><Icon name="prev" /></button>
          <button onClick={toggle} aria-label={state?.is_playing ? 'Pause' : 'Play'}
            className="accent-button mx-1 grid size-10 place-items-center rounded-full text-black">
            <Icon name={state?.is_playing ? 'pause' : 'play'} className="size-4" />
          </button>
          <button onClick={next} aria-label="Next" className={`${small} text-neutral-400`}><Icon name="next" /></button>
          <button onClick={toggleRepeat} aria-label="Loop song" aria-pressed={state?.repeat_state === 'track'}
            className={`${small} ${tone(state?.repeat_state === 'track')}`}><Icon name="repeat" /></button>
        </div>
        <div className="flex w-full max-w-[560px] items-center gap-2 text-[10px] tabular-nums text-neutral-400">
          <span className="w-8 text-right">{mmss(sliderValue)}</span>
          <input
            type="range"
            min="0"
            max={duration || 1}
            step="1000"
            value={sliderValue}
            disabled={!track || !state?.device}
            aria-label="Song progress"
            aria-valuetext={`${mmss(sliderValue)} of ${mmss(duration)}`}
            onPointerDown={() => { seeking.current = true }}
            onPointerUp={(e) => finishSeek(e.currentTarget.value)}
            onPointerCancel={(e) => finishSeek(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) {
                seeking.current = true
              }
            }}
            onKeyUp={(e) => finishSeek(e.currentTarget.value)}
            onBlur={(e) => finishSeek(e.currentTarget.value)}
            onChange={(e) => setSeekPreview({ trackId: track.id, position: Number(e.target.value) })}
            style={{ background: `linear-gradient(to right, var(--range-fill) ${playedPercent}%, var(--range-track) ${playedPercent}%)` }}
            className="player-range min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          />
          <span className="w-8">{mmss(duration)}</span>
        </div>
        {notice && <span role="status" className="max-w-full truncate text-[10px] text-amber-300">{notice}</span>}
      </div>

      <div className="flex items-center justify-end gap-2 text-neutral-400">
        <Icon name="volume" />
        <input type="range" min="0" max="100" aria-label="Volume" disabled={!state}
          value={volumeSliderValue}
          onChange={(e) => setVolume(Number(e.target.value))}
          style={{ background: `linear-gradient(to right, var(--range-fill) ${volumeSliderValue}%, var(--range-track) ${volumeSliderValue}%)` }}
          className="volume-range w-24" />
      </div>
    </footer>
  )
}