/* Adım kartında yazılan cevap hangi seçenek? (Kartı app.js çizer: stepCard.) DOM'a dokunmaz, Node'da test edilir. */
import { numberOf } from './onboard.js';

const fold = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Yazılan numara geri alınamayan (danger) bir seçeneği mi gösteriyor? (Kart, sözle yazılmasını ister.) */
export const stepDanger = (text, opts = [], about = '') => { const n = numberOf(text, about); return !!(n && opts[n - 1]?.danger && !opts[n - 1].disabled); };

/** Yazılan ad birden çok seçeneğe mi uyuyor (ör. aynı adlı iki defter)? Hangisi olduğu yazıdan anlaşılmaz: seçilmez, numarası sorulur. */
export const stepTwin = (text, opts = []) => { const t = fold(text); return !!t && opts.filter((o) => !o.disabled && fold(o.label) === t).length > 1; };

/**
 * Yazılan (söylenen) cevap bekleyen sorunun hangi seçeneği? Numara ("2", "ikinci") ya da seçeneğin sözleri (opt.say: dizi).
 * Devre dışı seçenek seçilmez. Bulunamazsa ya da ad birden çok seçeneğe uyuyorsa -1.
 * danger seçeneği (geri alınamayan silme) numarayla seçilmez: sözle yazılmalı ya da dokunulmalıdır.
 * about: kartın sorusu ("Hangi defterde?" → "ikinci defter" numaradır).
 * full: yalnız düğmenin tam adı geçer (kartın ardından başka mesajlar gelmişse numara ve kısa sözler başka bir şeyin cevabı olabilir).
 */
export function stepMatch(text, opts = [], { full = false, about = '' } = {}) {
  const t = fold(text); if (!t && !numberOf(text)) return -1;
  if (stepTwin(text, opts)) return -1;
  if (full) return opts.findIndex((o) => !o.disabled && fold(o.label) === t);
  const n = numberOf(text, about);
  if (n) return n <= opts.length && !opts[n - 1]?.disabled && !opts[n - 1]?.danger ? n - 1 : -1;
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i]; if (o.disabled) continue;
    if ([o.label, ...(o.say || [])].some((w) => fold(w) === t)) return i;
  }
  return -1;
}
