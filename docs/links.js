/* Cevaptaki bağlantılar (saf, Node'da sınanır): [yazı](https://…), <https://…> ve düz https://… Yalnız http(s); `kod` içindekiler dokunulmaz.
   Bağlantının yerine işaret konur; metin biçimlendirildikten sonra işaret <a> olur (adresteki _ ve * yazıyı eğik ya da kalın yapmasın). */
const URL_IN = '(https?:\\/\\/[^\\s()<>"]+(?:\\([^\\s()<>"]*\\)[^\\s()<>"]*)*)';
const RX = new RegExp('`[^`]+`|\\[([^\\]\\n]{1,300})\\]\\(' + URL_IN + '(?:\\s+"[^"\\n]*")?\\)|<(https?:\\/\\/[^\\s<>"]+)>|https?:\\/\\/[^\\s<>"`\\u2018\\u2019\\u201c\\u201d\\u0001\\u0002]+', 'gi');
export const LINK_MARK = /\u0001(\d+)\u0002/g;
/** Düz adresin sonuna yapışan noktalama ve karşılıksız ayraç adresten sayılmaz: "(https://a.b/c)." → https://a.b/c */
export function trimUrl(u) {
  let s = u;
  for (let k = 0; k < 64; k++) {
    const c = s[s.length - 1];
    if (/[.,;:!?'*_~|]/.test(c)) { s = s.slice(0, -1); continue; }
    const o = { ')': '(', ']': '[', '}': '{' }[c];
    if (o && s.split(c).length > s.split(o).length) { s = s.slice(0, -1); continue; }
    break;
  }
  return s;
}
const okUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !!x.hostname; } catch { return false; } };
/* yazısı adres gibi görünen ama başka siteye giden bağlantı: gerçek adresi gösterilir */
const hostOf = (u) => { try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const fakes = (label, url) => { const l = label.trim(); return /^(?:https?:\/\/|www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#:]\S*)?$/i.test(l) && !!hostOf(l) && hostOf(l) !== hostOf(url); };
/** → { text: işaretli metin, links: [{ url, label }] } (label boşsa adresin kendisi yazılır) */
export function pullLinks(s) {
  const links = [];
  const text = String(s ?? '').replace(/[\u0001\u0002]/g, '').replace(RX, (all, label, url, auto) => {
    if (all[0] === '`') return all;
    if (url) return okUrl(url) ? `\u0001${links.push({ url, label: fakes(label, url) ? '' : label.trim() }) - 1}\u0002` : all;
    if (auto) return okUrl(auto) ? `\u0001${links.push({ url: auto, label: '' }) - 1}\u0002` : all;
    /* adrese yapışan Türkçe ek: https://ornek.com'u */
    const bare = trimUrl(all.replace(/'[a-zçğıöşü]{1,6}$/i, '')); return okUrl(bare) ? `\u0001${links.push({ url: bare, label: '' }) - 1}\u0002${all.slice(bare.length)}` : all;
  });
  return { text, links };
}
