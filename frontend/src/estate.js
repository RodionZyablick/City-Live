import { furnish } from './surroundings.js'
import { bicycle } from './collectibles.js'
import { meshBuilder, pigment, seeded, stride } from './mesh.js'
import { clamp, mix, smooth, viewCamera } from './engine.js'

// Roughly 18.7 by 9.8 m from OSM way 101576227. The roof, doors, shutters and
// supports are interpreted from the yard, end-wall and aerial photographs.
const X = 9.35, Z = 4.9
// Clip the sight line against the walls and the four pitched faces of the roof.
export function behindHouse(eye, target) {
  let near = 0,
    far = 1
  const planes = [
    [1, 0, 0, X],
    [-1, 0, 0, X],
    [0, 0, 1, Z],
    [0, 0, -1, Z],
    [0, 1, 1, 8.7],
    [0, 1, -1, 8.7],
    [1, 1, 0, 13.2],
    [-1, 1, 0, 13.2],
  ]
  for (const [x, y, z, limit] of planes) {
    const side = ([a, b, c]) => a * x + b * y + c * z - limit
    const start = side(eye),
      end = side(target)
    if (start >= 0 && end >= 0) return false
    if (start > 0) near = Math.max(near, start / (start - end))
    if (end > 0) far = Math.min(far, start / (start - end))
    if (near >= far) return false
  }
  return true
}
const lime = pigment(0xfff8df,1)
const plinth = pigment(0xd6ae7a,1)
const timber = pigment(0x673d25,2)
const oak = pigment(0x875837,2)
const dark = pigment(0x38251d,2)
const roof = pigment(0x978376,3)
const glass = pigment(0x385762,4)
const paving = pigment(0xcabda3,5)
const brick = pigment(0xf7e8cb,6)
const grass = pigment(0x677634,7)
const leaf = [0x39563a,0x72843c,0x508049,0x85914b,0x466837].map((c)=>pigment(c,8))
const bloom = [0xc94652,0xf4bb4e,0xffe6ac,0xbd4176,0xe67d39,0xac89d3].map((c)=>pigment(c,9))
const brass = pigment(0xc18733,10)

