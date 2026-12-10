/* Cihaz yöneticisi için bilgisayarın anlık durumu (GET /api/device-stats).
   Tarayıcı GPU/NPU yükünü okuyamaz; yerel sunucu açıksa bilgisayarın gerçek değerleri buradan gelir:
   - RAM: toplam / boş (os.totalmem, os.freemem)
   - İşlemci: iki ölçüm arasındaki doluluk yüzdesi (os.cpus zamanları), 1 dk yük ortalaması (Windows'ta 0)
   - Ekran kartı: yalnız NVIDIA'da, nvidia-smi ile kullanım yüzdesi ve bellek. Başka kartlarda "ölçülemedi" denir; uydurulmaz.
   NPU yükü hiçbir yerden okunmaz (işletim sistemleri ortak bir yol sunmuyor). */
const os = require("os");
const { execFile } = require("child_process");

/** nvidia-smi --query-gpu=name,utilization.gpu,memory.used,memory.total --format=csv,noheader,nounits çıktısı → dizi */
function parseNvidiaSmi(out) {
  return String(out || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, util, used, total] = l.split(/\s*,\s*/);
    const n = (x) => (x === undefined || /n\/a|not supported/i.test(x) || x === "" || Number.isNaN(Number(x)) ? null : Number(x));
    return { name: name || "NVIDIA", utilPct: n(util), memUsedMb: n(used), memTotalMb: n(total) };
  }).filter((g) => g.name);
}

/** os.cpus() zamanlarından doluluk: önceki örnekle fark */
function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus() || []) { const t = c.times || {}; idle += t.idle || 0; total += (t.user || 0) + (t.nice || 0) + (t.sys || 0) + (t.idle || 0) + (t.irq || 0); }
  return { idle, total };
}
function cpuPct(prev, cur) {
  const dt = cur.total - prev.total, di = cur.idle - prev.idle;
  if (!(dt > 0)) return null;
  return Math.max(0, Math.min(100, Math.round((1 - di / dt) * 100)));
}

function makeDevStats({ run = execFile, now = () => Date.now() } = {}) {
  let last = cpuTimes(), gpuCache = null, gpuAt = 0, gpuMissing = false;
  const smi = () => new Promise((resolve) => {
    if (gpuMissing) return resolve(null);
    run("nvidia-smi", ["--query-gpu=name,utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits"], { timeout: 1500, windowsHide: true }, (err, stdout) => {
      if (err) { if (err.code === "ENOENT") gpuMissing = true; return resolve(null); }
      const g = parseNvidiaSmi(stdout); resolve(g.length ? g : null);
    });
  });
  return async function devStats() {
    const cur = cpuTimes(); const pct = cpuPct(last, cur); last = cur;
    if (!gpuCache || now() - gpuAt > 1500) { gpuCache = { list: await smi() }; gpuAt = now(); }
    const totalMb = Math.round(os.totalmem() / 1048576), freeMb = Math.round(os.freemem() / 1048576);
    return {
      ok: true,
      at: now(),
      ram: { totalMb, freeMb, usedMb: totalMb - freeMb },
      cpu: { cores: (os.cpus() || []).length, pct, load1: os.platform() === "win32" ? null : Math.round(os.loadavg()[0] * 100) / 100 },
      gpu: gpuCache.list,
      gpuNote: gpuCache.list ? "nvidia-smi" : "Ekran kartı yükü yalnız NVIDIA kartlarda (nvidia-smi) okunabiliyor; bu bilgisayarda okunamadı.",
      npuNote: "NPU yükünü okumanın ortak bir yolu yok; gösterilmiyor.",
    };
  };
}

module.exports = { parseNvidiaSmi, cpuPct, makeDevStats };
