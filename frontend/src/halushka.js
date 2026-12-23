import { furnish } from './surroundings.js'
import { amber } from './collectibles.js'
import { meshBuilder, pigment, stride, seeded } from './mesh.js'
import { revolve, roundMesh } from './solids.js'
import { clamp, smooth, mix, viewCamera } from './engine.js'

const { PI, cos, sin } = Math
const bowl = pigment(0x974932, 1)
const lip = pigment(0xbc7150, 1)
const bronze = pigment(0x6e392c, 1)
const umber = pigment(0x583126, 1)
const granite = pigment(0xd5d3c8, 2)
const oak = pigment(0x754132, 3)
const runner = pigment(0xab393f, 4)
const edge = pigment(0xdca585, 4)
const paving = pigment(0xb8a591, 5)

export function halushkaGeometry(lite = false, parts = [], motion = {}) {
  const mesh = meshBuilder(parts)
  const { part, quad, box, beam, finish } = mesh
  const { lathe, oval, tube } = roundMesh(mesh, lite)
  const random = seeded(2006)
  part('Sobornyi Maidan')
  lathe(
    [0, 0, 0],
    [
      [0, -0.42],
      [10, -0.42],
      [10, -0.12],
      [9.9, 0],
      [0, 0],
    ],
    paving,
    lite ? 48 : 96,
    [1, 0.82],
  )
  part('Carved table')
  for (let i = -1; i <= 1; i++) {
    box(i * 4.04, 0.33, 0, 3.97, 0.66, 8.6, umber, 0.88)
    box(i * 3.66, 0.89, 0, 3.5, 0.56, 7.95, bronze, 0.8)
    box(i * 4.03, 1.38, 0, 4, 0.56, 8.48, oak, 1 + random() * 0.08)
  }
  part('Rushnyk')
  box(0, 1.745, -0.37, 12.06, 0.17, 6.37, runner)
  for (const side of [-1, 1]) {
    const fold = [
      [5.99, 1.83],
      [6.12, 1.81],
      [6.27, 1.7],
      [6.33, 1.51],
      [6.35, 1.14],
      [6.45, 0.92],
      [6.77, 0.73],
      [6.97, 0.46],
      [7.12, 0.25],
      [7.37, 0.16],
      [8.15, 0.16],
      [8.15, 0.03],
      [7.19, 0.03],
      [6.99, 0.19],
      [6.83, 0.38],
      [6.66, 0.6],
      [6.32, 0.8],
      [6.18, 1.1],
      [6.16, 1.51],
      [6.03, 1.66],
      [5.99, 1.66],
    ]
    const fabric = (i, z) => [
      (fold[i][0] + 0.026 * sin(z * 3)) * side,
      fold[i][1] + 0.028 * cos(z * 4.24),
      z,
    ]
    const pieces = lite ? 8 : 24
    for (let i = 1; i < fold.length; i++) {
      for (let j = 0; j < pieces; j++) {
        const a = -0.37 + side * (j / pieces - 0.5) * 6.37
        const b = a + (side * 6.37) / pieces
        quad(fabric(i - 1, a), fabric(i - 1, b), fabric(i, b), fabric(i, a), runner)
      }
      for (const sign of [-1, 1]) {
        const z = -0.37 + sign * 3.185
        beam(fabric(i - 1, z), fabric(i, z), 0.057, 0.13, sign === 1 ? runner : bronze)
      }
    }
    if (!lite)
      for (let j = 0; j < 62; j++) {
        const z = -3.49 + j * 0.102
        beam(
          fabric(10, z),
          [side * (8.3 + 0.17 * random()), 0.05, z + 0.03],
          0.04,
          0.044,
          j % 3 ? runner : edge,
        )
      }
  }
  // The tilted rim reveals the contents even from table height.
  part('Foot and tilted bowl')
  lathe(
    [0.88, 1.82, -1],
    [
      [0, 0],
      [2, 0],
      [2.08, 0.12],
      [2.08, 0.24],
      [1.96, 0.3],
      [0, 0.31],
    ],
    bronze,
  )
  const center = (x, y, z) => [0.88 + x, 2.04 + y - 0.165 * z, -1 + z]
  const radial = (r, y, a) => center(sin(a) * r, y, cos(a) * r)
  const profile = [
    [0, 0],
    [1.86, 0],
    [2.13, 0.035],
    [2.46, 0.12],
    [2.95, 0.31],
    [3.46, 0.57],
    [3.95, 0.92],
    [4.27, 1.25],
    [4.39, 1.49],
    [4.41, 1.55],
    [4.51, 1.62],
    [4.51, 1.69],
    [4.46, 1.76],
    [4.35, 1.78],
    [4.29, 1.74],
    [4.26, 1.62],
    [4.06, 1.29],
    [3.75, 0.98],
    [3.37, 0.74],
    [2.44, 0.41],
    [1.9, 0.32],
    [0, 0.32],
  ]
  revolve(
    mesh,
    profile,
    lite ? 52 : 100,
    (i) => (i >= 10 && i <= 14 ? lip : i > 14 ? bronze : bowl),
    radial,
  )
  part('Embossed border')
  for (const [rad, y] of [
    [4.094, 1.02],
    [4.41, 1.516],
  ]) {
    const n = lite ? 72 : 140
    tube(
      Array.from({ length: n + 1 }, (_, i) => radial(rad, y, (i / n) * 2 * PI)),
      0.039,
      lip,
    )
  }
  const n = lite ? 240 : 576
  const scroll = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * PI * 2,
      wave = 0.15 * sin(a * 30)
    return radial(4.296 + wave * 0.56, 1.29 + wave, a + 0.008 * cos(30 * a))
  })
  tube(scroll, 0.055, bronze, lite ? 4 : 6)
  for (let i = 0; i < 60; i++) {
    const a = ((i + 0.5) * PI) / 30,
      h = i % 2 ? 0.069 : -0.069
    oval(radial(4.31 + h * 0.55, 1.29 + h, a), [0.086, 0.079, 0.074], lip, { sides: 6, rows: 4 })
  }
  // Eight pieces around the outside, four tucked into the centre.
  for (let i = 0; i < 12; i++) {
    part('Halushka ' + (i + 1))
    const outer = i < 8
    const a = (2 * PI * (i + (outer ? 0.03 : 0.26))) / (outer ? 8 : 4)
    const radius = outer ? 2.79 + random() * 0.14 : 1.13
    const h = (outer ? 1.33 : 1.59) + random() * 0.18
    const size = outer ? 1 : 0.9
    oval(
      radial(radius, h, a),
      [size * (0.93 + random() * 0.12), 0.73 + random() * 0.11, 0.9],
      granite,
      {
        power: 0.54 + random() * 0.16,
        yaw: a + random() * 0.38,
        pitch: 0.09 + random() * 0.36,
        roll: (random() - 0.5) * 0.69,
        bend: 0.045,
        rough: 0.057,
        sides: lite ? 14 : 28,
        rows: lite ? 9 : 16,
      },
    )
  }
  part('Spoon')
  const spoon = (r, y, a) => {
    const x = 1.83 * r * sin(a),
      z = 1.24 * r * cos(a)
    return [-3.42 + x, 1.72 + y - 0.33 * z - 0.185 * x, 2.89 + z + x * 0.025]
  }
  revolve(
    mesh,
    [
      [0, 0],
      [0.36, 0.12],
      [0.64, 0.38],
      [0.86, 0.74],
      [0.99, 1.16],
      [1, 1.28],
      [0.995, 1.34],
      [0.96, 1.35],
      [0.93, 1.25],
      [0.8, 0.83],
      [0.62, 0.51],
      [0.33, 0.27],
      [0, 0.19],
    ],
    lite ? 32 : 64,
    (i) => (i === 7 ? lip : umber),
    spoon,
  )
  const handle = [
    [-2.06, 2.73, 0.64],
    [-1.6, 2.69, 0.57],
    [-0.95, 2.86, 0.48],
    [-0.22, 2.9, 0.44],
    [0.36, 2.8, 0.39],
    [1.62, 2.63, 0.37],
    [3.81, 2.4, 0.42],
    [4.88, 2.32, 0.53],
    [5.58, 2.31, 0.58],
    [6.04, 2.27, 0.42],
    [6.18, 2.26, 0.07],
  ]
  const pt = (i, y, z) => [handle[i][0], handle[i][1] + y * 0.13, 2.91 + handle[i][2] * z]
  for (let i = 1; i < handle.length; i++) {
    const a = i - 1
    for (const s of [-1, 1]) {
      quad(pt(a, s, -s), pt(a, s, s), pt(i, s, s), pt(i, s, -s), bronze)
      quad(pt(a, -s, s), pt(i, -s, s), pt(i, s, s), pt(a, s, s), umber)
      beam(pt(a, 1, 0.83 * s), pt(i, 1, 0.83 * s), 0.042, 0.041, lip)
    }
  }
  amber(mesh, lite)
  motion.lamps = new Float32Array(furnish(mesh, 'halushka', lite))
  return finish()
}

