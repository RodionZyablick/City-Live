import { furnish } from '../surroundings.js'
import { meshBuilder, pigment, seeded, stride } from '../mesh.js'
import { roundMesh } from '../solids.js'
const { PI, sin, cos } = Math

export const stone = pigment(0xd8ba93, 1),
  ivory = pigment(0xfff3da, 13),
  limestone = pigment(0xead6ae, 1),
  cream = pigment(0xf4d39b, 13),
  brick = pigment(0xc07855, 2),
  copper = pigment(0x5d8878, 3),
  slate = pigment(0x475666, 9),
  glass = pigment(0x243547, 4),
  gold = pigment(0xf3ac3e, 5),
  bronze = pigment(0x4b786d, 15),
  paving = pigment(0xc7b49d, 7),
  oak = pigment(0x88512f, 8),
  walnut = pigment(0x503120, 8),
  iron = pigment(0x313335, 15),
  grass = pigment(0x758744, 14),
  lamp = pigment(0xffdc8a, 10),
  dark = pigment(0x201f24),
  blue = pigment(0x85c3df, 13)
export const sides = [-1, 1]
export const circle = (n, fn) => {
  for (let i = 0; i < n; i++) fn((2 * PI * i) / n, i)
}
export const row = (n, start, end, fn) => {
  for (let i = 0; i < n; i++) fn(n === 1 ? start : start + ((end - start) * i) / (n - 1), i)
}

