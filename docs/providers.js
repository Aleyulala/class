/* Bilgisayardaki model sunucusu: Ollama, LM Studio ya da kendi ağındaki başka bir adres (OpenAI uyumlu).
   Burada adlar, varsayılan adresler ve çalışan modelin etiketi durur; bir adresin yerel olduğuna yalnız localonly.js karar verir. */
import { isLocalBase } from './roles.js';
export { isLocalBase }; /* tek tanım roles.js'te */

/** Sunucu kartı ve sohbet komutları aynı listeyi kullanır. model: listede varsa önerilen */
export const PROVIDER_PRESETS = [
  { id: 'ollama', name: 'Ollama', base: 'http://localhost:11434/v1', model: 'gemma3:1b' },
  { id: 'lmstudio', name: 'LM Studio', base: 'http://localhost:1234/v1', model: '' },
  { id: 'other', name: 'Başka adres', base: '', model: '' },
];
const at = (base, k) => { try { return new URL(base)[k]; } catch { return ''; } };
/** Kayıtlı sunucu hangisi: 'ollama' | 'lmstudio' | 'other'. Kayıtta adı yoksa bilinen kapı numarasından (11434, 1234) anlaşılır. */
export function serverId(api) {
  if (['ollama', 'lmstudio'].includes(api?.provider)) return api.provider;
  const port = at(api?.base, 'port'); return (port && PROVIDER_PRESETS.find((p) => at(p.base, 'port') === port)?.id) || 'other';
}
export const serverName = (api) => ({ ollama: 'Ollama', lmstudio: 'LM Studio' })[serverId(api)] || 'Yerel sunucu';
/** Çalışan modelin etiketi: "Ollama · gemma3:1b", "LM Studio · …", "Yerel sunucu · …" */
export const serverLabel = (api) => `${serverName(api)} · ${api?.model || at(api?.base, 'host')}`;
/** Class'ın kendi sunucusunda (serve.cjs) çalışan modelin etiketi; sunucunun ada eklediği "[Yerel GGUF]" ve ".gguf" yazılmaz */
export const ownLabel = (model) => ['Class sunucusu', String(model || '').replace(/\s*\[[^\]]*\]$/, '').replace(/\.gguf$/i, '')].filter(Boolean).join(' · ');
/** Etiketten yalnız model adı */
export const plainModel = (label) => String(label || '').replace(/^(?:Ollama|LM Studio|Yerel sunucu|Class sunucusu) · /, '');

/** Sunucunun hata gövdesinden okunur mesaj. Kimi sunucu hatayı diziye sarar: [{"error":{…}}]. */
export function cloudErrorMessage(text, status) {
  const fallback = `HTTP ${status}`;
  if (!text) return fallback;
  try {
    let j = JSON.parse(text);
    if (Array.isArray(j)) j = j[0];
    const e = j?.error;
    const m = (typeof e === 'string' ? e : e?.message) || j?.message || j?.detail;
    return m ? String(m).slice(0, 400) : fallback;
  } catch {
    return `${fallback}: ${String(text).replace(/\s+/g, ' ').slice(0, 240)}`;
  }
}
