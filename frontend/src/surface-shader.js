// Each family has its own pigment numbers. Return the scan layer, the span
// of one repeat in model units and the proportion of the scanned finish.
const recipes = {
  rotunda: `
    if(p.y<-.08 && abs(n.y)>.68)return vec3(6.,3.7,.91);
    return vec3(2.,1.95,p.y<0.?.77:.31);`,
  city: `
    if(material==1.)return vec3(1.,3.8,.57);
    if(material==2.)return vec3(0.,3.65,.97);
    if(material==16.)return vec3(0.,3.3,.95);
    if(material==13.)return vec3(2.,2.6,.32);
    if(material==3.||material==9.)return vec3(4.,3.8,.6);
    if(material==5.||material==15.)return vec3(4.,2.15,.23);
    if(material==8.)return vec3(3.,1.75,.97);
    if(material==7.)return vec3(5.,3.15,.94);
    if(material==14.)return vec3(7.,3.,.86);`,
  estate: `
    if(material==1.)return vec3(2.,1.55,.55);
    if(material==2.||material==3.)return vec3(3.,1.62,.95);
    if(material==5.)return vec3(5.,2.25,.85);
    if(material==6.)return vec3(0.,2.5,.78);
    if(material==7.)return vec3(7.,2.,.95);`,
  monument: `
    if(material==1.)return vec3(2.,2.1,.73);
    if(material==2.)return vec3(0.,2.45,.85);
    if(material==5.)return vec3(4.,2.,.34);
    if(material==6.&&abs(n.y)>.7)return vec3(7.,2.,.82);
    if(material==7.)return vec3(5.,2.7,.9);
    if(material==8.)return vec3(3.,2.2,.95);`,
  bowl: `
    if(material==2.)return vec3(2.,1.6,.46);
    if(material==3.)return vec3(3.,2.7,.84);
    if(material==5.)return vec3(6.,2.95,.91);`,
}

// A shared set of finishes for metalwork, benches, stone, foliage and lanterns.
export const streetSurface = `
  bool leaf=material==23.||material==24.;
  bool metal=material==20.||material==25.;
  if(leaf)surface*=.79+.38*grit+.21*flecks;
  if(material==28.||leaf)incidence=abs(dot(N,sun));
  vec3 localLight=shade*(.93+.19*N.y)+tint*(.068+.85*shadow*incidence);
  if(metal){
    polish=material==25.?.86:.34;
    float gloss=pow(max(0.,dot(N,normalize(view+sun))),36.);
    localLight+=tint*gloss*shadow*polish+.27*pow(1.-abs(dot(N,view)),3.);
  }
  if(night>0.){
    float pool=0.;
    for(int i=0;i<lampCount;i++){
      vec3 d=lamps[i]-p;
      float falloff=max(0.,1.-dot(d,d)/26.);
      pool+=falloff*falloff*(.31+.62*max(dot(N,d),0.));
    }
    localLight+=night*vec3(1.,.576,.26)*(.215+pool);
  }
  pixel=vec4(surface*localLight,1.);
  if(material==26.)pixel.rgb=c*(.83+night*1.33);
`

export function surfaceShader(group = 'rotunda') {
  return `
  uniform highp sampler2DArray finishes;
  uniform sampler2D environment;
  uniform int loaded;
  vec3 recipe(){
    if(material==21.)return vec3(3.,1.95,.81);
    if(material==22.)return vec3(1.,2.1,.6);
    if(material>=20.)return vec3(-1.,1.,0.);
    ${recipes[group]}
    return vec3(-1.,1.,0.);
  }

  // Project from the dominant face in model space. Image rows point down,
  // while the green channel of the OpenGL normal points up.
  vec4 finishAt(vec3 recipeId,inout vec3 N){
    vec3 T=abs(n.z)>=abs(n.x)?vec3(1,0,0):vec3(0,0,1);
    vec3 B=vec3(0,1,0);
    if(abs(n.y)>.68){
      T=vec3(1,0,0);
      B=vec3(0,0,1);
    }
    vec2 uv=vec2(dot(T,p),-dot(B,p))/recipeId.y;
    if(recipeId.x==3. && abs(n.y)<.68){
      uv=vec2(p.y,dot(T,p)*.92)/recipeId.y;
      B=-T;
      T=vec3(0,1,0);
    }
    ${
      group === 'city'
        ? `
    // The brick courses follow the arch and the soffit of the Golden Gate.
    if(material==16.){
      vec2 q=p.xy-vec2(0.,3.14);
      vec2 radial=normalize(q);
      bool front=abs(n.z)>.8;
      T=front?vec3(radial,0.):vec3(0,0,1);
      B=vec3(radial.y,-radial.x,0.);
      uv=vec2(front?length(q):p.z,-1.66*atan(q.x,q.y))/recipeId.y;
    }`
        : ''
    }
    float layer=recipeId.x*2.;
    vec3 paint=texture(finishes,vec3(uv,layer)).rgb;
    vec3 relief=texture(finishes,vec3(uv,layer+1.)).rgb;
    vec2 slope=relief.rg*2.-1.;
    vec3 offset=T*slope.x+B*slope.y;
    float strength=recipeId.z*(recipeId.x==4.?.53:1.35);
    N=normalize(N+(offset-N*dot(offset,N))*strength);
    return vec4(mix(vec3(1.),paint*(255./128.),recipeId.z),relief.b);
  }

  // A softened copy of this city's painted sky, skyline and ground. No GPU
  // readback or extra scene render is needed as the viewer orbits.
  vec3 surroundings(vec3 ray,float roughness){
    vec2 uv=vec2(.5+atan(ray.x,ray.z)/3.14159,.56-.72*ray.y);
    return textureLod(environment,uv,.65+roughness*4.).rgb;
  }
  vec3 windowLight(vec3 V,vec3 N,float ripple){
    vec3 ray=reflect(-V,N);
    // Small differences of tilt in individual panes break up the horizon.
    vec2 pane=vec2(abs(n.x)>.68?p.z:p.x,p.y)/vec2(.42,.68);
    float warp=sin(dot(floor(pane),vec2(37.43,61.9)));
    ray.y+=.14+.035*warp+.024*(ripple-.5);
    vec3 outside=surroundings(ray,.105);
    float grazing=pow(1.-clamp(abs(dot(V,N)),0.,1.),4.);
    return outside*(.47+.38*grazing+.04*warp)+vec3(.008,.024,.034);
  }
`
}
