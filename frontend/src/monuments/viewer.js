import { clamp, mix, viewCamera } from '../engine.js'
import { kyiv } from './kyiv.js'
import { lviv } from './lviv.js'
import { odesa } from './odesa.js'

export const cities = { kyiv, lviv, odesa }

export function cityPose(model, camera, w, h, fitToControls = false) {
  const { yaw, tilt, zoom, focus, target, distance } = camera
  const portrait = w < h
  const scale = Math.min(w, h)
  const lens = scale * 1.38
  const home = fitToControls
    ? model.size * 1.5 + 1
    : Math.max(
        (lens * model.size) / (w * 0.92),
        (lens * model.height) / (h * (portrait ? 0.665 : 0.713)),
      ) + 1
  const aim = [0, model.center, 0].map((v, i) => mix(v, target[i], focus))
  const shift = [
    portrait ? 0 : Math.min(w * 0.064, h * 0.112),
    portrait ? h * 0.008 : h * (-0.018 + focus * 0.05),
  ]
  return viewCamera(
    model.yaw + yaw,
    clamp(model.tilt + tilt, 0.045, 1.49),
    mix(home, distance, focus) * zoom,
    aim,
    w,
    h,
    shift,
    lens,
  )
}

export function modelViewer({ $, animate, schedule, motion, stopCamera }) {
  const trip = $('#trip'),
    detail = $('#cityDetail'),
    spin = $('#citySpin'),
    points = $('#cityPoints')
  let model,
    camera,
    stopFlight,
    entered,
    spinning = false,
    lastTime,
    name,
    label
  function rotate(enabled) {
    spinning = enabled
    lastTime = performance.now()
    spin.setAttribute('aria-pressed', String(enabled))
    spin.textContent = enabled ? 'Ⅱ' : '360°'
    schedule()
  }
  function stop() {
    stopFlight?.()
    stopFlight = null
    if (spinning) rotate(false)
  }
  function fly(yaw, tilt, focus, ms) {
    stop()
    stopCamera()
    const start = { ...camera }
    const delta = yaw - start.yaw
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    stopFlight = animate(ms, (a) => {
      camera.yaw = start.yaw + turn * a
      camera.tilt = mix(start.tilt, tilt, a)
      camera.focus = mix(start.focus, focus, a)
      camera.zoom = mix(start.zoom, 1, a)
      schedule()
    })
  }
  function caption(title, tag, copy) {
    $('#cityText h2').textContent = title
    $('#cityText small').textContent = tag
    detail.hidden = !copy
    $('#cityActions').hidden = !!copy
    detail.querySelector('p').textContent = copy ?? ''
  }
  function inspect([title, point, yaw, distance, copy, tilt = 0.21]) {
    caption(title, name, copy)
    camera.target = point
    camera.distance = distance
    fly(yaw - model.yaw, tilt - model.tilt, 1, 860)
    detail.querySelector('button').focus({ preventScroll: true })
  }
  function reset() {
    caption(name, label)
    fly(0, 0, 0, 640)
  }
  detail.querySelector('button').onclick = reset
  spin.onclick = () => {
    stopCamera()
    stopFlight?.()
    rotate(!spinning)
  }
  function leave() {
    stop()
    stopCamera()
    if (model) caption(name, label)
    model = camera = null
    trip.classList.remove('cityModel')
    points.replaceChildren()
    $('#treasure').hidden = true
    $('#cityPhoto').textContent = '3D'
    $('#cityPhoto').setAttribute('aria-pressed', 'true')
  }
  function enter(spec) {
    if (model) leave()
    name = $('#cityText h2').textContent
    label = $('#cityText small').textContent
    model = spec
    entered = performance.now()
    trip.classList.add('cityModel')
    $('#stage').setAttribute('aria-label', name + ', інтерактивна 3D-модель')
    $('#cityPhoto').textContent = 'Фото'
    $('#cityPhoto').setAttribute('aria-pressed', 'false')
    points.replaceChildren(
      ...model.details.map((item, i) => {
        const btn = document.createElement('button')
        // The first frame projects each marker after drawing its model.
        btn.hidden = true
        btn.className = 'spot'
        btn.title = item[0]
        btn.setAttribute('aria-label', item[0])
        btn.textContent = '0' + (i + 1)
        btn.onclick = () => inspect(item)
        return btn
      }),
    )
    camera = { yaw: 0, tilt: 0, zoom: 1, focus: 0, target: [0, 0, 0], distance: 1 }
    if (!motion.matches) {
      Object.assign(camera, { yaw: -0.34, tilt: 0.094, zoom: 1.14 })
      fly(0, 0, 0, 1190)
    }
    schedule()
  }
  return {
    get model() {
      return model
    },
    get camera() {
      return camera
    },
    get focused() {
      return !detail.hidden
    },
    stop,
    leave,
    enter,
    reset,
    assist(egg) {
      inspect(['Пошук знахідки', egg.point, egg.yaw, 6.25, egg.hint, egg.tilt])
    },
    frame(w, h, annotations, panelOpen, draw) {
      if (spinning && !panelOpen) {
        const now = performance.now()
        camera.yaw += Math.min(65, now - lastTime) * 0.00028
        lastTime = now
        schedule()
      }
      const view = cityPose(model, camera, w, h, true)
      view.elapsed = motion.matches ? 0 : Math.min(4.8, (performance.now() - entered) / 1000)
      if (!motion.matches && !panelOpen && view.elapsed < 4.8) schedule()
      draw(view)
      const used = []
      const [tx, ty] = view.project(model.egg.point)
      for (const [i, button] of Array.from(points.children).entries()) {
        const [, point, yaw] = model.details[i]
        const [x, y, z] = view.project(point)
        button.hidden =
          panelOpen ||
          !annotations ||
          !detail.hidden ||
          camera.focus > 0.05 ||
          spinning ||
          (Math.cos(model.yaw + camera.yaw - yaw) < -0.12 && !model.openAir) ||
          z < 1 ||
          x < 24 ||
          x > w - 24 ||
          y < 65 ||
          y > h - 68 ||
          used.some(([a, b]) => Math.hypot(x - a, y - b) < 44)
        if (button.hidden) continue
        used.push([x, y])
        button.style.left = x + 'px'
        button.style.top = y + 'px'
      }
      return {
        view,
        search: !panelOpen && !spinning && !used.some(([x, y]) => Math.hypot(x - tx, y - ty) < 42),
      }
    },
  }
}
