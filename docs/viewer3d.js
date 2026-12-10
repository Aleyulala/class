/* 3D model görüntüleyici (GLB / glTF / STL / OBJ). three.js (MIT, docs/vendor/three) yalnız bir model gösterileceği an yüklenir.
   mount3D(kutu, { data, kind }) → { dispose, reset, spin, info }    snapshot3D(data, kind) → PNG Blob (sohbetteki küçük resim)
   Sohbette WebGL bağlamı tutulmaz (tarayıcılar ~16 bağlamla sınırlı, sohbet kayması da bozulmasın): küçük resim bir kez çizilir,
   döndürme tam ekran önizlemede yapılır. */
let LIB = null;
async function lib() {
  if (LIB) return LIB;
  const [THREE, { GLTFLoader }, { STLLoader }, { OBJLoader }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
    import('./vendor/three/three.module.min.js'), import('./vendor/three/GLTFLoader.js'), import('./vendor/three/STLLoader.js'),
    import('./vendor/three/OBJLoader.js'), import('./vendor/three/OrbitControls.js'), import('./vendor/three/RoomEnvironment.js'),
  ]);
  LIB = { THREE, GLTFLoader, STLLoader, OBJLoader, OrbitControls, RoomEnvironment };
  return LIB;
}

/** Dosya adı ya da ilk baytlara göre 3D türü: 'glb' | 'gltf' | 'stl' | 'obj' | null */
export function meshKind(name = '', head = null) {
  const e = (/\.([a-z0-9]+)$/i.exec(name)?.[1] || '').toLowerCase();
  if (head && head.length >= 4 && head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46) return 'glb'; // "glTF"
  return ['glb', 'gltf', 'stl', 'obj'].includes(e) ? e : null;
}

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function load(L, data, kind) {
  const { THREE } = L;
  if (kind === 'glb' || kind === 'gltf') {
    const g = await new Promise((res, rej) => new L.GLTFLoader().parse(data, '', res, (e) => rej(new Error(`glTF okunamadı: ${e?.message || e}`))));
    return g.scene || g.scenes?.[0];
  }
  const mat = () => new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.55, metalness: 0.05 });
  if (kind === 'stl') {
    const geo = new L.STLLoader().parse(data); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, geo.hasColors ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) : mat());
    m.rotation.x = -Math.PI / 2; // STL çoğunlukla Z yukarı
    const g = new THREE.Group(); g.add(m); return g;
  }
  if (kind === 'obj') {
    const o = new L.OBJLoader().parse(new TextDecoder().decode(data));
    o.traverse((x) => { if (x.isMesh && (!x.material || x.material.type === 'MeshPhongMaterial')) x.material = mat(); });
    return o;
  }
  throw new Error('Bu 3D biçimi desteklenmiyor.');
}

function stats(THREE, obj) {
  let meshes = 0, tris = 0;
  obj.traverse((x) => { if (x.isMesh && x.geometry) { meshes++; const g = x.geometry; tris += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3; } });
  const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3());
  return { meshes, triangles: Math.round(tris), size: [size.x, size.y, size.z], box };
}

function frame(THREE, camera, controls, obj, box) {
  const center = box.getCenter(new THREE.Vector3());
  obj.position.sub(center); // modeli ortaya al
  const r = Math.max(1e-6, box.getBoundingSphere(new THREE.Sphere()).radius);
  const dist = r / Math.sin((camera.fov * Math.PI) / 360) * 1.08;
  camera.near = dist / 100; camera.far = dist * 100; camera.updateProjectionMatrix();
  const dir = new THREE.Vector3(1, 0.75, 1.25).normalize();
  const home = dir.multiplyScalar(dist);
  camera.position.copy(home); camera.lookAt(0, 0, 0);
  if (controls) { controls.target.set(0, 0, 0); controls.minDistance = dist * 0.15; controls.maxDistance = dist * 6; controls.update(); }
  return home;
}

function scene(L, w, h, { preserve = false } = {}) {
  const { THREE } = L;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: preserve });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
  const sc = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(new L.RoomEnvironment(), 0.04).texture; sc.environment = env; pm.dispose(); // metal ve cam düzgün görünsün
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 4); sc.add(key);
  const camera = new THREE.PerspectiveCamera(35, w / h, 0.01, 1000);
  return { renderer, scene: sc, camera, env };
}

function free(obj) {
  obj?.traverse?.((x) => {
    x.geometry?.dispose?.();
    for (const m of [].concat(x.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose?.(); }
  });
}

/** Kutunun içine etkileşimli görüntüleyici kurar (tam ekran önizleme). */
export async function mount3D(host, { data, kind = 'glb' } = {}) {
  if (!webgl()) throw new Error('Bu tarayıcı ya da cihaz WebGL desteklemiyor; model indirilip bir 3D uygulamasında açılabilir.');
  const L = await lib(); const { THREE } = L;
  const w0 = Math.max(200, host.clientWidth || 600), h0 = Math.max(200, host.clientHeight || 420);
  const S = scene(L, w0, h0);
  const canvas = S.renderer.domElement; canvas.className = 'v3dCanvas';
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '3D model: sürükleyerek döndür, iki parmakla ya da tekerlekle yakınlaştır');
  host.replaceChildren(canvas);
  const obj = await load(L, data, kind); S.scene.add(obj);
  const st = stats(THREE, obj);
  const controls = new L.OrbitControls(S.camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = true; controls.screenSpacePanning = true;
  const home = frame(THREE, S.camera, controls, obj, st.box);
  let raf = 0, idleUntil = 0, alive = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = () => { raf = 0; if (!alive) return; const moved = controls.update(); S.renderer.render(S.scene, S.camera); if (moved || controls.autoRotate || performance.now() < idleUntil) raf = requestAnimationFrame(draw); };
  const kick = (ms = 400) => { idleUntil = performance.now() + ms; if (!raf) raf = requestAnimationFrame(draw); };
  controls.addEventListener('change', () => kick());
  controls.addEventListener('start', () => kick(1200));
  const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; S.renderer.setSize(w, h, false); S.camera.aspect = w / h; S.camera.updateProjectionMatrix(); kick(); });
  ro.observe(host);
  kick();
  return {
    info: { meshes: st.meshes, triangles: st.triangles, size: st.size },
    reset() { controls.autoRotate = false; S.camera.position.copy(home); controls.target.set(0, 0, 0); controls.update(); kick(); },
    spin(on) { controls.autoRotate = on && !reduce; controls.autoRotateSpeed = 1.6; kick(); return controls.autoRotate; },
    dispose() { alive = false; if (raf) cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); free(obj); S.env.dispose(); S.renderer.dispose(); S.renderer.forceContextLoss?.(); canvas.remove(); },
  };
}

/** Sohbet kartı için tek kare küçük resim (PNG). WebGL yoksa null. */
export async function snapshot3D(data, kind = 'glb', { width = 720, height = 540 } = {}) {
  if (!webgl()) return null;
  const L = await lib(); const { THREE } = L;
  const S = scene(L, width, height, { preserve: true });
  S.renderer.setPixelRatio(1);
  let obj = null;
  try {
    obj = await load(L, data, kind); S.scene.add(obj);
    const st = stats(THREE, obj);
    frame(THREE, S.camera, null, obj, st.box);
    S.renderer.render(S.scene, S.camera);
    const blob = await new Promise((res) => S.renderer.domElement.toBlob(res, 'image/png'));
    return { blob, info: { meshes: st.meshes, triangles: st.triangles, size: st.size } };
  } finally {
    free(obj); S.env.dispose(); S.renderer.dispose(); S.renderer.forceContextLoss?.();
  }
}
