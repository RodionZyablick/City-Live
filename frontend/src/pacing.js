// Trade resolution for smoothness while the camera moves on a slow GPU.
// A still scene is always drawn at full resolution.
const slow = 21
const steps = [1, 0.84, 0.71, 0.6]
const sample = 8
// Consecutive good samples before trying a sharper step again.
const patience = 5
// Samples to skip once a lower resolution has proved useless.
const pause = 60

export function createPacer() {
  let step = 0,
    failed = -1,
    good = 0,
    moving = false,
    initial = 0,
    skip = 0,
    intervals = []
  return {
    get scale() {
      return moving ? steps[step] : 1
    },
    // The time between two neighbouring display frames during a motion.
    tick(interval) {
      moving = true
      intervals.push(interval)
      if (intervals.length < sample) return
      const median = intervals.sort((a, b) => a - b)[sample / 2]
      intervals = []
      if (skip) {
        skip--
        return
      }
      if (median > slow) {
        if (step === 0) initial = median
        good = 0
        // The display or the energy saver sets this rate, not the pixel count.
        if (step === steps.length - 1 && median > initial * 0.85) {
          step = 0
          skip = pause
          return
        }
        failed = step
        step = Math.min(step + 1, steps.length - 1)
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

// Scenes are drawn on demand, so the time between draws follows the pointer.
// Measure every display frame instead, from the first draw until the last one.
export function motionMeter(pacer, { request, cancel, onRest }) {
  let id = null,
    last = 0,
    drawnAt = 0,
    idle = 0
  function tick(now) {
    if (idle === 0) drawnAt = now
    // Count frames as well: one frame of a very slow GPU can outlast the delay.
    if (++idle > 10 && now - drawnAt > 160) {
      id = null
      last = 0
      pacer.rest()
      onRest()
      return
    }
    if (last) pacer.tick(now - last)
    last = now
    id = request(tick)
  }
  return {
    drawn() {
      idle = 0
      if (id === null) id = request(tick)
    },
    stop() {
      if (id !== null) cancel(id)
      id = null
    },
  }
}
