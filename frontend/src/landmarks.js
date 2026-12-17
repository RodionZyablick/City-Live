import { MercatorCoordinate } from 'maplibre-gl'
import { museumGeometry, columnGeometry } from './architecture.js'
import { colonnade } from './engine.js'
import { estateGeometry } from './estate.js'
import { halushkaGeometry } from './halushka.js'
import { meshBuilder, pigment } from './mesh.js'
import { roundMesh } from './solids.js'
import { anchor } from './atlas.js'

// Small silhouettes for Sobornyi Maidan. Footprints come from OSM, roof forms
// and proportions are an interpretation for the map, not surveyed elevations.
function church(tower) {
  const mesh = meshBuilder([])
  const { box } = mesh
  const { lathe } = roundMesh(mesh, true)
  const wall = pigment(0xfff9e7),
    trim = pigment(0xdbcaa9),
    gold = pigment(0xf0b84c)
  const copper = pigment(0x58847c),
    glass = pigment(0x34505a)
  function dome(x, y, z, r) {
    const profile = (points, color) =>
      lathe(
        [x, y, z],
        points.map(([a, b]) => [a * r, b * r]),
        color,
        16,
      )
    profile(
      [
        [0.84, 0],
        [0.84, 1.12],
        [1, 1.19],
        [1, 1.28],
      ],
      wall,
    )
    profile(
      [
        [1, 1.28],
        [0.94, 1.58],
        [0.75, 1.8],
        [0.28, 2.07],
        [0.19, 2.3],
        [0.27, 2.36],
        [0.15, 2.53],
        [0, 2.56],
      ],
      gold,
    )
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4
      mesh
        .wall([x + Math.sin(a) * r * 0.84, y, z + Math.cos(a) * r * 0.84], a)
        .board(0, 0.59 * r, 0, 0.26 * r, 0.73 * r, 0.09 * r, glass)
    }
    box(x, y + 2.85 * r, z, 0.14 * r, 0.75 * r, 0.14 * r, gold)
    box(x, y + 2.95 * r, z, 0.54 * r, 0.13 * r, 0.14 * r, gold)
  }
  function storey(w, d, y, h) {
    box(0, y + h / 2, 0, w, h, d, wall)
    box(0, y + 0.44, 0, w + 0.7, 0.88, d + 0.7, trim)
    box(0, y + h - 0.56, 0, w + 1, 0.75, d + 1, trim)
    box(0, y + h, 0, w + 1.2, 0.48, d + 1.2, copper)
    for (let side = 0; side < 4; side++) {
      const width = side % 2 ? d : w
      const face = mesh.wall([0, y, 0], (side * Math.PI) / 2)
      const z = (side % 2 ? w : d) / 2
      const n = Math.floor(width / 4)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * width
        face.board(x, h * 0.51, z, 1.5, h * 0.54, 0.26, trim)
        face.board(x, h * 0.51, z + 0.15, 1.03, h * 0.44, 0.16, glass)
        face.board(x - width / n / 2 + 0.3, h * 0.51, z, 0.55, h - 0.75, 0.58, wall)
      }
    }
  }
  if (tower) {
    storey(14, 14, 0, 11)
    storey(11, 11, 11, 9)
    storey(8.6, 8.6, 20, 8.6)
    lathe(
      [0, 28.6, 0],
      [
        [5.9, 0],
        [4.2, 3],
        [3, 4.2],
        [1.9, 4.7],
        [0.7, 7.3],
        [0.36, 12],
        [0, 15.4],
      ],
      copper,
      12,
    )
    box(0, 43, 0, 0.48, 2, 0.48, gold)
    box(0, 43.3, 0, 1.7, 0.38, 0.48, gold)
  } else {
    storey(32, 17, 0, 8)
    storey(30, 16, 8, 8.3)
    for (const s of [-1, 1]) {
      box(0, 8.6, 8 * s, 9.6, 17.2, 5, wall)
      box(0, 17, 8 * s, 10.6, 0.7, 5.5, copper)
      lathe(
        [s * 15, 0, 0],
        [
          [6, 0],
          [6, 10],
          [6.4, 10.4],
          [4.4, 12],
          [0, 12],
        ],
        wall,
        16,
      )
      for (const j of [-1, 1]) dome(s * 10, 16.3, j * 5.45, 2.65)
    }
    dome(0, 16.3, 0, 5)
  }
  return mesh.finish()
}

