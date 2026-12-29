// Baked art: models sculpted and textured offline (see art/), loaded here and drawn with a physically based shader.
// Textures per set: _c colour (alpha: where a skin may recolour it), _n normal in the part's own space (alpha: distance to the
// nearest crack), _m occlusion, roughness, metal, heat.
import * as THREE from 'three';
import { KTX2Loader } from '../vendor/jsm/loaders/KTX2Loader.js';
import { U, COMMON } from './shader.js';

const q = new URLSearchParams(location.search);
export const ART = { creatures: ['crab', 'hound', 'cup', 'plate', 'doll', 'lob', 'heron', 'bull', 'giant', 'colossus'], on: (document.documentElement.dataset.art === '2' || q.get('art') === '2') && q.get('art') !== '1', dir: 'assets/h/', sets: {}, mesh: {} };

let ktx;
export function initArt(renderer) { ktx = new KTX2Loader().setTranscoderPath(new URL('../vendor/jsm/libs/basis/', import.meta.url).href).detectSupport(renderer); ART.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
export async function loadTex(name, { srgb = false, aniso = ART.aniso } = {}) {
  const t = await ktx.loadAsync(ART.dir + name + '.ktx2'); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
export async function loadSet(name) { const [c, n, m] = await Promise.all([loadTex(name + '_c', { srgb: true }), loadTex(name + '_n'), loadTex(name + '_m')]); return (ART.sets[name] = { c, n, m }); }

export async function loadCube(name) { const t = await ktx.loadAsync(ART.dir + name + '.ktx2'); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
// light probe written by art/envmap.py: a cube of half floats whose mip levels are blurred for rising roughness, the last two holding diffuse light
export async function loadEnv(name) {
  const buf = await (await fetch(ART.dir + name + '.kenv')).arrayBuffer(), dv = new DataView(buf), hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))); let off = 8 + hl; const lv = [];
  for (let l = 0; l < head.levels; l++) { const n = head.size >> l, faces = []; for (let f = 0; f < 6; f++) { const d = new THREE.DataTexture(new Uint16Array(buf, off, n * n * 4), n, n, THREE.RGBAFormat, THREE.HalfFloatType); off += n * n * 8; faces.push(d); } lv.push(faces); }
  const t = new THREE.CubeTexture(lv[0]); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.mipmaps = lv.slice(1).map((f) => ({ image: f })); t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; t.userData = head; return t;
}

// ---- compact meshes written by art/kit.py
export async function loadMeshes(name, { plain = false } = {}) {
  const buf = await (await fetch(ART.dir + name + '.kmesh')).arrayBuffer(), dv = new DataView(buf), hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), base = 8 + hl, out = {};
  for (const m of head.meshes) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(buf, base + m.pos, m.v * 3), nrm = new Int8Array(buf, base + m.nrm, m.v * 3), uv = new Uint16Array(buf, base + m.uv, m.v * 2), idx = m.i32 ? new Uint32Array(buf, base + m.idx, m.i) : new Uint16Array(buf, base + m.idx, m.i);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (plain) { // floats throughout, so the fracture code and the batched mesh can treat every part alike
      g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nrm, (x) => x / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv, (x) => x / 65535), 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
    } else { g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.min), new THREE.Vector3(...m.max)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); out[m.name] = g;
  }
  out._meta = head.meta; return (ART.mesh[name] = out);
}

