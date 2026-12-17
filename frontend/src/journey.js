import { abs, clamp, smooth } from './engine.js'

// Keep each photograph opaque through the swap of the underlying geometry.
export const sceneStops = [0.69, 1.5, 2, 2.5, 3]
export const end = 3.28
export const stops = [
  0,
  0.29,
  0.51,
  sceneStops[0],
  ...sceneStops.slice(1).flatMap((t) => [+(t - 0.32).toFixed(2), t]),
  end,
]
const cuts = [0, 1.05, 1.6, 2.1, 2.6]
export function journeyFrame(value, reduced) {
  const position = clamp(value, 0, end)
  const index = stops.reduce(
    (best, stop, i) => (abs(position - stop) < abs(position - stops[best]) ? i : best),
    0,
  )
  const t = reduced ? stops[index] : position
  const scene = cuts.findLastIndex((cut) => t >= cut)
  const progress = scene
    ? clamp((t - cuts[scene]) / (sceneStops[scene] - cuts[scene]))
    : Math.min(t, 0.76)
  const map = smooth(3.055, 3.25, t)
  const active =
    scene === 0
      ? t >= 0.6 && t < 0.83
      : progress >= (scene === 1 ? 0.84 : 0.9) && t < sceneStops[scene] + 0.035
  let cover = 0,
    photo = 0
  for (let i = 1; i < cuts.length; i++) {
    const c = cuts[i]
    const opacity =
      smooth(i === 1 ? 0.83 : c - 0.085, c - 0.006, t) *
      (1 - smooth(c + (i === 1 ? 0.144 : 0.1), c + (i === 1 ? 0.211 : 0.21), t))
    if (opacity > 0) {
      cover = opacity
      photo = i
    }
  }
  const fade = reduced ? Number(t > 0) : smooth(0.2, 0.35, t)
  const caption =
    scene === 0
      ? smooth(0.34, 0.46, t) * (1 - smooth(0.8, 0.92, t))
      : smooth(cuts[scene], cuts[scene] + 0.07, t) *
        (1 - smooth(sceneStops[scene] + 0.02, sceneStops[scene] + 0.095, t))
  return { scene, photo, index, progress, cover, map, active, fade, caption }
}
