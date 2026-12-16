import { abs, clamp, smooth } from './engine.js'

// One unit is the original four viewport heights. The map fully covers the
// handoff between models, including when the reader scrolls backwards.
export const stops = [0, 0.29, 0.51, 0.69, 1, 1.18, 1.5]
export const end = stops.at(-1)

export function journeyFrame(value, reduced) {
  const position = clamp(value, 0, end)
  const index = stops.reduce(
    (best, stop, i) => (abs(position - stop) < abs(position - stops[best]) ? i : best),
    0,
  )
  const t = reduced ? stops[index] : position
  const estate = t > 1.05
  const progress = estate ? clamp((t - 1.05) / (end - 1.05)) : clamp(t)
  const map = smooth(0.875, 0.975, t) * (1 - smooth(1.05, 1.16, t))
  const active = estate ? progress >= 0.84 : t >= 0.6 && t < 0.81
  const fade = estate
    ? smooth(0.32, 0.47, progress)
    : reduced ? Number(t > 0) : smooth(0.2, 0.35, t)
  const caption = estate
    ? smooth(1.095, 1.16, t)
    : smooth(0.34, 0.46, t) * (1 - smooth(0.8, 0.89, t))
  return { index, estate, progress, map, active, fade, caption }
}
