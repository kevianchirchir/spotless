import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './spotify'
import { sliderToSpotifyVolume } from './volume'

let sdkPromise

function loadSpotifySdk() {
  
  // Reuse the SDK instance and an in-progress load so React effects do not
  // create duplicate <script> elements or readiness callbacks.
  if (window.Spotify?.Player) return Promise.resolve()
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise((resolve, reject) => {
    let timeout
    const previousReady = window.onSpotifyWebPlaybackSDKReady
    const ready = () => {
      clearTimeout(timeout)
      previousReady?.()
      if (window.Spotify?.Player) resolve()
      else reject(new Error('Spotify playback SDK did not initialize.'))
    }

    window.onSpotifyWebPlaybackSDKReady = ready
    const script = document.createElement('script')
    script.src = 'https://sdk.scdn.co/spotify-player.js'
    script.async = true
    script.onerror = () => {
      clearTimeout(timeout)
      reject(new Error('Could not load Spotify playback SDK. Check your internet connection.'))
    }
    timeout = setTimeout(() => reject(new Error('Timed out loading Spotify playback SDK.')), 15000)
    document.head.appendChild(script)
  }).catch((error) => {
    sdkPromise = undefined
    throw error
  })

  return sdkPromise
}

const playbackError = (error) => {
  if (error?.message) return error.message
  if (typeof error === 'string') return error
  return 'Spotify playback could not start.'
}

