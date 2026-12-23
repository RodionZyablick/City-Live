// Geometry is static, so both maps stay valid during a camera orbit.
// The second sampler reads distances out of the same depth attachment as the PCF sampler.
export const shadowShader = `
    uniform highp sampler2D blockers;
    uniform highp sampler3D structure;
    uniform sampler2DShadow sunlight;

    float enclosure(vec3 normal) {
      vec3 uv=(p-bounds.xyz)/bounds.w+.5;
      vec3 stepN=normal/float(textureSize(structure,0).x);
      // Sample successively wider cones, just above the receiving plane.
      // Geometry at the surface itself must not be counted as a blocker.
      float nearWall=textureLod(structure,uv+stepN*2.23,1.).r;
      float niche=textureLod(structure,uv+stepN*4.32,2.).r;
      float vault=textureLod(structure,uv+stepN*8.1,3.).r;
      return dot(vec3(.46,.34,.20), smoothstep(vec3(.018,.016,.009),
            vec3(.43,.32,.22),vec3(nearWall,niche,vault)));
    }

    const vec2 disk[8]=vec2[8](
      vec2(.22,.11),vec2(-.35,.32),vec2(-.16,-.51),vec2(.52,-.28),
      vec2(.35,.68),vec2(-.48,-.77),vec2(.88,.21),vec2(-.89,.11)
    );

    float visibility(vec3 normal,float incidence){
      float texel=1./float(textureSize(sunlight,0).x);
      vec3 coord=projectLight(p+normal*(shadowSpan*texel*2.6))*.5+.5;
      if(any(greaterThan(abs(coord-.5),vec3(.5))))return 1.;
      coord.z-=texel*(.61+1.18*(1.-incidence));
      // Estimate the separation between caster and receiver in light space.
      // Contact stays sharp. The penumbra grows across the open plaza.
      float gap=0.;
      float count=0.;
      for(int i=0;i<4;i++) {
        float dz=coord.z-textureLod(blockers,coord.xy+disk[i]*texel*3.4,0.).r;
        gap+=max(0.,dz);
        count+=step(.00001,dz);
      }
      float radius=texel*1.23+min(texel*4.8,.018*gap/max(count,1.));
      float sum=0.;
      for(int i=0;i<8;i++)
        sum+=texture(sunlight,coord+vec3(disk[i]*radius,0.));
      float limit=max(max(abs(coord.x-.5),abs(coord.y-.5)),abs(coord.z-.5));
      return mix(sum*.125,1.,smoothstep(.445,.5,limit));
    }

    // Integrate the illuminated part of the air in front of the surface.
    // A column or arch between the sample and the sun interrupts the shaft.
    vec3 scattering(vec3 view) {
      vec2 delta=gl_FragCoord.xy*air.z-air.xy;
      float r2=dot(delta,delta);
      float dusk=(1.-smoothstep(.39,.78,sun.y))*(1.-night);
      float haze=exp(-6.2*r2)*(.032+.165*dusk+.009*night);
      float glare=exp(-68.*r2)*(.115+.26*dusk);
      float lit=0.;
      if(haze+glare>.003){
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 start=projectLight(p)*.5+.5;
        vec3 stepRay=(projectLight(p+view*min(length(eye-p),bounds.w*.29))*.5+.5-start)/6.;
        for(int i=0;i<6;i++) {
          vec3 samplePoint=start+stepRay*(float(i)+noise);
          lit+=texture(sunlight,samplePoint);
        }
      }
      return tint*(.15+lit*.142)*(glare+haze);
    }

    // A feathered ground plane catches long shadows beyond the pedestal.
    // Write premultiplied alpha because the WebGL canvas sits over the city sky.
    vec4 courtyard() {
      vec2 q=(p.xz-bounds.xz)/base.xz;
      vec2 edge=abs(q);
      float distanceToBase=roundBase?length(q)-1.:
        length(max(edge-1.,0.))+min(max(edge.x,edge.y)-1.,0.);
      float fade=(1.-smoothstep(.04,.90,distanceToBase))*smoothstep(.0,.18,normalize(eye-p).y);
      fade*=1.-smoothstep(.41,.55,gl_FragCoord.y*air.z);
      if(fade<.002)return vec4(0.);
      float contact=1.-smoothstep(-.012,.14,distanceToBase);
      vec2 tile=p.xz/vec2(.87,.56);
      tile.x+=.5*mod(floor(tile.y),2.);
      float weather=texture(density,p*.064).r;
      float stone=texture(density,p*.67).r;
      float edgeFade=1.-smoothstep(.22,.9,max(fwidth(tile.x),fwidth(tile.y)));
      float joint=edgeFade*seam(tile);
      float block=edgeFade*(grain(vec3(floor(tile),.3))-.5);
      float shadow=visibility(vec3(0.,1.,0.),sun.y);
      float finish=.92+.15*weather+.22*(stone-.5)+.10*block-.16*joint;
      vec3 paving=mix(vec3(.36,.385,.42),vec3(.48,.45,.41),weather);
      vec3 lit=shade*.75+tint*(.07+.67*shadow*sun.y);
      float lampsOn=0.;
      if(night>0.){
        for(int i=0;i<lampCount;i++){
          vec2 d=p.xz-lamps[i].xz;
          lampsOn+=max(0.,1.-length(d)*.21);
        }
      }
      lit+=night*vec3(.68,.32,.10)*lampsOn;
      vec3 ground=paving*lit*finish*(1.-contact*.69);
      float opacity=fade*(.66+.30*contact);
      return vec4(ground*opacity,opacity);
    }
`
