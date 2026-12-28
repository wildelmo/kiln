// Molten droplets, glows, smoke, floor splats, bolts, popups and panels.
import * as THREE from 'three';
import { U } from './shader.js';
import { STAGE } from './stage.js';
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), UPZ = new THREE.Vector3(0, 0, 1);
const rnd = (a, b) => a + Math.random() * (b - a);

class Sprites { // camera-facing quads; kind 0 glow, 1 smoke, 2 ring, 3 spark star
  constructor(scene, n, add) {
    this.n = n; this.list = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0; this.g = g;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: U,
      vertexShader: `attribute vec4 iA,iB; varying vec2 u; varying vec4 c; varying float k; void main(){ u=position.xy; k=floor(iB.w); c=vec4(iB.rgb,fract(iB.w)*1.02); vec4 p=viewMatrix*vec4(iA.xyz,1.); float a=iA.x*7.+iA.y; mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a)); p.xy+=(k==1.?r*position.xy:position.xy)*iA.w; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `precision highp float; varying vec2 u; varying vec4 c; varying float k; uniform sampler2D uTex; void main(){ float d=length(u),a;
        if(k<.5) a=pow(max(1.-d,0.),2.2); else if(k<1.5){ float n=texture2D(uTex,u*.23+c.a*.1).b; a=smoothstep(1.,.15,d+(n-.5)*1.3);} else if(k<2.5) a=smoothstep(.16,0.,abs(d-.82)); else a=pow(max(0.,1.-min(abs(u.x),abs(u.y))*9.),2.)*max(0.,1.-d)+pow(max(1.-d*2.2,0.),2.);
        gl_FragColor=vec4(c.rgb,a*c.a); }`,
    })); this.m.frustumCulled = false; this.m.renderOrder = add ? 21 : 20; scene.add(this.m);
  }
  add(o) { if (this.list.length >= this.n) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: .4, s0: .1, s1: .3, r: 1, gr: .5, b: .1, a: 1, k: 0, drag: 0, ...o }); }
  update(dt) {
    let j = 0; const A = this.a.array, B = this.b.array; this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) { const f = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const i = j++ * 4; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = p.s0 + (p.s1 - p.s0) * Math.sqrt(f); B[i] = p.r; B[i + 1] = p.gr; B[i + 2] = p.b; B[i + 3] = p.k + Math.min(.97, p.a * (1 - f) * .97); }
    this.g.instanceCount = j; this.m.visible = j > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}

export function lavaBallMat() {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 n; varying vec3 w; void main(){ mat4 m=modelMatrix; 
    #ifdef USE_INSTANCING
      m=m*instanceMatrix;
    #endif
    vec4 p=m*vec4(position,1.); w=p.xyz; n=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec3 n; varying vec3 w; void main(){ float f=clamp(dot(normalize(n),normalize(cameraPosition-w)),0.,1.); vec3 c=mix(vec3(.93,.16,.02),vec3(1.,.72,.18),smoothstep(.25,.95,f)); c=mix(c,vec3(1.,.95,.7),smoothstep(.86,1.,f)*.8); gl_FragColor=vec4(c,1.); }` });
}

