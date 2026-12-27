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

/* Görüntüleyicide açılabilen bağlantı (saf): YouTube videosu ya da doğrudan resim / video / ses dosyası. Yalnız https.
   → { kind: 'youtube' | 'image' | 'video' | 'audio', url, name } ya da null */
const YT_NO = /^[\w-]{11}$/;
const DOSYA = [['image', /\.(?:png|jpe?g|webp|gif|avif)$/i], ['video', /\.(?:mp4|webm|m4v|mov|ogv)$/i], ['audio', /\.(?:mp3|m4a|ogg|oga|opus|wav|flac|aac)$/i]];
export function mediaLink(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const h = u.hostname.toLowerCase().replace(/^(?:www|m|music)\./, ''), p = u.pathname;
  if (h === 'youtu.be' || h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const no = h === 'youtu.be' ? p.slice(1).split('/')[0] : p === '/watch' ? u.searchParams.get('v') : /^\/(?:shorts|embed|live|v)\/([^/]+)/.exec(p)?.[1];
    return YT_NO.test(no || '') ? { kind: 'youtube', url: u.href, name: 'YouTube videosu', yt: no, dik: /^\/shorts\//.test(p), basla: parseInt(u.searchParams.get('t') || u.searchParams.get('start'), 10) || 0 } : null;
  }
  const kind = DOSYA.find(([, rx]) => rx.test(p))?.[0]; if (!kind) return null;
  let name = p.split('/').pop(); try { name = decodeURIComponent(name); } catch { /* bozuk % dizisi olduğu gibi yazılır */ }
  return { kind, url: u.href, name: name.slice(0, 120) };
}
/** Metindeki açılabilen bağlantılar (kod içindekiler ve yinelenenler sayılmaz) */
export function mediaLinks(text, max = 12) {
  const out = []; if (!/https:\/\//i.test(text || '')) return out;
  for (const x of pullLinks(String(text).replace(/```[\s\S]*?(?:```|$)/g, ' ')).links) { const m = mediaLink(x.url); if (m && !out.some((y) => y.url === m.url) && out.push(x.label ? { ...m, name: x.label.slice(0, 120) } : m) >= max) break; }
  return out;
}