export function estateGeometry(lite = false, parts = [], motion = {}) {
  const m = meshBuilder(parts)
  const { part, quad, triangle, box, beam, wall, bud } = m
  const random = seeded(1969)
  part('Cobblestone terrace')
  // A bevelled edge keeps the plinth legible when the scene is viewed from above.
  const outline = [[-10,8],[9.9,8],[12,5.9],[12,-5.7],[10,-7.7],[-10,-7.7],[-12,-5.7],[-12,6]]
  for (let i=0;i<outline.length;i++) {
    const [x,z]=outline[i], [u,v]=outline[(i+1)%outline.length]
    const a=[x,0,z], b=[u,0,v]
    triangle(a,b,[0,0,0],paving)
    quad([x,-.32,z],[u,-.32,v],b,a,plinth,.72)
    quad([.99*x,-.47,.99*z],[.99*u,-.47,.99*v],[u,-.32,v],[x,-.32,z],dark)
    triangle([.99*u,-.47,.99*v],[.99*x,-.47,.99*z],[0,-.47,0],dark)
  }
  part('Limewash and clay base')
  box(0,.22,0,2*X+.54,.44,2*Z+.58,plinth)
  box(0,.435,0,2*X+.61,.072,2*Z+.66,plinth)
  box(0,1.9,0,2*X,2.9,2*Z,lime)
  box(0,3.34,0,2*X+.27,.16,2*Z+.24,timber)

  const walls = [
    wall([0,0,Z],0),
    wall([-X,0,0],-Math.PI/2),
    wall([0,0,-Z],Math.PI),
    wall([X,0,0],Math.PI/2),
  ]
  function windowFrame({board,point},x,shutterSide=1,open=false) {
    // A slightly inset sash and a separate exterior shutter cast their own shadows.
    board(x,1.72,.047,1.22,1.39,.13,dark)
    board(x,1.72,.12,.99,1.17,.06,glass)
    board(x,1.7,.162,.055,1.16,.07,lime,.84)
    board(x,1.72,.164,1.03,.072,.065,oak)
    for(const side of [-1,1]) {
      board(x+side*.566,1.706,.145,.118,1.48,.10,timber)
      board(x,1.72+side*.625,.156,1.14,.093,.097,timber)
    }
    board(x,1.02,.17,1.34,.082,.31,oak)
    const archSteps = lite ? 4 : 10
    for(let i=0;i<archSteps;i++) {
      const u = (i/archSteps-.5)*1.23
      const v = ((i+1)/archSteps-.5)*1.23
      const curve = (s)=>2.63-.43*s*s
      quad(point(x+u,2.36,.185),point(x+v,2.36,.185),point(x+v,curve(v),.185),point(x+u,curve(u),.185),timber)
      quad(point(x+u,curve(u),.185),point(x+v,curve(v),.185),point(x+v,curve(v),0),point(x+u,curve(u),0),oak)
    }
    const sx=x+1.16*shutterSide
    board(sx,1.705,.086,1,1.21,.098,timber)
    if(!lite) {
      board(sx,1.705,.14,.84,1.055,.034,oak,.83)
      for(const side of [-1,1]) {
        board(sx,1.705+side*.535,.174,1.02,.079,.048,oak)
        board(sx+side*.45,1.705,.174,.086,1.11,.047,oak)
        const hinge=x+.691*shutterSide
        board(hinge,1.705+side*.374,.198,.265,.069,.063,dark)
        board(hinge-.088*shutterSide,1.705+side*.374,.231,.049,.133,.053,dark)
        for(const dx of [-.035,.084])board(hinge+dx*shutterSide,1.705+side*.374,.235,.023,.023,.017,brass)
        board(sx+side*.137,1.705,.157,.012,.985,.014,dark)
      }
    }
    if(open) {
      for(const side of [-1,1])
        beam(point(x+side*.49,1.77,.195),point(x+side*.49,2.01,.725),.06,.058,oak)
      beam(point(x-.52,2.01,.725),point(x+.52,2.01,.725),.065,.057,oak)
      quad(point(x-.47,2.01,.71),point(x+.47,2.01,.71),point(x+.47,1.77,.205),point(x-.47,1.77,.205),glass)
    }
  }
  part('Shutters and arched casings')
  const windows = [
    [-8.25,-5.74,.9,6.24],
    [-3.05,-.52,2.22],
    [-7.47,-4.38,-1.36,3.06,6.68],
    [-2.21,.92,3.15],
  ]
  walls.forEach((side,i)=>{
    windows[i].forEach((x,j) => windowFrame(side,x,i===2 && j>1 ? -1 : 1,i===3 && j===0))
  })

  part('Entry and steps')
  const door = -2.52
  box(door,1.53,Z+.045,1.78,2.44,.13,dark)
  box(door,1.55,Z+.132,1.49,2.23,.08,oak)
  for(const side of [-1,1]) {
    box(door+side*.824,1.55,Z+.18,.12,2.4,.159,timber)
    for (const y of [1.09,2.08]) {
      box(door+side*.365,y,Z+.19,.59,.79,.05,timber)
      box(door+side*.365,y,Z+.226,.46,.648,.038,oak)
    }
  }
  box(door,1.52,Z+.191,.052,2.27,.084,dark)
  box(door,2.78,Z+.124,1.91,.174,.30,timber)
  box(door+.157,1.48,Z+.275,.17,.066,.084,brass)
  for(let i=0;i<3;i++) box(door,.074+i*.145,Z+.59-.16*i,2.42-i*.18,.148,1.23-.32*i,plinth)

  part('Carved eave supports')
  walls.forEach(({board,point},i)=>{
    const length=i%2===0 ? X:Z
    const n = i%2===0 ? 8:4
    const depth = i%2 === 0 ? 1 : .72
    board(0,3.192,.64*depth,2*length+1.405,.19,.20,timber)
    board(0,3.286,.64*depth,2*length+1.405,.045,.23,oak)
    for(let j=0;j<=n;j++) {
      const x = (j/n-.5)*(2*length-.19)
      board(x,3.12,.50*depth,.155,.208,1.047*depth,oak)
      board(x,2.88,.075,.18,.43,.165,timber)
      if(lite) {
        beam(point(x,2.77,.08),point(x,3.066,.655*depth),.15,.145,timber)
      } else {
        const arc = [[.08,2.708],[.193,2.72],[.238,2.816],[.32,2.89],[.449,2.944],[.59,2.979],[.811,2.972],[.836,3.06]]
        for(let k=1;k<arc.length;k++) {
          const [z0,y0]=arc[k-1], [z1,y1]=arc[k]
          beam(point(x,y0,z0*depth),point(x,y1,z1*depth),.134,.125,timber)
        }
      }
    }
  })

  part('Three courses of roof boards')
  const ridge = 5.08, end = 10.12
  const eave = 5.93, base = 3.4, slope=.943
  box(0,3.373,0,2*end,.138,2*eave,dark)
  function ring(radius,y){
    const x = mix(ridge,end,radius/eave)
    return [
      [-x,y,radius],[x,y,radius],
      [x,y,-radius],[-x,y,-radius],
    ]
  }
  for(let layer=0;layer<3;layer++){
    const bottom = eave*(1-layer/3) + (layer ? .095 : 0)
    const top = eave*(1-(layer+1)/3)
    const y = base + slope*(eave-bottom) + layer*.055
    const high = base + slope*(eave-top) + layer*.055
    const a=ring(bottom,y), b=ring(top,high), rim=ring(bottom,y-.094)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(rim[i],rim[j],a[j],a[i],dark)
      if(layer===2 && i%2===1) triangle(a[i],a[j],b[j],roof)
      else quad(a[i],a[j],b[j],b[i],roof)
      beam(a[i],b[i],.176,.144,timber)
    }
  }
  const ridgeY=base+eave*slope+.11
  box(0,ridgeY,.004,2*ridge+.32,.172,.26,timber)
  // Two triangular dormer vents on the face above the front door.
  part('Roof vents')
  for(const x of [-5.26,1.59]){
    const lo = 5.04
    const left=[x-.705,lo,4.16], right=[x+.705,lo,4.16]
    const tip=[x,lo+1.22,4.16], end=[x,lo+1.42,2.61]
    triangle(left,right,tip,dark)
    triangle(tip,right,end,roof)
    triangle(left,tip,end,roof)
    beam(left,tip,.111,.123,oak)
    beam(right,tip,.111,.123,oak)
    beam(tip,end,.112,.103,oak)
    beam(left,right,.122,.119,timber)
    for(let j=0;j<5;j++)box(x,lo+.125+j*.19,4.19,1.087-j*.208,.046,.044,oak)
  }
  part('White brick chimneys')
  for(const x of [-3.04,2.76]){
    box(x,8.54,-1.02,.68,2.67,.67,brick)
    box(x,9.60,-1.02,.744,.14,.74,brick)
    box(x,9.85,-1.02,.815,.168,.81,lime)
    box(x,9.934,-1.02,.458,.022,.433,dark)
  }

  part('Flower beds')
  // Break the edging at the front steps. The paths remain free on all sides.
  const gardens=[
    [wall([(door-1.28-X)/2,0,5.991],0),X+door-1.28],
    [wall([(door+1.28+X)/2,0,5.991],0),X-door-1.28],
    [wall([-10.28,0,0],-Math.PI/2),10.54],
    [wall([10.28,0,0],Math.PI/2),10.54],
    [wall([0,0,-5.91],Math.PI),17.87],
  ]
  gardens.forEach(([{board},length])=>{
    board(0,.065,0,length,.145,1.09,grass)
    board(0,.178,.58,length+.066,.145,.073,timber)
    if (!lite) {
      const count=Math.floor(length/.194)
      for(let j=0;j<count;j++){
        const x=((j+.5)/count-.5)*length
        board(x,.174,.629,.115,.345,.039,oak,.7+random()*.3)
      }
    }
  })
  part('Garden foliage')
  const scatter = seeded(7703)
  for (const [{point},length] of gardens){
    const stems = Math.floor(length * (lite ? 1.06 : 3.6))
    for(let j=0;j<stems;j++){
      const x=((j+.25+random()*.45)/stems-.5)*length
      const z=(random()-.5)*.72
      const height = .32+random()*.37
      const width = lite?.62:.38
      if (lite) bud(point(x, height * 0.6, z), [width, height * 0.61, width * 0.9], leaf[j % leaf.length])
      else {
        // Arching blades around the stem, with the upper side facing the sky.
        for (let i = 0; i < 15; i++) {
          const a = i * 2.4 + scatter() * 0.8
          const reach = 0.15 + scatter() * 0.24,
            rise = height * (0.62 + scatter() * 0.62)
          const u = Math.sin(a),
            v = Math.cos(a)
          const half = 0.034 + scatter() * 0.034
          const at = (r, side, h) => point(x + u * r + v * side, h, z + v * r - u * side)
          quad(
            at(0.02, 0, 0.13),
            at(reach * 0.55, half, 0.13 + rise * 0.72),
            at(reach, 0, 0.13 + rise * (0.7 + scatter() * 0.3)),
            at(reach * 0.55, -half, 0.13 + rise * 0.72),
            leaf[(i + j) % leaf.length],
            0.82 + scatter() * 0.24,
          )
        }
      }
      if(random()>.38) {
        const color=bloom[Math.floor(random()*bloom.length)]
        const tip=height+.18+random()*.46
        if(!lite)beam(point(x,height*.71,z),point(x+.046,tip,z),.026,.024,leaf[1])
        if (lite) bud(point(x + 0.044, tip, z), [0.114, 0.112, 0.112], color)
        else {
          // Seven cupped petals face out from the wall, with a raised pollen centre.
          const centre = point(x + 0.044, tip, z)
          for (let i = 0; i < 7; i++) {
            const a = (i * 2 * Math.PI) / 7 + height * 6
            const petal = (r, angle, d) => {
              const v = Math.sin(angle) * r
              return point(
                x + 0.044 + r * Math.cos(angle),
                tip + v * 0.82 + d * 0.57,
                z - v * 0.57 + d * 0.82,
              )
            }
            const left = petal(0.091, a - 0.43, 0.024),
              right = petal(0.091, a + 0.43, 0.024)
            const high = petal(0.137, a, 0.055)
            triangle(centre, left, high, color, 0.93)
            triangle(centre, high, right, color)
          }
          bud(point(x + 0.044, tip + 0.018, z + 0.028), [0.049, 0.052, 0.045], bloom[1])
          bud(point(x + 0.115, tip - 0.134, z + 0.038), [0.077, 0.078, 0.078], color)
          bud(point(x - 0.045, tip - 0.212, z - 0.052), [0.083, 0.076, 0.085], color)
        }
      }
    }
  }
  bicycle(m,lite)
  motion.lamps = new Float32Array(furnish(m, 'estate', lite))
  return m.finish()
}