export class FX {
  constructor(scene, audio) {
    this.scene = scene; this.audio = audio; this.glow = new Sprites(scene, 240, true); this.smoke = new Sprites(scene, 90, false);
    const mat = lavaBallMat(); this.drops = []; this.dm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, 260); this.dm.frustumCulled = false; this.dm.count = 0; scene.add(this.dm);
    // cooling splats
    const N = this.sn = 70, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.sa = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.sb = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(-99), 1); g.setAttribute('iA', this.sa); g.setAttribute('iT', this.sb); g.instanceCount = N; this.si = 0;
    this.splat = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `attribute vec4 iA; attribute float iT; uniform float uTime; varying vec2 u; varying float a; varying float s; void main(){ u=position.xz; s=iA.w; a=uTime-iT; vec3 p=vec3(iA.x,iA.y,iA.z)+position*iA.w*min(1.,.4+a*5.); if(a>4.5)p=vec3(0.,-50.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying vec2 u; varying float a; varying float s; uniform sampler2D uTex; void main(){ float n=texture2D(uTex,u*.21+s*13.).b; float d=length(u)+(n-.5)*1.25; float m=smoothstep(.72,.66,d); float h=clamp(1.15-a*.55+(.5-d)*.5,0.,1.); vec3 c=mix(vec3(.20,.06,.03),vec3(.95,.20,.02),smoothstep(.0,.5,h)); c=mix(c,vec3(1.,.75,.25),smoothstep(.5,1.,h)); gl_FragColor=vec4(c,m*smoothstep(4.5,3.,a)); }` }));
    this.splat.frustumCulled = false; this.splat.renderOrder = 3; scene.add(this.splat);
  }
  addSplat(x, z, s, y = .012) { const i = this.si++ % this.sn; this.sa.setXYZW(i, x, y + (i % 9) * .0007, z, s); this.sb.setX(i, U.uTime.value); this.sa.needsUpdate = this.sb.needsUpdate = true; }
  drip(p, v, r) { if (this.drops.length > 255) this.drops.shift(); this.drops.push({ p: p.clone(), v: v.clone(), r, t: 0 }); }
  burst(p, n, sp, r = .035, up = 2) { for (let i = 0; i < n; i++) { V.set(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * rnd(.3, 1)); V.y += up * Math.random(); this.drip(p, V, r * rnd(.4, 1.3)); } }
  flash(p, s, r = 1, gr = .55, b = .15, life = .16, a = .9) { this.glow.add({ x: p.x, y: p.y, z: p.z, s0: s * .7, s1: s, life, r, gr, b, a }); }
  ring(p, s, life = .3) { this.glow.add({ x: p.x, y: p.y, z: p.z, s0: s * .15, s1: s, life, k: 2, r: 1, gr: .75, b: .4, a: .8 }); }
  star(p, s, life = .1) { this.glow.add({ x: p.x, y: p.y, z: p.z, s0: s, s1: s * .5, life, k: 3, r: 1, gr: .85, b: .55, a: 1 }); }
  puff(p, n, s, dark = 0, sp = .8) { for (let i = 0; i < n; i++) { const c = dark ? rnd(.12, .22) : rnd(.86, .98); this.smoke.add({ x: p.x + rnd(-1, 1) * s * .3, y: p.y + rnd(-1, 1) * s * .3, z: p.z + rnd(-1, 1) * s * .3, vx: rnd(-sp, sp), vy: rnd(0, sp), vz: rnd(-sp, sp), drag: 2.5, g: -.25, s0: s * .35, s1: s * rnd(.8, 1.3), life: rnd(.5, 1.1), k: 1, r: c, gr: c * (dark ? .9 : .95), b: c * (dark ? .85 : .88), a: dark ? .55 : .42 }); } }
  // A shot landing on a pot. dir: the way the shot was going; power: 1 is a pistol ball, .4 a kettle drop or one pellet, 2 a shell;
  // kind: 'bolt', 'pellet'. What is thrown comes back out of the wound, toward the gun, the way real spall does.
  impact(p, dir, power = 1, kind = 'bolt') {
    const k = Math.sqrt(power); this.flash(p, .42 * k); this.star(p, .3 * k);
    for (let i = kind === 'pellet' ? 2 : Math.round(3 + power * 2); i > 0; i--) { V.set(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)).multiplyScalar(2.2 * k).addScaledVector(dir, -rnd(.5, 3) * k); V.y += 1.6 * Math.random(); this.drip(p, V, .016 * rnd(.5, 1.3) * k); }
    if (power > .8) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: -dir.x * 1.2, vy: .5 - dir.y * 1.2, vz: -dir.z * 1.2, drag: 3, g: -.2, s0: .08 * k, s1: .5 * k, life: .5, k: 1, r: .8, gr: .74, b: .66, a: .3 });
  }
  splash(x, z, s) { V.set(x, STAGE.sea + .05, z); if (STAGE.lava) { const p = V.clone(); this.burst(p, 5 + s * 6, 3 + s, .04 + s * .015, 4); this.flash(p, s * 1.2); this.audio.splash(p, s); return; } this.puffW(V, s); this.audio.splash(V, s); }
  puffW(p, s) { for (let i = 0; i < 7; i++) this.smoke.add({ x: p.x + rnd(-.3, .3) * s, y: p.y, z: p.z + rnd(-.3, .3) * s, vx: rnd(-.8, .8), vy: rnd(1.5, 4) * Math.sqrt(s), vz: rnd(-.8, .8), g: 9, s0: .08 * s, s1: .34 * s, life: rnd(.4, .8), k: 1, r: .85, gr: .97, b: 1, a: .7 }); }
  update(dt) {
    let j = 0; this.drops = this.drops.filter((d) => { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); d.t += dt; const inD = STAGE.on ? STAGE.on(d.p.x, d.p.z) : d.p.x * d.p.x + d.p.z * d.p.z < STAGE.ground * STAGE.ground * .95; if (inD && d.p.y < .02) { if (d.r > .018) this.addSplat(d.p.x, d.p.z, d.r * rnd(2, 3.8)); return false; } return d.p.y > (STAGE.sea ?? -9) - .1 && d.t < 4; });
    for (const d of this.drops) { const sp = d.v.length(); Q.setFromUnitVectors(UPZ, V.copy(d.v).divideScalar(sp + 1e-5)); S3.set(d.r, d.r, d.r * (1 + Math.min(2.2, sp * .16))); this.dm.setMatrixAt(j++, M4.compose(d.p, Q, S3)); }
    this.dm.count = j; this.dm.visible = j > 0; this.dm.instanceMatrix.needsUpdate = true; this.glow.update(dt); this.smoke.update(dt);
  }
}

