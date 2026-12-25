/* Hata metinleri — sohbete ham İngilizce sunucu mesajı ya da "HTTP 400" gibi kod yazmak yerine
   ne olduğunu ve ne yapılacağını düz Türkçe söyler. Ham mesaj kaybolmaz: "Teknik ayrıntı" olarak
   ayrıca döner (anahtar ve anahtar benzeri dizeler gizlenir). Saf modül: DOM yok, Node testleriyle sınanır. */
import { serverId, serverName } from './providers.js';
import { SECRET_RX } from './chatcmd.js';

const SECRET = [/AIza[0-9A-Za-z_-]{20,}/g, /sk-(?:or-|ant-|proj-)?[A-Za-z0-9_-]{16,}/g, /gsk_[A-Za-z0-9]{16,}/g, /Bearer\s+\S+/gi, ...SECRET_RX.map(([, rx]) => new RegExp(rx.source, 'g'))];
/* key: kayıtlı sunucu anahtarı; kısa olabilir, kimi sunucu hata mesajında geri yazar */
export const hide = (s, key) => SECRET.reduce((t, rx) => t.replace(rx, '[gizli]'), String(s || '').split(key || '\0').join('[gizli]')).replace(/([?&]key=)[^&\s]+/gi, '$1[gizli]');
const TR_CHARS = /[çğıöşüÇĞİÖŞÜ]/;

/** Cevabı veren: "Tarayıcıdaki model", "Class sunucusu", "Ollama", "LM Studio", "Yerel sunucu" */
export const serviceName = ({ provider = '', base = '', kind = '' } = {}) => ({ wllama: 'Tarayıcıdaki model', server: 'Class sunucusu' })[kind] || (provider || base ? serverName({ provider, base }) : 'Model');

/** Hatayı sınıflar: aborted | far (yerel değil, istek gönderilmedi) | local (Class sunucusu yok) | network | busy | key | long | model | server | badreq | plain | unknown */
export function errorKind(e = {}) {
  const status = Number(e.status) || 0; const code = String(e.code || ''); const msg = String(e.message || e || '');
  const s = `${code} ${msg}`;
  if (/^(ABORTED|AbortError)$/.test(code) || e.name === 'AbortError') return 'aborted';
  if (code === 'NOT_LOCAL') return 'far';
  if (/GATEWAY_OFFLINE|PYTHON_RUNTIME_MISSING/.test(code)) return 'local';
  if (code === 'NETWORK_ERROR' || (!status && /failed to fetch|networkerror|network ?error|load failed|network request failed|fetch failed|err_[a-z_]+|econnrefused|enotfound/i.test(s))) return 'network';
  if (status === 429 || /QUOTA_EXCEEDED|RATE_LIMITED|quota|rate.?limit|too many requests|server busy|loading model/i.test(s)) return 'busy';
  if (status === 401 || status === 403 || /MISSING_API_KEY|AUTH_ERROR|API_KEY_INVALID|api.?key|unauthori[sz]ed|authentication/i.test(s)) return 'key';
  if (status === 413 || /context.?length|maximum context|too long|token limit|exceeds the (maximum|limit|available context)|exceed_context_size|context (size|window)|PAYLOAD_TOO_LARGE/i.test(s)) return 'long';
  if (status === 404 || /model_not_found|model\b.{0,160}\bnot found|does not exist|no such model|unknown model|invalid model|no models? loaded|modelini bulamadı/i.test(s)) return 'model';
  if (status >= 500 || /UPSTREAM_ERROR|INTERNAL_ERROR|TIMEOUT|overloaded|unavailable|bad gateway|internal (server )?error|timed? ?out/i.test(s)) return 'server';
  if (status === 400) return 'badreq';
  if (!status && !code && TR_CHARS.test(msg)) return 'plain';
  return 'unknown';
}

/* bağlı sunucuya ulaşılamıyor: kapalı ya da tarayıcıya izin vermiyor (CORS) */
const DOWN = {
  ollama: 'Bilgisayarında Ollama’nın açık olduğuna bak, sonra yeniden dene. Açıksa bu siteye izin vermeli (OLLAMA_ORIGINS); “sunucu seç” yazınca nasıl yapılacağını söylerim.',
  lmstudio: 'LM Studio’da yerel sunucuyu başlat ve sunucu ayarlarından CORS’u aç, sonra yeniden dene.',
  other: 'Bilgisayarındaki programın açık olduğuna bak; tarayıcıdan erişime (CORS) izin vermeli. Adresi değiştirmek için “sunucu seç” yaz.',
};
/**
 * Okunur hata: { kind, title, fix, detail }.
 * ctx: { kind (motor türü; 'gateway': GodMode'un Class sunucusu üzerinden sorduğu yerel sunucu), provider, base, model, key (gizlenecek sunucu anahtarı), who (hazır ad), godmode (bool) }
 */