// Use model coordinates for the fibres and joins. Camera motion must never
// slide the grain across the roof. fwidth fades subpixel details in wide shots.
const surface = `
  float woodNoise = 0.;
  float reflected = 0.;
  if(material==1.) {
    float age = grain(floor(p*3.85))-.5;
    surface *= 1.+.043*flecks+.022*mottle+.009*age;
    occlusion *= 1.-.25*smoothstep(2.51,3.32,p.y);
    occlusion *= .78+.22*smoothstep(.42,.94,p.y);
    occlusion *= 1.-.25*(1.-smoothstep(.03,.47,p.y));
    if(p.y<.47) surface *= 1.+.04*mottle;
  } else if(material==2.) {
    float u = abs(N.x)>.6 ? p.z : p.x;
    float v = p.y;
    vec2 plank = vec2(u+sin(v*4.)*.005+sin(v*13.)*.0015,v);
    float knot=sin(plank.x*82.+sin(v*1.63))*.5;
    woodNoise = grain(vec3(floor(plank*vec2(98.,2.6)),1.))-.5;
    if(!scanned)surface *= 1.+.09*knot+.14*woodNoise+.084*flecks;
    if(p.y>1.1 && p.y<2.29 && abs(N.y)<.2) surface*=1.-.19*seam(plank*vec2(6.,.3));
    polish=.085;
  } else if(material==3.) {
    float run = abs(N.x)>abs(N.z) ? p.z : p.x;
    float row = floor((p.y-3.32)/1.91);
    float across = run*4.84+row*.305;
    float wobble = .029*sin(across*4.+p.y*3.)+.011*sin(p.y*11.);
    float id=floor(across+wobble);
    float patina=grain(vec3(id,row,8.))-.5;
    vec2 localWood=vec2((across+wobble)*18.,p.y*2.);
    float thin=grain(vec3(floor(localWood),row))-.5;
    float width=clamp(fwidth(across),.005,.51);
    float split=abs(fract(across+.5+wobble)-.5);
    float gap=1.-smoothstep(.004,width*.83+.031,split);
    float grainMask=1.-smoothstep(.08,.28,width);
    float cut = 1.-smoothstep(.012,.13,mod(p.y-3.305,1.91));
    surface *= 1.+patina*.245+grainMask*(thin*.158+flecks*.049)-.40*gap-.135*cut;
    surface=mix(surface,surface.bgr,.075+.08*patina);
    occlusion*=1.-.31*(1.-smoothstep(.0,.22,abs(mod(p.y-3.28,1.91))));
    polish=.083;
  } else if(material==4.) {
    vec3 mirror=reflect(-view,N);
    reflected=pow(1.-max(0.,dot(view,N)),3.);
    surface=mix(vec3(.105,.172,.167),vec3(.69,.79,.82),smoothstep(-.18,.71,mirror.y));
    surface+=reflected*.17;
    polish=.64;
  } else if(material==5.) {
    vec2 tile = p.xz/vec2(.43,.29);
    tile.x+=.5*mod(floor(tile.y),2.);
    if(!scanned)surface*=1.-.19*seam(tile)+.13*(grain(vec3(floor(tile),11.))-.5)+.06*flecks;
    vec2 d=max(abs(p.xz)-vec2(10.43,6.25),0.);
    occlusion*=.64+.36*smoothstep(.0,1.16,length(d));
  } else if(material==6.) {
    vec2 brick=vec2(abs(N.x)>.5 ? p.z : p.x,p.y)/vec2(.29,.126);
    brick.x += .5*mod(floor(brick.y),2.);
    if(!scanned)surface*=1.-.15*seam(brick)+.035*flecks;
  } else if(material==7. || material==8.) {
    surface*=1.+.12*flecks+.09*mottle;
    occlusion*=.47+.53*smoothstep(.02,.5,p.y);
    incidence=.17+.83*incidence;
  } else if(material==9.) {
    incidence=.44+.56*incidence;
  } else if(material==10.) polish=.39;
  vec3 ambient=shade*(.91+.17*N.y)+vec3(.092,.070,.031)*max(0.,-N.y);
  vec3 illumination=ambient*occlusion+tint*(.048+.71*incidence*shadow);
  float gloss=pow(max(0.,dot(normalize(view+sun),N)),32.)*polish;
  vec3 emissive=vec3(0.);
  float pane=abs(N.x)>.65?p.z:p.x;
  float warmth=.89+.11*cos(2.12*pane);
  if(material==4.)emissive=windowLight(view,N,plaster)*.65+night*vec3(1.18,.68,.24)*warmth*(.75+.16*step(1.72,p.y)+.15*grit);
  if(material==1.||material==2.||material==5.){
    float scatter=exp(-pow(abs(p.y-1.62)*1.12,2.))*(.64+.36*cos(1.75*pane));
    emissive+=night*vec3(.29,.138,.041)*scatter;
  }
  if(material==3.)illumination+=night*vec3(.08,.133,.22)*max(0.,N.y);
  pixel=vec4(surface*illumination+gloss*tint*shadow+emissive,1.);
`

