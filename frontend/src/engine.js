import { meshBuilder, stride } from './mesh.js'
import { furnish } from './surroundings.js'
import { createOcclusion } from './occlusion.js'
import { shadowShader } from './shadow-shader.js'
import { createMaterials } from './materials.js'
import { streetSurface, surfaceShader } from './surface-shader.js'
import { indexedMesh, vertexStream, vertexBytes } from './gpu-mesh.js'

const { PI, sin, cos, hypot, min, max, abs } = Math
const clamp = (n, a = 0, b = 1) => max(a, min(b, n))
const mix = (a, b, t) => a + (b - a) * t
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const add = (a, b) => a.map((x, i) => x + b[i])
const sub = (a, b) => a.map((x, i) => x - b[i])
const mul = (a, t) => a.map((x) => x * t)
const unit = (a) => mul(a, 1 / (hypot(...a) || 1))
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u]
const polar = (r, h, a) => [r * sin(a), h, -r * cos(a)]
// Fitted on the eight shafts in the 1080 px reference by Miletanto.
const arc = 4.428
const columnRadius = 5.5
const angle = (i) => arc * (i / 7 - 0.5)
const column = (i, h = 0) => polar(columnRadius, h, angle(i))

// The portable GLB and the live shader share the same inscription and layout.
const inscription = { bottom: 7.17, top: 7.946, arc }
function drawInscription(canvas) {
  canvas.width = 4096
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#b28034'
  ctx.textAlign = 'center'
  ctx.font = 'bold 67px Georgia, serif'
  ctx.fillText(
    '«ДЕ ЗГОДА В СІМЕЙСТВІ, ДЕ МИР І ТИШИНА, ЩАСЛИВІ ТАМ ЛЮДИ, БЛАЖЕННА СТОРОНА»',
    1840,
    89,
    3530,
  )
  ctx.font = 'bold 40px Georgia, serif'
  ctx.fillText('І. П. КОТЛЯРЕВСЬКИЙ', 3860, 89, 360)
}

