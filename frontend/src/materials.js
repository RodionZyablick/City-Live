// Layer order is shared with the offline packer and the GLSL material selectors.
export const scans = [
  'medieval_red_brick',
  'white_sandstone_blocks_02',
  'grey_plaster_02',
  'oak_wood_planks',
  'metal_plate_02',
  'stone_pavers',
  'granite_tile_04',
  'leafy_grass',
]
export const scanSize = 512

// Units 0–2 belong to the lettering, shadow map and procedural noise.
// Keep a complete texture while decoding, including on slow or offline visits.
export function createMaterials(gl, media, sky, redraw) {
  const atlas = gl.createTexture()
  const target = gl.TEXTURE_2D_ARRAY
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(target, atlas)
  gl.texStorage3D(target, 1 + Math.log2(scanSize), gl.RGBA8, scanSize, scanSize, scans.length * 2)
  const filter = gl.getExtension('EXT_texture_filter_anisotropic')
  if (filter)
    gl.texParameterf(
      target,
      filter.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4, gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    )
  let ready = 0,
    disposed = false
  const uploads = scans.map(async (key, i) => {
    const img = new Image()
    img.src = media[key]
    await img.decode()
    if (
      disposed ||
      gl.isContextLost() ||
      img.naturalWidth !== scanSize ||
      img.naturalHeight !== 2 * scanSize
    )
      return
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(target, atlas)
    gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, scanSize)
    try {
      gl.texSubImage3D(
        target,
        0,
        0,
        0,
        2 * i,
        scanSize,
        scanSize,
        2,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      )
    } finally {
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0)
    }
    return 1 << i
  })
  Promise.allSettled(uploads).then((results) => {
    if (disposed || gl.isContextLost()) return
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(target, atlas)
    gl.generateMipmap(target)
    for (const result of results) if (result.status === 'fulfilled') ready |= result.value
    redraw()
  })
  const env = gl.createTexture()
  const preview = document.createElement('canvas')
  preview.width = 512
  preview.height = 256
  const ctx = preview.getContext('2d')
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(gl.TEXTURE_2D, env)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let revision = -1
  return {
    update() {
      if (revision !== sky.dataset.revision) {
        revision = sky.dataset.revision
        ctx.drawImage(sky, 0, 0, preview.width, preview.height)
        gl.activeTexture(gl.TEXTURE4)
        gl.bindTexture(gl.TEXTURE_2D, env)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, preview)
        gl.generateMipmap(gl.TEXTURE_2D)
      }
      return ready
    },
    dispose() {
      disposed = true
      gl.deleteTexture(atlas)
      gl.deleteTexture(env)
    },
  }
}
