// Historia al hacer scroll: la torre BioUrban 3 se arma, se abre por capas y se ilumina.
// Usa el mismo modelo del visor (modelos/biourban3.glb). Si no hay WebGL, queda la imagen de corte.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sec = document.getElementById('historia');
const lienzo = document.getElementById('lienzo');
const dots = [...sec.querySelectorAll('.progreso i')];
const N = dots.length - 1; // último paso
const movil = matchMedia('(max-width: 700px)').matches;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- utilidades ----
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// ---- materiales (igual que el visor) ----
function perforada() {
  const c = document.createElement('canvas'); c.width = 14 * 32; c.height = 30 * 32;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let i = 0; i < 14; i++) for (let j = 0; j < 30; j++) g.fillRect(i * 32 + 5, j * 32 + 5, 22, 22);
  return new THREE.CanvasTexture(c);
}
function celdas() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#5c6066'; g.fillRect(0, 0, 128, 128);
  const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#0d1f4f'); gr.addColorStop(1, '#0a1840');
  g.fillStyle = gr; g.fillRect(2, 2, 124, 124);
  g.fillStyle = 'rgba(170,176,186,.55)'; for (const x of [32, 64, 96]) g.fillRect(x - 1, 2, 2, 124);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6.4, 6.4);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const BASE = {
  Placa_perforada: () => new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.32, alphaMap: perforada(), alphaTest: 0.5, side: THREE.DoubleSide }),
  Acero: () => new THREE.MeshStandardMaterial({ color: 0xc9cdd0, metalness: 0.9, roughness: 0.28 }),
  Pelicula_FV: () => new THREE.MeshPhysicalMaterial({ map: celdas(), metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }),
  Vidrio: () => new THREE.MeshStandardMaterial({ color: 0xeafff0, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
  Cultivo: () => new THREE.MeshStandardMaterial({ color: 0x3fb02c, emissive: 0x2a8a1a, emissiveIntensity: 0.35, roughness: 0.25, transparent: true, opacity: 0.92 }),
  Burbuja: () => new THREE.MeshStandardMaterial({ color: 0xe9ffe0, roughness: 0.1, transparent: true, opacity: 0.55 }),
  Acero_A36: () => new THREE.MeshStandardMaterial({ color: 0x5b6266, metalness: 0.7, roughness: 0.45 }),
  Contactor: () => new THREE.MeshStandardMaterial({ color: 0x55636a, metalness: 0.6, roughness: 0.4 }),
  Soplador: () => new THREE.MeshStandardMaterial({ color: 0x2c6fa8, metalness: 0.3, roughness: 0.4 }),
  Bomba: () => new THREE.MeshStandardMaterial({ color: 0x2c5f9a, metalness: 0.3, roughness: 0.4 }),
  Pedestal: () => new THREE.MeshStandardMaterial({ color: 0x6b6b68, roughness: 0.85 }),
  Losa_clara: () => new THREE.MeshStandardMaterial({ color: 0xb7b3ab, roughness: 0.9 }),
  Madera: () => new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 }),
  Rejilla_piso: () => new THREE.MeshStandardMaterial({ color: 0x3a3f42, metalness: 0.7, roughness: 0.5 }),
};

// ---- guion: cámara y estado de cada capa por paso ----
// e = cuánto se separa la capa, o = opacidad. glTF: +z es el frente de la torre.
const CAM = [[-8.8, 4.8, 10.2], [7.6, 3.9, -11.2], [-8.4, 4.2, 10.6], [8.6, 4.0, 10.2], [13.0, 3.6, 2.4], [-9.4, 5.0, 10.8]];
const TGT = [[0, 2.5, 0], [0, 2.7, 0], [0, 2.6, 0], [0, 2.5, 0], [0, 2.4, 0], [0, 2.5, 0]];
const EST = [
  { carcasa: [0, 1], fbr: [0, 1], equipos: [0, 1], noche: 0 },
  { carcasa: [0, 1], fbr: [0, 1], equipos: [0, 1], noche: 0 },
  { carcasa: [1, 0], fbr: [0, 1], equipos: [0, 1], noche: 0 },
  { carcasa: [1, 0], fbr: [1, 0], equipos: [0, 1], noche: 0 },
  { carcasa: [1, 0], fbr: [1, 0], equipos: [0, 0.25], noche: 0 },
  { carcasa: [0, 1], fbr: [0, 1], equipos: [0, 1], noche: 1 },
];
const ORDEN = ['base', 'estructura', 'equipos', 'fbr', 'carcasa']; // orden de armado
const SEP = { carcasa: [1.7, 0.45], fbr: [0.9, 0] };

let piso, renderer, scene, camera, sun, hemi, glow, modelo, piezas = [], mats = {}, activo = false, p = -1;

