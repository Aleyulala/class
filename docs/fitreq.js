/* İsteği modelin kabul ettiği ayarlara uydurur.
   Yeni OpenAI modelleri max_tokens yerine max_completion_tokens ister ve sıcaklık kabul etmez; bazı sağlayıcılar cevap uzunluğuna üst sınır koyar, bazıları
   response_format ya da tool_choice tanımaz. Hepsi 400 / 422 ile hangi ayarı istemediğini yazar: istek ona göre düzeltilip hemen yeniden gönderilir, aynı modele
   sonraki istekler baştan düzgün gider. Mesajlara ve araç listesine dokunulmaz. */

const known = new Map(); /* "adres|model" → { drop: ['temperature'], mct: true, cap: 4096 } */

/** Öğrenilenleri gövdeye uygular; bir şey bilinmiyorsa gövde aynen döner. */
export function applyFit(body, k) {
  if (!k) return body; const o = { ...body };
  for (const d of k.drop || []) delete o[d];
  if (k.cap && o.max_tokens > k.cap) o.max_tokens = k.cap;
  if (k.mct && o.max_tokens != null) { o.max_completion_tokens = o.max_tokens; delete o.max_tokens; }
  return o;
}

/* Yalnız sağlayıcının hata cümlesi okunur: gövdedeki "code": 400 ya da istek kimliği cevap sınırı sanılmasın */
function errText(raw) {
  const s = String(raw || ''); let j; try { j = JSON.parse(s); } catch { return s; }
  const o = Array.isArray(j) ? j[0] : j, m = o?.error?.message ?? (typeof o?.error === 'string' ? o.error : null) ?? o?.message ?? o?.detail;
  return m == null ? '' : typeof m === 'string' ? m : JSON.stringify(m);
}
/* Cümledeki sınır: istenenden küçük, 256 ve üstü en büyük sayı. Model adının parçası olan sayı (llama-3.1-405b, 20241022) ve HTTP kodu sayılmaz. */
const limitIn = (s, n) => Math.max(0, ...(s.match(/(?<![\w.\-/])\d[\d.,_]*(?![\w\-/])/g) || []).map((x) => +x.replace(/[.,_]/g, '')).filter((x) => x >= 256 && x < n && x !== 400 && x !== 422));

/** Red cevabından yeni bir şey öğrenir. body: ayarları değiştirilmemiş ilk gövde, k: bilinenler → yeni bilinenler ya da null (düzeltilecek bir şey yok). */
export function learnFit(body, text, k = null) {
  const s = errText(text), sent = applyFit(body, k), out = { ...(k || {}), drop: [...(k?.drop || [])] }, drop = (f) => { out.drop.push(f); return out; };
  if (sent.max_tokens != null && (/max_tokens['"`]?\s+is not supported/i.test(s) || /use\s+['"`]?max_completion_tokens/i.test(s))) { out.mct = true; return out; }
  if (sent.temperature != null && /temperature/i.test(s)) return drop('temperature');
  if (sent.tool_choice != null && /tool_choice/i.test(s)) return drop('tool_choice');
  if (sent.response_format != null && /response_format|json_(?:object|schema)|json mode/i.test(s)) return drop('response_format');
  const n = sent.max_completion_tokens ?? sent.max_tokens;
  if (n != null && /max_(?:completion_|output_|new_)?tokens|maxOutputTokens|completion tokens|output tokens/i.test(s)) {
    /* "This model supports at most 4096 completion tokens": yazdığı sınıra iner; sayı yoksa ayar hiç gönderilmez (sağlayıcı kendi sınırını kullanır) */
    const cap = limitIn(s, n);
    if (cap) { out.cap = cap; return out; }
    return drop('max_tokens');
  }
  return null;
}

/**
 * send(gövde) → Response. 400 / 422 gelirse gövde düzeltilip en çok üç kez daha denenir; düzeltilecek bir şey yoksa ilk red cevabı okunmamış hâliyle döner.
 * key: adres + model (öğrenilen, sayfa açık kaldıkça bu modele özel saklanır).
 */
export async function sendFit(key, body, send) {
  let k = known.get(key) || null;
  for (let i = 0; ; i++) {
    const res = await send(applyFit(body, k));
    if (res.ok || (res.status !== 400 && res.status !== 422) || i > 2 || typeof res.clone !== 'function') { if (res.ok && k) known.set(key, k); return res; }
    const next = learnFit(body, await res.clone().text().catch(() => ''), k); if (!next) return res;
    k = next; try { await res.body?.cancel?.(); } catch { /* gövde zaten okunmuş */ }
  }
}
export const forgetFit = () => known.clear();
