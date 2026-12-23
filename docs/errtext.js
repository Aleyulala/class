/* Hata metinleri — sohbete ham İngilizce API mesajı ya da "HTTP 400" gibi kod yazmak yerine
   ne olduğunu ve ne yapılacağını düz Türkçe söyler. Ham mesaj kaybolmaz: "Teknik ayrıntı" olarak
   ayrıca döner (anahtar benzeri dizeler gizlenir). Saf modül: DOM yok, Node testleriyle sınanır. */
import { PROVIDER_PRESETS, isLocalBase } from './providers.js';

const SECRET = [/AIza[0-9A-Za-z_-]{20,}/g, /sk-(?:or-|ant-|proj-)?[A-Za-z0-9_-]{16,}/g, /gsk_[A-Za-z0-9]{16,}/g, /Bearer\s+\S+/gi];
const hide = (s) => SECRET.reduce((t, rx) => t.replace(rx, '[gizli]'), String(s || '')).replace(/([?&]key=)[^&\s]+/gi, '$1[gizli]');
const TR_CHARS = /[çğıöşüÇĞİÖŞÜ]/;

/** Sağlayıcı kimliği / adresinden okunur ad: "Gemini", "OpenRouter", "Ollama"… */
export function serviceName({ provider = '', base = '', kind = '' } = {}) {
  if (kind === 'wllama') return 'Tarayıcıdaki model';
  if (kind === 'server') return 'Class yerel sunucusu';
  const p = PROVIDER_PRESETS.find((x) => x.id === provider) || PROVIDER_PRESETS.find((x) => x.base && base && base.startsWith(x.base));
  if (p && p.id !== 'other') return p.name.replace(/\s*\(.*\)\s*$/, '');
  try { return new URL(base).host || 'Model servisi'; } catch { return provider || 'Model servisi'; }
}

/** Hatayı sınıflar. Dönen tür: network | key | region | perm | model | credit | quota | long | safety | server | local | badreq | plain | unknown */
export function errorKind(e = {}) {
  const status = Number(e.status) || 0; const code = String(e.code || ''); const msg = String(e.message || e || '');
  const s = `${code} ${msg}`;
  if (/^(ABORTED|AbortError)$/.test(code) || e.name === 'AbortError') return 'aborted';
  if (/GATEWAY_OFFLINE|PYTHON_RUNTIME_MISSING/.test(code)) return 'local';
  if (/location is not supported|not available in your (country|region)|unsupported_country|user location/i.test(s)) return 'region';
  if (status === 402 || /insufficient credits|requires more credits|payment required/i.test(s)) return 'credit';
  if (status === 429 || /QUOTA_EXCEEDED|RATE_LIMITED|RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests/i.test(s)) return 'quota';
  if (status === 401 || /MISSING_API_KEY|AUTH_ERROR|API_KEY_INVALID|api key not valid|invalid api.?key|incorrect api key|no auth credentials|unauthori[sz]ed|invalid x-api-key|authentication|missing.{0,20}(api.?)?key/i.test(s)) return 'key';
  if (status === 413 || /context.?length|maximum context|too long|token limit|exceeds the (maximum|limit|available context)|exceed_context_size|context (size|window)|PAYLOAD_TOO_LARGE/i.test(s)) return 'long';
  if (/\bSAFETY\b|blocked|content.?policy|moderation|flagged/i.test(s)) return 'safety';
  if (status === 403 || /PERMISSION_DENIED|permission|forbidden|not allowed/i.test(s)) return 'perm';
  if (status === 404 || /model_not_found|is not found|not found for api|does not exist|no such model|unknown model|invalid model/i.test(s)) return 'model';
  if (status >= 500 || /UPSTREAM_ERROR|INTERNAL_ERROR|TIMEOUT|overloaded|unavailable|bad gateway|internal (server )?error|timed? ?out/i.test(s)) return 'server';
  if (!status && /failed to fetch|networkerror|network ?error|load failed|network request failed|fetch failed|err_[a-z_]+|econnrefused|enotfound|NETWORK_ERROR/i.test(s)) return 'network';
  if (status === 400) return 'badreq';
  if (!status && !code && TR_CHARS.test(msg)) return 'plain';
  return 'unknown';
}

/**
 * Okunur hata: { kind, title, fix, detail }.
 * ctx: { provider, base, kind (motor türü), model, fallback (denenen yedek model), who (hazır ad), godmode (bool) }
 */
