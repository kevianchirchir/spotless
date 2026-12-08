export const sliderToSpotifyVolume = (value) => {
  const normalized = Math.min(100, Math.max(0, Number(value))) / 100
  return Math.round(normalized ** 2 * 100)
}

export const spotifyVolumeToSlider = (value) => {
  const normalized = Math.min(100, Math.max(0, Number(value))) / 100
  return Math.round(Math.sqrt(normalized) * 100)
}