export default function usePlayer() {
  const [state, setState] = useState(null)
  const [notice, setNotice] = useState('Loading Spotify player…')
  const [deviceId, setDeviceId] = useState(null)
  const deviceIdRef = useRef(null)
  const volTimer = useRef()
  const volAt = useRef(0)

  const refresh = useCallback(async () => {
    try {
      const r = await api.get('/me/player')
      if (r.status !== 200 || !r.data) return r
      setState((prev) => {
        const device = { ...r.data.device }

        // Polling can briefly report the old volume. Keep the optimistic value
        // visible until the debounced volume request has settled.
        if (prev?.device && Date.now() - volAt.current < 3000) {
          device.volume_percent = prev.device.volume_percent
        }
        return { ...r.data, device, _receivedAt: Date.now() }
      })
      return r
    } catch (error) {
      setNotice(`Could not read playback state: ${playbackError(error)}`)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    let player

    const setSdkError = (error) => {
      if (active) setNotice(playbackError(error))
    }

    const connect = async () => {
      try {
        await loadSpotifySdk()
        if (!active) return

        player = new window.Spotify.Player({
          name: 'Re-Spotify',
          volume: 0.8,
          enableMediaSession: true,
          getOAuthToken: (callback) => {
            window.pywebview.api.get_access_token()
              .then(callback)
              .catch(setSdkError)
          },
        })

        player.addListener('ready', async ({ device_id: id }) => {
          if (!active) return
          deviceIdRef.current = id
          setDeviceId(id)
          setNotice('Connecting Spotify player…')
          try {
            const result = await api.put('/me/player', { device_ids: [id], play: false })
            if (result.status >= 400) {
              setNotice(result.data?.error?.message || `Could not activate player (Spotify error ${result.status}).`)
              return
            }
            await refresh()
            if (active) setNotice('')
          } catch (error) {
            setSdkError(error)
          }
        })

        player.addListener('not_ready', () => {
          deviceIdRef.current = null
          setDeviceId(null)
          setNotice('Spotify player disconnected. Reconnect or restart the app.')
        })

        player.addListener('player_state_changed', (playback) => {
          if (!active || !playback) return
          const currentTrack = playback.track_window?.current_track
          setState((previous) => ({
            ...previous,
            item: currentTrack
              ? { ...currentTrack, duration_ms: playback.duration }
              : null,
            progress_ms: playback.position ?? 0,
            is_playing: !playback.paused,
            shuffle_state: playback.shuffle,

            // Spotify uses 0 = off, 1 = context, and 2 = track.
            repeat_state: ['off', 'context', 'track'][playback.repeat_mode] ?? 'off',
            device: {
              ...previous?.device,
              id: deviceIdRef.current,
              name: 'Re-Spotify',
              is_active: true,
              volume_percent: Math.round((playback.volume ?? 0.8) * 100),
            },
            _receivedAt: Date.now(),
          }))
        })

        for (const event of ['initialization_error', 'authentication_error', 'account_error', 'playback_error']) {
          player.addListener(event, setSdkError)
        }
        player.addListener('autoplay_failed', () => {
          setNotice('Spotify needs a user action before playback can start. Press Play to continue.')
        })

        const connected = await player.connect()
        if (!connected) {
          setNotice('Could not connect Spotify player. Check the sign-in and network connection.')
        }
      } catch (error) {
        setSdkError(error)
      }
    }

    void connect()
    const poll = setInterval(refresh, 3000)
    const onVisibilityChange = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      active = false
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      deviceIdRef.current = null

      // Prevent a volume update or SDK action from running after unmount.
      clearTimeout(volTimer.current)
      if (player) void player.disconnect()
    }
  }, [refresh])

  const run = async (fn) => {
    try {
      if (!deviceIdRef.current) {
        setNotice('Spotify player is still connecting. Try again in a moment.')
        return
      }
      const result = await fn(deviceIdRef.current)
      if (result?.status >= 400) {
        setNotice(result.data?.error?.message || `Playback command failed (Spotify error ${result.status}).`)
      } else {
        setNotice('')
      }

      // Let Spotify update before refreshing the current playback state.
      setTimeout(refresh, 400)
      return result
    } catch (error) {
      setNotice(`Playback command failed: ${playbackError(error)}`)
    }
  }

  const command = (method, path, params = {}, body) =>
    run((id) => {
      const query = new URLSearchParams({ ...params, device_id: id }).toString()
      return api[method](`${path}?${query}`, body)
    })

  const setVolume = (value) => {
    const volumePercent = sliderToSpotifyVolume(value)
    volAt.current = Date.now()
    setState((current) => current && {
      ...current,
      device: { ...current.device, volume_percent: volumePercent },
    })
    clearTimeout(volTimer.current)

    // Update the slider immediately, but wait until dragging pauses before
    // sending a volume request to Spotify.
    volTimer.current = setTimeout(
      () => command('put', '/me/player/volume', { volume_percent: volumePercent }),
      150,
    )
  }

  const seek = (positionMs) => {
    const duration = state?.item?.duration_ms
    if (!duration) return
    const position = Math.max(0, Math.min(duration, Math.round(positionMs)))
    setState((current) => current && { ...current, progress_ms: position, _receivedAt: Date.now() })
    command('put', '/me/player/seek', { position_ms: position })
  }

  const toggleShuffle = () => {
    const enabled = !state?.shuffle_state
    command('put', '/me/player/shuffle', { state: enabled })
  }

  const toggleRepeat = () => {
    const mode = state?.repeat_state === 'track' ? 'off' : 'track'
    command('put', '/me/player/repeat', { state: mode })
  }

  return {
    state: state?.device ? state : {
      ...state,
      device: deviceId ? { id: deviceId, name: 'Re-Spotify', is_active: true } : null,
    },
    notice,
    seek,
    setVolume,
    toggleShuffle,
    toggleRepeat,
    toggle: () => command('put', `/me/player/${state?.is_playing ? 'pause' : 'play'}`),
    next: () => command('post', '/me/player/next'),
    prev: () => command('post', '/me/player/previous'),
    playContext: (uri) => command('put', '/me/player/play', {}, { context_uri: uri }),
    playTrack: (uri, context) =>
      command(
        'put',
        '/me/player/play',
        {},
        context ? { context_uri: context, offset: { uri } } : { uris: [uri] },
      ),
  }
}
