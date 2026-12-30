import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPacer, motionMeter } from '../frontend/src/pacing.js'

const refresh = 1000 / 60
// A frame lasts a whole number of display refreshes. Its cost follows the pixel count.
const interval = (cost, scale) => refresh * Math.max(1, Math.ceil((cost * scale ** 2) / refresh))
function run(pacer, frames, cost) {
  const seen = [pacer.scale]
  for (let i = 0; i < frames; i++) {
    pacer.tick(interval(cost, pacer.scale))
    if (pacer.scale !== seen.at(-1)) seen.push(pacer.scale)
  }
  return seen
}

test('keeps full resolution while frames arrive on time', () => {
  const pacer = createPacer()
  assert.deepEqual(run(pacer, 300, 9), [1])
})

test('lowers resolution only as far as a slow GPU needs', () => {
  const pacer = createPacer()
  run(pacer, 300, 22)
  assert.equal(pacer.scale, 0.84)
})

test('helps a GPU that needs a third of a second for a full frame', () => {
  const pacer = createPacer()
  run(pacer, 60, 330)
  assert.equal(pacer.scale, 0.6)
})

test('keeps full resolution when a lower one does not help', () => {
  // A 30 Hz display or the energy saver limits frames at any resolution.
  const pacer = createPacer()
  for (let i = 0; i < 100; i++) pacer.tick(33.4)
  assert.equal(pacer.scale, 1)
})

test('restores full resolution at rest and reuses the learned scale in the next motion', () => {
  const pacer = createPacer()
  run(pacer, 100, 30)
  const moving = pacer.scale
  assert.ok(moving < 1)
  pacer.rest()
  assert.equal(pacer.scale, 1)
  pacer.tick(refresh)
  assert.equal(pacer.scale, moving)
})

test('ignores a single slow frame', () => {
  const pacer = createPacer()
  run(pacer, 20, 9)
  pacer.tick(180)
  assert.deepEqual(run(pacer, 40, 9), [1])
})

test('recovers from slow frames during loading without flickering between scales', () => {
  const pacer = createPacer()
  run(pacer, 40, 60)
  pacer.rest()
  const seen = run(pacer, 600, 22)
  assert.equal(pacer.scale, 0.84)
  assert.ok(seen.length <= 6, seen.join(', '))
})

// Drive the meter with a fake display and a pointer that moves at its own rate.
function display(cost) {
  let now = 0,
    queue = []
  const pacer = createPacer()
  const state = { rests: 0, scales: new Set(), pacer }
  const meter = motionMeter(pacer, {
    request: (f) => queue.push(f),
    cancel: () => (queue = []),
    onRest: () => state.rests++,
  })
  state.meter = meter
  state.play = (duration, inputEvery) => {
    const end = now + duration
    let next = now
    while (now < end) {
      let drawn = false
      if (inputEvery && now >= next) {
        next = now + inputEvery
        state.scales.add(pacer.scale)
        meter.drawn()
        drawn = true
      }
      now += drawn ? interval(cost, pacer.scale) : refresh
      const frame = queue
      queue = []
      frame.forEach((f) => f(now))
    }
  }
  state.pending = () => queue.length
  return state
}

test('does not mistake slow pointer input for a slow GPU', () => {
  const screen = display(5)
  screen.play(3000, 40)
  assert.deepEqual([...screen.scales], [1])
})

test('stops measuring after the last drawn frame', () => {
  const screen = display(30)
  screen.play(2000, 1)
  assert.ok(screen.pacer.scale < 1)
  assert.equal(screen.rests, 0)
  screen.play(1000)
  assert.equal(screen.pacer.scale, 1)
  assert.equal(screen.rests, 1)
  assert.equal(screen.pending(), 0)
})

test('keeps measuring when every frame takes a third of a second', () => {
  const screen = display(330)
  screen.play(12000, 1)
  assert.equal(screen.rests, 0)
  assert.equal(screen.pacer.scale, 0.6)
})
