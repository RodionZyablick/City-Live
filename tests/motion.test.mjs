import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blendLight, lights } from '../frontend/src/engine.js'
import { behindHouse } from '../frontend/src/estate.js'
import city from '../content/poltava/city.json' with { type: 'json' }

test('the sky, lamps and sun interpolate from the current light even when interrupted', () => {
  const dusk = blendLight(lights[2], lights[3], 0.5)
  assert.equal(dusk.night, 0.5)
  assert.equal(blendLight(dusk, lights[0], 0.5).night, 0.25)
  assert.equal(blendLight(dusk, lights[1], 1), lights[1])
  assert.ok(dusk.sun[1] > 0)
  assert.ok(dusk.shade[0] < lights[2].shade[0] && dusk.shade[0] > lights[3].shade[0])
})
test('the estate does not show markers through the back wall', () => {
  for (const { point } of city.locations[1].details) {
    assert.ok(!behindHouse([19, 12, 31], point))
    assert.ok(behindHouse([1, 12, -34], point))
  }
})