// Each vertex carries its position, surface normal, albedo and ambient occlusion.
function colonnade(simple = false, parts = []) {
  const data = []
  const white = [1, 0.987, 0.95]
  const stone = [0.59, 0.545, 0.49]
  const granite = [0.395, 0.369, 0.344]
  const bronze = [0.67, 0.5, 0.29]
  const startPart = (name) => parts.push({ name, first: data.length / 10 })
  const steps = simple ? 48 : 88
  function quad(a, b, c, d, color, ao = 1, leftNormal, rightNormal = leftNormal) {
    const normal = leftNormal || unit(cross(sub(b, a), sub(c, a)))
    const opposite = rightNormal || normal
    const vertex = (point, n) => data.push(...point, ...n, ...color, ao)
    vertex(a, normal)
    vertex(b, opposite)
    vertex(c, opposite)
    vertex(a, normal)
    vertex(c, opposite)
    vertex(d, normal)
  }

  function lathe(origin, profile, sides, color = white, offset = 0) {
    const step = (2 * PI) / sides
    for (let j = 1; j < profile.length; j++) {
      const [bottom, lower] = profile[j - 1]
      const [top, upper, occlusion = 1] = profile[j]
      const point = (radius, height, theta) => add(origin, polar(radius, height, theta))
      const normal = (theta) => unit(polar(top - bottom, lower - upper, theta))
      for (let i = 0; i < sides; i++) {
        const a = i * step + offset
        const b = a + step
        // Use a shared normal across round edges, but preserve the flat sides of plinths.
        const first = sides === 4 ? normal((a + b) / 2) : normal(a)
        const last = sides === 4 ? first : normal(b)
        quad(
          point(upper, top, a),
          point(upper, top, b),
          point(lower, bottom, b),
          point(lower, bottom, a),
          color,
          occlusion,
          first,
          last,
        )
      }
    }
  }

  function band(
    inner,
    outer,
    bottom,
    top,
    color = white,
    ao = 1,
    from = -arc / 2 - 0.115,
    to = arc / 2 + 0.115,
    count = steps,
  ) {
    const edge = (a) => [
      polar(inner, bottom, a),
      polar(outer, bottom, a),
      polar(outer, top, a),
      polar(inner, top, a),
    ]
    let left = edge(from)
    quad(...left.slice().reverse(), color, ao)
    for (let i = 0; i < count; i++) {
      const a = mix(from, to, i / count),
        b = mix(from, to, (i + 1) / count)
      const right = edge(b)
      quad(left[1], right[1], right[0], left[0], color, ao * 0.82)
      quad(left[2], right[2], right[1], left[1], color, ao, polar(1, 0, a), polar(1, 0, b))
      quad(left[3], right[3], right[2], left[2], color, ao)
      quad(left[0], right[0], right[3], left[3], color, ao, polar(-1, 0, a), polar(-1, 0, b))
      left = right
    }
    quad(...left, color, ao)
  }
  startPart('Terrace')
  const base = [0, 0, 0]
  lathe(
    base,
    [
      [-0.32, 7.05],
      [-0.24, 7.05],
      [-0.215, 6.85],
      [-0.215, 6.63],
      [-0.045, 6.63],
      [0, 6.585],
      [0, 6.46],
    ],
    steps,
    stone,
  )
  lathe(
    base,
    [
      [0.006, 6.55],
      [0.006, 0],
    ],
    steps,
    [0.715, 0.661, 0.617],
  )

  startPart('Granite parapet')
  band(4.84, 6.15, 0, 0.61, granite)
  band(4.8, 6.19, 0.61, 0.65, granite, 0.8)
  band(4.76, 6.23, 0.65, 0.81, stone)
  band(4.79, 6.2, 0.81, 0.84, stone, 0.93)

  for (let i = 0; i < 8; i++) {
    startPart('Column ' + (i + 1))
    const pos = column(i)
    const square = angle(i) + PI / 4
    lathe(
      pos,
      [
        [0.84, 0.84],
        [0.885, 0.84],
        [0.906, 0.79],
        [0.915, 0],
      ],
      4,
      stone,
      square,
    )
    lathe(
      pos,
      [
        [0.915, 0.646],
        [0.94, 0.66, 0.9],
        [1.002, 0.66],
        [1.045, 0.63],
        [1.073, 0.586, 0.87],
        [1.108, 0.58],
        [1.135, 0.563],
        [1.178, 0.554],
        [1.2, 0.493, 0.91],
        [3.96, 0.462],
        [6.59, 0.423],
        [6.61, 0.448, 0.91],
        [6.636, 0.452],
        [6.66, 0.427],
        [6.72, 0.435, 0.86],
        [6.765, 0.516],
        [6.84, 0.565],
        [6.88, 0.568],
        [6.89, 0],
      ],
      simple ? 16 : 32,
    )
    lathe(
      pos,
      [
        [6.882, 0.773],
        [6.915, 0.79, 0.89],
        [6.932, 0.871],
        [7.026, 0.871],
        [7.045, 0.845],
        [7.045, 0],
      ],
      4,
      white,
      square,
    )
    lathe(
      pos,
      [
        [7.042, 0.752],
        [7.073, 0.752],
        [7.073, 0],
      ],
      4,
      white,
      square,
    )
  }

  startPart('Inscribed frieze')
  band(4.98, 6.02, 7.045, 8.09)
  startPart('Cornice')
  band(4.941, 6.059, 7.04, 7.116, white, 0.92)
  for (const y of [7.29, 7.97]) band(4.959, 4.988, y, y + 0.017, bronze)
  band(4.937, 6.063, 8.09, 8.151, white, 0.86)
  band(4.91, 6.09, 8.151, 8.218)
  // Short dentils on the inner and outer edges under the projecting cornice.
  for (const [side, count] of [
    [-1, 34],
    [1, 43],
  ]) {
    const radius = columnRadius + side * 0.647
    const half = 0.138 / radius
    for (let i = 0; i < count; i++) {
      const a = mix(-arc / 2 - 0.071, arc / 2 + 0.071, i / (count - 1))
      band(radius - 0.084, radius + 0.084, 8.108, 8.225, white, 0.98, a - half, a + half, 1)
    }
  }
  band(4.727, 6.273, 8.218, 8.27, white, 0.94)
  band(4.696, 6.304, 8.27, 8.342)
  band(4.657, 6.343, 8.342, 8.366, white, 0.82)
  band(4.627, 6.373, 8.366, 8.444)
  band(4.568, 6.432, 8.444, 8.502)
  band(4.538, 6.462, 8.502, 8.534, granite)
  startPart('Upper coping')
  band(5.157, 5.843, 8.534, 8.567, stone)
  band(5.182, 5.818, 8.567, 9.036)
  band(5.21, 5.79, 9.036, 9.09)
  band(5.25, 5.75, 9.09, 9.123)
  // Set the base of the white shafts on the measured lower photo anchors.
  for (let i = 1; i < data.length; i += 10) {
    const y = data[i]
    data[i] = y < 1 ? y - 1 : (y - 1) * 1.14
    if (y >= 1 && data[i + 3] !== 0) {
      const n = unit([data[i + 2], data[i + 3] / 1.14, data[i + 4]])
      data[i + 2] = n[0]
      data[i + 3] = n[1]
      data[i + 4] = n[2]
    }
  }
  return new Float32Array(data)
}
// The downloadable rotunda retains its 10-field vertex layout. The live
// scene adds the material index used by the street furniture in all cities.
export function gazeboGeometry(lite = false, parts = [], motion = {}) {
  const masonry = colonnade(lite, parts)
  const first = masonry.length / 10
  const gardenParts = []
  const garden = meshBuilder(gardenParts)
  motion.lamps = new Float32Array(furnish(garden, 'altanka', lite))
  const surroundings = garden.finish()
  for (const part of gardenParts) parts.push({ name: part.name, first: part.first + first })
  const scene = new Float32Array(first * stride + surroundings.length)
  for (let i = 0; i < first; i++) {
    for (let j = 0; j < 10; j++) scene[i * stride + j] = masonry[i * 10 + j]
  }
  scene.set(surroundings, first * stride)
  return scene
}

