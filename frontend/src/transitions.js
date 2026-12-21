// A route change has a single commit point, even if another tap or a
// hash change interrupts the browser while it is capturing the old view.
export function sceneTransitions($, motion, redraw) {
  let current
  let animations = []
  const root = document.documentElement
  function cancel() {
    for (const animation of animations) animation.cancel()
    animations = []
    const previous = current
    if (!previous) return
    current = null
    previous.transition.skipTransition()
    previous.commit()
    delete root.dataset.passage
  }
  function change(action, kind = 'forward') {
    cancel()
    if (motion.matches || document.hidden) {
      action()
      return
    }
    if (!document.startViewTransition) {
      action()
      redraw()
      // Older mobile browsers can animate the incoming layers directly.
      const layers = $('#frame').querySelectorAll(
        ':scope > img, #stage, #postcard > img, #cityPlan, #map, #caption, #cityText',
      )
      for (const layer of layers) {
        if (layer.inert || !layer.getClientRects().length || !layer.animate) continue
        const title = layer.matches('#caption, #cityText')
        const start = title
          ? { opacity: 0, translate: '0 12px' }
          : { opacity: 0.25, scale: kind === 'atlas' ? 1.16 : 1.05 }
        animations.push(
          layer.animate([start, {}], {
            duration: kind === 'compare' ? 360 : 560,
            easing: 'cubic-bezier(.2,.7,.24,1)',
          }),
        )
      }
      return
    }
    root.dataset.passage = kind
    let applied = false
    function commit() {
      if (applied) return
      applied = true
      action()
      redraw()
    }
    const transition = document.startViewTransition(commit)
    // skipTransition rejects ready on rapid input. The update still commits.
    transition.ready.catch((error) => {
      if (error.name !== 'AbortError') console.warn(error)
    })
    const entry = {
      transition,
      commit,
      get pending() {
        return !applied
      },
    }
    current = entry
    const finish = () => {
      if (current !== entry) return
      current = null
      delete root.dataset.passage
    }
    transition.finished.then(finish, finish)
  }
  // A second control must see the new route even before the first snapshot is ready.
  const flush = () => {
    if (current?.pending) cancel()
  }
  return { change, cancel, flush }
}