// Each building uses its own plan, sharing the masonry, roof and metal finishes.
const surface = `
  vec2 face=vec2(abs(n.z)>abs(n.x)?p.x:p.z,p.y);
  vec2 uv=abs(n.y)>.75?p.xz:face;
  float damp=1.-smoothstep(.02,1.3,p.y);
  float ao=1.-.23*damp;
  vec3 emit=vec3(0.);
  float grazing=pow(1.-clamp(dot(view,N),0.,1.),3.);
  if(material==1.||material==2.||material==7.){
    vec2 tile=uv/(material==2.?vec2(.39,.159):material==7.?vec2(.57,.38):vec2(1.03,.45));
    tile.x+=.5*mod(floor(tile.y),2.);
    float fade=1.-smoothstep(.18,.92,max(fwidth(tile.x),fwidth(tile.y)));
    float t=grain(vec3(floor(tile),2.7))-.5;
    // Recessed mortar and worn lips, filtered away below the pixel footprint.
    vec2 edgeDistance=abs(fract(tile+.5)-.5);
    float joint=min(edgeDistance.x,edgeDistance.y);
    float bevel=(1.-smoothstep(.018,.09,joint))*(1.-smoothstep(.12,.44,fwidth(tile.y)));
    float lip=sign(fract(tile.y)-.5);
    if(!scanned)surface*=1.+fade*((material==2.?.32:.17)*t-.32*seam(tile))+.045*flecks+.044*mottle+.125*bevel*lip;
    if(!scanned && material==2.)surface*=mix(vec3(.81,.76,.71),vec3(1.14,1.07,.97),plaster);
    if(material==7.){
      ao=1.;polish=.09;
      surface*=.98+.035*scale;
    }
  }else if(material==3.||material==9.){
    vec2 ribs=(abs(n.z)>abs(n.x)?p.xy:p.zy)*vec2(2.,.73);
    float fade=1.-smoothstep(.18,.95,max(fwidth(ribs.x),fwidth(ribs.y)));
    if(scanned){
      vec3 patina=material==3.?vec3(.84,1.02,.98):vec3(.86,.93,.98);
      surface*=mix(vec3(.92),patina,smoothstep(.42,.8,plaster));
      emit=surroundings(reflect(-view,N),roughness)*(.055+.31*grazing);
    }else surface*=.93+.2*(scale-.5)+.135*(plaster-.5)+.34*grazing-.21*seam(ribs)*fade;
    polish=.29;
  }else if(material==4.){
    vec3 ray=reflect(-view,N);
    float horizon=.07*sin(17.*ray.x)+.038*cos(39.*ray.z)+.03*scale;
    float sky=smoothstep(-.09,.13,ray.y+horizon);
    float band=1.-smoothstep(.03,.3,abs(ray.y+horizon));
    surface=mix(c*.3,vec3(.15,.27,.33),sky)+.055*tint*band;
    vec2 pane=uv/vec2(.42,.68);
    vec2 windowWidth=fwidth(pane);
    float closeView=1.-smoothstep(.05,.27,max(windowWidth.x,windowWidth.y));
    float frame=seam(pane)*closeView;
    float paneTint=grain(vec3(floor(pane),8.));
    float room=grain(floor(p*vec3(.51,.33,.51)));
    float lit=smoothstep(.06+.64*room,.39+.64*room,night);
    float fold=.71+.105*sin(22.*uv.x+1.8*plaster)+.032*sin(46.*uv.x);
    float blind=fold*(.68+.32*paneTint)*(.76+.24*sin(3.5*uv.y+room));
    vec3 interior=mix(vec3(1.,.48,.165),vec3(1.,.82,.49),room);
    emit=(windowLight(view,N,plaster)*(1.-.44*night)+lit*interior*blind*(.87+.53*room+.18*plaster))*(1.-.62*frame);
    surface*=1.-.65*frame;
    polish=.48;
  }else if(material==5.||material==15.){
    vec3 ray=reflect(-view,N);
    float sky=smoothstep(.0,.18,ray.y+.07*cos(10.*ray.x));
    float ribbon=pow(max(0.,1.-abs(.42-ray.y)),12.);
    surface*=.68+.47*sky+.16*grazing+.18*grit+.18*scale;
    if(material==5.){
      float reflection=.63+.37*smoothstep(-.15,.21,ray.y+.1*sin(ray.x*24.));
      surface*=vec3(1.,.92,.76)*reflection;
      emit=vec3(1.,.52,.09)*(.06+.16*night+.32*ribbon)+vec3(.28,.21,.14)*grazing;
    }
    vec3 horizonColor=surroundings(ray,.12+.3*roughness);
    if(material==5.){
       surface*=.69;
       // Irregular edges of overlapping gold leaf under grazing light.
       vec2 sheets=vec2(uv.x,p.y)*3.58+.013*(plaster-.5);
       float leaf=grain(vec3(floor(sheets),.87));
       float clarity=1.-smoothstep(.08,.38,max(fwidth(sheets.x),fwidth(sheets.y)));
       surface*=1.+clarity*(.09*(leaf-.5)-.104*seam(sheets));
       emit=emit*.52+vec3(1.,.69,.31)*(horizonColor*.58+vec3(.18,.13,.07)*night);
    }else emit=horizonColor*(.065+.22*grazing);
    polish=material==5.?1.36:.45;
  }else if(material==8.){
    float fibre=sin(115.*uv.y+8.*plaster+2.*sin(3.*uv.x));
    if(!scanned)surface*=.88+.13*fibre+.18*scale+.15*flecks-.14*seam(uv*vec2(.25,4.));
  }else if(material==6.){
    float leafLight=smoothstep(.28,.73,.55*scale+.45*grit+.32*mottle);
    surface*=.56+.63*leafLight+.33*flecks+.22*mottle;
    // Thin leaves transmit warm backlight at the canopy edge.
    float through=max(0.,dot(-view,sun))+.48*grazing;
    emit=tint*vec3(.19,.21,.053)*through*leafLight*(1.-shelter)*(1.-night);
  }else if(material==14.){
    if(!scanned)surface*=.76+.4*scale+.21*flecks+.27*mottle;
  }else if(material==10.){
    emit=vec3(1.,.69,.29)*(.45+night);
  }else{
    surface*=1.+.105*(plaster-.5)+.055*flecks-.095*damp;
  }
  vec3 light=shade*(.92+.19*N.y)*ao+tint*(.057+.77*incidence*shadow);
  float wall=1.-abs(N.y);
  float cone=pow(.5+.5*cos(face.x*1.81),1.9)*(1.-smoothstep(1.,11.,p.y));
  float wash=.25+wall*(.17+.83*cone)+.25*smoothstep(7.,13.,p.y);
  if(material==7.||material==14.)wash=.12;
  if(material==4.)wash=.08;
  if(material==6.)wash=.26;
  if(material==5.)wash*=.46;
  light+=night*vec3(1.,.544,.207)*wash;
  light+=night*vec3(.12,.18,.29)*max(N.y,0.);
  if(night>0. && (material==7.||material==1.||material==13.||material==6.)){
    float pool=0.;
    for(int i=0;i<lampCount;i++){
      vec3 d=lamps[i]-p;
      float falloff=max(0.,1.-dot(d,d)/18.);
      pool+=falloff*falloff*max(0.,dot(N,d))*.69;
    }
    light+=night*vec3(1.,.53,.18)*pool;
  }
  float specular=pow(max(0.,dot(normalize(view+sun),N)),36.)*polish;
  pixel=vec4(surface*light+specular*tint*shadow+emit,1.);
`

