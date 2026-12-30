// Trade resolution for smoothness while the camera moves on a slow GPU.
// A still scene is always drawn at full resolution.
const pause = 120
const slow = 21
const steps = [1, 0.84, 0.71, 0.6]
const sample = 8
// Consecutive good samples before trying a sharper step again.
const patience = 5

export function createPacer() {
  let last = -Infinity,
    step = 0,
    failed = -1,
    good = 0,
    moving = false,
    intervals = []
  return {
    get scale() {
      return moving ? steps[step] : 1
    },
    frame(now) {
      const interval = now - last
      last = now
      if (interval > pause) {
        intervals = []
        return
      }
      moving = true
      intervals.push(interval)
      if (intervals.length < sample) return
      const median = intervals.sort((a, b) => a - b)[sample / 2]
      intervals = []
      if (median > slow) {
        failed = step
        step = Math.min(step + 1, steps.length - 1)
        good = 0
      } else if (++good >= patience && step - 1 > failed) {
        step--
        good = 0
      }
    },
    // Slow frames while a scene was loading must not limit later motions.
    rest() {
      intervals = []
      moving = false
      failed = -1
      good = 0
    },
  }
}
