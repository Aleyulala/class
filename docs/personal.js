/* Kişiselleştirme ve yeni cihaza geçiş (saf, Node'da sınanır): kısayollar, rozet stili, titreşim profili, geçiş listesi komutları.
   Dürüst sınırlar: web uygulaması kilit ekranına widget koyamaz; yüklü uygulamada simgeye uzun basınca çıkan kısayollar sabittir
   (manifest). Uygulama simgesindeki rozet yalnız sayı ya da nokta olabilir (emoji yalnız sekme başlığında). Titreşim Android
   Chrome'da çalışır; iPhone Safari desteklemez. */
import { fold } from './translate-chat.js';

const clean = (s) => String(s || '').replace(/^[\s"'“”‘’«»:;,.\-–—]+|[\s"'“”‘’«»;,.\-–—]+$/g, '').replace(/\s+/g, ' ').trim();
const norm = (s) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* ---------- kısayollar: kısa bir ad yazınca uzun bir komut çalışır ---------- */
export function shortcutAdd(list, name, cmd, now = Date.now()) {
  const n = clean(name), c = clean(cmd);
  if (n.length < 2 || n.length > 30) throw new Error('Kısayol adı 2–30 harf olmalı.');
  if (c.length < 2) throw new Error('Kısayolun çalıştıracağı komutu yaz.');
  if (norm(c) === norm(n)) throw new Error('Kısayol kendini çağıramaz.');
  if (!/\p{L}/u.test(n) || /^(?:tamam|evet|hayir|olur|iptal|vazgec|kapat|devam|bitti|geri|sil|ac|dur|durdur)$/.test(norm(n))) throw new Error(`“${n}” sohbet kartlarında cevap olarak kullanılıyor; başka bir ad seç.`);
  const xs = (list || []).filter((x) => norm(x.name) !== norm(n));
  return [...xs, { name: n, cmd: c, at: now }].slice(-40);
}
export const shortcutDel = (list, name) => (list || []).filter((x) => norm(x.name) !== norm(name));
/** Yazılan mesajın tamamı bir kısayol adı mı → komut */
export function shortcutFind(list, t) {
  const q = norm(t); if (!q || q.length > 30) return null;
  return (list || []).find((x) => norm(x.name) === q) || null;
}

/* ---------- rozet ---------- */
export const BADGE_STYLES = {
  number: { id: 'number', label: 'Sayı', sub: 'simgede okunmamış cevap sayısı (3)' },
  dot: { id: 'dot', label: 'Nokta', sub: 'simgede yalnız bir nokta, sayı yok' },
  emoji: { id: 'emoji', label: 'Emoji', sub: 'sekme başlığında 💬 3 (simge rozeti emoji gösteremez)' },
  off: { id: 'off', label: 'Kapalı', sub: 'rozet yok' },
};
/** Stil + okunmamış sayısı → { app: sayı | 'dot' | 'clear', title: sekme başlığı öneki } */
export function badgeView(style, n) {
  const k = Math.max(0, Math.floor(Number(n) || 0));
  if (!k || style === 'off') return { app: 'clear', title: '' };
  if (style === 'dot') return { app: 'dot', title: '• ' };
  if (style === 'emoji') return { app: 'clear', title: `💬 ${k > 99 ? '99+' : k} · ` };
  return { app: k, title: `(${k > 99 ? '99+' : k}) ` };
}

/* ---------- titreşim ---------- */
export const VIBES = {
  short: { id: 'short', label: 'Kısa', pattern: [40] },
  double: { id: 'double', label: 'Çift', pattern: [40, 90, 40] },
  long: { id: 'long', label: 'Uzun', pattern: [320] },
  heart: { id: 'heart', label: 'Kalp atışı', pattern: [70, 110, 70, 500, 70, 110, 70] },
  off: { id: 'off', label: 'Kapalı', pattern: [] },
};
const VIBE_WORDS = { short: /^(?:kisa|tek|hafif)$/, double: /^(?:cift|iki|ikili)$/, long: /^(?:uzun|guclu)$/, heart: /^(?:kalp|kalp atisi|nabiz)$/, off: /^(?:kapali|kapat|yok|sessiz)$/ };
export const vibeId = (w) => Object.keys(VIBE_WORDS).find((k) => VIBE_WORDS[k].test(norm(w))) || '';
export const vibeMs = (p) => (p || []).reduce((a, b) => a + b, 0);
const BADGE_WORDS = { number: /^(?:sayi|rakam|numara)$/, dot: /^(?:nokta|isaret)$/, emoji: /^(?:emoji)$/, off: /^(?:kapali|kapat|yok)$/ };
export const badgeId = (w) => Object.keys(BADGE_WORDS).find((k) => BADGE_WORDS[k].test(norm(w))) || '';

/* ---------- sohbet komutları ---------- */
/** → { kind: 'sc-add'|'sc-list'|'sc-del'|'badge'|'vibe'|'migrate'|'home', … } */
export function personalIntent(t) {
  const r = String(t || '').replace(/\s+/g, ' ').replace(/[.!?…]+$/g, '').trim();
  if (!r || r.length > 200) return null;
  const s = fold(r); const g = (m, i) => (m.indices?.[i] ? clean(r.slice(...m.indices[i])) : '');
  let m = s.match(/^(?:kisayol|makro)\s+(?:ekle|olustur|tanimla|yap)(?:\s*[:\-–]?\s*(.+?)\s*(?:=|→|->)\s*(.+))?$/d);
  if (m) return { kind: 'sc-add', name: g(m, 1), cmd: g(m, 2) };
  m = s.match(/^(.{2,30}?)\s+kisayolu\s*[:=]\s*(.+)$/d); if (m) return { kind: 'sc-add', name: g(m, 1), cmd: g(m, 2) };
  if (/^(?:kisayollar(?:im|imi)?|makrolar(?:im)?)(?:\s+(?:goster|listele|neler))?$|^kisayollari\s+(?:goster|listele)$/.test(s)) return { kind: 'sc-list' };
  m = s.match(/^(?:kisayol\s+sil)(?:\s*[:\-–]?\s*(.+))?$|^(.+?)\s+kisayolunu\s+sil$/d); if (m) return { kind: 'sc-del', name: g(m, 1) || g(m, 2) };
  if (/^(?:ana\s+ekran|kilit\s+ekrani|uygulama\s+simgesi)\s+(?:kisayol(?:lari|u)?|widget(?:i|lari)?|araci)(?:\s+(?:ekle|nasil|var\s*mi))?$|^widget(?:\s+ekle)?$/.test(s)) return { kind: 'home' };
  m = s.match(/^(?:rozet(?:\s+stili|\s+bicimi|\s+turu)?|bildirim\s+rozeti)(?:\s*[:\-–]?\s*(?:ni|i)?\s*(sayi|rakam|numara|nokta|isaret|emoji|kapali|kapat|yok))?(?:\s+(?:yap|olsun|sec))?$/d);
  if (m) return { kind: 'badge', set: m[1] ? badgeId(m[1]) : '' };
  m = s.match(/^rozeti\s+(sayi|nokta|emoji|kapali)\s+(?:yap|olsun)$|^rozeti\s+(kapat)$/); if (m) return { kind: 'badge', set: badgeId(m[1] || m[2]) };
  if (/^rozeti\s+(?:dene|sina|test\s+et)$|^rozet\s+(?:testi|dene)$/.test(s)) return { kind: 'badge', test: true };
  m = s.match(/^titresim(?:\s+profili|\s+ayari|\s+deseni)?(?:\s*[:\-–]?\s*(kisa|tek|hafif|cift|iki|ikili|uzun|guclu|kalp|kalp atisi|nabiz|kapali|kapat|yok|sessiz))?(?:\s+(?:yap|olsun|sec))?$/);
  if (m) return { kind: 'vibe', set: m[1] ? vibeId(m[1]) : '' };
  m = s.match(/^titresimi\s+(kisa|cift|uzun|kalp|kalp atisi)\s+(?:yap|olsun)$|^titresimi\s+(kapat)$/); if (m) return { kind: 'vibe', set: vibeId(m[1] || m[2]) };
  if (/^titresimi\s+(?:dene|test\s+et|sina)$|^titresim\s+(?:testi|dene)$/.test(s)) return { kind: 'vibe', test: true };
  if (/^(?:yeni\s+(?:cihaza|telefona|bilgisayara)\s+(?:gec|gecis|geciyorum|tasin|aktar)(?:is)?|(?:cihaz|telefon|bilgisayar)\s+degistir(?:ecegim|iyorum)?|(?:hesabimi|verilerimi|oturumumu|her\s*seyi)\s+(?:tasi|aktar)|tasinma\s+(?:listesi|kontrol\s+listesi)|gecis\s+(?:listesi|kontrol\s+listesi))$/.test(s)) return { kind: 'migrate' };
  return null;
}

/** Geçiş listesi (gerçek durumdan). st: { counts:{notebooks,sources,notes,outputs}, keyProviders:[ad], models:[{name,bytes}], shortcuts, agents } */
export function migrateSteps(st = {}) {
  const c = st.counts || {};
  const recs = (c.notebooks || 0) + (c.sources || 0) + (c.notes || 0) + (c.outputs || 0);
  const steps = [
    { id: 'backup', title: 'Yedeği indir', text: `Yedek dosyası (.json) ${c.notebooks || 0} defter, ${c.sources || 0} kaynak, ${c.notes || 0} not, ${c.outputs || 0} çıktı ve sohbetlerin yazılarını taşır (sohbetteki görsel, ses ve video dosyaları yedeğe girmez); mini ajanlar, kısayollar ve ayarlar (tema, motor, bellek profili, rozet, titreşim) da içindedir.`, empty: !recs },
    { id: 'keys', title: 'API anahtarları', text: st.keyProviders?.length ? `Güvenlik için anahtarlar yedeğe girmez. Yeni cihazda yeniden gir: ${st.keyProviders.join(', ')}.` : 'Kayıtlı API anahtarı yok; taşınacak bir şey yok.' },
    { id: 'models', title: 'İndirilen modeller', text: st.models?.length ? `Modeller yedeğe girmez (çok büyükler). Yeni cihazda ilk kullanımda yeniden iner: ${st.models.map((x) => x.name).join(', ')}.` : 'Bu cihazda indirilmiş model yok.' },
    { id: 'restore', title: 'Yeni cihazda', text: 'Class’ı aç → Ayarlar → Veri ve yedek → “Yedeği yükle” ile bu dosyayı seç. Yükleyince defterlerin ve ayarların gelir.' },
    { id: 'old', title: 'Eski cihaz', text: 'Yeni cihazda her şeyi gördükten sonra istersen eski cihazda Ayarlar → Veri ve yedek’ten verileri silebilirsin. Class bunu kendiliğinden yapmaz.' },
  ];
  return steps;
}
/** Yedeğe girecek ayarlar: gizli bilgiler (API anahtarları, anahtar havuzu) çıkarılır */
export function safeSettings(cfg = {}) {
  const o = JSON.parse(JSON.stringify(cfg || {}));
  /* her derinlikte: adı anahtar / token / parola gibi olan alanlar ve "sk-…", "AIza…", "gsk_…" biçimli değerler atılır */
  const SECRET_K = /key|token|secret|password|parola|sifre|auth/i;
  const SECRET_V = /^(?:sk-|AIza|gsk_|hf_|xai-|sk_|pk_|Bearer\s)/;
  const walk = (x) => {
    if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) { if (typeof x[i] === 'string' && SECRET_V.test(x[i])) x.splice(i, 1); else walk(x[i]); } return; }
    if (!x || typeof x !== 'object') return;
    for (const k of Object.keys(x)) { if (SECRET_K.test(k) || (typeof x[k] === 'string' && SECRET_V.test(x[k]))) delete x[k]; else walk(x[k]); }
  };
  walk(o);
  return o;
}
