import { clamp, mix } from './engine.js'

// Rebase the remaining finger after a pinch so lifting one finger never jumps.
export function bindOrbit(stage, { camera, compact, cancel, redraw, coast }) {
  const pointers = new Map()
  let origin, previous, velocity
  function begin(now) {
    const [a, b] = pointers.values()
    if (!a) return
    const { yaw, tilt, zoom } = camera()
    origin = { ...a, yaw, tilt, zoom, gap: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
    previous = [now, yaw]
    velocity = 0
  }
  function clear() {
    pointers.clear()
    origin = null
  }
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size === 2) return
    cancel()
    if (e.isTrusted) stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    begin(e.timeStamp)
  }
  stage.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    const point = { x: e.clientX, y: e.clientY }
    pointers.set(e.pointerId, point)
    const drag = camera()
    if (pointers.size === 2) {
      const [a, b] = pointers.values()
      const gap = Math.hypot(a.x - b.x, a.y - b.y)
      drag.zoom = clamp((origin.zoom * Math.max(1, origin.gap)) / Math.max(1, gap), 0.5, 1.75)
    } else {
      drag.yaw = origin.yaw - ((point.x - origin.x) * (compact() ? 3.65 : 5)) / stage.clientWidth
      velocity = mix(
        velocity,
        (drag.yaw - previous[1]) / Math.max(8, e.timeStamp - previous[0]),
        0.6,
      )
      previous = [e.timeStamp, drag.yaw]
      if (compact() || e.pointerType !== 'touch')
        drag.tilt = clamp(
          origin.tilt + ((point.y - origin.y) * 3) / stage.clientHeight,
          -0.22,
          1.22,
        )
    }
    redraw()
  }
  function release(e) {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size) return begin(e.timeStamp)
    if (e.type === 'pointerup' && e.timeStamp - previous[0] < 85 && Math.abs(velocity) > 0.0005)
      coast(clamp(velocity * 105, -0.62, 0.62))
  }
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = release
  stage.onwheel = (e) => {
    if (!compact() || !e.deltaY) return
    e.preventDefault()
    cancel()
    const drag = camera()
    drag.zoom = clamp(drag.zoom * Math.exp(e.deltaY * 0.001), 0.5, 1.75)
    redraw()
  }
  stage.ondblclick = () => {
    if (!compact()) return
    cancel()
    const drag = camera()
    drag.zoom = drag.zoom < 0.91 ? 1 : 0.68
    redraw()
  }
  return clear
}
