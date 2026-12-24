/* Sohbet veri kaybetmesin (v2.1.30) — saf yardımcılar; Node'da sınanır (tests/chatsafe.test.mjs).
   Kurallar:
   - Açık sohbet artık son 60 mesajla kesilmez. CHAT_MAX mesaja dek hepsi saklanır; aşılınca en eski bölüm
     silinmez, ayrılır (çağıran onu Konular'a yazar).
   - Yazılmakta olan cevabın o ana dek gelen kısmı "durduruldu" işaretiyle saklanır: sayfa yenilenir ya da
     kapanırsa soru ve yarım cevap kaybolmaz.
   - Ekranda varsayılan olarak yalnız son CHAT_WIN mesaj çizilir; öncekiler tek satırın ardındadır (silinmez). */
import { foldTr } from './compact.js';

export const CHAT_MAX = 300;   /* açık sohbette saklanan en çok mesaj */
export const CHAT_SPILL = 100; /* sınır aşılınca Konular'a ayrılan en eski mesaj sayısı (en az) */
export const CHAT_WIN = 60;    /* ekranda varsayılan olarak çizilen son mesaj sayısı */
export const HIST_MAX = 100;   /* bir defterde saklanan eski sohbet sayısı */

/** Kaydedilecek biçim: kartlar, iş ilerleme satırları (live: 'task') ve henüz yazısı gelmemiş canlı mesajlar atılır; yazılmakta
    olan cevap o ana dek gelen metniyle ve stopped işaretiyle saklanır. Bellekteki mesaj değişmez (tur bitince tam hâli yeniden yazılır). */
export function storable(list) {
  const out = [];
  for (const m of list || []) {
    if (!m || m.card) continue;
    if (m.live) {
      if (m.live === 'task' || !String(m.text || '').trim()) continue;
      const { live, note, ...rest } = m; void live; void note;
      out.push({ ...rest, stopped: true });
      continue;
    }
    out.push(m);
  }
  return out;
}
/** Cevap (ya da iş) sürerken yapılan kayıtta son satır karşılıksız bir soruysa arkasına konan satır. Tur bitince kayıt yeniden yazılır ve bu satır
    kalmaz; sayfa arada kapanırsa defter açılınca "Yeniden dene" düğmesiyle görünür (önceden soru sessizce cevapsız kalıyordu). */
export function cutRow(rows) {
  const q = rows?.[rows.length - 1];
  if (!q || q.role !== 'user' || !(q.text || q.atts?.length)) return null;
  return { id: `${q.id}-cut`, role: 'assistant', err: true, cut: true, at: q.at, ...(q.th ? { th: q.th } : {}), text: q.cmd ? 'İş bitmeden sayfa kapandı.' : 'Cevap gelmeden sayfa kapandı.' };
}

/** Saklama sınırı aşıldıysa en eski bölümü ayırır. Dönen: { keep, moved, before }.
    - En son özet mesajı (sum) açık sohbette kalır: model eski bölümü ondan hatırlar.
    - Konu yanıtları (th) kökleriyle birlikte gider; kökü kalan yanıt kalır.
    - before: taşınanlardan, kalan özetin önünde duranlar (özetin anlattığı mesajlar artık Konular'da). */
export function splitOverflow(list, { max = CHAT_MAX, spill = CHAT_SPILL } = {}) {
  const all = list || [];
  if (all.length <= max) return { keep: all, moved: [], before: [] };
  const cut = all.length - Math.max(1, max - spill);
  let sumAt = -1;
  for (let i = all.length - 1; i >= 0; i--) if (all[i]?.sum) { sumAt = i; break; }
  const roots = new Set(), keep = [], moved = [], before = [];
  all.forEach((m, i) => {
    const go = i !== sumAt && (m.th ? roots.has(m.th) : i < cut);
    if (!go) { keep.push(m); return; }
    moved.push(m); if (!m.th && m.id) roots.add(m.id);
    if (i < sumAt) before.push(m);
  });
  return { keep, moved, before };
}

