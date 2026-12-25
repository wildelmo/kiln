// Pistol, blunderbuss, gloves and vambraces. Barrels point down -Z.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { U } from './shader.js';
const PI = Math.PI, BR = { body: '#c08a34', metal: 1, rough: .28, uvs: 6 }, CORK = { body: '#a9743f', rough: .95, uvs: 14 };
const brassRing = (g, y, r, h) => g.mat(BR).lathe([[r * .9, y - h / 2], [r, y - h / 2], [r * 1.04, y], [r, y + h / 2], [r * .9, y + h / 2]], { seg: 24, smooth: 8 });
function guard(g, y, z, s = 1) { g.mat(BR).tube([[0, y, z - .052 * s, .0045], [0, y - .036 * s, z - .042 * s, .0045], [0, y - .043 * s, z, .0045], [0, y - .030 * s, z + .034 * s, .0045]], { seg: 8, sub: 18 }); g.tube([[0, y, z - .008, .0045], [0, y - .016, z - .012, .004], [0, y - .028, z - .004, .003]], { seg: 6, sub: 8 }); }
function grip(g, z) { g.mat(CORK).at(0, -.030, z, .42).lathe([[0, -.112], [.022, -.112], [.0245, -.098], [.021, -.06], [.0195, -.025], [.023, .01], [.018, .022]], { seg: 16, smooth: 18, squash: 1.28 }); brassRing(g.at(0, -.103, 0, 0, 0, 0, [1, 1, 1.28]), 0, .0265, .014); g.end().end(); }
function seat(g, z, y, r) { g.mat(BR).at(0, y, z).lathe([[r * .62, -.010], [r * .80, -.004], [r * .70, .004], [r * .84, .010]], { seg: 20, smooth: 8 }); g.at(0, r * 2.16, 0).lathe([[r * .30, -.004], [r * .38, 0], [r * .34, .008], [r * .42, .014], [r * .30, .021], [0, .022]], { seg: 14, smooth: 10 }).end(); g.tube([[0, 0, r * .8, .003], [0, r * .9, r * 1.22, .003], [0, r * 2.0, r * .8, .003], [0, r * 2.25, 0, .003]], { seg: 6, sub: 18 }).end(); }