export function explainError(e, ctx = {}) {
  const err = e && typeof e === 'object' ? e : { message: String(e ?? '') };
  let kind = errorKind(err);
  /* Class sunucusu üzerinden giden istekte bağlantı / 403 / 404 / 5xx: sorun sunucunun kendisidir (ör. GitHub Pages'te sunucu yok) */
  if (ctx.kind === 'server' && ['network', 'key', 'model', 'server', 'unknown'].includes(kind)) kind = 'local';
  const who = ctx.who || serviceName(ctx), msg = String(err.message || ''), status = Number(err.status) || 0;
  const gw = ctx.kind === 'gateway'; /* tarayıcı izni (CORS), "sunucu seç" ve sohbetin model listesi bu yolda işe yaramaz */
  const pick = gw ? 'Modeli o programda indir, sonra yeniden dene.' : ctx.kind === 'openai' ? 'Sohbete “modelleri listele” yaz, listeden birini seç.' : 'Sohbete “model seç” yaz, listeden birini seç.';
  const T = {
    aborted: ['Durduruldu.', ''],
    plain: [msg, ''],
    far: [msg, /model seç/.test(msg) ? '' : 'Cihazında çalışan bir model için “model seç” yaz.'],
    local: ['Class sunucusu çalışmıyor.', 'Bu iş bilgisayarda çalışan Class sunucusunu ister. Sunucu kapalıysa açıp sayfayı yenile; açıksa biraz bekleyip yeniden dene.'],
    network: ['wllama', 'demo', 'none'].includes(ctx.kind) ? ['Bağlantı kurulamadı.', 'İnternet bağlantını denetle, sonra yeniden dene.'] : [`${who} kapalı ya da ulaşılamıyor.`, gw ? 'Programın bilgisayarında açık olduğuna bak, sonra yeniden dene.' : DOWN[serverId(ctx)]],
    busy: [`${who} şu an meşgul.`, 'Başka bir işi bitiriyor ya da modeli hâlâ yüklüyor olabilir. Biraz bekleyip yeniden dene.'],
    key: [`${who} anahtarı eksik ya da yanlış.`, gw ? '' : 'Sohbete “sunucu anahtarı kaydet” yazıp o sunucunun anahtarını kaydet.'],
    long: ['Soru, son mesajlar ya da seçili kaynaklar bu model için çok uzun.', 'Soruyu kısalt ya da Kaynaklar’dan daha az kaynak seç. Sürerse “yeni sohbet” yazıp temiz bir sohbette sor.'],
    model: [ctx.model ? `“${ctx.model}” modeli ${who} tarafında bulunamadı.` : `İstenen model ${who} tarafında bulunamadı.`, pick],
    server: [`${who} şu an yanıt veremiyor.`, 'Sunucu programı hata verdi ya da çok yavaş kaldı. Biraz sonra yeniden dene; sürerse programı yeniden başlat ya da daha küçük bir model seç.'],
    badreq: [`${who} isteği kabul etmedi.`, gw ? '' : `Seçili model bu isteğe uymuyor olabilir. ${pick}`],
    unknown: ['Yanıt alınamadı.', gw ? 'Yeniden dene.' : 'Yeniden dene; sürerse başka bir model seç (“model seç” yaz).'],
  };
  const [title, fix] = T[kind];
  return { kind, title, fix: [fix, ctx.godmode && !['aborted', 'plain'].includes(kind) ? 'Bu modeli çıkarmak için “godmode modelleri: …” yaz.' : ''].filter(Boolean).join(' '),
    detail: ['plain', 'far', 'aborted'].includes(kind) ? '' : hide([status ? `HTTP ${status}` : '', err.code && !/^HTTP_/.test(err.code) ? String(err.code) : '', msg].filter(Boolean).join(' · '), ctx.key).slice(0, 400) };
}

/** Sohbet mesajı için markdown: kalın başlık + ne yapılacağı. */
export const errorMarkdown = (x) => [`**${x.title}**`, x.fix].filter(Boolean).join('\n\n');
