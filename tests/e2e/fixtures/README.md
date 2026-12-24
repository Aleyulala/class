# e2e test dosyaları

- `masa.glb` — gerçek sand3d 1.7.0 (Blender bpy 5.2.5) ile üretildi: `docs/agents/model3d.js` içindeki istemde duran
  "small table" örnek programı `scripts/server/sand3d_runner.py` ile çalıştırıldı (5 parça, 80 × 50 × 72,5 cm).
  `tests/e2e/model3d.e2e.mjs` sahte yerel sunucunun `/api/3d/build` cevabında bunu döndürür.
- `dosyalar.mjs` — testin içinde dosya üretir: ZIP, Excel (boş hücre, tarih, birden çok sayfa), tek sayfalık PDF (yazılı, taranmış,
  parolalı) ve Windows-1254 metin. `tests/extract.test.mjs` ve `tests/e2e/extract.e2e.mjs` kullanır.
