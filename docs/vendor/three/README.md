# three.js (r169) — 3D görüntüleyici

Kaynak: https://github.com/mrdoob/three.js — npm `three@0.169.0`, MIT lisansı (LICENSE).
Yalnız şu dosyalar alındı: `build/three.module.min.js`, `examples/jsm/loaders/GLTFLoader.js`, `STLLoader.js`,
`OBJLoader.js`, `examples/jsm/environments/RoomEnvironment.js`, `examples/jsm/controls/OrbitControls.js`, `examples/jsm/utils/BufferGeometryUtils.js`.
Değişiklik: `from 'three'` → `from './three.module.min.js'`, BufferGeometryUtils yolu aynı klasöre.
`docs/viewer3d.js` bunları yalnız bir 3D model gösterileceği an yükler.
