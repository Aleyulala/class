/* Markdown listeleri (app.js md() kullanır; DOM'a dokunmaz): girintiye göre iç içe geçer, numara metinde yazanla başlar.
   Araya giren alt madde, boş satır ya da kod kutusu numarayı baştan başlatmaz ("1. … • … 2. …"). */
const ITEM = /^([ \t]*)(?:[-*•]|(\d{1,9})[.)])\s+(.*)$/;
export const indentOf = (l) => { let n = 0; for (const c of l) { if (c === ' ') n++; else if (c === '\t') n += 4 - (n % 4); else break; } return n; };
export const isItem = (l) => ITEM.test(l);

/** inline: satır içi biçimi HTML'e çeviren işlev. Her işlev eklenecek HTML'i döndürür. */
export function createLists(inline) {
  const L = []; let gap = false; /* L: açık listeler { t, in: girinti, n: son numara } — hepsinin son maddesi açıktır */
  const pop = () => `</li></${L.pop().t}>`;
  const close = () => { let h = ''; while (L.length) h += pop(); gap = false; return h; };
  /* girintisi verilen içerik hangi maddeye ait: daha derindeki listeler kapanır */
  const into = (ind) => { let h = ''; while (L.length && ind < L.at(-1).in + 2) h += pop(); return h; };
  return {
    get open() { return L.length > 0; }, close, into,
    blank() { gap = L.length > 0; },
    /** Maddenin devamı olan satır (into'dan sonra, liste hâlâ açıksa) */
    text(s) { const h = gap ? `<p>${inline(s)}</p>` : `<br>${inline(s)}`; gap = false; return h; },
    item(line) {
      const m = ITEM.exec(line), ind = indentOf(m[1]), t = m[2] ? 'ol' : 'ul', num = m[2] ? +m[2] : 0; let h = ''; gap = false;
      while (L.length > 1 && ind < L.at(-1).in - 1) h += pop();
      if (L.length && ind < L.at(-1).in + 2 && L.at(-1).t !== t) h += pop();
      const top = L.at(-1);
      if (top && ind < top.in + 2) { /* aynı liste: yazılan numara ileriyse o gösterilir, "1. 1. 1." yazılmışsa sayı kendisi artar */
        const n = Math.max(num, top.n + 1), jump = t === 'ol' && n !== top.n + 1; top.n = n; top.in = Math.min(top.in, ind);
        return `${h}</li><li${jump ? ` value="${n}"` : ''}>${inline(m[3])}`;
      }
      L.push({ t, in: ind, n: num }); return `${h}<${t}${num > 1 || (t === 'ol' && num === 0) ? ` start="${num}"` : ''}><li>${inline(m[3])}`;
    },
  };
}