// Wing roots and tips move on different arcs. The flock crosses once during
// the opening move. Park it outside the frustum when motion is disabled.
function flock(mesh, { elapsed: t }, altitude) {
  const plumage = pigment(0xe9e5d4, 11),
    wing = pigment(0x354451, 11)
  for (let i = 0; i < 3; i++) {
    const f = 13.3 * t + 1.7 * i
    const x = t <= 0 || t >= 4.8 ? -500 : (t - 2.4) * 17.6 - 1.64 * i
    const y = altitude + 0.64 * i + 0.49 * sin(t * 1.57 + i) + 0.07 * sin(f)
    const z = 7.71 + 1.24 * cos(t * 1.71) + i * 0.78
    const p = (a, b, c) => [x + a, y + b, z + c]
    mesh.bud(p(0, 0, 0), [0.34, 0.064, 0.08], plumage)
    for (const s of sides) {
      const joint = p(0.023, 0.15 + 0.23 * sin(f), s * 0.32)
      const tip = p(-0.165, 0.091 + 0.456 * sin(f - 0.62), s * (0.68 + 0.06 * cos(f)))
      mesh.triangle(p(-0.217, 0, 0), joint, p(0.166, 0, 0), plumage)
      mesh.triangle(p(-0.217, 0, 0), tip, joint, wing)
      mesh.triangle(p(-0.18, 0, 0), p(-0.414, 0.034, 0.153 * s), p(-0.36, 0.03, 0), wing)
    }
  }
}

export function monument(spec) {
  return {
    ...spec,
    isCity: true,
    scanGroup: 'city',
    stride,
    surface,
    litWindows: true,
    shadowSpan: spec.span ?? 27,
    mineral: 'float(material==1.||material==2.||material==7.||material==13.||material==16.)',
    geometry(lite = false, parts = [], motion = {}) {
      const kit = studio(lite, parts)
      const pieces = []
      kit.moving = (fn) => pieces.push(fn)
      spec.build(kit)
      furnish(kit, spec.grounds, lite, kit.lamps)
      motion.lamps = new Float32Array(kit.lamps)
      kit.part('Hidden object')
      spec.egg.make(kit, spec.egg.point)
      pieces.push((mesh, view) => flock(mesh, view, spec.center + spec.height * 0.347))
      // The last vertices alone change. Keep their count fixed for bufferSubData.
      motion.sample = (view) => {
        const mesh = meshBuilder([])
        for (const draw of pieces) draw(mesh, view)
        return mesh.finish()
      }
      const marker = parts.length
      kit.part('Motion')
      motion.offset = parts[marker].first * stride
      for (const draw of pieces) draw(kit, { elapsed: 0 })
      return kit.finish()
    },
  }
}