// ---------------------------------------------------------------- shaders
const LIGHT = /* glsl */`
  vec3 envBRDF(vec3 F0, float rough, float nv){ const vec4 c0=vec4(-1.,-.0275,-.572,.022), c1=vec4(1.,.0425,1.04,-.04); vec4 r=rough*c0+c1; float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y; vec2 ab=vec2(-1.04,1.04)*a+r.zw; return F0*ab.x+ab.y; }
  // sun highlight: GGX with a height-correlated visibility term, widened where the normal changes faster than a pixel
  float sunSpec(vec3 N, vec3 V, vec3 L, float rough, float nl, float nv){ vec3 H=normalize(V+L); float nh=clamp(dot(N,H),0.,1.);
    float a=rough*rough; vec3 dx=dFdx(N), dy=dFdy(N); a=clamp(a+min(2.*(dot(dx,dx)+dot(dy,dy)),.2),.004,1.); float a2=a*a;
    float d=nh*nh*(a2-1.)+1.; float D=a2/(d*d); float vis=.5/(nl*(nv*(1.-a)+a)+nv*(nl*(1.-a)+a)+1e-4); return min(D*vis,40.); }
`;
const SHADOW = /* glsl */`
  float shadowAt(vec3 s){ if (all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998)))) { const float o=.00055;
    return (texture(uShadow,vec3(s.xy+vec2(-o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(-o,o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,o),s.z)))*.25; } return 1.; }
`;
// what the sea does to anything seen through it: a net of caustic light on the way down, colour lost on the way back up to the eye
const SEA = /* glsl */`
  uniform float uSea; uniform sampler2D uWat;
  float caustic(vec3 w){ float d=uSea-w.y; vec2 p=w.xz+d*uSun.xz/uSun.y*.75;
    float a=texture2D(uWat,p*.10+uTime*vec2(.011,.006)).b, b=texture2D(uWat,p*.137-uTime*vec2(.008,.012)).b;
    return mix(1.,.55+min(a,b)*6.5,smoothstep(.0,.5,d)*exp(-d*.10)); }
  vec3 undersea(vec3 c, vec3 w, vec3 V){ float d=uSea-w.y; if (d<=0.) return c;
    float path=d/max(V.y,.07)+d*1.3; vec3 T=exp(-vec3(.42,.070,.060)*path); return c*T+vec3(.004,.050,.080)*(1.-T.g); }
`;
const SET_VERT = /* glsl */`
  uniform mat4 uShadowM; varying vec2 vUv; varying vec3 vW; varying vec3 vS;
  void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=(uShadowM*vec4(w.xyz+normal*.03,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// static scenery: baked colour, world-space normal and masks, plus a lightmap (rgb: sky and bounce light, a: how much sun gets through)
const SET_FRAG = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  uniform sampler2D uC,uN,uM,uL,uTex,uDet; uniform samplerCube uEnv; uniform sampler2DShadow uShadow;
  uniform vec3 uSun,uSunC; uniform float uTime,uEncode,uEnvLod,uSunK;
  varying vec2 vUv; varying vec3 vW; varying vec3 vS;
  ${COMMON} ${LIGHT} ${SHADOW} ${SEA}
  void main(){
    vec4 l4=texture2D(uL,vUv); vec3 irr=l4.rgb*l4.rgb*2.; float vis=min(l4.a,shadowAt(vS));
    vec3 V=normalize(cameraPosition-vW);
    #ifdef BED
      vec2 g=(texture2D(uWat,vW.xz*.21).rg-.5)*1.2+(texture2D(uWat,vW.xz*.023).rg-.5)*.8; vec3 N=normalize(vec3(-g.x,1.,-g.y));
      float sp=texture2D(uTex,vW.xz*.05).b; vec3 alb=mix(vec3(.50,.45,.36),vec3(.72,.67,.55),sp); float nl=clamp(dot(N,uSun),0.,1.);
      vec3 c=alb*(uSunC*uSunK*vis*nl*caustic(vW)+irr);
    #else
      vec4 c4=texture2D(uC,vUv), n4=texture2D(uN,vUv), m4=texture2D(uM,vUv);
      vec3 N=normalize(n4.xyz*2.-1.), alb=c4.rgb; float ao=m4.r, rough=m4.g, metal=m4.b, hot=m4.a;
      #ifdef DETAIL
        // closer than the baked maps can show: crazing, scuffs and the orange peel of the glaze, laid on in world space and faded out by distance
        { vec3 E=cameraPosition-vW; float k=clamp(1.5-dot(E,E)*.016,0.,1.), gz=(1.-smoothstep(.30,.62,rough))*(1.-metal);
          if (k>0.) { vec4 d=texture2D(uDet,vW.xz*1.3); alb=mix(alb,alb*vec3(.46,.38,.30),d.r*gz*k*.75); rough=clamp(rough+((d.g-.5)*.22+d.r*.25)*k,.02,1.);
            N=normalize(N-vec3(d.b-.5,0.,d.a-.5)*(.9*gz*k)); } }
      #endif
      float nv=clamp(dot(N,V),0.,1.), nl=clamp(dot(N,uSun),0.,1.);
      vec3 sun=uSunC*uSunK*vis; if (vW.y<uSea) sun*=caustic(vW);
      vec3 F0=mix(vec3(.04),alb,metal);
      vec3 c=alb*(1.-metal)*(sun*nl+irr*mix(1.,ao,.5));
      c+=F0*sunSpec(N,V,uSun,rough,nl,nv)*nl*sun*1.5;
      vec3 R=reflect(-V,N); float open=clamp(dot(irr,vec3(1.6)),0.,1.), so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);   // little sky light, little sky to mirror
      c+=textureLod(uEnv,R,rough*uEnvLod).rgb*envBRDF(F0,rough,nv)*so*open;
      if (hot>.02) { float n2=texture2D(uTex,vUv*9.+vec2(uTime*.021,-uTime*.05)).b; c=mix(c,lava(clamp(hot*(.35+n2*.95),0.,1.)),smoothstep(.02,.30,hot)); }
    #endif
    #ifndef BED
      { float lap=.035*sin(uTime*1.1+vW.x*.9+vW.z*.7)+.02*sin(uTime*1.7-vW.x*1.7+vW.z*2.3), h=vW.y-uSea-lap;
        c*=mix(1.,.62,smoothstep(.22,.0,h)*step(0.,h)); float fn=texture2D(uWat,vW.xz*.9+vW.y*.7+uTime*.03).a;
        c=mix(c,vec3(.80,.86,.86)*(uSunC*uSunK*.5*vis+irr),smoothstep(.055,.0,abs(h-.01))*smoothstep(.25,.6,fn)*.85); }
    #endif
    c=undersea(c,vW,V);
    if (uEncode>.5) c=toSRGB(tonemap(c)); else c=clamp(c,0.,60.);
    gl_FragColor=vec4(c,1.);
  }`;
