import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DEFAULT_MOTION_SPEED, RenderBudget } from './motion.js';

const MINT = 0x8effe0, VIOLET = 0x8841ff;
const clamp = THREE.MathUtils.clamp;
function random(seed) {
  let n = seed;
  return () => { n = Math.imul(n ^ n >>> 15, 1 | n); n ^= n + Math.imul(n ^ n >>> 7, 61 | n); return ((n ^ n >>> 14) >>> 0) / 4294967296; };
}
let rand;
function hash(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let u = x - ix, v = y - iy, w = z - iz;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const lerp = THREE.MathUtils.lerp;
  return lerp(lerp(lerp(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), lerp(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), v), lerp(lerp(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), lerp(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), v), w);
}
function fbm(x, y, z) { return noise(x, y, z) * .54 + noise(x * 2.03, y * 2.03, z * 2.03) * .27 + noise(x * 4.1, y * 4.1, z * 4.1) * .13 + noise(x * 8.3, y * 8.3, z * 8.3) * .06; }

function rockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const n = fbm(x / 17, y / 17, 3.72);
    const vein = Math.pow(1 - Math.abs(noise(x / 10, y / 10, 5.1) * 2 - 1), 10);
    const v = clamp(22 + n * 160 + vein * 45 + hash(x, y, 0) * 23, 0, 255);
    const i = (y * 128 + x) * 4; img.data[i] = v * .86; img.data[i + 1] = v * .9; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d'); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.08, '#ffffffcc'); g.addColorStop(.24, '#ffffff36'); g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
let sparkMap, bumpMap;
const emissive = (color, power = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false });
function sparkle(group, color, size, position) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkMap, color, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.position.copy(position); group.add(s); return s;
}
function orbit(group, radius, color, tilt, flatten = .78, thickness = .004) {
  const points = [];
  for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; points.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius * flatten, 0)); }
  const curve = new THREE.CatmullRomCurve3(points, true);
  const ring = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, thickness, 4, true), emissive(color, 2));
  ring.rotation.set(tilt[0], tilt[1], tilt[2]); group.add(ring);
  const bead = sparkle(ring, color, .17, new THREE.Vector3());
  return { ring, bead, radius, flatten, phase: rand() * 6.28 };
}
function fracturedBox(seed) {
  const g = new THREE.BoxGeometry(.91, .91, .91, 7, 7, 7); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = fbm(v.x * 9 + seed, v.y * 9 + seed, v.z * 9 + seed) - .5;
    const edge = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    v.multiplyScalar(1 + n * .35 + noise(v.x * 28 + seed, v.y * 28, v.z * 28) * .06);
    v.x += Math.sin(v.y * 18 + seed) * .018 * edge;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}