function studio(lite, parts) {
  const mesh = meshBuilder(parts),
    round = roundMesh(mesh, lite)
  const { box, wall, quad, beam, triangle, part, bud } = mesh
  const { lathe, oval } = round
  const rng = seeded(125)
  const lamps = []
  const plane = (x, z, yaw = 0) => wall([x, 0, z], yaw)
  function faces(x, z, width, depth, fn) {
    for (const dir of sides) {
      fn(plane(x, z + (dir * depth) / 2, dir === 1 ? 0 : PI), width, dir === 1 ? 'front' : 'back')
      fn(plane(x + (dir * width) / 2, z, (dir * PI) / 2), depth, 'side')
    }
  }
  function tiers(x, y, z, w, d, profile) {
    for (const [height, over, c] of profile) {
      box(x, y + height / 2, z, w + over * 2, height, d + over * 2, c)
      y += height
    }
  }
  function cornice(x, y, z, w, d, c = ivory) {
    tiers(x, y, z, w, d, [
      [0.08, 0.09, c],
      [0.13, 0.15, c],
      [0.065, 0.236, c],
      [0.048, 0.25, slate],
    ])
  }
  function roof(x, y, z, w, d, h, topW, topD, c = slate) {
    const ring = (a, b, v) =>
      [
        [-a, v, b],
        [a, v, b],
        [a, v, -b],
        [-a, v, -b],
      ].map(([i, j, k]) => [x + i / 2, y + j, z + k / 2])
    const bottom = ring(w, d, 0),
      top = ring(Math.max(0.03, topW), Math.max(0.03, topD), h)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(bottom[i], bottom[j], top[j], top[i], c)
      if (!lite) beam(bottom[i], top[i], 0.085, 0.085, c, 1.24)
    }
    quad(...top, c)
    box(x, y - 0.045, z, w, 0.09, d, c)
  }
  function plinth(w, d, mat = paving) {
    part('Terrace')
    tiers(0, -0.66, 0, w, d, [
      [0.17, -0.25, iron],
      [0.31, -0.12, stone],
      [0.11, 0, limestone],
      [0.07, -0.035, mat],
    ])
  }
  function column(x, y, z, h, r, c = ivory, flutes = false) {
    const profile = [
      [r * 1.43, 0],
      [r * 1.43, h * 0.045],
      [r * 1.17, h * 0.061],
      [r * 1.2, h * 0.095],
      [r, h * 0.11],
      [r * 0.87, h * 0.83],
      [r * 0.98, h * 0.85],
      [r * 0.92, h * 0.88],
      [r * 1.36, h * 0.95],
      [r * 1.36, h],
      [0, h],
    ]
    lathe([x, y, z], profile, c, lite ? 8 : 16, [1, 1], true)
    box(x, y + 0.034 * h, z, 2.88 * r, 0.068 * h, 2.88 * r, c)
    box(x, y + 0.98 * h, z, 2.92 * r, 0.04 * h, 2.92 * r, c)
    if (flutes && !lite)
      circle(12, (a) => {
        beam(
          [x + sin(a) * r, y + 0.12 * h, z + cos(a) * r],
          [x + sin(a) * r * 0.87, y + 0.82 * h, z + cos(a) * r * 0.87],
          r * 0.103,
          r * 0.11,
          c,
          1.13,
        )
        bud(
          [x + sin(a) * r * 1.1, y + h * 0.919, z + cos(a) * r * 1.1],
          [r * 0.235, h * 0.052, r * 0.235],
          c,
        )
      })
  }
  // Build voussoirs in the local wall plane. The inner soffit remains visible when looking up.
  function arch(w, x, y, r, band, depth, c = ivory, inset = null, n = lite ? 8 : 16) {
    const at = (a, b, t) => w.point(x + b * cos(a), y + b * sin(a), t)
    for (let i = 0; i < n; i++) {
      const a = (i * PI) / n,
        b = ((i + 1) * PI) / n
      const v0 = at(a, r, depth),
        v1 = at(b, r, depth),
        u0 = at(a, r + band, depth),
        u1 = at(b, r + band, depth)
      quad(v0, u0, u1, v1, c, i % 2 ? 0.96 : 1)
      quad(v0, v1, at(b, r, 0), at(a, r, 0), c, 0.77)
      quad(u1, u0, at(a, r + band, 0), at(b, r + band, 0), c)
      if (inset) triangle(w.point(x, y, 0.02), at(a, r, 0.02), at(b, r, 0.02), inset)
    }
  }
  function bay(w, x, y, width, h, arched = true, trim = ivory, fill = glass, rich = false) {
    const r = width / 2,
      band = Math.min(0.14, width * 0.135),
      top = y + h - (arched ? r : 0)
    w.board(x, (y + top) / 2, 0.01, width, top - y, 0.045, fill)
    if (arched) arch(w, x, top, r, band, 0.105, trim, fill, lite ? 6 : 10)
    else w.board(x, top + band / 2, 0.065, width + band * 2, band, 0.15, trim)
    for (const s of sides)
      w.board(x + s * (r + band / 2), (top + y) / 2, 0.05, band, top - y, 0.135, trim)
    w.board(x, y - 0.054, 0.09, width + band * 3, 0.106, 0.234, trim)
    if (!lite) {
      w.board(x, y + h * 0.5, 0.053, 0.045, h, 0.05, fill === glass ? iron : trim)
      w.board(x, arched ? top : y + h * 0.68, 0.055, width, 0.046, 0.05, iron)
      if (h > 1.75) w.board(x, y + h * 0.35, 0.053, width, 0.04, 0.043, iron)
      if (arched && width > 0.62 && fill === glass) {
        // A fanlight set behind the limestone arch.
        for (const s of sides)
          beam(
            w.point(x, top, 0.056),
            w.point(x + s * r * 0.71, top + r * 0.71, 0.056),
            0.025,
            0.028,
            iron,
          )
        if (rich) arch(w, x, top, r * 0.45, 0.024, 0.06, iron, null, 8)
      }
      if (fill === walnut && width > 1) {
        for (const s of sides) {
          const mid = x + s * width * 0.244
          for (const v of [0.25, 0.73]) {
            const z = y + (top - y) * v
            w.board(mid, z, 0.046, width * 0.35, (top - y) * 0.34, 0.032, walnut, 0.73)
            w.board(mid, z, 0.068, width * 0.28, (top - y) * 0.28, 0.025, oak)
          }
          bud(w.point(x + s * 0.086, y + (top - y) * 0.49, 0.101), [0.041, 0.068, 0.047], gold)
        }
      }
      if (rich) {
        w.board(x, y + h + band + 0.06, 0.095, width + 0.45, 0.095, 0.24, trim)
        for (const s of sides) w.board(x + s * r * 0.94, y - 0.19, 0.07, 0.084, 0.23, 0.15, trim)
        w.board(x, y + h + 0.055, 0.135, band * 1.68, band * 2.18, 0.128, trim)
      }
    }
  }
  function pediment(w, x, y, width, h, c = ivory, inset = limestone) {
    const l = x - width / 2,
      r = x + width / 2
    triangle(w.point(l, y, 0), w.point(r, y, 0), w.point(x, y + h, 0), inset)
    w.board(x, y, 0.04, width + 0.15, 0.15, 0.38, c)
    for (const k of [l, r]) beam(w.point(k, y, 0.09), w.point(x, y + h, 0.09), 0.23, 0.22, c)
    if (!lite)
      for (let i = 1; i < 16; i++) {
        const u = i / 16
        w.board(l + width * u, y + 0.08, 0.05, width * 0.025, 0.12, 0.23, c)
      }
  }
  function tree(x, y, z, h, broad = true) {
    const r = h * (broad ? 0.245 : 0.107)
    const scatter = seeded(Math.round(x * 3111 + z * 751 + h * 463))
    beam([x, y, z], [x, y + h * 0.7, z], h * 0.065, h * 0.061, walnut)
    const colors = [0x365e3e, 0x517638, 0x6b8a43, 0x355b32, 0x77984b]
    const leaf = (i) => pigment(colors[i % colors.length], 6)
    oval([x, y + h * 0.62, z], [r, h * 0.37, r], leaf(0), {
      sides: lite ? 7 : 10,
      rows: lite ? 5 : 7,
      rough: 0.22,
    })
    if (!lite)
      circle(broad ? 9 : 5, (a, i) => {
        const u = x + sin(a) * r * 0.63,
          v = z + cos(a) * r * 0.63
        const height = 0.46 + 0.4 * rng()
        oval([u, y + h * height, v], [r * 0.63, h * 0.174, r * 0.65], leaf(i + 1), {
          sides: 9,
          rows: 6,
          rough: 0.3,
        })
        if (broad) beam([x, y + h * 0.26, z], [u, y + h * height, v], 0.08, 0.08, walnut)
        // Small offset sprays break up the silhouette and cast dappled shadows.
        // A separate stream keeps the planting plan unchanged on low detail.
        for (let j = 0; j < (h > 3 ? 34 : 14); j++) {
          const angle = a + scatter() * 3.9 - 1.95
          const slope = scatter() * 2.7 - 1.15
          const dx = sin(angle),
            dz = cos(angle)
          const bx = u + r * 0.6 * dx * cos(slope),
            by = y + h * (height + 0.17 * sin(slope)),
            bz = v + r * 0.6 * dz * cos(slope)
          const w = r * (0.055 + 0.1 * scatter())
          const s = w * (0.28 + scatter())
          quad(
            [bx - dx * w, by - s, bz - dz * w],
            [bx - dz * w, by, bz + dx * w],
            [bx + dx * w, by + s * 1.24, bz + dz * w],
            [bx + dz * w, by - s * 0.5, bz - dx * w],
            leaf(i + j + 2),
          )
        }
      })
  }
  function lantern(x, y, z, h = 2.24) {
    lamps.push(x, y + h - 0.077, z)
    if (!lite) {
      // The cast-iron cage catches light even when the glass goes dark.
      circle(4, (a) => {
        const u = x + 0.142 * sin(a),
          v = z + 0.142 * cos(a)
        beam([u, y + h - 0.24, v], [u, y + h + 0.092, v], 0.024, 0.024, iron)
      })
      lathe(
        [x, y, z],
        [
          [0.1, h - 0.44],
          [0.072, h - 0.396],
          [0.07, h - 0.33],
          [0.146, h - 0.27],
          [0.146, h - 0.236],
        ],
        iron,
        10,
      )
      bud([x, y + h + 0.246, z], [0.047, 0.09, 0.047], gold)
    }
    lathe(
      [x, y, z],
      [
        [0.14, 0],
        [0.14, 0.13],
        [0.082, 0.18],
        [0.046, 0.51],
        [0.04, h - 0.31],
        [0.133, h - 0.22],
      ],
      iron,
      8,
    )
    oval([x, y + h - 0.077, z], [0.146, 0.205, 0.146], lamp, { sides: 8, rows: 5 })
    lathe(
      [x, y + h + 0.071, z],
      [
        [0.19, 0],
        [0.075, 0.11],
        [0.019, 0.22],
      ],
      iron,
      8,
    )
  }
  function railing(w, y, half, n, c = ivory) {
    w.board(0, y + 0.64, 0, half * 2 + 0.1, 0.1, 0.25, c)
    w.board(0, y, 0, half * 2 + 0.1, 0.13, 0.24, c)
    row(n, -half, half, (x, i) => {
      if (lite || i % 6 === 0) w.board(x, y + 0.325, 0, 0.16, 0.65, 0.16, c)
      else
        lathe(
          w.point(x, y, 0),
          [
            [0.094, 0],
            [0.066, 0.155],
            [0.1, 0.27],
            [0.056, 0.39],
            [0.048, 0.55],
            [0.102, 0.61],
          ],
          c,
          7,
        )
    })
  }
  return {
    ...mesh,
    ...round,
    lite,
    rng,
    plane,
    faces,
    tiers,
    plinth,
    cornice,
    roof,
    column,
    arch,
    bay,
    pediment,
    tree,
    lantern,
    lamps,
    railing,
  }
}
