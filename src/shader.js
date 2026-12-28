// One "glazed ceramic" shader draws nearly everything in KILN: pots, shards, cliffs, guns.
// Surface data lives in vertex attributes, so the whole game needs very few draw calls.
import * as THREE from 'three';

export const SUN = new THREE.Vector3(-0.68, 0.62, 0.24).normalize();

export const U = {
  uTime: { value: 0 },
  uSun: { value: SUN },
  uTex: { value: null },     // R coarse crack distance, G fine craquelure, B noise, A caustic
  uDrip: { value: null },    // 1D glaze drip silhouette
  uPaint: { value: null },   // hand painted cobalt ornament
  uFloorTex: { value: null },
  uEnv: { value: null },
  uShadow: { value: null },
  uShadowM: { value: new THREE.Matrix4() },
  uEncode: { value: 1 },     // 0 while baking the HDR reflection cube
  uPulse: { value: 0 },
  uSunC: { value: new THREE.Color(3.5, 3.05, 2.45) },   // light of the place: sun, light from below, light from above
  uAmbLo: { value: new THREE.Color(.42, .36, .30) },
  uAmbHi: { value: new THREE.Color(.52, .72, 1.08) },
  uFog: { value: new THREE.Vector4(.30, .55, .92, 1) }, // haze colour, strength
  uSeaY: { value: -.55 },                                // where drowned things turn green
  uDusk: { value: 0 },
  uLook: { value: 0 },                                   // 1 = the weathered, filmic look; 0 = the bright original
  uOrg: { value: new THREE.Vector3() },                  // where the world's origin has got to, when the scenery travels past the player (the ride)
};

export const COMMON = /* glsl */`
  uniform float uLook;
  // the grade: less candy, deeper shade, cool shadows under warm light
  vec3 grade(vec3 c){ float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.72); c=mix(c,c*c*(3.-2.*c),.60); c*=mix(vec3(.86,.97,1.10),vec3(1.07,1.0,.90),smoothstep(0.,.6,l)); return c; }
  vec3 tonemap(vec3 x){ x*=mix(0.86,0.80,uLook); x=clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); return mix(x,grade(x),uLook); }
  vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055, step(.0031308,c)); }
  vec3 lava(float t){ // t 0..1
    vec3 c = mix(vec3(.10,.008,.002), vec3(1.5,.13,.008), smoothstep(0.,.45,t));
    c = mix(c, vec3(4.6,1.15,.10), smoothstep(.38,.75,t));
    return mix(c, vec3(8.,4.6,1.5), smoothstep(.75,1.,t));
  }
`;