export function pistolGeo() {
  const g = new Geo(); g.at(0, .012, .02, -PI / 2);
  g.mat({ body: '#e9dfca', glaze: '#1230a4', rough: .24, uvs: 7 }).lathe([[.020, -.02], [.029, -.01], [.031, .03], [.033, .08], [.031, .15], [.026, .185]], { seg: 32, smooth: 26, d: (a, y) => (.011 - Math.abs(y - .135)) * 300, gold: (a, y) => (Math.sin(a * 2 + 1) > .3 ? .7 : 0) });
  brassRing(g, .186, .030, .020); g.mat({ body: '#0a0605', rough: .9 }).lathe([[.022, .197], [.019, .185], [0, .12]], { seg: 18 }); brassRing(g, -.012, .031, .016); brassRing(g, .052, .0345, .010); g.mat(BR).at(0, -.026, 0).ball(.022, { seg: 14, rows: 8, sy: .8 }).end(); g.end();
  seat(g, -.015, .046, .034); grip(g, .042); guard(g, -.018, -.006);
  for (const s of [-1, 1]) g.mat(BR).at(s * .034, .014, .0, 0, 0, s * -PI / 2).lathe([[.014, 0], [.014, .005], [.008, .007], [0, .008]], { seg: 14 }).end();
  g.mat(BR).at(0, .046, -.155).ball(.004, { seg: 6, rows: 4 }).end(); return g.build();
}
export function busterGeo() {
  const g = new Geo(); g.at(0, .012, .03, -PI / 2);
  g.mat({ body: '#6d1512', glaze: '#5a0f0c', rough: .16, uvs: 6, d: 9 }).lathe([[.022, -.05], [.031, -.035], [.034, .02], [.035, .12], [.035, .22], [.040, .28], [.055, .34], [.073, .385]], { seg: 36, smooth: 34, gold: .55 });
  brassRing(g, .386, .078, .013); g.mat({ body: '#0a0605', rough: .9 }).lathe([[.071, .392], [.05, .34], [.030, .26], [0, .18]], { seg: 24, smooth: 10 }); for (const y of [-.035, .035, .10, .165, .235]) brassRing(g, y, .0375, .010); g.end();
  g.mat(BR).at(0, .012, .082).ball(.024, { seg: 16, rows: 10 }).end(); for (const z of [-.02, -.088, -.156]) seat(g, z, .048, .025); grip(g, .068); guard(g, -.020, .018);
  g.mat(CORK).at(0, -.036, -.13, -PI / 2).lathe([[.016, -.06], [.021, -.055], [.022, .06], [.016, .065]], { seg: 16, smooth: 10 }); brassRing(g, -.06, .024, .012); brassRing(g, .066, .024, .012); g.end(); return g.build();
}
// a fat teapot with five spouts
export function kettleGeo() {
  const g = new Geo(); g.at(0, .02, .01, -PI / 2); g.mat({ body: '#fdf6e6', glaze: '#d9731c', rough: .18, uvs: 5 }).lathe([[0, -.086], [.05, -.08], [.074, -.03], [.078, .02], [.062, .07], [.045, .09], [0, .092]], { seg: 32, smooth: 26, d: (a, y) => (Math.sin(a * 5) * .014 + .012 - y) * 60, gold: .5 }); brassRing(g, .088, .052, .014); brassRing(g, -.078, .052, .012);
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, x = Math.sin(a) * .030, z = Math.cos(a) * .030; g.mat({ body: '#e9dfca', glaze: '#d9731c', rough: .2, uvs: 7 }).at(x, 0, z).lathe([[.012, .08], [.0125, .24], [.0165, .30], [.0125, .302], [.010, .28], [0, .2]], { seg: 14, smooth: 12, d: (b, y) => (y - .25) * 300 }).end(); } brassRing(g, .20, .046, .012); g.end();
  g.mat(BR).at(0, .105, .012).ball(.014, { seg: 12, rows: 8 }).end(); g.tube([[0, .085, -.05, .007], [0, .135, -.03, .007], [0, .145, .03, .007], [0, .085, .075, .007]], { seg: 8, sub: 18 }); grip(g, .062); guard(g, -.052, .012); return g.build();
}
// a storage jar with a grip on it
export function mortarGeo() {
  const g = new Geo(); g.at(0, .02, .05, -PI / 2); g.mat({ body: '#e9dfca', glaze: '#1f8a5a', rough: .16, uvs: 5 }).lathe([[.03, -.05], [.055, -.045], [.072, .02], [.082, .12], [.072, .22], [.058, .27], [.060, .29], [.080, .325], [.074, .335]], { seg: 36, smooth: 30, gold: .6, d: (a, y) => (y - .10 + Math.sin(a * 7) * .02) * 60 }); g.mat({ body: '#0a0605', rough: .9 }).lathe([[.073, .333], [.052, .29], [.05, .2], [0, .12]], { seg: 24, smooth: 10 }); brassRing(g, -.045, .056, .014); brassRing(g, .275, .062, .012); g.end();
  grip(g, .072); guard(g, -.045, .02); g.mat(BR).at(0, .015, .10).ball(.024, { seg: 14, rows: 9 }).end(); return g.build();
}
const LEATHER = { body: '#43291a', rough: .62, uvs: 9 };
export function handGeo(side, pose) { // side -1 left. fingers along -Z, palm toward the body's midline
  const g = new Geo(), c = pose === 'open' ? .22 : pose === 'grip' ? 1.35 : 1.25; g.at(0, 0, 0, 0, 0, 0, [side, 1, 1]);
  g.mat(LEATHER).at(0, 0, .005, PI / 2).lathe([[0, -.052], [.016, -.050], [.022, -.03], [.0225, 0], [.020, .035], [.0175, .06]], { seg: 16, smooth: 16, squash: 1.95 }).end();
  for (let k = 0; k < 4; k++) { const y = .031 - k * .0205, L = [.030, .034, .031, .024][k], r = .0098 - k * .0005, index = pose === 'grip' && k === 0 ? .55 : 1; let a = c * .72 * index, x = 0, z = -.043; const pts = [[0, y, z + .012, r * 1.05]]; for (let j = 0; j < 4; j++) { pts.push([x, y, z, r * (1.04 - j * .06)]); x -= Math.sin(a) * L * (j ? .8 : 1); z -= Math.cos(a) * L * (j ? .8 : 1); a += c * .75 * index; } g.mat({ ...LEATHER, body: k % 2 ? '#4b2f1e' : '#43291a' }).tube(pts, { seg: 10, sub: 18 }); }
  g.mat(LEATHER).tube(pose === 'open' ? [[-.004, .030, .022, .014], [-.014, .050, -.004, .0125], [-.018, .066, -.028, .011], [-.020, .074, -.048, .0095]] : [[-.004, .028, .022, .014], [-.024, .040, .0, .0125], [-.042, .038, -.022, .011], [-.050, .024, -.036, .0095]], { seg: 10, sub: 14 });
  g.mat({ body: '#8d6134', rough: .7, uvs: 9 }).at(0, 0, .018, PI / 2).lathe([[.0225, -.014], [.0238, -.012], [.0238, .012], [.0225, .014]], { seg: 18, squash: 1.9 }).end();
  // sleeve and mosaic vambrace
  g.at(0, 0, .055, PI / 2); g.mat({ body: '#cbbf9f', rough: .95, uvs: 12 }).lathe([[.027, -.012], [.033, 0], [.033, .035]], { seg: 20, squash: 1.18 });
  g.mat({ body: '#e9dfca', glaze: '#1230a4', rough: .3, uvs: 5 }).lathe([[.034, .026], [.0375, .028], [.041, .09], [.046, .18], [.049, .235], [.045, .238]], { seg: 30, smooth: 24, squash: 1.12, d: (a, y) => Math.max((.010 - Math.abs(y - .042)) * 300, (.012 - Math.abs(y - .220)) * 300, Math.sin(a * 6) * 3 * (Math.abs(y - .13) < .05 ? 1 : -3)), gold: .55 });
  for (const y of [.03, .235]) g.mat(BR).lathe([[.036 + y * .05, y - .004], [.0395 + y * .05, y], [.036 + y * .05, y + .004]], { seg: 24, squash: 1.12, smooth: 6 }); g.mat({ body: '#3c4a52', rough: .95, uvs: 10 }).lathe([[.046, .23], [.052, .26], [.056, .36], [.0, .37]], { seg: 18, squash: 1.1 }); g.end().end();
  return g.build();
}
const glassM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 n,w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'precision highp float;varying vec3 n,w;uniform vec3 uSun;uniform samplerCube uEnv;void main(){vec3 V=normalize(cameraPosition-w),N=normalize(n);float f=pow(1.-abs(dot(N,V)),2.5);vec3 e=min(textureLod(uEnv,reflect(-V,N),1.).rgb,vec3(2.));float s=pow(max(dot(N,normalize(V+uSun)),0.),260.);gl_FragColor=vec4(mix(vec3(1.,.93,.82),e,.5)+s*4.,clamp(.10+f*.62+s,0.,1.));}' });
export class Orb { // sloshing molten glass
  constructor(parent, z, y, r) { this.r = r; this.g = new THREE.Group(); this.g.position.set(0, y + r * .96, z); parent.add(this.g); this.u = { uL: { value: 0 }, uC: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uTex: U.uTex, uTime: U.uTime };
    this.l = new THREE.Mesh(new THREE.SphereGeometry(r * .88, 20, 14), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec3 w;varying vec2 u;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;u=uv;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'precision highp float;varying vec3 w;varying vec2 u;uniform float uL,uTime;uniform vec3 uC,uUp;uniform sampler2D uTex;void main(){float h=dot(w-uC,uUp);if(h>uL)discard;float n=texture2D(uTex,u*vec2(.9,.6)+uTime*.04).b;vec3 c=mix(vec3(.85,.12,.01),vec3(1.,.55,.08),smoothstep(.3,.7,n));c=mix(c,vec3(1.,.9,.5),smoothstep(.62,.85,n));if(!gl_FrontFacing)c=vec3(1.,.68,.2);gl_FragColor=vec4(c,1.);}' })); this.g.add(this.l);
    this.gl = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), glassM); this.gl.renderOrder = 12; this.g.add(this.gl); this.fill = 1; this.want = 1; this.prev = new THREE.Vector3(); this.tilt = new THREE.Vector3(); this.tv = new THREE.Vector3(); this.k = 0; }
  update(dt) { this.fill += (this.want - this.fill) * Math.min(1, dt * 10); const c = this.u.uC.value; this.g.updateWorldMatrix(true, false); c.setFromMatrixPosition(this.g.matrixWorld); const ax = c.clone().sub(this.prev).divideScalar(Math.max(dt, .004)); this.prev.copy(c); ax.clampLength(0, 4); this.tv.addScaledVector(this.tilt, -90 * dt).multiplyScalar(Math.exp(-4 * dt)).addScaledVector(ax, -2.2 * dt); this.tilt.addScaledVector(this.tv, dt).clampLength(0, .7); this.u.uUp.value.set(this.tilt.x, 1, this.tilt.z).normalize(); this.u.uL.value = this.r * .88 * (this.fill * 1.75 - 1); this.l.visible = this.fill > .03; }
}