class ObsidianView {
  constructor(canvas, context) {
    this.canvas = canvas;
    this.budget = new RenderBudget();
    rand = random(84721);
    sparkMap = glowTexture();
    bumpMap = rockTexture();
    this.renderer = new THREE.WebGLRenderer({ canvas, context, alpha:true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.transmissionResolutionScale = .4;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32,1,.1,50);
    const env = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(this.renderer); this.environment = pmrem.fromScene(env, .045); this.scene.environment = this.environment.texture; env.dispose(); pmrem.dispose();
    this.scene.add(new THREE.HemisphereLight(0xe2efff, 0x1b133c, 1.9));
    const key = new THREE.DirectionalLight(0xeef5ff, 4.2); key.position.set(-3, 5, 4); this.scene.add(key);
    const rim = new THREE.DirectionalLight(MINT, 2.7); rim.position.set(4, .3, -2); this.scene.add(rim);
    const violet = new THREE.PointLight(VIOLET, 45, 10, 2); violet.position.set(.2, -.7, 1.6); this.scene.add(violet); this.light = violet;
    this.group = new THREE.Group(); this.scene.add(this.group); this.parts = []; this.orbits = []; this.gems = [];
    this.buildHero();
    this.time = this.frame = this.previous = 0;
    this.state = {playing:true, speed:DEFAULT_MOTION_SPEED, rotationX:0, rotationY:0, pulse:0};
    this.visibility = () => { this.stop(); this.request(); };
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    document.addEventListener('visibilitychange', this.visibility);
    this.resize();
  }
  buildHero() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x363942, map: bumpMap, bumpMap, bumpScale: .06, metalness: .48, roughness: .31, envMapIntensity: 1.2 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xa4eee6, metalness: .05, roughness: .075, transmission: .86, thickness: .45, ior: 1.55, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: .1, iridescence: .12 });
    const coreMat = new THREE.MeshPhysicalMaterial({ color: VIOLET, metalness: .28, roughness: .18, emissive: VIOLET, emissiveIntensity: 1.7, clearcoat: 1 });
    const coreGeometry = new THREE.BoxGeometry(.74, .74, .74);
    const mineralBlocks = new THREE.InstancedMesh(coreGeometry,coreMat,36);
    mineralBlocks.count = 0;
    mineralBlocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mineralBlocks.frustumCulled=false;
    this.group.add(mineralBlocks);
    this.mineralBlocks=mineralBlocks;
    const seams=[emissive(VIOLET,2.1),emissive(MINT,2.1)];
    let id = 0;
    for (let y = -1.5; y <= 1.5; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
      id++; if ((x === 1 && y === 1.5 && z === 1) || (x === -1 && y === -1.5 && z === 1) || (x === 0 && y === 1.5 && z === -1)) continue;
      const isGlass = [3, 8, 12, 16, 25].includes(id);
      const part = new THREE.Group();
      const m = new THREE.Mesh(isGlass ? new THREE.BoxGeometry(.92, .92, .92) : fracturedBox(id * 8.3), isGlass ? glass : stone); part.add(m);
      const base = new THREE.Vector3(x * 1.045 + (rand() - .5) * .12, y * 1.055 + (rand() - .5) * .1, z * 1.045 + (rand() - .5) * .12); part.position.copy(base);
      part.rotation.set((rand() - .5) * .17, (rand() - .5) * .16, (rand() - .5) * .12);
      part.scale.set(.94 + rand() * .09, .91 + rand() * .16, .94 + rand() * .1);
      if (!isGlass) {
        mineralBlocks.count++;
        const crackPoints = [];
        const crackX = (rand() - .5) * .46;
        for (let k = 0; k < 9; k++) {
          const v = new THREE.Vector3(crackX + Math.sin(k * 2.4 + id) * .035, k / 8 * .86 - .43, .455);
          const n = fbm(v.x * 9 + id * 8.3, v.y * 9 + id * 8.3, v.z * 9 + id * 8.3) - .5;
          v.multiplyScalar(1 + n * .35 + noise(v.x * 28 + id * 8.3, v.y * 28, v.z * 28) * .06);
          v.z += .005; crackPoints.push(v);
        }
        const crack = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crackPoints), 18, .0045, 3, false), seams[id % 6 ? 0 : 1]); part.add(crack);
      } else { const edge = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: .48 })); part.add(edge); }
      this.group.add(part); this.parts.push({ mesh: part, base, phase: rand() * 6.28, direction: base.clone().normalize(), glass: isGlass });
    }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.26, 0), coreMat); this.group.add(core); this.core = core;
    this.coreMaterial = coreMat;
    for (let i = 0; i < 3; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.45, .025), new THREE.MeshPhysicalMaterial({ color: MINT, metalness: .2, roughness: .11, transparent: true, opacity: .09, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
      panel.position.set((i - 1) * .76, (i - 1) * .16, -1.12 - i * .28); panel.rotation.y = i % 2 ? -.18 : .13;
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: i === 1 ? 0xc4e5f4 : MINT, transparent: true, opacity: .38 })); panel.add(edge); this.group.add(panel);
    }
    for (let i = 0; i < 9; i++) {
      const geom = new THREE.IcosahedronGeometry(.12 + rand() * .13, 1); const pos = geom.attributes.position;
      for (let k = 0; k < pos.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(pos, k); v.multiplyScalar(.7 + noise(v.x * 15 + i, v.y * 15, v.z * 15) * .65); pos.setXYZ(k, v.x, v.y, v.z); } geom.computeVertexNormals();
      const rock = new THREE.Mesh(geom, stone); const a = i * 2.39996; const base = new THREE.Vector3(Math.cos(a) * (2.2 + rand() * .3), Math.sin(a) * 1.8, Math.sin(a * 2) * .7); rock.position.copy(base); rock.rotation.set(rand() * 3, rand() * 3, rand() * 3); this.scene.add(rock); this.gems.push({ mesh: rock, base, phase: a });
      if (i % 3 === 0) sparkle(rock, VIOLET, .4, new THREE.Vector3(0, -.12, .06));
    }
    const rings = new THREE.Group(); this.scene.add(rings); this.ringGroup = rings;
    this.orbits.push(orbit(rings, 2.85, VIOLET, [1.19, -.12, -.37], .84));
    this.orbits.push(orbit(rings, 2.98, MINT, [1.32, .16, .27], .83, .003));
    this.orbits.push(orbit(rings, 2.68, 0xcad9ff, [1.36, -.15, -.12], .9, .002));
    this.group.rotation.set(.18, -.54, -.08);
    const particles = new Float32Array(85 * 3);
    for (let i = 0; i < particles.length; i += 3) { particles[i] = (rand() - .5) * 7.6; particles[i + 1] = (rand() - .5) * 5.8; particles[i + 2] = (rand() - .5) * 3.4; }
    const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.BufferAttribute(particles, 3));
    this.dust = new THREE.Points(geom, new THREE.PointsMaterial({ color: MINT, size: .028, map: sparkMap, transparent: true, opacity: .66, blending: THREE.AdditiveBlending, depthWrite: false })); this.scene.add(this.dust);
    sparkle(this.group, VIOLET, 1.5, new THREE.Vector3(.15, -.15, 1.51));
    sparkle(this.group, MINT, .6, new THREE.Vector3(-1.3, 1.1, 1.12));
  }

  resize() {
    const {width,height} = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, 1150 / Math.max(width,height)) * this.budget.scale);
    this.renderer.setSize(width,height,false);
    this.camera.aspect = width/height;
    this.camera.position.set(0,.1,Math.max(11.8,10/this.camera.aspect));
    this.camera.updateProjectionMatrix();
    this.request();
  }
  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = this.previous = 0;
  }
  request() {
    if (!this.frame && !document.hidden) this.frame=requestAnimationFrame(ms=>this.paint(ms));
  }
  paint(ms) {
    this.frame = 0;
    const state = this.state;
    if (state.playing && this.previous && this.budget.sample(ms-this.previous)) this.resize();
    const dt = this.previous ? Math.min(.05,(ms-this.previous)/1000) : 0;
    this.previous = ms;
    if (state.playing) this.time += dt*state.speed;
    const t=this.time;
    this.group.rotation.set(.18+state.rotationX, -.54+state.rotationY+t*.085, -.075);
    this.group.position.y = Math.sin(t*.48)*.06;
    this.core.rotation.y=t*.23;
    this.coreMaterial.emissiveIntensity=1.1+.12*Math.sin(t)+state.pulse*1.4;
    let index=0;
    for (const part of this.parts) {
      part.mesh.position.copy(part.base).addScaledVector(part.direction,state.pulse*.84+.014*Math.sin(t+part.phase));
      if (!part.glass) {part.mesh.updateMatrix();this.mineralBlocks.setMatrixAt(index++,part.mesh.matrix);}
    }
    this.mineralBlocks.instanceMatrix.needsUpdate=true;
    this.gems.forEach(({mesh,base,phase})=>{
      mesh.position.copy(base).multiplyScalar(1+state.pulse*.16);
      mesh.position.y+=Math.sin(t*.55+phase)*.08;
      mesh.rotation.y=phase+t*.12;
    });
    this.orbits.forEach(({bead,phase,radius,flatten})=>{
      const a=t*.32+phase; bead.position.set(Math.cos(a)*radius,Math.sin(a)*radius*flatten,0);
    });
    this.light.intensity=22+state.pulse*20;
    this.renderer.render(this.scene,this.camera);
    if (state.playing) {state.pulse*=Math.exp(-dt*2.2);this.request();}
  }
  dispose() {
    this.stop();
    this.observer.disconnect();
    document.removeEventListener('visibilitychange',this.visibility);
    const resources = new Set([this.environment,sparkMap,bumpMap]);
    this.scene.traverse(({geometry,material})=>{
      if (geometry) resources.add(geometry);
      if (material) for (const m of [].concat(material)) resources.add(m);
    });
    this.mineralBlocks.dispose();
    resources.forEach(resource=>resource.dispose());
    this.renderer.dispose();
  }
}
let view;
export function openSculpture(canvas, context) {
  view = new ObsidianView(canvas,context);
  canvas.dataset.state='webgl';
  canvas.parentElement.classList.add('scene-ready');
  return {renderer:'webgl'};
}
export function controlSculpture(values) {
  if (!view) return;
  Object.assign(view.state,values);
  if (values.playing === false) view.stop();
  view.request();
}
export function resetSculpture() {controlSculpture({rotationX:0,rotationY:0,speed:DEFAULT_MOTION_SPEED,pulse:0});}
export function closeSculpture() {
  view?.canvas.parentElement.classList.remove('scene-ready');
  view?.dispose();
  view=null;
}
