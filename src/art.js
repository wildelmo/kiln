// Baked art: models sculpted and textured offline (see art/), loaded here and drawn with a physically based shader.
// Textures per set: _c colour (alpha: where a skin may recolour it), _n normal in the part's own space (alpha: distance to the
// nearest crack), _m occlusion, roughness, metal, heat.
import * as THREE from 'three';
import { KTX2Loader } from '../vendor/jsm/loaders/KTX2Loader.js';
import { U, COMMON } from './shader.js';

const q = new URLSearchParams(location.search);
export const ART = { creatures: ['crab'], on: (document.documentElement.dataset.art === '2' || q.get('art') === '2') && q.get('art') !== '1', dir: 'assets/h/', sets: {}, mesh: {} };

let ktx;
export function initArt(renderer) { ktx = new KTX2Loader().setTranscoderPath(new URL('../vendor/jsm/libs/basis/', import.meta.url).href).detectSupport(renderer); ART.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
export async function loadTex(name, { srgb = false, aniso = ART.aniso } = {}) {
  const t = await ktx.loadAsync(ART.dir + name + '.ktx2'); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
export async function loadSet(name) { const [c, n, m] = await Promise.all([loadTex(name + '_c', { srgb: true }), loadTex(name + '_n'), loadTex(name + '_m')]); return (ART.sets[name] = { c, n, m }); }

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
const POT_VERT = /* glsl */`
  uniform mat4 uShadowM;
  varying vec2 vUv; varying vec3 vW; varying vec3 vS; varying vec4 vI; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2; varying vec3 vG;
  #include <batching_pars_vertex>
  #ifndef USE_BATCHING
  uniform vec4 uTint;
  #endif
  void main(){
    vUv=uv; mat4 m=modelMatrix;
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
  uniform sampler2D uC,uN,uM,uTex; uniform samplerCube uEnv; uniform sampler2DShadow uShadow;
  uniform vec3 uSun,uSunC; uniform float uTime,uEncode,uPulse,uEnvLod,uIrrLod,uSunK;
  varying vec2 vUv; varying vec3 vW; varying vec3 vS; varying vec4 vI; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2; varying vec3 vG;
  ${COMMON} ${LIGHT}
  void main(){
    bool raw = vUv.x>1.5; vec2 uv = raw ? vUv-vec2(2.,0.) : vUv;           // freshly broken faces carry their own normal
    vec4 c4=texture2D(uC,uv), n4=texture2D(uN,uv), m4=texture2D(uM,uv);
    vec3 N = raw ? normalize(vG) : normalize(mat3(vM0,vM1,vM2)*(n4.xyz*2.-1.));
    vec3 alb=c4.rgb; float ao=m4.r, rough=m4.g, metal=m4.b, hot=m4.a, crack=raw?1.:n4.a, skinM=c4.a;
    #ifdef SKINS
      // from vI.w: 1 solid blue glaze (bulletproof), 2 powder red, 3 raw white clay, 4 fired black, 5 quick green, 6 violet
      float sk=floor(vI.w+.5);
      if (sk>.5) { float l=dot(alb,vec3(.3,.5,.2)); vec3 t=alb;
        if (sk<1.5) { t=vec3(.006,.035,.30)*(.55+l); rough=mix(rough,.07,skinM); }
        else if (sk<2.5) t=vec3(.55,.035,.015)*(.4+1.2*l);
        else if (sk<3.5) { t=vec3(.74,.68,.57)*(.6+.6*l); rough=mix(rough,.85,skinM); }
        else if (sk<4.5) t=vec3(.05,.04,.036)*(.5+l);
        else if (sk<5.5) t=vec3(.06,.36,.20)*(.45+1.1*l);
        else t=vec3(.28,.07,.55)*(.45+1.1*l);
        alb=mix(alb,t,skinM); }
    #endif
    vec3 V=normalize(cameraPosition-vW); float nv=clamp(dot(N,V),0.,1.), nl=clamp(dot(N,uSun),0.,1.);
    float sh=1.; vec3 s=vS;
    if (all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998)))) { const float o=.00055;
      sh=(texture(uShadow,vec3(s.xy+vec2(-o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,-o),s.z))+texture(uShadow,vec3(s.xy+vec2(-o,o),s.z))+texture(uShadow,vec3(s.xy+vec2(o,o),s.z)))*.25; }
    vec3 sun=uSunC*uSunK*sh;
    vec3 irr=textureLod(uEnv,N,uIrrLod).rgb;
    vec3 F0=mix(vec3(.04),alb,metal);
    vec3 c=alb*(1.-metal)*(sun*nl+irr*ao);
    c+=F0*sunSpec(N,V,uSun,rough,nl,nv)*nl*sun*.5;                                                  // glaze is a clear coat: keep the glint a touch under the full lobe
    vec3 R=reflect(-V,N); float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);              // occluded hollows do not mirror the sky
    c+=textureLod(uEnv,R,rough*uEnvLod).rgb*envBRDF(F0,rough,nv)*so;

    // ---- fire: the molten core, cracks that open with damage, the blaze before an attack
    float n2=texture2D(uTex,uv*3.1+vec2(uTime*.021,-uTime*.05)).b;
    if (hot>.02) { float k=clamp(hot*(.35+n2*.95),0.,1.); c=mix(c,lava(k),smoothstep(.02,.30,hot)); }
    #ifdef SKINS
      if (sk>.5&&sk<1.5) c+=vec3(.10,.38,1.5)*pow(1.-nv,2.2)*skinM;
      if (sk>1.5&&sk<2.5) { float b=.5+.5*sin(uTime*9.); c+=vec3(1.8,.22,.02)*(pow(1.-nv,2.)*(.5+.8*b))*skinM; }
      if (sk>3.5&&sk<4.5) { float cr=1.-smoothstep(.03,.14,crack); c=mix(c,lava(.52+.42*n2),cr*(.65+.35*n2)); c+=vec3(1.9,.50,.07)*pow(1.-nv,2.4)*skinM; }
    #endif
    float dm=vI.x;
    if (dm>.01) { float cr=1.-smoothstep(.02+.10*dm,.06+.30*dm,crack); c=mix(c,lava(.55+.4*n2),clamp(cr*1.4,0.,1.)); }
    { float wide=1.-smoothstep(.10,.55,crack), rim=pow(1.-nv,1.4), qq=smoothstep(.34,.52,vI.z*(wide+rim*.8)*(.88+.12*uPulse));
      c=mix(c*(1.-.45*vI.z),lava(.56+.30*n2+.10*uPulse),qq); }
    c=mix(c,vec3(5.,3.6,2.2),vI.y*.7);
    if (uEncode>.5) c=toSRGB(tonemap(c)); else c=clamp(c,0.,60.);
    gl_FragColor=vec4(c,1.);
  }`;

export const AU = { uEnvLod: { value: 6.5 }, uIrrLod: { value: 7. }, uSunK: { value: .42 } };
// set: textures from loadSet. skins: creatures that can be glazed, dipped or dusted.
export function potMat(set, { skins = true, extra = {} } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...AU, uC: { value: set.c }, uN: { value: set.n }, uM: { value: set.m }, uTint: { value: new THREE.Vector4() } }, vertexShader: POT_VERT, fragmentShader: POT_FRAG, defines: skins ? { SKINS: 1 } : {}, ...extra });
}

// creatures: geometry per rig part, one texture set and one material per species
export async function loadCreatures(names) {
  const out = {}; await Promise.all(names.map(async (n) => { const [geo, set] = await Promise.all([loadMeshes(n, { plain: true }), loadSet(n)]); out[n] = { geo, mat: potMat(set), swatch: geo._meta.swatch }; })); return out;
}
