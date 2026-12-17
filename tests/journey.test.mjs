import assert from 'node:assert/strict'
import { test } from 'node:test'
import { end, journeyFrame, stops } from '../frontend/src/journey.js'
import { halushkaModel, halushkaPose } from '../frontend/src/halushka.js'
import guide from '../content/poltava/places.json' with { type: 'json' }

test('the monument photo masks the model switch and all three scenes can be revisited', () => {
  for (const reduced of [false, true]) {
    const frames = stops.map((t) => journeyFrame(t, reduced))
    assert.deepEqual(
      frames.filter((f) => f.active).map((f) => f.index),
      [3, 6, 8],
    )
    assert.equal(frames[4].map, 1)
    assert.equal(frames[6].estate, true)
    assert.equal(frames[7].monument, 1)
    assert.equal(frames.at(-1).halushka, true)
    assert.equal(frames.at(-1).monument, 0)
    assert.deepEqual(
      frames,
      stops
        .slice()
        .reverse()
        .map((t) => journeyFrame(t, reduced))
        .reverse(),
    )
  }
  assert.equal(journeyFrame(1.6, false).monument, 1)
  assert.equal(stops.at(-1), end)
})
test('the monument has a dozen dumplings and three accessible details at rest', () => {
  const parts = []
  const mesh = halushkaModel.geometry(true, parts)
  assert.ok(mesh.every(Number.isFinite))
  assert.equal(parts.filter((p) => p.name.startsWith('Halushka ')).length, 12)
  const { details } = guide.places.find((p) => p.id === 'halushka')
  assert.equal(details.length, 3)
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [1440, 900],
    [844, 390],
  ]) {
    const view = halushkaPose(
      1,
      { yaw: 0, tilt: 0, zoom: 1 },
      { t: 0, point: [0, 0, 0], angle: 0 },
      w,
      h,
      false,
    )
    const dots = details.map((d) => view.project(d.point))
    dots.forEach(([x, y, z], i) => {
      assert.ok(z > 0 && x > 18 && x < w - 18 && y > 60 && y < h - 80)
      for (const [a, b] of dots.slice(i + 1)) assert.ok(Math.hypot(x - a, y - b) > 36)
    })
  }
})