/** Ekranda varsayılan olarak çizilecek ilk mesajın sırası (-1: hepsi çizilir). Sohbet uzunsa yalnız son "win" mesaj çizilir;
    özetin katlama sınırı (sumFold) daha ilerideyse o geçerlidir. "slack": sınırı birkaç mesaj aşan sohbet boşuna katlanmasın. */
export function windowStart(n, { win = CHAT_WIN, slack = 20, sumFold = -1 } = {}) {
  const w = n > win + slack ? n - win : -1;
  return Math.max(w, sumFold);
}

/** Silinen mesajları eski yerlerine geri koyar. removed: [{ m, i, next }] (i: silinmeden önceki sıra; next: o an ardından gelen ve
    silinmeyen ilk mesajın kimliği). Arada sohbete mesaj eklendiyse ya da başka mesaj silindiyse sıra numarası kayar; bu yüzden önce
    komşuya bakılır (onun hemen önüne konur), komşu da gitmişse sıra numarasına düşülür. Zaten duran mesaj yinelenmez. */
export function restoreRemoved(list, removed) {
  const out = [...(list || [])];
  for (const { m, i, next } of [...(removed || [])].sort((a, b) => a.i - b.i)) {
    if (!m || (m.id && out.some((x) => x.id === m.id))) continue;
    const at = next ? out.findIndex((x) => x.id === next) : -1;
    out.splice(at >= 0 ? at : Math.min(Math.max(Number(i) || 0, 0), out.length), 0, m);
  }
  return out;
}

/** Geri alma hâlâ aynı sohbete mi ait? Silme anında kalan mesajlardan en az biri duruyorsa evet
    (sohbet değişti ya da yeni sohbet açıldıysa silinen mesaj başka sohbete konmaz). Silme sonrası sohbet boş kaldıysa her zaman evet. */
export function sameChat(list, idsAfterRemoval) {
  const ids = idsAfterRemoval instanceof Set ? idsAfterRemoval : new Set(idsAfterRemoval || []);
  if (!ids.size) return !(list || []).length;
  return (list || []).some((m) => m.id && ids.has(m.id));
}

/** Bir kez çalışan geri alma: düğmeyle geri alınan iş, sonradan sohbete yazılan "geri al"da yeniden sayılmaz (done). Hata verirse yeniden denenebilir. */
export function undoOnce(fn) {
  if (!fn || fn.once) return fn || null;
  const f = async () => { if (f.done) return; await fn(); f.done = true; };
  f.once = true; f.done = false; return f;
}

const RETRY = /^(?:lutfen\s+)?(?:yeniden|tekrar|bir\s+daha)\s+(?:dene|gonder)(?:r\s+misin|sene|yelim|yin)?(?:\s+lutfen)?$/;
/** "yeniden dene", "tekrar dene", "bir daha dener misin", "tekrar gönder": son cevap hata verdiyse aynı soru yeniden gönderilir. */
export function retryIntent(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 40 || /\n/.test(raw)) return false;
  return RETRY.test(foldTr(raw));
}

/** Arşiv (Konular) sınırı: en yeni HIST_MAX sohbet kalır. Dönen: { keep, dropped }. */
export function capHist(h, max = HIST_MAX) {
  const all = h || [];
  return { keep: all.slice(0, max), dropped: all.slice(max) };
}

/** Ara kayıt aralığı (ms). Sohbet tek kayıtta durur: içindeki görsel / ses / video her kayıtta yeniden yazılır. Yazı ağırlıklı sohbette
    3 saniyede bir; medya büyüdükçe aralık uzar (ortalama yazma saniyede yarım MB'ı geçmez), en çok 2 dakika. */
export const saveGap = (bytes) => Math.min(120000, Math.max(3000, Math.round((Number(bytes) || 0) / 512)));

/** Sohbet kaydıyla birlikte yeniden yazılan medya baytı: Blob'lar ve mesaja gömülü (data:) görsel / ses / video. */
export function heavyBytes(list) {
  let n = 0;
  for (const m of list || []) {
    if (!m) continue;
    if (m.blob && typeof m.blob.size === 'number') n += m.blob.size;
    for (const k of ['img', 'audio', 'video']) if (typeof m[k] === 'string' && m[k].startsWith('data:')) n += m[k].length;
  }
  return n;
}
