/* Çevrimiçi yapay zekâ servislerinin API adresleri (test değildir). Class yalnız yerel modelle çalışır; bu listeyi iki yer kullanır:
   - yerel.test.mjs: bu adresler docs/ içinde geçemez
   - e2e/helpers.mjs guard(): hiçbir uçtan uca testte bu adreslere istek gidemez
   Biçim: "sunucu" (alt alanları da sayılır) ya da "sunucu/yol" (sitenin öteki sayfaları serbest: huggingface.co'dan model iner). "*": bir ya da birkaç harf, rakam, tire. */
export const CLOUD_AI = [
  'api.openai.com', 'openai.azure.com', 'models.inference.ai.azure.com', 'models.github.ai',
  'generativelanguage.googleapis.com', 'aiplatform.googleapis.com', '*-aiplatform.googleapis.com', 'texttospeech.googleapis.com', 'speech.googleapis.com',
  'openrouter.ai/api', 'api.groq.com', 'api.cerebras.ai', 'api.mistral.ai', 'codestral.mistral.ai', 'api.anthropic.com', 'api.deepseek.com', 'api.x.ai', 'api.together.xyz', 'api.together.ai',
  'api.deepgram.com', 'api.elevenlabs.io', 'api.assemblyai.com', 'api.replicate.com', 'fal.run', 'fal.ai/api', 'api.stability.ai', 'pollinations.ai',
  'router.huggingface.co', 'api-inference.huggingface.co', 'endpoints.huggingface.cloud', 'huggingface.co/api/inference-proxy',
  'api.cohere.com', 'api.cohere.ai', 'api.perplexity.ai', 'api.fireworks.ai', 'api.nvidia.com', 'api.sambanova.ai', 'api.novita.ai', 'api.hyperbolic.xyz', 'api.deepinfra.com', 'api.venice.ai', 'api.voyageai.com',
  'api.moonshot.ai', 'api.moonshot.cn', 'api.z.ai', 'open.bigmodel.cn', 'api.minimax.io', 'api.minimax.chat', 'api.siliconflow.cn', 'api.siliconflow.com', 'dashscope.aliyuncs.com', 'dashscope-intl.aliyuncs.com',
  'gateway.ai.cloudflare.com', 'api.cloudflare.com', 'bedrock-runtime.*.amazonaws.com', 'ollama.com/api', 'ollama.com/v1', 'api.puter.com', 'js.puter.com',
];
const src = (x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[\\w-]+');
const RX = CLOUD_AI.map((x) => [x, new RegExp(`^(?:[\\w-]+\\.)*${src(x)}(?=/|$)`, 'i'), new RegExp(`(?<![\\w-])${src(x)}(?![\\w-])`, 'gi')]);

/** İstek adresi çevrimiçi bir yapay zekâ servisinin mi? Listedeki ad ya da ''. */
export function cloudHit(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  const at = u.hostname.replace(/\.$/, '') + u.pathname; return RX.find(([, rx]) => rx.test(at))?.[0] || '';
}
/** Metinde geçen servis adresleri: [{ host, line }] (satır 1'den başlar) */
export const cloudIn = (text) => String(text).split('\n').flatMap((l, i) => RX.flatMap(([host, , rx]) => [...l.matchAll(rx)].map(() => ({ host, line: i + 1 }))));