const VERT = /* glsl */`
  attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
  uniform mat4 uShadowM;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vA; varying vec4 vB; varying vec4 vC;
  varying vec3 vS; varying vec4 vI;
  #include <batching_pars_vertex>
  void main(){
    vUv=uv; vA=aA; vB=aB; vC=aC; vI=vec4(0.);
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    #ifdef USE_BATCHING
      float id = getIndirectIndex(gl_DrawID);
      m = m * getBatchingMatrix(id);
      #ifdef USE_BATCHING_COLOR
        vI = getBatchingColor(id);
      #endif
    #endif
    vec4 w = m * vec4(position,1.);
    vW = w.xyz;
    vN = normalize(mat3(m) * normal);
    vS = (uShadowM * vec4(w.xyz + vN*.03,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  #ifndef DRIPX
  #define DRIPX .5
  #endif
  #ifdef FOGGED
  #define RELIEF .03
  #else
  #define RELIEF .006
  #endif
  uniform float uTime,uEncode,uPulse,uSeaY; uniform vec3 uSun,uSunC,uAmbLo,uAmbHi,uOrg; uniform vec4 uFog; uniform sampler2D uTex,uDrip,uPaint; uniform samplerCube uEnv;
  uniform sampler2DShadow uShadow;
  #ifdef FLOOR
  uniform sampler2D uFloorTex;
  #endif
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vA; varying vec4 vB; varying vec4 vC;
  varying vec3 vS; varying vec4 vI;
  ${COMMON}
  void main(){
    vec4 t = texture2D(uTex, vUv);
    float metal = clamp(vA.w*2.-1.,0.,1.), paint = clamp(1.-vA.w*2.,0.,1.);
    vec3 body = vA.rgb, glz = vB.rgb;
    float ao = vC.w;
    #ifdef POTS
      // SKINS, from vI.w: 1 solid blue glaze (bulletproof), 2 powder red, 3 raw white clay, 4 fired black, 5 quick green
      float sk = floor(vI.w+.5);
      if (sk>.5) {
        float hotp = step(.02,vC.z);
        if (sk<1.5) { body=glz=mix(vec3(.004,.030,.34),body,hotp); }
        else if (sk<2.5) { body=mix(vec3(.62,.035,.015),body,hotp); glz=vec3(.40,.012,.006); }
        else if (sk<3.5) { body=glz=vec3(.80,.74,.63); }
        else if (sk<4.5) { body=vec3(.055,.042,.038); glz=vec3(.030,.018,.016); }
        else if (sk<5.5) { body=mix(vec3(.10,.42,.24),body,hotp*.5); glz=vec3(.01,.22,.12); }
        else { body=mix(vec3(.34,.10,.62),body,hotp*.5); glz=vec3(.15,.02,.38); }
      }
    #endif

    // ---- glaze: a thick coat whose lower edge runs in drips
    float dr = texture2D(uDrip, vec2(vUv.x*DRIPX,.5)).r;
    float g = vC.x + dr + (t.b-.5)*.12;
    float gw = fwidth(g)+.012;
    float glaze = smoothstep(-gw,gw,g);
    float pool = glaze*(1.-smoothstep(0.,.16,g));      // pigment gathers at the lip
    float h = glaze*.55*smoothstep(0.,.10,g);
    float gold = 0.;
    #ifdef FLOOR
      vec4 f = texture2D(uFloorTex, vUv);
      t = texture2D(uTex, vUv*7.);
      glaze = f.r*mix(1., smoothstep(.22,.50,t.b+.18), uLook); pool = 0.; gold = f.g*mix(1.,.7,uLook); body *= mix(.62,1.,f.b); h = (f.a-1.)*.5; ao *= mix(.55,1.,f.a);
    #else
      if (paint>.01){ float p=texture2D(uPaint,vUv).r*step(.5,paint+.01); p*=smoothstep(.30,.42,t.b+.12); glaze=max(glaze,p); }
    #endif

    // ---- surface breakup
    float fine = smoothstep(.0,.045,t.g);
    float grime = smoothstep(.62,.30,t.b);
    float chip = smoothstep(.74,.765,t.b)*(1.-metal)*step(vB.w,.8);
    #ifdef POTS
      if (sk>.5&&sk<1.5) { chip=0.; grime=0.; }
    #endif
    float patchy = 1.;
    #ifdef POTS
      patchy = texture2D(uTex, vUv*.9+.37).b;
    #else
    { // weather: big soft patches of age, soot in the hollows, glaze gone deep and uneven
      vec3 wo = vW-uOrg; vec4 bt = texture2D(uTex, wo.xz*.031+wo.y*.023); float big = bt.b, big2 = bt.g*.5+bt.b*.5;
      body = mix(body, body*vec3(.80,.74,.64)*(.50+.75*big), uLook);
      body = mix(body, body*vec3(.62,.60,.52), uLook*smoothstep(.52,.36,big2));
      glz = mix(glz, (mix(vec3(dot(glz,vec3(.3,.5,.2))),glz,.75)*vec3(.50,.58,.66)+vec3(.0,.004,.014))*(.40+.8*big), uLook);
      float run = (1.-glaze)*smoothstep(-1.4,0.,g)*smoothstep(.35,.7,texture2D(uTex,vec2(vUv.x*2.3,vUv.y*.07)).b);
      body = mix(body, body*vec3(.50,.58,.78), uLook*run*.7);                    // pigment washed down below the glaze line
      grime = mix(grime, min(1.,grime*1.6+.15), uLook); patchy = big;
    }
    #endif
    vec3 col = mix(body*mix(vec3(1.),vec3(.80,.68,.52),grime*.8), glz*(1.-.45*pool)*mix(.75,1.3,t.b), glaze);
    col *= mix(mix(.60,.70,glaze),1.,fine);
    col = mix(col, body*vec3(.80,.62,.46), chip*.8);
    float rough = mix(vB.w, mix(.10,.08+.34*t.b,uLook), glaze);
    #ifdef POTS
      if (sk>.5&&sk<1.5) { rough=.06; chip=0.; } else if (sk>2.5&&sk<3.5) rough=.85;
    #endif
    rough = mix(rough,.75,chip);
    h -= chip*.5;
    #ifndef FLOOR
      h -= (1.-fine)*.06;
    #endif
    h += smoothstep(.7,1.,vB.w)*(t.b*3.+fine*.25);

    // ---- kintsugi
    float seam = 1.-smoothstep(.045,.075,t.r+(1.-vC.y)*.10+(t.b-.5)*.05);
    #ifndef FLOOR
      gold = seam*step(.02,vC.y)*mix(1., smoothstep(.44,.58,patchy), uLook);   // mends come in patches, not as a net
    #endif
    col = mix(col, vec3(1.,.62,.20), gold); metal = mix(metal,1.,gold); rough = mix(rough,.26,gold);
    #ifndef FLOOR
      h += gold*.5;
    #endif

    // ---- relief from the height field
    h *= 1.-.9*metal*(1.-gold);
    vec3 N = normalize(vN);
    vec3 dpx=dFdx(vW), dpy=dFdy(vW);
    float hx=dFdx(h), hy=dFdy(h); { float q=1./(1.+(abs(hx)+abs(hy))*9.); hx*=q; hy*=q; }
    vec3 r1=cross(dpy,N), r2=cross(N,dpx);
    float det=dot(dpx,r1);
    float px=length(dpx)+length(dpy);
    N = normalize(abs(det)*N - sign(det)*(hx*r1+hy*r2)*min(px*.5,RELIEF));

    // ---- light
    vec3 V = normalize(cameraPosition-vW);
    float nl = clamp(dot(N,uSun),0.,1.);
    float sh = 1.;
    #ifdef SHADOWED
      vec3 s=vS; 
      if (all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998)))) {
        const float o=.00055; 
        sh=(texture(uShadow,vec3(s.xy+vec2(-o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(-o,o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,o),s.z)))*.25;
      }
    #endif
    vec3 sunC = uSunC;
    vec3 amb = mix(uAmbLo, uAmbHi, N.y*.5+.5);
    #ifdef WATERBOUNCE
      amb += vec3(.04,.30,.32)*smoothstep(9.,0.,vW.y-uSeaY-.55)*clamp(.6-N.y,0.,1.);
    #endif
    float ao2 = mix(ao, ao*ao, uLook);
    col *= mix(vec3(1.), mix(vec3(.50,.44,.38),vec3(1.),ao), uLook);            // dirt lives where the light does not reach
    vec3 dif = col*(1.-metal)*(sunC*nl*sh*mix(.40,.46,uLook) + amb*ao2*mix(.40,.30,uLook));
    vec3 H = normalize(V+uSun);
    float nh=clamp(dot(N,H),0.,1.), a=rough*rough, a2=a*a+.0008;
    float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
    float nv=clamp(dot(N,V),0.,1.);
    float fr=pow(1.-nv,5.);
    vec3 F0=mix(vec3(.045),col,metal), F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
    vec3 spec = min(D*.25,14.)*F*sunC*nl*sh/(.35+nv*.65);
    vec3 R=reflect(-V,N);
    vec3 env=textureLod(uEnv,R,rough*6.5).rgb;
    env = mix(env, vec3(dot(env,vec3(.3,.5,.2)))*vec3(1.1,1.,.9), metal*.85);
    #ifdef FOGGED
      env *= min(1., 2./max(max(env.r,env.g),max(env.b,.001))); // clip brightness, keep the hue
    #endif
    spec += env*F*mix(1.,ao,.7)*(.55+.45*sh)*mix(1.,.2+.8*sh,uLook)*mix(1.,.8,uLook);
    vec3 c = dif+spec;

    // ---- molten interior
    float hot = vC.z;
    float n2 = texture2D(uTex, vUv*1.7+vec2(uTime*.021,-uTime*.05)).b;
    float cell = texture2D(uTex, vUv*1.3+vec2(-uTime*.012,uTime*.018)).r;
    if (hot>.004){
      float k = clamp(hot*(.20+n2*.98)+smoothstep(.10,.0,cell)*.35*hot*mix(1.,smoothstep(.40,.66,patchy*.5+n2*.5)*1.5,uLook) - (1.-hot)*.25 ,0.,1.);
      c = mix(c, lava(k), smoothstep(.0,.35,hot));
    }
    #ifdef POTS
      if (sk>.5&&sk<1.5) c += vec3(.10,.38,1.5)*pow(1.-nv,2.2);                                  // blue shell: a cold rim you can read at a glance
      if (sk>1.5&&sk<2.5) { float b=.5+.5*sin(uTime*9.); c += vec3(1.8,.22,.02)*(pow(1.-nv,2.)*(.5+.8*b)); }   // powder: a nervous red one
      if (sk>3.5&&sk<4.5) { float cr=1.-smoothstep(.03,.10,t.r); c=mix(c,lava(.52+.42*n2),cr*(.65+.35*n2)); c+=vec3(1.9,.50,.07)*pow(1.-nv,2.4); }  // fired black: lit from inside
      c += gold*vec3(.42,.21,.05)*(1.-step(3.5,sk))*mix(1.,.35,uLook);
      c += uLook*col*(1.-metal)*uAmbHi*pow(1.-nv,2.2)*.55*(.4+.6*ao);                       // sky on the turning edge, so a shape in shade keeps its form // mends keep a little light of their own, so they still read in shade
      // damage opens glowing cracks across the glaze
      float dm=vI.x;
      if (dm>.01){
        float cr = 1.-smoothstep(.012+.05*dm,.03+.10*dm,t.r);
        { float dk=mix(.75,.40,uLook); cr *= smoothstep(.62-dm*dk,.80-dm*dk,texture2D(uTex,vUv*.37+.21).b); }
        c = mix(c, lava(.55+.4*n2), clamp(cr*1.4,0.,1.));
      }
{ // about to attack: the crackle blazes and the silhouette burns, the glaze itself darkens
        float wide=(1.-smoothstep(.10,.30,t.r))*mix(1.,smoothstep(.38,.62,patchy)*1.15,uLook), rim=pow(1.-nv,1.4), q=smoothstep(.34,.52,vI.z*(wide+rim*.8)*(.88+.12*uPulse));
        c = mix(c*(1.-.45*vI.z), lava(.56+.30*n2+.10*uPulse), q);
      }
      c = mix(c, vec3(5.,3.6,2.2), vI.y*.7);
    #endif
    #ifdef FOGGED
      float dist=length(vW-cameraPosition);
      float fg = 1.-exp(-max(dist-30.,0.)*.0026);
      c = mix(c, uFog.rgb, clamp(fg*.55*uFog.a,0.,1.));
      // drowned pottery takes the colour of the water
      float dep = smoothstep(uSeaY,uSeaY-2.45,vW.y);
      if (vW.y<uSeaY){ float ca=texture2D(uTex,(vW.xz-uOrg.xz)*.16+uTime*.012).a; c = mix(c*vec3(.45,.95,.95)+vec3(.05,.35,.33)*ca*(1.-dep), vec3(.012,.27,.33), dep*.88); }
    #endif
    if (uEncode>.5) c = toSRGB(tonemap(c)); else c = clamp(c,0.,60.); // one bad texel would smear through every reflection
    gl_FragColor = vec4(c,1.);
  }`;