function iniciar() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !movil, alpha: false, powerPreference: 'high-performance' });
  } catch { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !movil; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = new THREE.Color(0xe9e6df); scene.fog = new THREE.Fog(0xe9e6df, 26, 60);
  camera = new THREE.PerspectiveCamera(movil ? 44 : 34, 1, 0.05, 200);
  hemi = new THREE.HemisphereLight(0xf4f1ea, 0x55524a, 0.75); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1df, 2.4); sun.position.set(-8, 14, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 9, bottom: -3, near: 1, far: 40 }); sun.shadow.bias = -0.0004;
  scene.add(sun);
  glow = new THREE.PointLight(0x7dff5a, 0, 10, 1.6); glow.position.set(0, 2.9, 0); scene.add(glow);
  piso = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.95 }));
  piso.rotation.x = -Math.PI / 2; piso.position.y = -0.005; piso.receiveShadow = true; scene.add(piso);

  new GLTFLoader().load('modelos/biourban3.glb', (g) => {
    modelo = g.scene;
    modelo.traverse((o) => {
      if (!o.isMesh) return;
      const [capa, mat] = o.name.split('__');
      const k = capa + '/' + mat; // material propio por capa, para poder desvanecer cada una
      if (BASE[mat]) o.material = mats[k] || (mats[k] = (() => { const m = BASE[mat](); m.userData = { capa, o0: m.opacity, dw: m.depthWrite, tr: m.transparent }; return m; })());
      o.castShadow = mat !== 'Vidrio' && mat !== 'Burbuja'; o.receiveShadow = true;
      o.userData = { capa, base: o.position.clone() };
      piezas.push(o);
    });
    modelo.updateMatrixWorld(true);
    for (const o of piezas) { // dirección hacia afuera, en el espacio del padre
      const w = new THREE.Vector3(); o.getWorldPosition(w);
      const d = new THREE.Vector3(w.x, 0, w.z); if (d.lengthSq() > 1e-4) d.normalize(); else d.set(0, 0, 0);
      const inv = new THREE.Matrix4().copy(o.parent.matrixWorld).invert(); inv.setPosition(0, 0, 0);
      o.userData.dir = d.applyMatrix4(inv); o.userData.up = new THREE.Vector3(0, 1, 0).applyMatrix4(inv);
    }
    scene.add(modelo);
    lienzo.prepend(renderer.domElement);
    lienzo.querySelector('.fallback').style.display = 'none';
    tam(); leerScroll(); dibujar();
  });
}

function tam() {
  if (!renderer) return;
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  if (movil) camera.setViewOffset(w, h, 0, h * 0.2, w, h); // en celular la torre va arriba y el texto abajo
  camera.updateProjectionMatrix();
}

function leerScroll() {
  const r = sec.getBoundingClientRect();
  p = clamp(-r.top / innerHeight, -1, N);
  const cur = Math.round(clamp(p, 0, N));
  dots.forEach((d, i) => d.classList.toggle('on', i <= cur));
}

const v = new THREE.Vector3(), t = new THREE.Vector3();
function dibujar(ms = 0) {
  if (!modelo) return;
  const q = clamp(p, 0, N), i = Math.floor(q), j = Math.min(N, i + 1);
  const f = suave(clamp(((q - i) - 0.2) / 0.6)); // se detiene un poco en cada paso
  const A = EST[i], B = EST[j];
  // cámara (en el último paso gira despacio)
  v.set(...CAM[i]).lerp(t.set(...CAM[j]), f);
  if (q > N - 0.5 && !quieto) { const a = ms * 0.00012; const x = v.x, z = v.z; v.x = x * Math.cos(a) - z * Math.sin(a); v.z = x * Math.sin(a) + z * Math.cos(a); }
  if (movil) v.multiplyScalar(1.75);
  camera.position.copy(v); camera.lookAt(t.set(...TGT[i]).lerp(new THREE.Vector3(...TGT[j]), f));
  // armado al entrar: cada capa baja a su lugar
  const arm = clamp(p + 1);
  const est = {};
  for (const c of ['carcasa', 'fbr', 'equipos']) est[c] = [lerp(A[c][0], B[c][0], f), lerp(A[c][1], B[c][1], f)];
  est.base = est.estructura = [0, 1];
  for (const o of piezas) {
    const c = o.userData.capa, [e] = est[c] || [0];
    const k = ORDEN.indexOf(c), baja = quieto ? 0 : (1 - suave(clamp((arm - 0.1 - k * 0.1) / 0.45))) * 7;
    const [sh, sv] = SEP[c] || [0, 0];
    o.position.copy(o.userData.base)
      .addScaledVector(o.userData.dir, sh * e)
      .addScaledVector(o.userData.up, sv * e + baja);
  }
  for (const m of Object.values(mats)) {
    const [, op] = est[m.userData.capa] || [0, 1];
    const o0 = m.userData.o0 ?? 1, opa = o0 * op;
    const tr = m.userData.tr || opa < 0.999; if (tr !== m.transparent) { m.transparent = tr; m.needsUpdate = true; } m.opacity = opa; m.depthWrite = m.userData.dw && opa > 0.6;
    m.visible = opa > 0.02;
  }
  // noche
  const n = lerp(A.noche, B.noche, f);
  const dia = new THREE.Color(0xe9e6df), noche = new THREE.Color(0x0b0e0c);
  scene.background.copy(dia).lerp(noche, n); scene.fog.color.copy(scene.background);
  hemi.intensity = lerp(0.75, 0.12, n); scene.environmentIntensity = lerp(1, 0.12, n); piso.material.color.setHex(0xcfcac0).multiplyScalar(lerp(1, 0.25, n)); sun.intensity = lerp(2.4, 0.15, n); glow.intensity = 18 * n;
  for (const m of Object.values(mats)) if (m.emissive && m.userData.capa === 'fbr' && m.emissiveIntensity !== undefined && m.color.g > m.color.r) m.emissiveIntensity = lerp(0.35, 1.6, n);
  renderer.render(scene, camera);
}

// ---- ciclo: sólo se dibuja con la sección en pantalla ----
new IntersectionObserver(([e]) => {
  activo = e.isIntersecting;
  if (activo && !renderer) iniciar();
}, { rootMargin: '800px 0px' }).observe(sec);
addEventListener('scroll', leerScroll, { passive: true });
addEventListener('resize', () => { tam(); leerScroll(); });
(function bucle(ms) {
  requestAnimationFrame(bucle);
  if (activo && modelo) dibujar(ms);
})(0);