export function explainError(e, ctx = {}) {
  const err = e && typeof e === 'object' ? e : { message: String(e ?? '') };
  let kind = errorKind(err);
  /* Class sunucusu üzerinden giden istekte bağlantı / 404 / 5xx: sorun sunucunun kendisidir (ör. GitHub Pages'te sunucu yok) */
  if (ctx.kind === 'server' && ['network', 'model', 'server', 'unknown'].includes(kind)) kind = 'local';
  const who = ctx.who || serviceName(ctx);
  const local = ctx.kind === 'wllama' || ctx.kind === 'server' || (ctx.base && isLocalBase(ctx.base));
  const preset = PROVIDER_PRESETS.find((x) => x.id === ctx.provider);
  const keyCmd = preset && preset.key ? `“${preset.id} anahtarımı kaydet”` : '“anahtarımı kaydet”';
  const keySite = preset?.key ? ` Yeni anahtarı ${preset.key} adresinden alabilirsin.` : '';
  const other = ctx.godmode ? 'Bu modeli çıkarmak için “godmode modelleri: …” yaz.' : 'Başka bir servise geçmek için “sağlayıcı seç” yaz.';
  const msg = String(err.message || '');
  const status = Number(err.status) || 0;
  const detail = hide([status ? `HTTP ${status}` : '', err.code && !/^HTTP_/.test(err.code) ? String(err.code) : '', msg].filter(Boolean).join(' · ')).slice(0, 400);
  const T = {
    aborted: ['Durduruldu.', ''],
    plain: [msg, ''],
    local: ['Class yerel sunucusu çalışmıyor.', 'Bu iş bilgisayarda çalışan Class sunucusunu ister. Sunucu kapalıysa açıp sayfayı yenile; açıksa biraz bekleyip yeniden dene.'],
    network: local
      ? [`${who} kapalı ya da ulaşılamıyor.`, `Bilgisayarında ${who} programının açık olduğuna bak, sonra yeniden dene.`]
      : [`${who} ile bağlantı kurulamadı.`, 'İnternet bağlantını kontrol et. Reklam engelleyici, VPN ya da okul/iş ağı bu servisi engelliyor olabilir. Sonra yeniden dene.'],
    key: [`${who} anahtarı geçersiz, eksik ya da süresi dolmuş.`, `Sohbete ${keyCmd} yazıp doğru anahtarı kaydet.${keySite}`],
    region: [`${who} bulunduğun bölgede kullanılamıyor.`, other],
    perm: [`${who} bu anahtarla bu işe izin vermiyor.`, `Anahtarın etkin olduğundan emin ol ya da “modelleri listele” yazıp başka bir model seç. ${other}`],
    model: [ctx.fallback && ctx.model && ctx.fallback !== ctx.model
      ? `“${ctx.model}” ve yedek “${ctx.fallback}” modelleri ${who} tarafında bulunamadı.`
      : ctx.model ? `“${ctx.model}” modeli ${who} tarafında bulunamadı.` : `İstenen model ${who} tarafında bulunamadı.`,
      'Sohbete “modelleri listele” yaz, listeden birini “modeli … yap” diye seç.'],
    credit: [`${who} hesabında kredi kalmadı.`, `Hesabına kredi ekle ya da ücretsiz bir servise geç. ${other}`],
    quota: [`${who} kullanım sınırı doldu.`, `Kısa sürede çok istek gitti ya da kullanım hakkı (kota) bitti. Birkaç dakika bekleyip yeniden dene; sürerse hesabındaki kotaya bak. ${other}`],
    long: ['Soru, son mesajlar ya da seçili kaynaklar bu model için çok uzun.', 'Soruyu kısalt ya da Kaynaklar’dan daha az kaynak seç. Sürerse “yeni sohbet” yazıp temiz bir sohbette sor.'],
    safety: [`${who} bu soruyu kendi güvenlik kuralları yüzünden yanıtlamadı.`, 'Soruyu farklı sözcüklerle yeniden sor.'],
    server: [`${who} şu an yanıt veremiyor.`, 'Sorun servisin kendisinde; biraz sonra yeniden dene.'],
    badreq: [`${who} isteği kabul etmedi.`, 'Seçili model ya da bir ayar bu servise uymuyor olabilir. “modelleri listele” yazıp listedeki bir modeli seç.'],
    unknown: ['Yanıt alınamadı.', `Yeniden dene. Sürerse başka bir model seç. ${other}`],
  };
  const [title, fix] = T[kind] || T.unknown;
  return { kind, title, fix: fix.trim(), detail: kind === 'plain' || kind === 'aborted' ? '' : detail };
}

/** Sohbet mesajı için markdown: kalın başlık + ne yapılacağı. */
export const errorMarkdown = (x) => [`**${x.title}**`, x.fix].filter(Boolean).join('\n\n');