export const estateModel = {
  litWindows: true,
  geometry: estateGeometry,
  stride,
  mineral: 'float(material==1.||material==5.||material==6.)',
  scanGroup:'estate',
  shadowSpan: 16.5,
  surface,
}

// Match the 1440 × 926 facade shot at its centre crop before pulling back.
const photoEye = [14.602, 1.498, 8.865]
const startYaw = 0.84576
const startTilt = 0.04635
const startDistance = 16
const direction = viewCamera(startYaw, startTilt, 0, photoEye, 1440, 926).front
const startTarget = photoEye.map((x, i) => x - startDistance * direction[i])
export const estateYaw = 0.57

export function estatePose(t, drag, focus, w, h, reduced) {
  const orbit = reduced ? 1 : smooth(0.47, 0.84, t)
  const active = reduced ? 1 : smooth(0.7, 0.84, t)
  const yaw = mix(startYaw, estateYaw, orbit) + drag.yaw * active
  const tilt = mix(startTilt, 0.266, orbit) + drag.tilt * active
  const center = [0, 3.95, 0]
  const point = center.map((x, i) => mix(mix(startTarget[i], x, orbit), focus.point[i], focus.t))
  const radius = mix(startDistance, 37.6, orbit) * mix(1, drag.zoom, active)
  const cover = Math.max(w / 1440, h / 926)
  const offset = [
    80.424 * cover * (1 - orbit) - (w > 740 ? 230 * focus.t : 0),
    159.644 * cover * (1 - orbit) - h * (w > 740 ? 0 : 0.24) * focus.t,
  ]
  const lens = mix(816.658 * cover, Math.min(w * 1.235, h * 1.35), orbit)
  return viewCamera(
    mix(yaw, focus.angle, focus.t),
    mix(clamp(tilt, 0.04, 1.43), focus.tilt ?? 0.14, focus.t),
    mix(radius, focus.radius ?? 9, focus.t),
    point, w, h, offset, lens,
  )
}