// ---- lettering
export const INK = '#1230a4', CRM = '#fdf6e6', GOLD = '#f2a531', RED = '#c22a14';
export class Panel {
  constructor(scene, w, h, res = 256, order = 30) { this.c = document.createElement('canvas'); this.c.width = Math.round(w * res); this.c.height = Math.round(h * res); this.g = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.generateMipmaps = true; this.t.minFilter = THREE.LinearMipmapLinearFilter; this.t.anisotropy = 4; this.m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.t.colorSpace = THREE.SRGBColorSpace; this.m.renderOrder = order; scene.add(this.m); this.key = ''; }
  draw(key, f) { if (key === this.key) return; this.key = key; this.g.clearRect(0, 0, this.c.width, this.c.height); f(this.g, this.c.width, this.c.height); this.t.needsUpdate = true; }
}
export const DARK = '#0b1024', SLATE = 'rgba(11,16,36,.80)', RULE = '#c9a55a';
// two faces: carved capitals for names of things, a narrow sans for everything you read at a glance
const FACE = { title: (z) => `700 ${z}px Cinzel, Georgia, serif`, ui: (z) => `600 ${z}px "Barlow Condensed", "Arial Narrow", sans-serif` };
export function text(g, s, x, y, size, { fill = CRM, line = DARK, lw = .09, align = 'center', max, face = 'ui' } = {}) {
  const f = FACE[face]; if (face === 'ui') size *= 1.16; g.font = f(size); g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (max) { const w = g.measureText(s).width; if (w > max) { size *= max / w; g.font = f(size); } }
  if (line) { g.save(); g.shadowColor = 'rgba(4,7,20,.9)'; g.shadowBlur = size * .22; g.shadowOffsetY = size * .04; g.strokeStyle = line; g.lineWidth = size * Math.min(lw, .09); g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); g.restore(); }
  g.fillStyle = fill; g.fillText(s, x, y);
}
export class Popups {
  constructor(scene) { this.p = Array.from({ length: 10 }, () => { const p = new Panel(scene, .9, .3, 256, 31); p.m.visible = false; p.t0 = 9; return p; }); this.i = 0; }
  add(pos, s, col = CRM, size = 1) { const p = this.p[this.i++ % 10]; p.draw(s + col, (g, w, h) => text(g, s, w / 2, h / 2, h * .52, { fill: col, max: w * .92 })); p.m.position.copy(pos); p.t0 = 0; p.size = size; p.m.visible = true; }
  update(dt, cam) { for (const p of this.p) { if (!p.m.visible) continue; p.t0 += dt; if (p.t0 > .95) { p.m.visible = false; continue; } p.m.position.y += dt * .55; const d = p.m.position.distanceTo(cam), k = p.t0 < .12 ? 1.35 - Math.abs(p.t0 - .08) * 4 : 1; p.m.scale.setScalar(Math.max(.5, d * .22) * k * p.size); p.m.lookAt(cam); p.m.material.opacity = Math.min(1, (.95 - p.t0) * 4); } }
}