function viewCamera(yaw, tilt, radius, target, w, h, shift = [0, 0], f = min(h * 1.22, w * 1.02)) {
  const front = [sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt)]
  const right = [cos(yaw), 0, -sin(yaw)],
    up = cross(front, right)
  const eye = add(target, mul(front, radius))
  const camera = { shift, front, right, up, eye, f, w, h, project }
  function project(p) {
    const q = sub(p, eye),
      z = -dot(q, front)
    return [
      w / 2 + (dot(q, right) * camera.f) / z + shift[0],
      h / 2 - (dot(q, up) * camera.f) / z + shift[1],
      z,
    ]
  }
  return camera
}

export function blendLight(from, to, t) {
  if (t >= 1) return to
  const blend = (key) => from[key].map((x, i) => mix(x, to[key][i], t))
  return {
    sun: blend('sun'),
    tint: blend('tint'),
    shade: blend('shade'),
    night: mix(from.night ?? 0, to.night ?? 0, t),
  }
}
const lights = [
  {
    name: 'Світанок',
    sky: ['#728da5', '#f4c9ac', '#ffdeb0', '#887c60', '#415944'],
    sun: [-0.94, 0.37, 0.24],
    tint: [1.18, 0.82, 0.59],
    shade: [0.48, 0.51, 0.635],
  },
  {
    name: 'День',
    sky: ['#3679a4', '#b2d7e2', '#f7f1d7', '#91a968', '#365435'],
    sun: [0.67, 1, 0.4],
    tint: [1.26, 1.17, 0.99],
    shade: [0.545, 0.585, 0.635],
  },
  {
    name: 'Захід',
    sky: ['#567b89', '#efb381', '#ffe3a9', '#99914d', '#2d5142'],
    sun: [0.94, 0.4, 0.16],
    tint: [1.26, 0.865, 0.48],
    shade: [0.5, 0.515, 0.625],
  },
  {
    name: 'Ніч',
    night: 1,
    sky: ['#071c30', '#1e3c57', '#497384', '#234346', '#11282a'],
    sun: [0.48, 0.68, -0.56],
    tint: [0.34, 0.45, 0.62],
    shade: [0.16, 0.225, 0.36],
  },
]
// All landmarks use the same drawing surface and shadow map. Only the model
// currently on screen needs a depth pass, even when switching back and forth.
function createShadowMap(gl, compact) {
  const resolution = min(gl.getParameter(gl.MAX_TEXTURE_SIZE), compact ? 2048 : 3072)
  const depthMap = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, depthMap)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, resolution, resolution)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthMap, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error('Invalid shadow buffer')
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  // A seamless, mipmapped density field. All materials sample it in object
  // space so pits, missing plaster and the exposed edges stay put when orbiting.
  const density = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_3D, density)
  let state = 437030028
  const voxels = Uint8Array.from({ length: 64 ** 3 }, () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state >>> 24
  })
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 64, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, voxels)
  gl.generateMipmap(gl.TEXTURE_3D)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  // Unit six samples raw depth for penumbra width without allocating a second map.
  const raw = gl.createSampler()
  gl.samplerParameteri(raw, gl.TEXTURE_COMPARE_MODE, gl.NONE)
  gl.samplerParameteri(raw, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.samplerParameteri(raw, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.samplerParameteri(raw, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.samplerParameteri(raw, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.bindSampler(6, raw)
  return { framebuffer, resolution, depthMap, density, raw, compact }
}

// Start a build without asking for its result: reading any status would block
// the page until the driver has finished. finishProgram() reads it later.
function startProgram(gl, model) {
  const pr = gl.createProgram()
  const shaders = []
  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(pr, shader)
    shaders.push(shader)
  }
  // Light-space coordinates depend only on the sun, so an orbit reuses the depth map.
  const lightSpace = `
    uniform vec3 sun, lightRight, lightUp;
    uniform float shadowSpan;
    uniform highp vec3 lamps[24];
    uniform bool glowPass, groundPass, roundBase;
    uniform vec4 bounds;
    uniform vec3 base;
    vec3 projectLight(vec3 point) {
      vec3 q=point-vec3(0.,4.,0.);
      return vec3(dot(q,lightRight),dot(q,lightUp),-dot(q,sun))/shadowSpan;
    }
  `
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
    ${lightSpace}
    uniform vec2 shift;
    uniform float focalPixels;
    in vec3 pos,normal,albedo;
    in vec2 finish;
    uniform vec3 eye,front,right,up,scale;
    uniform bool depthPass;
    out vec3 n,p,c;
    flat out float material;
    void main(){
      p=pos; n=normal; c=albedo*(finish.x/128.); material=finish.y;
      if(depthPass){
        gl_Position=vec4(projectLight(pos),1.);
        return;
      }
      if(groundPass){
        vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
        p=vec3(0.,base.y-.008,0.);
        p.xz=bounds.xz+1.92*corner*base.xz;
      }
      vec3 v=p-eye;
      if(glowPass){
        v=lamps[gl_VertexID]-eye;
        // Project just in front of the glass. Solid walls still occlude the halo.
        v-=normalize(v)*${model?.isCity ? '.21' : '.38'};
        gl_PointSize=clamp(focalPixels*2.7/max(.2,-dot(front,v)),2.,128.);
      }
      float z=-dot(front,v);
      gl_Position=vec4(dot(v,right)*scale.x+shift.x*z,dot(v,up)*scale.y+shift.y*z,z*1.002-.4,z);
    }`,
  )
  compile(
    gl.FRAGMENT_SHADER,
    `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    ${lightSpace}
    in vec3 n,p,c;
    flat in float material;
    uniform vec3 tint,shade,eye;
    uniform float night;
    uniform vec3 air;
    uniform int lampCount;
    uniform bool depthPass;
    uniform sampler2D inscription;
    uniform highp sampler3D density;
    out vec4 pixel;
    ${surfaceShader(model?.scanGroup)}

    float grain(vec3 tile){
      vec3 cell=fract(tile*vec3(.1031,.1030,.0973));
      cell+=dot(cell,cell.yzx+33.33);
      return fract((cell.x+cell.y)*cell.z);
    }
    float seam(vec2 tile){
      vec2 d=abs(fract(tile+.5)-.5);
      vec2 width=clamp(fwidth(tile)*.64,vec2(.002),vec2(.17));
      vec2 edge=1.-smoothstep(vec2(.001),width+.004,d);
      return max(edge.x,edge.y);
    }
    ${shadowShader}
    void main(){
      if(depthPass){ pixel=vec4(1.);return; }
      if(groundPass){ pixel=courtyard();return; }
      if(glowPass){
        vec2 d=gl_PointCoord-.5;
        float r2=dot(d,d);
        float halo=.48*exp(-29.*r2)+.63*exp(-250.*r2);
        vec2 streak=exp(-abs(d)*vec2(16.,10.)-abs(d.yx)*vec2(182.,114.));
        halo+=dot(streak,vec2(.34,.24));
        pixel=vec4(vec3(1.,.55,.17)*night*halo,0.);
        return;
      }
      vec3 N=normalize(n);
      vec3 view=normalize(eye-p);
      float r=length(p.xz);
      float a=atan(p.x,-p.z);
      float arc=${inscription.arc};
      float stepAngle=arc/7.;
      float offset=a-clamp(round(a/stepAngle+.5)-.5,-3.5,3.5)*stepAngle;
      vec2 local=vec2(r*sin(offset),r*cos(offset)-5.5);
      float distanceToColumn=length(local);
      // Surface gradient in the tangent plane. The projected noise footprint
      // automatically fades the smallest pores at long viewing distances.
      float plaster=texture(density,p*.059).r;
      float scale=texture(density,p*.234).r;
      float grit=texture(density,p*.87).r;
      float mineral=${model?.mineral ?? '1.'};
      float erosion=.45*plaster+.32*scale+.23*grit+.051*(1.-smoothstep(.1,.8,p.y));
      float chip=smoothstep(.735,.782,erosion)*mineral;
      float edge=(smoothstep(.701,.732,erosion)-smoothstep(.742,.782,erosion))*mineral;
      float depth=mineral*(.005*plaster+.003*scale+.0024*grit)-.011*chip+.002*edge;
      vec3 dx=dFdx(p),dy=dFdy(p);
      vec3 tx=cross(dy,N),ty=cross(N,dx);
      float area=dot(dx,tx);
      N=normalize((abs(area)+1e-10)*N-sign(area)*(dFdx(depth)*tx+dFdy(depth)*ty));
      vec3 choice=recipe();
      int id=int(choice.x);
      bool scanned=id>=0 && (loaded & (1<<max(id,0)))!=0;
      vec4 finishSample=scanned?finishAt(choice,N):vec4(1.,1.,1.,.75);
      float roughness=finishSample.a;
      float incidence=max(0.,dot(N,sun));
      vec3 plane=normalize(n);
      float shadow=incidence>0.?visibility(plane,max(0.,dot(plane,sun))):0.;
      float shelter=enclosure(dot(plane,view)<0.?-plane:plane);
      float occlusion=1.;
      float flecks=grain(floor(p*86.))-.5;
      float mottle=grain(floor(p*24.))-.5;
      vec3 surface=c*(1.+mineral*(.07*(plaster-.5)+.08*(grit-.5))+.119*edge);
      surface=mix(surface,surface*vec3(.64,.56,.49)*(.86+.33*scale),chip);
      surface*=finishSample.rgb;
      float polish=.018;
      if(material>=20.){
        ${streetSurface}
      }else{
      ${
        model?.surface ??
        `
      if(p.y<-.08){
        polish=.1;
        surface*=1.+.085*flecks+.038*mottle;
        if(abs(p.y+1.)<.016){
          // Stagger the joints on the stone terrace and darken the parapet contact.
          vec2 tile=p.xz/vec2(.94,.61);
          tile.x+=.5*mod(floor(tile.y),2.);
          if(!scanned)surface*=1.-.21*seam(tile)+.055*(grain(vec3(floor(tile),2.))-.5);
          float rim=length(vec2(r-5.5,max(abs(a)-arc*.5-.115,0.)*r));
          occlusion-=.38*exp(-4.5*max(rim-.66,0.));
        }else if(abs(a)<arc*.5+.115 && abs(N.y)<.2){
          surface*=1.-.36*seam(vec2((a+arc*.5)/stepAngle*3.,p.y+1.));
        }
        occlusion-=.27*exp(-5.*max(distanceToColumn-.53,0.));
      }else{
        surface*=1.+.019*flecks+.008*mottle;
        if(p.y<.42) surface*=1.-(.12+.14*mottle)*(1.-smoothstep(0.,.42,p.y));
        if(p.y>6.47 && p.y<6.745 && distanceToColumn<.59){
          // The short moulded ring underneath each square capital.
          float bead=.5+.5*cos(28.*atan(local.y,local.x));
          occlusion-=.24*bead*smoothstep(6.47,6.59,p.y);
        }
        if(p.y>6.18 && p.y<6.88) occlusion-=.26*smoothstep(6.18,6.88,p.y);
        if(p.y>7.31 && p.y<8.24) occlusion-=.24*smoothstep(7.31,8.24,p.y);
      }
      if(p.y>${inscription.bottom} && p.y<${inscription.top} && r<5.0 && abs(a)<arc*.5){
        vec2 uv=vec2(a/arc+.5,(${inscription.top}-p.y)/${inscription.top - inscription.bottom});
        float ink=texture(inscription,uv).a;
        surface=mix(surface,vec3(.74,.49,.165),ink);
        polish+=.36*ink;
      }
      vec3 ambient=shade*(.92+.13*N.y);
      ambient+=vec3(.09,.066,.045)*max(0.,-N.y);
      vec3 illumination=ambient*occlusion+tint*(.042+incidence*shadow*.68);
      float specular=pow(max(0.,dot(normalize(view+sun),N)),28.)*polish;
      float uplight=exp(-2.1*max(distanceToColumn-.52,0.));
      float pool=exp(-.48*distanceToColumn*distanceToColumn);
      float bounce=pool*max(N.y,0.)*(1.-smoothstep(-.9,.15,p.y));
      float lantern=1.+.085*cos(5.*round(a/stepAngle+.5));
      illumination+=night*vec3(1.,.58,.23)*lantern*
        (uplight*(1.13-smoothstep(.05,7.2,p.y))+.84*bounce);
      illumination+=night*vec3(.26,.16,.076)*exp(-abs(r-5.)*.85)*max(0.,N.y);
      illumination+=night*vec3(.46,.29,.11)*smoothstep(6.55,7.22,p.y)*(1.-smoothstep(7.89,8.44,p.y));
      pixel=vec4(surface*illumination+specular*tint*shadow,1.);
      `
      }
      }
      if(scanned){
        // Rough surfaces scatter the highlight. Cavities retain a soft shade
        // under diffuse illumination, especially after sunset.
        vec3 halfVec=normalize(view+sun);
        float sheen=pow(max(0.,dot(halfVec,N)),mix(86.,12.,roughness));
        pixel.rgb+=tint*sheen*shadow*(1.-roughness)*(.062+.09*polish);
        pixel.rgb*=.96+.04*clamp(dot(N,normalize(n)),0.,1.);
      }
      // Preserve direct sunlight and self-lit glass in sheltered recesses.
      float indirect=1.-.82*incidence*shadow;
      if(material!=26. && material!=10.${model?.litWindows ? ' && material!=4.' : ''})
        pixel.rgb*=1.-vec3(.54,.51,.465)*shelter*indirect;
      if(material==11.)pixel.rgb=c*(.64+.28*incidence*shadow+.19*N.y);
      if(material==12.)pixel.rgb=c*(.84+.24*incidence+.23*night)+vec3(.68)*pow(max(0.,dot(normalize(view+sun),N)),44.);
      // Cool grazing moonlight brings out edge wear above the amber lights.
      float rimLight=pow(1.-clamp(dot(N,view),0.,1.),3.);
      float backLight=smoothstep(-.42,.68,dot(N,sun));
      pixel.rgb+=tint*rimLight*backLight*shadow*(.08+.11*(1.-sun.y))*(1.-shelter);
      pixel.rgb+=night*vec3(.18,.29,.49)*rimLight*(.16+.84*backLight)*(.91+.18*grit);
      pixel.rgb+=scattering(view);
      // Roll off high luminance gradually to retain detail in white stone.
      vec3 peak=max(pixel.rgb-.81,0.);
      pixel.rgb+=peak/(1.+peak*4.4)-peak;
    }`,
  )
  gl.linkProgram(pr)
  return { pr, shaders }
}
function finishProgram(gl, build) {
  const { pr, shaders } = build
  if (!shaders.length) return pr
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS))
    throw Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(pr))
  for (const shader of shaders.splice(0)) gl.deleteShader(shader)
  return pr
}
function renderGL(canvas, gl, model, shadow, measure, pr) {
  const { framebuffer, resolution, depthMap } = shadow
  gl.useProgram(pr)
  let letteringTexture
  if (!model) {
    const lettering = document.createElement('canvas')
    drawInscription(lettering)
    gl.activeTexture(gl.TEXTURE0)
    letteringTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, letteringTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lettering)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  const motion = {}
  const vertices = (model?.geometry ?? gazeboGeometry)(false, [], motion)
  measure(model, vertices, motion.offset)
  const occlusion = createOcclusion(gl, vertices, stride, motion.offset, shadow.compact)
  const packed = indexedMesh(vertices, stride, motion.offset)
  const attributes = ['pos', 'normal', 'albedo', 'finish'].map((name) =>
    gl.getAttribLocation(pr, name),
  )
  function createStream(data, usage) {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, usage)
    for (const loc of attributes) gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, vertexBytes, 0)
    gl.vertexAttribPointer(attributes[1], 3, gl.SHORT, true, vertexBytes, 12)
    gl.vertexAttribPointer(attributes[2], 3, gl.UNSIGNED_BYTE, true, vertexBytes, 20)
    gl.vertexAttribPointer(attributes[3], 2, gl.UNSIGNED_BYTE, false, vertexBytes, 18)
    return { vao, buffer }
  }
  const moving = motion.sample ? vertexStream((vertices.length - motion.offset) / stride) : null
  const animated = moving && createStream(moving.bytes.length, gl.DYNAMIC_DRAW)
  const lampCount = (motion.lamps?.length ?? 0) / 3
  const { vao, buffer } = createStream(packed.vertices, gl.STATIC_DRAW)
  const elements = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, packed.indices, gl.STATIC_DRAW)
  const indexType = packed.indices.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT
  const count = packed.indices.length
  const uniforms = new Map()
  function loc(name) {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(pr, name))
    return uniforms.get(name)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.uniform1i(loc('sunlight'), 1)
  gl.uniform1i(loc('density'), 2)
  gl.uniform1i(loc('finishes'), 3)
  gl.uniform1i(loc('environment'), 4)
  gl.uniform1i(loc('structure'), 5)
  gl.uniform1i(loc('blockers'), 6)
  let lastMotion
  const draw = () => gl.drawElements(gl.TRIANGLES, count, indexType, 0)
  function paint(v, l) {
    gl.useProgram(pr)
    gl.uniform1i(loc('loaded'), shadow.materials.update())
    gl.bindVertexArray(vao)
    if (shadow.light !== l || shadow.vao !== vao) {
      gl.uniform1f(loc('shadowSpan'), model?.shadowSpan ?? 9.5)
      gl.uniform1i(loc('lampCount'), lampCount)
      gl.uniform1i(loc('roundBase'), !model || model.roundBase === true)
      gl.uniform4fv(loc('bounds'), occlusion.bounds)
      gl.uniform3fv(loc('base'), occlusion.base)
      if (lampCount) {
        gl.uniform3fv(loc('lamps[0]'), motion.lamps)
      }
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_3D, occlusion.texture)
      gl.activeTexture(gl.TEXTURE6)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.activeTexture(gl.TEXTURE1)
      const sun = unit(l.sun)
      const right = unit(cross([0, 1, 0], sun))
      gl.uniform3fv(loc('sun'), sun)
      gl.uniform3fv(loc('lightRight'), right)
      gl.uniform3fv(loc('lightUp'), cross(sun, right))
      gl.uniform3fv(loc('shade'), l.shade)
      gl.uniform3fv(loc('tint'), l.tint)
      gl.uniform1f(loc('night'), l.night ?? 0)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
      gl.viewport(0, 0, resolution, resolution)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(loc('depthPass'), 1)
      draw()
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, depthMap)
      gl.activeTexture(gl.TEXTURE6)
      gl.bindTexture(gl.TEXTURE_2D, depthMap)
      gl.uniform1i(loc('depthPass'), 0)
      shadow.light = l
      shadow.vao = vao
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform3f(
      loc('air'),
      (v.sunDisk[0] * canvas.width) / canvas.height,
      1 - v.sunDisk[1],
      1 / canvas.height,
    )
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    for (const name of ['eye', 'front', 'right', 'up']) gl.uniform3fv(loc(name), v[name])
    gl.uniform2f(loc('shift'), (2 * v.shift[0]) / v.w, (-2 * v.shift[1]) / v.h)
    gl.uniform3fv(loc('scale'), [(2 * v.f) / v.w, (2 * v.f) / v.h, 1])
    draw()
    if (animated) {
      // Updating the small animation stream never invalidates the building.
      gl.bindVertexArray(animated.vao)
      if (lastMotion?.elapsed !== v.elapsed || lastMotion?.minutes !== v.minutes) {
        const frame = motion.sample(v)
        for (let i = 0; i < frame.length; i += stride) moving.write(frame, i, i / stride, stride)
        gl.bindBuffer(gl.ARRAY_BUFFER, animated.buffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, moving.bytes)
        lastMotion = { elapsed: v.elapsed, minutes: v.minutes }
      }
      gl.drawArrays(gl.TRIANGLES, 0, moving.bytes.length / vertexBytes)
    }
    if (v.eye[1] > occlusion.base[1]) {
      gl.bindVertexArray(vao)
      gl.uniform1i(loc('groundPass'), 1)
      gl.depthMask(false)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.depthMask(true)
      gl.uniform1i(loc('groundPass'), 0)
    }
    if (lampCount && l.night > 0) {
      gl.bindVertexArray(vao)
      gl.uniform1i(loc('glowPass'), 1)
      gl.uniform1f(loc('focalPixels'), (v.f * canvas.height) / v.h)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.depthMask(false)
      gl.drawArrays(gl.POINTS, 0, lampCount)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      gl.uniform1i(loc('glowPass'), 0)
    }
  }
  paint.dispose = () => {
    if (animated) {
      gl.deleteVertexArray(animated.vao)
      gl.deleteBuffer(animated.buffer)
    }
    gl.deleteTexture(occlusion.texture)
    gl.deleteBuffer(elements)
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(buffer)
    if (letteringTexture) gl.deleteTexture(letteringTexture)
  }
  return paint
}
// The Canvas fallback uses reciprocal depth at every pixel. Sorting entire
// faces by their centres made tall walls cover their own windows at an angle.
function softwareRenderer(canvas, measure) {
  const c = canvas.getContext('2d')
  let pixels, depth
  return (model) => {
    const motion = {}
    const mesh = (model?.geometry ?? gazeboGeometry)(true, [], motion)
    measure(model, mesh, motion.offset)
    return (v, light) => {
      if (motion.sample) mesh.set(motion.sample(v), motion.offset)
      const { width, height } = canvas
      if (pixels?.width !== width || pixels.height !== height) {
        pixels = c.createImageData(width, height)
        depth = new Float32Array(width * height)
      }
      const data = pixels.data
      data.fill(0)
      depth.fill(0)
      const sun = unit(light.sun)
      const sx = width / v.w,
        sy = height / v.h
      function vertex(i) {
        const [x, y, z] = v.project([mesh[i], mesh[i + 1], mesh[i + 2]])
        return [x * sx, y * sy, 1 / z]
      }
      for (let i = 0; i < mesh.length; i += 3 * stride) {
        const [x, y, z] = vertex(i),
          [bx, by, bz] = vertex(i + stride),
          [cx, cy, cz] = vertex(i + 2 * stride)
        if (min(z, bz, cz) <= 0 || max(z, bz, cz) > 5) continue
        const x0 = max(0, Math.ceil(min(x, bx, cx) - 0.5)),
          x1 = min(width - 1, Math.floor(max(x, bx, cx) - 0.5))
        const y0 = max(0, Math.ceil(min(y, by, cy) - 0.5)),
          y1 = min(height - 1, Math.floor(max(y, by, cy) - 0.5))
        if (x0 > x1 || y0 > y1) continue
        const det = (bx - x) * (cy - y) - (by - y) * (cx - x)
        if (abs(det) < 1e-7) continue
        const ux = (cy - y) / det,
          uy = (x - cx) / det,
          vx = (y - by) / det,
          vy = (bx - x) / det
        const diffuse =
          0.055 + 0.67 * max(0, sun[0] * mesh[i + 3] + sun[1] * mesh[i + 4] + sun[2] * mesh[i + 5])
        const ambient = 0.91 + 0.14 * mesh[i + 4]
        // Per-face warm light for phones that only have Canvas 2D.
        const material = mesh[i + 10]
        const night = light.night ?? 0
        const glow = material === 26 || (material === 4 && model?.litWindows) ? night : 0
        const lamp = !model ? 0.89 * Math.exp(-Math.abs(mesh[i + 1]) * 0.32) : 0.24
        const channel = (j) => {
          const warm = j === 0 ? 1 : j === 1 ? 0.59 : 0.22
          const lighting = light.shade[j] * ambient + light.tint[j] * diffuse + night * lamp * warm
          return 255 * (mesh[i + 6 + j] * mesh[i + 9] * lighting + glow * warm)
        }
        const r = channel(0),
          g = channel(1),
          b = channel(2)
        for (let row = y0; row <= y1; row++) {
          let u = ux * (x0 + 0.5 - x) + uy * (row + 0.5 - y),
            v = vx * (x0 + 0.5 - x) + vy * (row + 0.5 - y)
          for (let col = x0; col <= x1; col++, u += ux, v += vx) {
            if (u < 0 || v < 0 || u + v > 1) continue
            const d = z + u * (bz - z) + v * (cz - z),
              index = row * width + col
            if (d <= depth[index]) continue
            depth[index] = d
            const offset = index * 4
            data[offset] = r
            data[offset + 1] = g
            data[offset + 2] = b
            data[offset + 3] = 255
          }
        }
      }
      c.putImageData(pixels, 0, 0)
    }
  }
}
function renderer(canvas, onRestore, measure, media, sky) {
  const models = new Map()
  const compact = canvas.clientWidth < 640
  let gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
  let shadow, software, poll
  // All nine city stops share the same shaders and vary only by uniforms.
  const programs = new Map()
  const programKey = (model) => (model?.isCity ? 'city' : model)
  let parallel = gl?.getExtension('KHR_parallel_shader_compile')
  function buildOf(model) {
    const key = programKey(model)
    if (!programs.has(key)) programs.set(key, startProgram(gl, model))
    return programs.get(key)
  }
  // Without the extension the first frame of a scene waits for the driver.
  function built({ pr, shaders }) {
    return (
      !parallel || !shaders.length || gl.getProgramParameter(pr, parallel.COMPLETION_STATUS_KHR)
    )
  }
  function release() {
    for (const paint of models.values()) paint.dispose?.()
    models.clear()
    if (shadow) {
      for (const { pr } of programs.values()) gl.deleteProgram(pr)
      programs.clear()
      gl.deleteFramebuffer(shadow.framebuffer)
      gl.deleteTexture(shadow.depthMap)
      gl.deleteTexture(shadow.density)
      gl.deleteSampler(shadow.raw)
      shadow.materials?.dispose()
      shadow = null
    }
  }
  function lost(event) {
    event.preventDefault()
    models.clear()
    programs.clear()
    shadow?.materials?.dispose()
    shadow = null
  }
  function restored() {
    // Extensions have to be enabled again on a restored context.
    parallel = gl.getExtension('KHR_parallel_shader_compile')
    onRestore()
  }
  function dispose() {
    clearTimeout(poll)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
    release()
  }
  function prepare(model) {
    if (gl) {
      try {
        shadow ??= createShadowMap(gl, compact)
        shadow.materials ??= createMaterials(gl, media, sky, onRestore)
        const build = buildOf(model)
        if (!built(build)) {
          clearTimeout(poll)
          poll = setTimeout(onRestore, 40)
          return null
        }
        return renderGL(canvas, gl, model, shadow, measure, finishProgram(gl, build))
      } catch (error) {
        // A lost context fails every call. The browser will restore it, so this
        // must not be mistaken for a machine without WebGL.
        if (gl.isContextLost()) return null
        console.warn(error)
        // Once a canvas has a GL context it cannot also acquire a 2D one.
        dispose()
        const next = canvas.cloneNode()
        canvas.replaceWith(next)
        canvas = next
        gl = null
      }
    }
    software ??= softwareRenderer(canvas, measure)
    return software(model)
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  return {
    get canvas() {
      return canvas
    },
    // Let the driver build the next scene while the current one is on screen.
    warm(model) {
      if (gl && !gl.isContextLost()) buildOf(model)
    },
    // Returns false while the scene cannot be shown yet.
    draw(view, light, model, compose) {
      if (gl?.isContextLost()) return false
      if (!models.has(model)) {
        // Only Poltava crossfades between scenes. Other towns need one mesh at a time.
        for (const [key, paint] of models) {
          if (!key?.isCity) continue
          paint.dispose?.()
          models.delete(key)
        }
        const paint = prepare(model)
        if (!paint) return false
        models.set(model, paint)
      }
      compose?.(view, model)
      models.get(model)(view, light)
      return true
    },
    dispose,
  }
}

// Use the same crop for the photograph and the projected model throughout the dissolve.
function photoFrame(progress, w, h) {
  const mobile = w / h < 0.94
  const approach = smooth(0.015, 0.31, progress)
  const cover = max(w / 1080, h / (mobile ? 613 : 712))
  const startX = mobile ? w * 0.5 : clamp(w * 0.263, w - 764 * cover, 316 * cover)
  const startY = clamp(h * (mobile ? 0.339 : 0.443), h - 408 * cover, 304 * cover)
  const close = max(cover, min(w * 0.71, h * 0.91) / 214)
  const scale = mix(cover, close, approach)
  const x = mix(startX, min(w * 0.5, 316 * close), approach)
  const y = mix(startY, min(h * 0.5, 304 * close), approach)
  return { scale, x, y }
}

function pose(progress, drag, focus, w, h, reduced) {
  const frame = photoFrame(progress, w, h)
  const orbit = reduced ? Number(progress > 0.35) : smooth(0.35, 0.61, progress)
  const rise = reduced ? 0 : smooth(0.8, 0.994, progress)
  const active = smooth(0.54, 0.64, progress) * (1 - rise)
  const yaw = mix(-0.477, 0.28, orbit) + active * drag.yaw
  const tilt = mix(0.037, 0.225, orbit) + active * drag.tilt
  const distance = 70
  const radius = mix(distance, 23.7, orbit) * mix(1, drag.zoom, active)
  const center = [0, 4.35, 0]
  const target = center.map((v, i) => mix(v, focus.point[i], focus.t))
  const shiftX = (frame.x - w / 2) * (1 - orbit)
  const shiftY = (frame.y - h / 2) * (1 - orbit) - 0.027 * h * orbit * (1 - rise)
  const shift = w > 740 ? [shiftX - 230 * focus.t, shiftY] : [shiftX, shiftY - h * 0.22 * focus.t]
  // Interpolate apparent size to avoid a zoom bump during the dolly.
  const lens = min(h * 0.984, w * 1.24)
  const size = mix((1073 * frame.scale) / distance, lens / 23.7, orbit)
  const focal = mix(size * mix(distance, 21, orbit), lens, focus.t)
  return viewCamera(
    mix(yaw, focus.angle, focus.t),
    mix(mix(tilt, 0.025, focus.t), 1.44, rise),
    mix(mix(radius, 9, focus.t), 42, rise),
    target,
    w,
    h,
    shift,
    focal,
  )
}
function world([lon, lat], z) {
  const scale = 256 * 2 ** z
  return [
    (lon / 360 + 0.5) * scale,
    ((1 - Math.asinh(Math.tan((lat * PI) / 180)) / PI) / 2) * scale,
  ]
}
export {
  viewCamera,
  add,
  mul,
  cross,
  unit,
  dot,
  colonnade,
  inscription,
  drawInscription,
  pose,
  column,
  world,
  sub,
  hypot,
  cos,
  PI,
  clamp,
  mix,
  smooth,
  min,
  max,
  abs,
  lights,
  renderer,
  photoFrame,
  angle,
}
