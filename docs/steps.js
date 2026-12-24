/* Adım adım soru akışı (sohbet kartları): her an tek soru sorulur, cevap verilince sıradaki gelir.
   Bu dosya yalnız karar verir (hangi soru, hangi taraf); kartı app.js çizer. DOM'a dokunmaz, Node'da test edilir.

   Taraf durumu (app.js sideState): { local: { ok }, ai: { ok }, cur, demo }
     ok: 'yes' hazır · 'prep' hazırlanabilir (önbellekteki GGUF, kayıtlı anahtar) · '' bağlı değil · 'none' bu iş için yok */
import { numberOf } from './onboard.js';

export const SIDES = ['local', 'ai'];
export const usable = (s) => s?.ok === 'yes' || s?.ok === 'prep';

/**
 * Onaydan sonra ne olacak?
 *  how: 'ok' (tamam) | 'local' | 'ai'   pref: bu iş için daha önce seçilen taraf (CFG.route[iş])
 *  → { act: 'run', side }   o tarafla başla ('demo' = deneme motoru)
 *  → { act: 'ask' }         iki taraf da kullanılabilir ve önceki seçim yok: "Kim yapsın?" sorulur
 *  → { act: 'need', side }  seçilen taraf (ya da hiçbiri: side '') hazır değil: "Ne yapalım?" sorulur
 *  → { act: 'none', side }  bu iş için o taraf hiç yok (ör. müzik için yapay zekâ)
 */
export function sideDecision({ how = 'ok', st, pref = '' } = {}) {
  if (!st) return { act: 'need', side: '' };
  if (how === 'local' || how === 'ai') {
    const s = st[how];
    if (s?.ok === 'none') return { act: 'none', side: how };
    return usable(s) ? { act: 'run', side: how } : { act: 'need', side: how };
  }
  const ok = SIDES.filter((x) => usable(st[x]));
  if (ok.length === 2) return ok.includes(pref) ? { act: 'run', side: pref } : { act: 'ask' };
  if (ok.length === 1) return { act: 'run', side: ok[0] };
  if (st.demo) return { act: 'run', side: 'demo' };
  const only = SIDES.filter((x) => st[x]?.ok !== 'none');
  return { act: 'need', side: only.length === 1 ? only[0] : '' };
}

/** "Kim yapsın?" sorusunda önerilen taraf: önceki seçim → şu an çalışan → hazır olan (önce ajan) → hazırlanabilen */
export function recommendedSide(st, pref = '') {
  if (!st) return '';
  if (pref && usable(st[pref])) return pref;
  if (st.cur && st[st.cur]?.ok === 'yes') return st.cur;
  for (const x of SIDES) if (st[x]?.ok === 'yes') return x;
  for (const x of SIDES) if (st[x]?.ok === 'prep') return x;
  return '';
}

const fold = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Yazılan numara geri alınamayan (danger) bir seçeneği mi gösteriyor? (Kart, sözle yazılmasını ister.) */
export const stepDanger = (text, opts = []) => { const n = numberOf(text); return !!(n && opts[n - 1]?.danger && !opts[n - 1].disabled); };

/** Yazılan ad birden çok seçeneğe mi uyuyor (ör. aynı adlı iki defter)? Hangisi olduğu yazıdan anlaşılmaz: seçilmez, numarası sorulur. */
export const stepTwin = (text, opts = []) => { const t = fold(text); return !!t && opts.filter((o) => !o.disabled && fold(o.label) === t).length > 1; };

/**
 * Yazılan (söylenen) cevap bekleyen sorunun hangi seçeneği? Numara ("2", "ikinci") ya da seçeneğin sözleri (opt.say: dizi).
 * Devre dışı seçenek seçilmez. Bulunamazsa ya da ad birden çok seçeneğe uyuyorsa -1.
 * danger seçeneği (geri alınamayan silme) numarayla seçilmez: sözle yazılmalı ya da dokunulmalıdır.
 * full: yalnız düğmenin tam adı geçer (kartın ardından başka mesajlar gelmişse numara ve kısa sözler başka bir şeyin cevabı olabilir).
 */
export function stepMatch(text, opts = [], { full = false } = {}) {
  const t = fold(text); if (!t && !numberOf(text)) return -1;
  if (stepTwin(text, opts)) return -1;
  if (full) return opts.findIndex((o) => !o.disabled && fold(o.label) === t);
  const n = numberOf(text);
  if (n) return n <= opts.length && !opts[n - 1]?.disabled && !opts[n - 1]?.danger ? n - 1 : -1;
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i]; if (o.disabled) continue;
    if ([o.label, ...(o.say || [])].some((w) => fold(w) === t)) return i;
  }
  return -1;
}
