import { mix } from './engine.js'

// Measure the silhouette once, in the default pose, before releasing the GPU
// upload buffer. Never re-fit on rotation or pinch. A moving bird is excluded.
export function silhouette(view, mesh, stride, end = mesh.length) {
  const { eye, front, right, up } = view
  let left = Infinity,
    top = Infinity,
    bottom = -Infinity,
    rightmost = -Infinity
  for (let i = 0; i < end; i += stride) {
    const x = mesh[i] - eye[0],
      y = mesh[i + 1] - eye[1],
      z = mesh[i + 2] - eye[2]
    const depth = -(x * front[0] + y * front[1] + z * front[2])
    if (depth <= 0) continue
    const u = (x * right[0] + y * right[1] + z * right[2]) / depth
    const v = -(x * up[0] + y * up[1] + z * up[2]) / depth
    left = Math.min(left, u)
    rightmost = Math.max(rightmost, u)
    top = Math.min(top, v)
    bottom = Math.max(bottom, v)
  }
  return {
    width: rightmost - left,
    height: bottom - top,
    x: (left + rightmost) / 2,
    y: (top + bottom) / 2,
  }
}

export function composeCamera(view, bounds, area, focus = 0, dialog = false) {
  const { left, right, top, bottom } = area
  const f = Math.max(1, Math.min((right - left) / bounds.width, (bottom - top) / bounds.height))
  const x = (left + right - view.w) / 2,
    y = (top + bottom - view.h) / 2
  view.f = mix(f, view.f, focus)
  view.shift[0] = mix(x - bounds.x * f, dialog ? view.shift[0] : x, focus)
  view.shift[1] = mix(y - bounds.y * f, dialog ? view.shift[1] : y, focus)
}

// offset metrics ignore the decorative entrance animations on captions.
export function modelArea(w, h, title, tools, bar, desktop = false) {
  const side = tools.offsetHeight > tools.offsetWidth
  const gap = Math.max(8, Math.min(20, Math.round(h * 0.018)))
  if (desktop) {
    // The desktop title spans the viewport even when its text sits on the left.
    const portrait = w <= h
    return {
      left: portrait ? w * 0.055 : w * 0.26,
      right: Math.min(w * 0.94, tools.offsetLeft - gap),
      top: portrait ? title.offsetTop + title.offsetHeight + gap : Math.max(62, h * 0.097),
      bottom: bar.offsetTop - gap,
    }
  }
  const top = side ? Math.max(48, title.offsetTop) : title.offsetTop + title.offsetHeight
  return {
    left: side ? title.offsetLeft + title.offsetWidth + gap : Math.max(10, w * 0.04),
    right: side ? tools.offsetLeft - gap : w - Math.max(10, w * 0.04),
    top: top + gap,
    bottom: (side ? bar.offsetTop : bar.offsetTop - tools.offsetHeight - 9) - gap,
  }
}
