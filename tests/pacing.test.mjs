import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPacer } from '../frontend/src/pacing.js'

function run(pacer, start, count, interval) {
  let now = start
  for (let i = 0; i < count; i++) pacer.frame((now += interval))
  return now
}

test('keeps full resolution while frames arrive on time', () => {
  const pacer = createPacer()
  run(pacer, 0, 300, 16.7)
  assert.equal(pacer.scale, 1)
})

test('lowers resolution in steps on a slow GPU and stops at a readable minimum', () => {
  const pacer = createPacer()
  const now = run(pacer, 0, 12, 34)
  const first = pacer.scale
  assert.ok(first < 1)
  run(pacer, now, 300, 34)
  assert.ok(pacer.scale < first && pacer.scale >= 0.6)
})

test('restores full resolution at rest and reuses the learned scale in the next motion', () => {
  const pacer = createPacer()
  const now = run(pacer, 0, 12, 34)
  const moving = pacer.scale
  pacer.rest()
  assert.equal(pacer.scale, 1)
  // The sharp frame drawn at rest is not the start of a motion.
  pacer.frame(now + 400)
  assert.equal(pacer.scale, 1)
  pacer.frame(now + 434)
  assert.equal(pacer.scale, moving)
})

test('ignores pauses and a single slow frame', () => {
  const pacer = createPacer()
  let now = run(pacer, 0, 20, 16.7)
  pacer.frame((now += 80))
  now = run(pacer, now, 20, 16.7)
  pacer.frame((now += 5000))
  run(pacer, now, 20, 16.7)
  assert.equal(pacer.scale, 1)
})

test('recovers from slow frames during loading without flickering between scales', () => {
  const pacer = createPacer()
  let now = run(pacer, 0, 40, 34)
  pacer.rest()
  // The GPU keeps up at any scale up to 0.85 and misses frames above it.
  const seen = []
  now += 1000
  pacer.frame(now)
  for (let i = 0; i < 600; i++) {
    now += pacer.scale > 0.85 ? 34 : 16.7
    pacer.frame(now)
    if (pacer.scale !== seen.at(-1)) seen.push(pacer.scale)
  }
  assert.ok(pacer.scale > 0.8 && pacer.scale <= 0.85, 'settled at ' + pacer.scale)
  assert.ok(seen.length <= 6, seen.join(', '))
})