const surface = `
  float glint=0.;
  if(material==1.) {
    vec3 ref=reflect(-view,N);
    float rim=pow(1.-clamp(dot(view,N),0.,1.),3.);
    surface*=1.+.18*flecks+.1*mottle;
    surface+=vec3(.89,.74,.61)*(.045+.16*rim)*smoothstep(.07,.9,ref.y);
    polish=.48;
    occlusion=.77+.23*smoothstep(1.7,3.4,p.y);
  } else if(material==2.) {
    surface*=1.+.11*flecks+.062*mottle-.085*step(.458,flecks);
    occlusion=.62+.38*smoothstep(-.26,.88,N.y);
    glint=.1*smoothstep(.8,1.,N.y);
  } else if(material==3.) {
    vec2 uv = vec2(mod(p.x+2.015,4.03)-2.015, (p.y-1.86)*1.85);
    float ring=length(uv)+.039*sin(uv.x*6.+uv.y*3.)+.025*sin(uv.x*12.+p.z*2.);
    float lines=.12*cos(ring*25.)+.048*cos(ring*54.);
    surface*=1.+lines+.12*flecks+.09*mottle;
  } else if(material==4.) {
    float x=abs(p.x);
    float z=abs(p.z+.37);
    vec2 diamond=abs(fract(vec2(z*1.9,(x+p.y)*1.6))-.5);
    float stitch=1.-smoothstep(.035,.075,abs(diamond.x+diamond.y-.36));
    float edge=step(7.25,x)*(step(x,7.36)+step(7.88,x));
    surface=mix(surface,vec3(.96,.72,.5),.7*max(edge,stitch*step(7.36,x)*step(x,7.88)));
    surface*=1.+.21*flecks+.116*mottle;
    occlusion*=.72+.28*smoothstep(2.5,3.8,length(p.xz-vec2(.88,-1.)));
  } else if(material==5.) {
    vec2 tile=p.xz/vec2(.92,.53); tile.x+=.5*mod(floor(tile.y),2.);
    if(!scanned)surface*=.96-.28*seam(tile)+.18*grain(vec3(floor(tile),5.))+.07*flecks;
    occlusion=.49+.51*smoothstep(0.,1.2,length(max(abs(p.xz)-vec2(6.1,4.28),vec2(0.))));
  }
  vec3 light=shade*(.97+.13*N.y)*occlusion+tint*(.038+.74*incidence*shadow+glint);
  float reflection=pow(max(0.,dot(normalize(view+sun),N)),34.)*polish;
  float focusLight=exp(-.036*dot(p.xz,p.xz));
  light+=night*vec3(1.,.57,.21)*(.21+.91*focusLight)*smoothstep(.1,2.65,p.y);
  light+=night*vec3(.17,.23,.37)*max(0.,-N.z);
  pixel=vec4(surface*light+reflection*tint*shadow,1.);
`
export const halushkaModel = {
  geometry: halushkaGeometry,
  stride,
  mineral: 'material==1.?.38:float(material==2.||material==5.)',
  scanGroup: 'bowl',
  shadowSpan: 11.3,
  roundBase: true,
  surface,
}

export const halushkaYaw = 0.24
export function halushkaPose(t, drag, focus, w, h, reduced) {
  const orbit = reduced ? 1 : smooth(0.23, 0.9, t)
  const center = [0, 2.35, 0].map((x, i) => mix(x, focus.point[i], focus.t))
  const shift = w > 740 ? [-230 * focus.t, 0] : [0, -h * 0.24 * focus.t]
  return viewCamera(
    mix(mix(-0.34, halushkaYaw, orbit) + drag.yaw * orbit, focus.angle, focus.t),
    mix(clamp(mix(0.23, 0.45, orbit) + drag.tilt * orbit, 0.1, 1.48), focus.tilt ?? 0.48, focus.t),
    mix(mix(19, 30, orbit) * mix(1, drag.zoom, orbit), focus.radius ?? 12, focus.t),
    center,
    w,
    h,
    shift,
    Math.min(w * 1.29, h * 1.51),
  )
}
