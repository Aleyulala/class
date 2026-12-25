/* Sohbet listesi (v2.1.33) — saf yardımcılar; Node'da sınanır (tests/chatlist.test.mjs).
   Sohbetin adı: kullanıcı verdiyse o ad (ilk mesajın chatName alanında durur; Konular'a taşınınca, açılınca ve yedekte onunla gider),
   vermediyse ilk gerçek soru. */
import { foldTr } from './compact.js';

export const NAME_MAX = 60;
const line = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
/** Verilen ad: tek satır, iki ucundaki tırnaklar atılır, en çok NAME_MAX harf. */
export const cleanName = (t) => line(line(t).replace(/^["'“”‘’«»]+|["'“”‘’«»]+$/g, '')).slice(0, NAME_MAX).trim();
/** Sohbete verilmiş ad ('': verilmemiş). */
export const nameOf = (msgs) => (msgs || []).find((m) => m?.chatName)?.chatName || '';
/** Adı kaydedilecek ilk mesaja yazar, ötekilerden kaldırır: ilk mesaj silinince ya da eski bölüm Konular'a gidince ad sıradakine geçer. */
export function stampName(msgs, name) {
  const first = (msgs || []).find((m) => m && !m.card && !m.live);
  for (const m of msgs || []) if (m?.chatName && (m !== first || !name)) delete m.chatName;
  if (first && name && first.chatName !== name) first.chatName = name;
  return first || null;
}
const plain = (t) => line(String(t || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>|~]+/g, ''));
/** Sohbetin adı. Uygulama komutu ("koyu temaya geç") ada yazılmaz; yalnız komut varsa ilki yazılır.
    Hiç soru yoksa (karşılama mesajı) ilk mesajın ilk cümlesi, biçim işaretleri olmadan. */
export function chatTitle(msgs) {
  const own = nameOf(msgs); if (own) return own;
  const mine = (msgs || []).filter((m) => m?.role === 'user' && line(m.text)), u = mine.find((m) => !m.cmd) || mine[0];
  if (u) return line(u.text).slice(0, 80);
  return firstLine((msgs || []).find((m) => plain(m?.text))?.text) || 'Sohbet';
}

/** Cevabın ilk cümlesi, biçim işaretleri olmadan; eski sürümün "**Merhaba, ben Class.** Kaynak…" diye kaydettiği adlar da bununla düzelir. */
export const firstLine = (t) => plain(t).split(/(?<=[.!?…])\s/)[0].slice(0, 80);

/** Günün saatine göre selam. */
export const greet = (h = new Date().getHours()) => (h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar');

const DAY = 864e5, mid = (t) => new Date(t).setHours(0, 0, 0, 0);
/** Listeyi yeniden eskiye sıralar ve gün başlıklarına ayırır: [{ t: 'Bugün', rows }]. Boş başlık gelmez. */
export function groupChats(list, now = Date.now()) {
  const d0 = mid(now), names = ['Bugün', 'Dün', 'Son 7 gün', 'Son 30 gün', 'Daha eski'], out = names.map((t) => ({ t, rows: [] }));
  for (const x of [...(list || [])].sort((a, b) => (b.at || 0) - (a.at || 0))) {
    const n = Math.round((d0 - mid(x.at || 0)) / DAY); /* yaz saati geçişinde gün 23 ya da 25 saattir: yuvarlanır */
    out[n <= 0 ? 0 : n === 1 ? 1 : n < 7 ? 2 : n < 30 ? 3 : 4].rows.push(x);
  }
  return out.filter((g) => g.rows.length);
}

/** Sohbetlerin adında ve mesajlarında arar; yazılan bütün sözcükler aynı adda ya da aynı mesajda geçmelidir.
    list: [{ id, title, at, n, msgs }]. Dönen: [{ id, title, at, n, fid (açık sohbette), snip, mid }] (snip, mid: mesajda bulunduysa parçası ve kimliği), adında geçenler önce, sonra yeniden eskiye. */
export function findChats(list, q, { max = 50 } = {}) {
  const words = foldTr(line(q)).split(' ').filter(Boolean); if (!words.length) return [];
  const has = (t) => { const f = foldTr(t); return words.every((w) => f.includes(w)); }, hit = [];
  for (const c of list || []) {
    /* uygulamaya verilen komutlar ("sohbetlerde mercimek ara") ve cevapları aranmaz: her arama bir sonrakinde kendini bulmasın */
    const inT = has(c.title || ''), m = inT ? null : (c.msgs || []).find((x) => x?.text && !x.live && !x.card && !x.cmd && x.via !== 'Jarvis' && has(x.text)); if (!inT && !m) continue;
    let snip = '';
    if (m) { const t = plain(m.text), k = foldTr(t).indexOf(words[0]), from = Math.max(0, k - 24); snip = (from ? '…' : '') + t.slice(from, from + 90).trim() + (from + 90 < t.length ? '…' : ''); }
    hit.push({ id: c.id, title: c.title, at: c.at, n: c.n, ...(c.fid != null ? { fid: c.fid } : {}), ...(m ? { snip, mid: m.id } : {}), inT });
  }
  return hit.sort((a, b) => b.inT - a.inT || (b.at || 0) - (a.at || 0)).slice(0, max).map(({ inT, ...x }) => x);
}