// the sea's surface: mirror of the sky by Fresnel, the sun's glitter, clear enough to see the bottom near the plate
const SEA_VERT = /* glsl */`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SEA_FRAG = /* glsl */`
  precision highp float;
  uniform samplerCube uEnv; uniform sampler2D uWat,uFoam; uniform vec3 uSun,uSunC; uniform float uTime,uSunK,uEncode;
  varying vec3 vW;
  ${COMMON} ${LIGHT}
  void main(){
    vec3 E=cameraPosition-vW; float dist=length(E); vec3 V=E/dist; vec2 p=vW.xz;
    vec2 a=texture2D(uWat,p*.10+uTime*vec2(.011,.006)).rg-.5, b=texture2D(uWat,p*.31+uTime*vec2(-.019,.015)).rg-.5, c0=texture2D(uWat,p*.021+uTime*vec2(.004,-.003)).rg-.5;
    float near=1./(1.+dist*.03); vec2 g=a*mix(.40,1.1,near)+b*.8*near*near+c0*1.1; vec3 N=normalize(vec3(-g.x,1.,-g.y));
    // a ruffled sea never mirrors the horizon whole: the facets that face you are steeper than the plane, and what they show is higher in the sky
    float nv=max(dot(N,V),.001), nf=max(nv,.17+.11*(1.-near)), F=.02+.98*pow(1.-nf,5.);
    vec3 R=reflect(-V,N); R.y=abs(R.y)+.12+.26*(1.-near); R=normalize(R);
    vec3 c=textureLod(uEnv,R,2.2+2.6*(1.-near)).rgb*F;
    float rough=.035+.085*(1.-near), nl=max(dot(N,uSun),0.); c+=uSunC*uSunK*min(sunSpec(N,V,uSun,rough,nl,nv),40.)*nl*F;
    float deep=smoothstep(22.,55.,length(p)), face=clamp(dot(g,V.xz)*2.+.5,0.,1.);                       // past the shelf the bottom is out of sight
    c+=mix(vec3(.004,.040,.090),vec3(.006,.075,.115),face)*(1.-F)*deep;                                  // light comes back through the faces of waves turned toward you
    float edge=1.-smoothstep(300.,440.,dist), al=mix(F,1.,deep)*edge;
    // where the sea meets a wall it laps and leaves foam: a bright line that breathes with the swell, and lace drifting off it (art/harbour/foam.py: 80 m square about x 0, z -20)
    float fd=texture2D(uFoam,(p-vec2(0.,-20.))*.0125+.5).r;
    if (fd<.99) { float fn=texture2D(uWat,p*.23+uTime*vec2(.013,-.009)).a, net=texture2D(uWat,p*.47+uTime*vec2(.010,.006)).b, swell=.5+.5*sin(uTime*.8+dot(p,vec2(.9,.6)));   // the caustic net doubles as foam lace
      float w=.06+.07*swell, line=1.-smoothstep(w*.4,w,fd+(fn-.5)*.07), reach=1.-smoothstep(.04,.26+.22*swell,fd+(fn-.5)*.22), f=clamp(line+reach*smoothstep(.20,.42,net)*.85,0.,1.)*near;
      c=mix(c,vec3(.90,.95,.97)*(uSunC*uSunK*.34+.26),f); al+=(1.-al)*f*.94; }
    gl_FragColor=vec4(toSRGB(tonemap(c))*edge,al);
  }`;
const SKY_VERT = /* glsl */`varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }`;
const SKY_FRAG = /* glsl */`precision highp float; uniform samplerCube uSky; varying vec3 vD; void main(){ gl_FragColor=vec4(textureCube(uSky,vD).rgb,1.); }`;

const POT_VERT = /* glsl */`
  uniform mat4 uShadowM;
  varying vec2 vUv; varying vec3 vW; varying vec3 vS; varying vec4 vI; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2; varying vec3 vG;
  #include <batching_pars_vertex>
  #ifndef USE_BATCHING
  uniform vec4 uTint;
  #endif
  #ifdef GIANT
  varying vec3 vP;
  #endif
  void main(){
    vUv=uv; mat4 m=modelMatrix;
    #ifdef GIANT
      vP=position;
    #endif
    #ifdef USE_BATCHING
      float id=getIndirectIndex(gl_DrawID); m=m*getBatchingMatrix(id); vI=vec4(0.);
      #ifdef USE_BATCHING_COLOR
        vI=getBatchingColor(id);
      #endif
    #else
      vI=uTint;
    #endif
    vec4 w=m*vec4(position,1.); vW=w.xyz; mat3 nm=mat3(m); vM0=nm[0]; vM1=nm[1]; vM2=nm[2]; vG=nm*normal;
    vS=(uShadowM*vec4(w.xyz+normalize(vG)*.03,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const POT_FRAG = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  uniform sampler2D uC,uN,uM,uTex,uFloorL; uniform samplerCube uEnv; uniform sampler2DShadow uShadow;
  uniform vec3 uSun,uSunC; uniform float uTime,uEncode,uPulse,uEnvLod,uIrrLod,uSunK,uFloorK;
  varying vec2 vUv; varying vec3 vW; varying vec3 vS; varying vec4 vI; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2; varying vec3 vG;
  #ifdef GIANT
  uniform sampler2D uDet; varying vec3 vP;
  #endif
  ${COMMON} ${LIGHT}
  void main(){
    bool raw = vUv.x>1.5; vec2 uv = raw ? vUv-vec2(2.,0.) : vUv;           // freshly broken faces carry their own normal
    vec4 c4=texture2D(uC,uv), n4=texture2D(uN,uv), m4=texture2D(uM,uv);
    vec3 N = raw ? normalize(vG) : normalize(mat3(vM0,vM1,vM2)*(n4.xyz*2.-1.));
    vec3 alb=c4.rgb; float ao=m4.r, rough=m4.g, metal=m4.b, hot=m4.a, crack=raw?1.:n4.a, skinM=c4.a;
    #ifdef GIANT
      // the Maker is 170 m tall and the player stands under his hand: no baked map can hold the crazing of his glaze at both distances. It is laid
      // on here from the tiling detail map, through each part's own axes so it stays put as he moves: wide cells always, fine ones up close
      if (!raw && skinM>.5) { vec3 on=abs(n4.xyz*2.-1.); vec2 q = (on.x>on.y&&on.x>on.z) ? vP.zy : (on.y>on.z ? vP.xz : vP.xy);
        vec3 E=cameraPosition-vW; float near=clamp(1.4-dot(E,E)*.0012,0.,1.), gz=(1.-smoothstep(.30,.62,rough))*(1.-metal);
        vec4 d=texture2D(uDet,q*.19); float line=d.r;
        if (near>0.) { vec4 f=texture2D(uDet,q*1.07+.37); line=max(line,f.r*near*.8); rough=clamp(rough+(f.g-.5)*.22*near,.02,1.); }
        alb=mix(alb,alb*vec3(.50,.42,.34),line*gz*.8); rough=clamp(rough+line*.22,.02,1.); }
    #endif
    #ifdef SKINS
      // from vI.w: 1 solid blue glaze (bulletproof), 2 powder red, 3 raw white clay, 4 fired black, 5 quick green, 6 violet, 7 any colour, 8 the Maker asleep
      float sk=floor(vI.w+.5);
      if (sk>.5) { float l=dot(alb,vec3(.3,.5,.2)); vec3 t=alb;
        if (sk<1.5) { t=vec3(.007,.020,.15)*(.25+1.5*l); rough=mix(rough,.05,skinM); }             // dipped whole in cobalt: deep, wet, mirrors the sky; the ware under it still shows as light and dark
        else if (sk<2.5) { float d=clamp(.62+.45*N.y+(1.-ao)*.7,0.,1.); t=mix(alb,vec3(.46,.040,.014)*(.5+.8*l),d); rough=mix(rough,.85,skinM*d); }   // dusted with red lead: thick where dust settles, thin on the flanks
        else if (sk<3.5) { t=vec3(.74,.68,.57)*(.6+.6*l); rough=mix(rough,.85,skinM); }
        else if (sk<4.5) t=vec3(.05,.04,.036)*(.5+l);
        else if (sk<5.5) t=vec3(.06,.36,.20)*(.45+1.1*l);
        else if (sk<6.5) { t=vec3(.15,.035,.30)*(.3+1.3*l); rough=mix(rough,.08,skinM); }             // aubergine glaze
        else if (sk<7.5) t=vI.rgb*(.45+1.1*l);     // 7: any colour, for prize jars
        else t=alb;                                // 8: the Maker asleep, in his own glaze with his fires out (8 to 8.4: kindling)
        alb=mix(alb,t,skinM); }
    #endif
    vec3 V=normalize(cameraPosition-vW); float nv=clamp(dot(N,V),0.,1.), nl=clamp(dot(N,uSun),0.,1.);
    float sh=1.; vec3 s=vS;
    #ifndef GIANT
    // (the Maker takes no shade from the sun's shadow map: his arm crosses its 26 m box at 22 m/s, and when the map is refreshed only every other frame
    // (L.skip in look.js) a limb moving away from the sun shaded itself on each stale frame: the whole forearm flashed dark 36 times a second. He still casts)
    if (all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998)))) { const float o=.00055;
      sh=(texture(uShadow,vec3(s.xy+vec2(-o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(-o,o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,o),s.z)))*.25; }
    #endif
    if (uFloorK>0.) { vec3 q=vW-uSun*(vW.y/uSun.y); if (dot(q.xz,q.xz)<61.) sh=min(sh,texture2D(uFloorL,q.xz*uFloorK+.5).a); }   // shade thrown by the scenery: read where this point's shadow would land on the floor
    vec3 sun=uSunC*uSunK*sh;
    vec3 irr=textureLod(uEnv,N,uIrrLod).rgb;
    vec3 F0=mix(vec3(.04),alb,metal);
    vec3 c=alb*(1.-metal)*(sun*nl+irr*ao);
    c+=F0*sunSpec(N,V,uSun,rough,nl,nv)*nl*sun*.5;                                                  // glaze is a clear coat: keep the glint a touch under the full lobe
    vec3 R=reflect(-V,N); float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);              // occluded hollows do not mirror the sky
    c+=textureLod(uEnv,R,rough*uEnvLod).rgb*envBRDF(F0,rough,nv)*so;

    // ---- fire: the molten core, cracks that open with damage, the blaze before an attack
    float n2=texture2D(uTex,uv*3.1+vec2(uTime*.021,-uTime*.05)).b;
    #if defined(GIANT) && defined(SKINS)
      // his fires can be out: while he sleeps (skin 8, kindling as it climbs to 8.4) and once he has set (skin 3). What was melt is clinker then
      float lit = sk>7.5 ? clamp((vI.w-8.)*2.5,0.,1.) : (sk>2.5&&sk<3.5 ? 0. : 1.);
      if (hot>.02&&lit<1.) c=mix(c,vec3(.050,.040,.036)*(.35+1.3*texture2D(uTex,uv*3.1).b)*(sun*nl+irr*ao),smoothstep(.02,.30,hot)*(1.-lit));
      hot*=lit;
    #endif
    if (hot>.02) { float k=clamp(hot*(.72+n2*.42),0.,1.); c=mix(c,lava(k),smoothstep(.02,.30,hot)); }      // the bake draws the fire; the noise only makes it breathe
    #ifdef SKINS
      if (sk>.5&&sk<1.5) c+=vec3(.05,.20,.85)*pow(1.-nv,3.)*skinM*.6;
      if (sk>1.5&&sk<2.5) { float b=.5+.5*sin(uTime*9.); c+=vec3(1.5,.20,.02)*(pow(1.-nv,2.6)*(.25+.55*b))*skinM; }
      if (sk>3.5&&sk<4.5) { float cr=1.-smoothstep(.03,.14,crack); c=mix(c,lava(.52+.42*n2),cr*(.65+.35*n2)); c+=vec3(1.9,.50,.07)*pow(1.-nv,2.4)*skinM; }
    #endif
    float dm=vI.x;
    if (dm>.01) { float n3=texture2D(uTex,uv*.83+.37).r, open=smoothstep(.80-dm*1.15,1.-dm*1.15,n3*.7+n2*.3);                       // hurt: its cracks open patch by patch and show the fire inside
      float core=(1.-smoothstep(0.,.010+.034*dm,crack))*open, halo=(1.-smoothstep(0.,.04+.13*dm,crack))*open;
      c=mix(c,lava(.50+.45*n2),clamp(core*1.5,0.,1.))+vec3(1.4,.22,.02)*halo*halo*.35*dm; }
    if (vI.z>.01) { float h=vI.z, wd=.28+1.3*smoothstep(.30,.70,texture2D(uTex,uv*.71+.19).r*.7+n2*.3), core=1.-smoothstep(0.,(.022+.035*h)*wd,crack), halo=1.-smoothstep(0.,(.09+.20*h)*wd,crack), rim=pow(1.-nv,2.4);   // about to strike: fissures open white-hot, wide in some patches and hairline in others (an even net of them looked printed on), and the ware round them glows; it stays ware
      vec3 fire=mix(vec3(1.5,.20,.015),vec3(4.2,2.3,.75),core)*(.82+.18*uPulse)*(.7+.6*n2);
      c=c*(1.-.40*h*halo)+fire*(core+halo*halo*.40)*smoothstep(0.,.5,h); c+=vec3(1.7,.42,.06)*rim*h*(.5+.5*uPulse)*.7; }
    c=mix(c,vec3(5.,3.6,2.2),vI.y*.7);
    if (uEncode>.5) c=toSRGB(tonemap(c)); else c=clamp(c,0.,60.);
    gl_FragColor=vec4(c,1.);
  }`;

export const AU = { uEnvLod: { value: 6.5 }, uIrrLod: { value: 7. }, uSunK: { value: .42 }, uSea: { value: -999 }, uWat: { value: null }, uFoam: { value: null }, uDet: { value: null }, uFloorL: { value: null }, uFloorK: { value: 0 } };
// level i lights its creatures from a baked probe (art places) or from the cube the old renderer photographs
export function probe(o) { const baked = !!o.env; AU.uEnvLod.value = baked ? 5 : 6.5; AU.uIrrLod.value = baked ? 6 : 7; AU.uFloorL.value = o.floorL || null; AU.uFloorK.value = o.floorK || 0; }
export function setMat(set, light, defines = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU, uC: { value: set?.c }, uN: { value: set?.n }, uM: { value: set?.m }, uL: { value: light } }, vertexShader: SET_VERT, fragmentShader: SET_FRAG, defines });
}
// the sea of the last level, seen from a tower: no bottom to show, a long swell, the low sun's road of glitter, surf round the two things that stand in it
const SEA5_FRAG = /* glsl */`
  precision highp float;
  uniform samplerCube uEnv; uniform sampler2D uWat; uniform vec3 uSun,uSunC; uniform float uTime,uSunK; uniform vec3 uFoot;
  varying vec3 vW;
  ${COMMON} ${LIGHT}
  void main(){
    vec3 E=cameraPosition-vW; float dist=length(E); vec3 V=E/dist; vec2 p=vW.xz;
    vec2 a=texture2D(uWat,p*.013+uTime*vec2(.004,.002)).rg-.5, b=texture2D(uWat,p*.047+uTime*vec2(-.007,.005)).rg-.5, c0=texture2D(uWat,p*.0031+uTime*vec2(.0012,-.001)).rg-.5;
    float near=1./(1.+dist*.004); vec2 g=a*.9+b*.7*near+c0; vec3 N=normalize(vec3(-g.x,1.,-g.y));
    float nv=max(dot(N,V),.001), F=.02+.98*pow(1.-max(nv,.12),5.);
    vec3 R=reflect(-V,N); R.y=abs(R.y)+.06; R=normalize(R);
    vec3 c=textureLod(uEnv,R,2.5).rgb*F+vec3(.010,.014,.040)*(1.-F);
    float nl=max(dot(N,uSun),0.); c+=uSunC*uSunK*min(sunSpec(N,V,uSun,.11,nl,nv),40.)*nl*F;
    // surf: round the tower's foot (under the plate) and round the hem of the giant's skirt
    float fn=texture2D(uWat,p*.05+uTime*vec2(.006,-.004)).a, sw=.5+.5*sin(uTime*.6+dot(p,vec2(.09,.06)));
    float d0=length(p)-21., d1=length((p-uFoot.xz)*vec2(1.,1.45))-17.5, d=min(d0,d1)+(fn-.5)*5.;
    float f=(1.-smoothstep(1.+2.*sw,5.+4.*sw,d))*step(-3.,d)*smoothstep(.25,.6,fn+.25*(1.-smoothstep(0.,3.,d)));
    c=mix(c,vec3(.80,.84,.90)*(uSunC*uSunK*.10+vec3(.10,.08,.16)),f);
    float edge=1.-smoothstep(520.,740.,dist);
    gl_FragColor=vec4(toSRGB(tonemap(c))*edge,edge);
  }`;
export function sea5Mat(foot = [0, 0, 0]) { return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU, uFoot: { value: new THREE.Vector3(...foot) } }, vertexShader: SEA_VERT, fragmentShader: SEA5_FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true }); }
export function seaMat() { return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU }, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true }); }
// the far shore: a photograph of the modelled island (art/harbour/band.py), premultiplied, hung on a wall that follows the shoreline
// The picture is still, but its fire is not: inside the window the bake names (fire = u0,u1,v0,v1), where a texel is fire-coloured,
// grain from the water tile runs down through it as cooling rafts and hot surges, so the fall pours. Outside it nothing is sampled.
export function bandMat(tex, fire) { return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU, uMap: { value: tex }, uFire: { value: new THREE.Vector4(...(fire || [0, 0, 0, 0])) } }, defines: fire ? { FIRE: 1 } : {},
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `precision highp float; uniform sampler2D uMap,uWat; uniform float uTime; uniform vec4 uFire; varying vec2 vUv;
    void main(){ vec4 c=texture2D(uMap,vUv);
      #ifdef FIRE
      if (vUv.x>uFire.x&&vUv.x<uFire.y&&vUv.y>uFire.z&&vUv.y<uFire.w) { float fire=smoothstep(.45,.75,c.r-c.b)*smoothstep(.10,.35,c.r-c.g)*c.a;
        if (fire>.01) { float n=texture2D(uWat,vec2(vUv.x*90.,vUv.y*14.-uTime*.33)).a, m=texture2D(uWat,vec2(vUv.x*37.+.3,vUv.y*6.-uTime*.19)).a, k=n+m-1.;
          c.rgb=mix(c.rgb,c.rgb*vec3(.62,.34,.30),fire*smoothstep(.04,.42,-k)); c.rgb+=fire*vec3(.04,.24,.07)*smoothstep(.10,.50,k); } }
      #endif
      gl_FragColor=c; }`, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false }); }
export function skyCubeMat(tex) { return new THREE.ShaderMaterial({ uniforms: { uSky: { value: tex } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }); }
// set: textures from loadSet. skins: creatures that can be glazed, dipped or dusted.
export function potMat(set, { skins = true, giant = false, extra = {} } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU, uC: { value: set.c }, uN: { value: set.n }, uM: { value: set.m }, uTint: { value: new THREE.Vector4() } }, vertexShader: POT_VERT, fragmentShader: POT_FRAG, defines: { ...(skins ? { SKINS: 1 } : {}), ...(giant ? { GIANT: 1 } : {}) }, ...extra });
}

// creatures: geometry per rig part, one texture set and one material per species
export async function loadCreatures(names) {
  const out = {}; await Promise.all(names.map(async (n) => { try { const [geo, set] = await Promise.all([loadMeshes(n, { plain: true }), loadSet(n)]); out[n] = { geo, mat: potMat(set, { giant: n === 'colossus' }), swatch: geo._meta.swatch }; } catch (e) { console.warn('no baked art for', n, '- using the old model'); } })); return out;
}

// what the player holds: guns, boomerang and prize jar in one set, the three hand poses in another
export async function loadGear() {
  let g, h, gs, hs;
  try { [g, h, gs, hs] = await Promise.all([loadMeshes('gear'), loadMeshes('hand'), loadSet('gear'), loadSet('hand')]); } catch (e) { console.warn('gear art missing, using the old models', e); return (ART.gear = null); }
  const jar = (col) => { const m = potMat(gs); m.uniforms.uTint = { value: new THREE.Vector4(col.r, col.g, col.b, 7) }; return m; };
  return (ART.gear = { g, h, gm: potMat(gs, { skins: false }), hm: potMat(hs, { skins: false }), jar });
}