export function ceramic(defines = {}, extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines, ...extra });
}

export const depthMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
  #include <batching_pars_vertex>
  void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
      m = m*instanceMatrix;
    #endif
    #ifdef USE_BATCHING
      m = m*getBatchingMatrix(getIndirectIndex(gl_DrawID));
    #endif
    gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }`,
  fragmentShader: `void main(){ gl_FragColor=vec4(1.); }`, side: THREE.DoubleSide,
});

// ---------------------------------------------------------------- sky
const SKY = /* glsl */`
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<7;i++){ s+=a*vn(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s; }
  vec3 skyCol(vec3 d, vec3 sun, float dusk){
    float y=max(d.y,0.);
    vec3 c=mix(vec3(.34,.66,1.05),vec3(.055,.27,.88),pow(smoothstep(0.,.55,y),.62));
    c=mix(c,vec3(.02,.11,.55),smoothstep(.4,1.,y));
    float sd=max(dot(d,sun),0.), az=.5+.5*dot(normalize(d.xz+1e-4),normalize(sun.xz));
    vec3 e=mix(vec3(1.7,.50,.10),vec3(.58,.16,.30),smoothstep(0.,.20,y)); e=mix(mix(vec3(.34,.16,.36),vec3(.16,.11,.36),smoothstep(0.,.2,y)),e,az); e=mix(e,vec3(.025,.035,.20),smoothstep(.10,.55,y));
    c=mix(c, mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62)*vec3(.80,.84,.86)+vec3(.20,.16,.10)*exp(-y*6.), uLook);
    c=mix(c,e,dusk);
    c+=vec3(1.,.82,.55)*(.5*pow(sd,60.)+.10*pow(sd,8.));
    // cumulus: billowed noise on a curved shell, lit by sampling toward the sun
    vec3 p=d/(d.y*.9+.17)*1.05; p.y=.6;
    float base=fbm(p*1.15+vec3(3.,0.,1.));
    float bil=1.-abs(fbm(p*2.6+9.)*2.-1.);
    float den=base*.78+bil*.26;
    float cov=smoothstep(.635,.70,den)*smoothstep(.015,.10,d.y);
    vec3 q=p+vec3(sun.x,0.,sun.z)*.16;
    float den2=fbm(q*1.15+vec3(3.,0.,1.))*.78+(1.-abs(fbm(q*2.6+9.)*2.-1.))*.26;
    float lit=clamp(.62+(den-den2)*4.6,0.,1.);
    vec3 cc=mix(mix(vec3(.60,.72,.92),vec3(.36,.40,.50),uLook),mix(vec3(1.75,1.66,1.52),vec3(1.75,1.42,1.05),uLook),lit);
    cc=mix(cc,mix(vec3(.15,.09,.27),mix(vec3(.55,.22,.36),vec3(2.0,.66,.18),az),lit*mix(1.,.45,smoothstep(.1,.6,d.y))),dusk);
    cc+=vec3(1.,.8,.5)*pow(sd,10.)*.5;
    cov*=1.-.55*smoothstep(.45,.85,d.y); c=mix(c,cc,cov*.96);
    // wisps
    float w=smoothstep(.5,.78,fbm(vec3(p.x*1.1,p.z*4.2,2.)))*smoothstep(.12,.4,d.y)*.35;
    c=mix(c,mix(vec3(1.25,1.3,1.4),vec3(.9,.34,.24),dusk),w*(1.-cov));
    if(d.y<0.) c=mix(mix(vec3(.30,.66,.80),vec3(.9,.42,.30),dusk),mix(vec3(.02,.24,.32),vec3(.03,.10,.22),dusk),smoothstep(0.,-.35,d.y));
    return c;
  }`;
export function skyBakeMat() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSun: U.uSun, uEncode: U.uEncode, uDusk: U.uDusk, uLook: U.uLook },
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: `precision highp float; varying vec3 d; uniform vec3 uSun; uniform float uEncode,uDusk; ${COMMON} ${SKY}
      void main(){ vec3 v=normalize(d); vec3 c=skyCol(v,uSun,uDusk);
        if(uEncode>.5){ c=toSRGB(tonemap(c)); c+=(h31(v*917.)-.5)/255.; }
        gl_FragColor=vec4(c,1.); }`,
  });
}
export function skyMat(tex) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: tex }, uSun: U.uSun },
    vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*400.+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragmentShader: `precision highp float; varying vec3 d; uniform samplerCube uSky; uniform vec3 uSun;
      void main(){ vec3 v=normalize(d); vec3 c=textureCube(uSky,v).rgb; float s=dot(v,uSun);
      c=mix(c,vec3(1.,.985,.93),smoothstep(.9990,.9996,s)); c+=vec3(1.,.9,.7)*.35*pow(max(s,0.),900.); gl_FragColor=vec4(c,1.); }`,
  });
}

// ---------------------------------------------------------------- water
export function waterMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uNorm: { value: null }, uOff: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vW; uniform sampler2D uTex,uNorm; uniform samplerCube uEnv; uniform vec3 uSun; uniform vec4 uFog; uniform float uTime,uEncode,uDusk; uniform vec2 uOff;
      ${COMMON}
      void main(){
        vec2 p=vW.xz-uOff; vec3 E=cameraPosition-vW; float dist=length(E); vec3 V=E/dist;
        vec2 a=texture2D(uNorm,p*.085+uTime*vec2(.013,.009)).xy*2.-1.;
        vec2 b=texture2D(uNorm,p*.23+uTime*vec2(-.021,.016)).xy*2.-1.;
        vec2 n2=(a*.7+b*.55)*mix(.55,.20,smoothstep(10.,140.,dist));
        vec3 N=normalize(vec3(n2.x,1.,n2.y));
        float nv=max(dot(N,V),.02);
        float fr=.03+.97*pow(1.-nv,5.);
        float patchy=texture2D(uTex,p*.011).b;
        float shal=clamp(1.15-dist/85.+(patchy-.5)*1.3,0.,1.);
        vec3 deep=vec3(.004,.115,.27), mid=vec3(.0,.34,.44), sh=vec3(.03,.62,.60);
        vec3 c=mix(deep,mid,smoothstep(0.,.5,shal)); c=mix(c,sh,smoothstep(.55,1.,shal));
        c=mix(c,c*vec3(.9,.42,.62)+vec3(.03,.0,.03),uDusk); c+=vec3(.0,.10,.09)*(a.x+b.y);
        float ca=texture2D(uTex,p*.13+n2*.10+uTime*vec2(.010,.006)).a*texture2D(uTex,p*.17-n2*.1-uTime*vec2(.008,.011)).a;
        c+=vec3(.55,1.1,.95)*ca*mix(1.5,.6,uLook)*smoothstep(38.,3.,dist);
        vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 env=textureLod(uEnv,R,1.2).rgb;
        c=mix(c, c*vec3(.50,.62,.66), uLook); c=mix(c,env,fr*mix(.85,1.,uLook));
        vec3 H=normalize(V+uSun); float s=pow(max(dot(N,H),0.),420.);
        c+=vec3(1.,.9,.7)*min(s*9.,7.);
        float fg=1.-exp(-max(dist-30.,0.)*.0042); c=mix(c,uFog.rgb*vec3(.73,.91,.87),clamp(fg*.6*uFog.a,0.,1.));
        float al=mix(.52,1.,smoothstep(4.,30.,dist)); al=max(al,fr);
        if(uEncode>.5) c=toSRGB(tonemap(c));
        gl_FragColor=vec4(c,al);
      }`,
  });
}