const origin = MercatorCoordinate.fromLngLat([34.56835, 49.58161])
const unit = origin.meterInMercatorCoordinateUnits()
const buildings = [165189776, 101576227, 114182804, 114182801, 437030028, 643877564]
function geometry(features) {
  const vertices = []
  function place(id, mesh, yaw, scale = 1, lift = 0, stride = 11) {
    const feature = features.find((f) => f.id === id)
    if (!feature) return
    const point = MercatorCoordinate.fromLngLat(anchor(feature))
    const dx = (point.x - origin.x) / unit,
      dy = (point.y - origin.y) / unit
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    for (let i = 0; i < mesh.length; i += stride) {
      const x = mesh[i],
        y = mesh[i + 1],
        z = mesh[i + 2]
      const nx = mesh[i + 3],
        ny = mesh[i + 4],
        nz = mesh[i + 5]
      const light =
        (0.76 +
          0.31 * Math.max(0, ny * 0.75 - (nx * c - nz * s) * 0.54 + (nx * s + nz * c) * 0.38)) *
        mesh[i + 9]
      vertices.push(
        dx + (x * c - z * s) * scale,
        dy + (x * s + z * c) * scale,
        (y + lift) * scale + 0.05,
        mesh[i + 6] * light,
        mesh[i + 7] * light,
        mesh[i + 8] * light,
      )
    }
  }
  place(buildings[0], colonnade(true), 1.18, 0.8, 1.32, 10)
  place(buildings[1], estateGeometry(true), 0.365, 1, 0.47)
  place(buildings[2], church(false), 0.263)
  place(buildings[3], church(true), 0.246)
  place(2371940502, halushkaGeometry(true), 0.33, 0.25, 0.42)
  // Align the long facade and the plinth with their respective OSM outlines.
  place(buildings[4], museumGeometry(true), -0.597, 2.07)
  place(buildings[5], columnGeometry(true), -0.62, 1.57)
  return new Float32Array(vertices)
}

// Subtract the local origin before converting to Float32. At street zoom a
// float in absolute Mercator coordinates would move a column several pixels.
function localMatrix(matrix) {
  const result = new Float32Array(16)
  for (let i = 0; i < 12; i++) result[i] = matrix[i] * unit
  for (let i = 0; i < 4; i++)
    result[12 + i] = matrix[12 + i] + matrix[i] * origin.x + matrix[4 + i] * origin.y
  return result
}

export function addLandmarks(map, features, settings) {
  let program, vao, buffer, count, matrix
  map.addLayer(
    {
      id: 'landmarks',
      type: 'custom',
      renderingMode: '3d',
      onAdd(_, gl) {
        program = gl.createProgram()
        function shader(type, source) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + source)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
          gl.deleteShader(shader)
        }
        shader(
          gl.VERTEX_SHADER,
          `
        layout(location=0) in vec3 point;
        layout(location=1) in vec3 color;
        uniform mat4 matrix;
        out vec3 paint;
        void main(){gl_Position=matrix*vec4(point,1.);paint=color;}`,
        )
        shader(
          gl.FRAGMENT_SHADER,
          `
        precision mediump float;
        in vec3 paint;
        out vec4 pixel;
        void main(){pixel=vec4(paint,1.);}`,
        )
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(program))
        matrix = gl.getUniformLocation(program, 'matrix')
        const data = geometry(features)
        count = data.length / 6
        vao = gl.createVertexArray()
        gl.bindVertexArray(vao)
        buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
        for (let i = 0; i < 2; i++) {
          gl.enableVertexAttribArray(i)
          gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12)
        }
        gl.bindVertexArray(null)
      },
      render(gl, { defaultProjectionData }) {
        if (!settings.buildings || map.getPitch() <= 10 || map.getZoom() < 14) return
        gl.useProgram(program)
        gl.bindVertexArray(vao)
        gl.uniformMatrix4fv(matrix, false, localMatrix(defaultProjectionData.mainMatrix))
        gl.drawArrays(gl.TRIANGLES, 0, count)
        gl.bindVertexArray(null)
      },
      onRemove(_, gl) {
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteProgram(program)
      },
    },
    'tree',
  )
  map.setFilter('roofs', [
    'all',
    ['==', ['get', 'kind'], 'building'],
    ['!', ['in', ['id'], ['literal', buildings]]],
  ])
  map.setPaintProperty('building', 'fill-color', [
    'case',
    ['in', ['id'], ['literal', buildings]],
    '#d8c7a8',
    ['==', ['get', 'cultural'], true],
    '#d89976',
    '#d3b99c',
  ])
}
