/* Class tek sohbet asistanı (Gemini / Google AI Studio gibi):
   Kullanıcı tek bir sohbette yazar; TEK bir model cevap verir ve gerektiğinde araçları (stüdyolar, kaynaklar,
   web, notlar) kendisi, SIRAYLA çağırır. Her adımın sonucu (görsel, ses, video, quiz, web sonuçları…) aynı
   sohbette görünür. Aynı anda birden çok modele mesaj gönderilmez; bir mesajda en fazla MAX_STEPS araç adımı.
   - API modelleri (Gemini, OpenAI, OpenRouter, Groq, Ollama, LM Studio…): OpenAI uyumlu "tools" ile.
     Sağlayıcı araçları desteklemezse kendiliğinden metin protokolüne geçer.
   - Çevrimdışı (yerel sunucu, tarayıcıdaki model): metin protokolü — model "ARAÇ {…}" satırıyla araç ister. */

import { cloudErrorMessage, geminiFallback } from './providers.js';
import { sendFit } from './fitreq.js';
import { reasoningOf, thinkSplitter, stripThink, dropThinkHead } from './thinkstream.js';
import { promptProfile, foldTr } from './compact.js';

const MAX_STEPS = 6;

/* ---------- cevap nasıl bitti (saf; app.js run / askAgent / readSSE de kullanır; Node testleri tests/half.test.mjs) ---------- */
/** Akışın (ya da 200 ile dönen gövdenin) içindeki hata iletisi → Error, yoksa null. JSON'u saran boş catch yutmasın diye çağıran dışarıda fırlatır. */
export function streamFault(j) {
  const x = Array.isArray(j) ? j[0] : j, e = x?.error; if (!e) return null;
  const o = typeof e === 'object' ? e : {}, n = Number(o.code ?? o.status_code);
  const code = [o.status, o.type, o.code].find((c) => typeof c === 'string' && c && !/^\d+$/.test(c)) || '';
  const msg = typeof e === 'string' ? e : o.message || x.message || code || 'Sağlayıcı hata bildirdi';
  return Object.assign(new Error(String(msg).slice(0, 400)), { ...(n >= 400 && n < 600 ? { status: n } : {}), ...(code ? { code } : {}) });
}
/** Akış, bitiş işareti (finish_reason, [DONE]) ve metin gelmeden kapandı */
export const dropped = () => Object.assign(new Error('Bağlantı cevap bitmeden kapandı'), { code: 'NETWORK_ERROR' });
/** Bir akış parçası cevabın bittiğini söylüyor mu? (done / stop: OpenAI biçimi dışındaki yerel sunucular) */
export const streamEnd = (j) => !!j?.choices?.[0]?.finish_reason || j?.done === true || j?.stop === true;
/** Cevabın sonu → mesajın işaretleri ({}: tamam). Metin geldiyse hiçbir hata onu silmez, cevap yarım sayılır.
    incomplete: 'net' bağlantı koptu ya da sağlayıcı yarıda bıraktı · 'length' uzunluk sınırı · 'stopped' durduruldu · 'empty' metin hiç gelmedi */
export function settle({ text = '', error = null, aborted = false, timedOut = false, finish = '' } = {}) {
  const has = !!String(text || '').trim();
  if (aborted && !timedOut) return { incomplete: 'stopped', ...(has ? { stopped: true } : {}) };
  if (!has) return { err: true, ...(error ? {} : { incomplete: 'empty' }) };
  if (timedOut) return { incomplete: 'net', stopped: true };
  if (error || /^(?:net|error)$/i.test(finish)) return { incomplete: 'net' };
  return /^(?:length|max_tokens)$/i.test(finish) ? { incomplete: 'length' } : {};
}
/* Ayara dokunulmadıysa (telefon 420, bilgisayar 700) çevrimiçi sağlayıcıda sınır geniş: 900'de uzun cevap yarım kalıyor, düşünen modelde cevaba sıra
   gelmiyordu. Dakikalık hakkı dar ücretsiz sağlayıcılar (Groq, Cerebras…) büyük max_tokens'ı baştan reddeder; bu yüzden listede yoklar. */
const ROOMY = { gemini: 8192, openai: 4096, openrouter: 2048 };
export const outLimit = (set, provider = '', floor = 900) => Math.max(Number(set) || 0, floor, [0, 420, 700].includes(Number(set) || 0) ? ROOMY[provider] || 0 : 0);

const CONT = /^(?:(?:tamam|peki|evet|olur|hadi|lutfen|ok) )*(?:(?:cevab(?:i|ina)|yazmaya|anlatmaya|(?:kaldigin|kaldigi) yerden|buradan|yarim kaldi) )?(?:devam(?: (?:et|edin|etsene|eder misin|edebilir misin))?|devam(?:i|ini)(?: (?:yaz|getir|anlat|ver|goster|nerede|gelsin)(?:ir misin|ar misin|sana|sene)?)?|geris(?:i|ini)(?: (?:yaz|getir|anlat|ver|nerede)(?:ir misin|ar misin|sana|sene)?)?|surdur|(?:(?:cumleyi|cevabi|yaziyi) )?(?:tamamla|bitir)|yarim kaldi)(?: lutfen)?$/;
/** "devam et", "devamını yaz", "kaldığın yerden sürdür"… */
export function isContinue(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 60 || /\n/.test(raw)) return false;
  return CONT.test(foldTr(raw.replace(/[^\p{L}\p{N}\s]+/gu, ' ')).replace(/\s+/g, ' ').trim());
}
/** "Devam et" isteğinde yarım cevap: hist geçmişteki yazı, tail son sözler. Yalnız başı gidince model nerede kaldığını göremiyordu. tail soruya eklenir:
    bağlama sığmayınca geçmiş kırpılır, soru kırpılmaz. Dar bağlamda (tight: tarayıcıdaki model) ikisinin toplamı eski sınırı (clip) aşmaz. */
export function resumeParts(text, clip, tight = false) {
  const s = String(text || '').trim(), n = tight ? Math.round(clip / 3) : 400;
  if (s.length <= n) return { hist: s, tail: s };
  const tail = s.slice(-n).replace(/^\S+\s+/, '');
  if (tight) return { hist: s.slice(0, Math.min(s.length, clip) - tail.length).trim() || '…', tail };
  return { hist: s.length <= clip * 2 ? s : `${s.slice(0, clip)}\n[…]\n${s.slice(-clip)}`, tail };
}
export const resumeNote = (tail, half = true) => `\n\n(${half ? 'Önceki cevabın yarıda kesildi. Son sözleri' : 'Önceki cevabının son sözleri'}: «…${tail}». Tam bu noktadan sürdür: baştan alma, yazdığını yineleme, giriş cümlesi kurma.)`;
const H = () => window.defterHub;

/* Araçlar (Sesli özet, Quiz…) adları */
const KINDS = {
  summary: ['ozet', 'Özet'], key_ideas: ['fikir', 'Ana fikirler'], faq: ['sss', 'SSS'], study_guide: ['rehber', 'Çalışma rehberi'], knowledge_system: ['sistem', 'Bilgi sistemi'],
  audio_overview: ['podcast', 'Sesli özet'], mind_map: ['map', 'Zihin haritası'], infographic: ['infographic', 'Görsel özet'],
  flashcards: ['cards', 'Bilgi kartları'], quiz: ['quiz', 'Quiz'],
};
const str = (v, n = 4000) => String(v ?? '').slice(0, n);

export function createAgent(d) {
  /* ---------- araç tanımları ---------- */
  const TOOLS = [
    { name: 'search_sources', label: 'Kaynaklarda ara', desc: 'Kullanıcının seçili kaynaklarında (PDF, metin, web sayfası…) arar; ilgili parçaları [n] numaralarıyla döndürür. Kaynaklara dayanan sorularda önce bunu kullan.',
      params: { query: ['string', 'Aranacak konu ya da soru'] }, need: ['query'], avail: (c) => c.sources,
      run: async ({ query }, x) => {
        const hits = d.searchMore(str(query, 300), 5); if (!hits.length) return 'Kaynaklarda eşleşen parça bulunamadı.';
        const lines = hits.map((h) => { let c = x.cites.find((y) => y.text === h.text); if (!c) { c = { n: x.cites.length + 1, title: h.src.title, text: h.text }; x.cites.push(c); } return `[${c.n}] (${c.title}) ${h.text}`; });
        x.steps.push(`Kaynaklarda arandı: “${str(query, 60)}”`); return lines.join('\n\n');
      } },
    { name: 'create_study_material', label: 'Araçlar', desc: 'Seçili kaynaklardan çalışma materyali üretir ve sohbette gösterir: summary (özet), key_ideas (ana fikirler), faq (SSS), study_guide (çalışma rehberi), knowledge_system (bilgi sistemi: yönetici sentezi, uygulanabilir mimari, çelişkiler ve boşluklar, hemen uygulanacak çıktı; kaynak atıflı), audio_overview (iki kişilik sesli özet), mind_map (zihin haritası), infographic (görsel özet), flashcards (bilgi kartları), quiz.',
      params: { kind: ['string', 'Materyal türü', Object.keys(KINDS)] }, need: ['kind'], avail: (c) => c.sources,
      run: async ({ kind }, x) => {
        const k = KINDS[kind]; if (!k) return `Bilinmeyen tür: ${kind}. Geçerli türler: ${Object.keys(KINDS).join(', ')}`;
        const m = await d.chatTask({ via: 'Araçlar', label: `${k[1]} hazırlanıyor`, run: (set) => d.studyMaterial(k[0], x.signal, set) });
        return m.kind === 'slides' ? `${k[1]} hazır: “${m.title || m.text}”. Sohbette slayt kartı olarak gösterildi.` : `${k[1]} ${m.incomplete ? 'yarım kaldı; yazılan kısım sohbette duruyor, nota yazılmadı' : 'hazır ve sohbette gösterildi; nota da kaydedildi'}. Başı: ${str(m.text, 1200)}`;
      } },
    { name: 'generate_image', label: 'Görsel', desc: 'Görsel stüdyosuyla resim çizer ve sohbette gösterir. İstemi ayrıntılı ve tercihen İngilizce yaz.',
      params: { prompt: ['string', 'Çizilecek şeyin ayrıntılı tarifi'] }, need: ['prompt'], avail: (c) => c.image,
      run: async ({ prompt }, x) => {
        const cleanPrompt = str(prompt, 1000);
        await d.chatTask({
          via: 'Görsel', label: 'Görsel üretiliyor', signal: x.signal,
          /* Görsel modeli (PC'de yerel sunucu ya da görsel destekli API) yoksa sahte görsel ÜRETİLMEZ:
             hata sohbette açıkça görünür ve modele araç hatası olarak döner. */
          run: (set, signal) => H().gen.image({ prompt: cleanPrompt }, set, signal),
        });
        return 'Görsel üretildi ve sohbette gösterildi.';
      } },
    { name: 'text_to_speech', label: 'Ses', desc: 'Ses stüdyosuyla metni seslendirir; ses dosyası sohbette oynatıcıyla görünür.',
      params: { text: ['string', 'Seslendirilecek metin'] }, need: ['text'], avail: (c) => c.tts,
      run: async ({ text }, x) => {
        const cleanText = str(text, 4000);
        const srvOk = !!(await H()?.server())?.ok;
        const apiOk = !!H()?.gen?.apiCaps?.()?.tts;
        if (!srvOk && !apiOk && typeof speechSynthesis !== 'undefined') {
          try {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(cleanText);
            u.lang = 'tr-TR';
            speechSynthesis.speak(u);
            x.steps.push('Tarayıcı sesiyle okundu');
            return 'Metin cihazın tarayıcı sesiyle seslendirildi.';
          } catch {}
        }
        await d.chatTask({ via: 'Ses', label: 'Seslendiriliyor', signal: x.signal, run: (set, signal) => H().gen.speech({ text: cleanText }, set, signal) });
        return 'Seslendirildi; ses sohbette gösterildi.';
      } },
    { name: 'generate_music', label: 'Müzik', desc: 'Müzik stüdyosuyla kısa müzik ya da ses efekti üretir (istem İngilizce olursa daha iyi).',
      params: { prompt: ['string', 'Müziğin tarifi (tür, tempo, enstrüman, hava)'] }, need: ['prompt'], avail: (c) => c.music,
      run: async ({ prompt }, x) => { await d.chatTask({ via: 'Müzik', label: 'Müzik üretiliyor', signal: x.signal, run: (set, signal) => H().gen.music({ prompt: str(prompt, 500) }, set, signal) }); return 'Müzik üretildi ve sohbette gösterildi.'; } },
    { name: 'generate_video', label: 'Video', desc: 'Video stüdyosuyla birkaç saniyelik video üretir (istem İngilizce olursa daha iyi).',
      params: { prompt: ['string', 'Videonun tarifi'] }, need: ['prompt'], avail: (c) => c.video,
      run: async ({ prompt }, x) => { await d.chatTask({ via: 'Video', label: 'Video üretiliyor', signal: x.signal, run: (set, signal) => H().gen.video({ prompt: str(prompt, 500) }, set, signal) }); return 'Video üretildi ve sohbette gösterildi.'; } },
    { name: 'web_search', label: 'Web', desc: 'Web’de arar; sonuçlar sohbette "Kaynak ekle" düğmeleriyle görünür. Sana başlık, adres ve içerik özeti döner.',
      params: { query: ['string', 'Arama sorgusu'] }, need: ['query'], avail: (c) => c.web,
      run: async ({ query }, x) => {
        let src = []; const q = str(query, 200);
        await d.chatTask({ via: 'Web', label: 'Aranıyor', signal: x.signal, run: async (set, signal) => { src = await H().gen.web(q, set, signal); return H().gen.webMsg(q, src); } });
        if (!src.length) return 'Sonuç bulunamadı.';
        return src.slice(0, 6).map((r, i) => `${i + 1}. ${r.title || r.url} — ${r.url}\n${str(r.content || r.snippet, 900)}`).join('\n\n');
      } },
    { name: 'read_webpage', label: 'Sayfa', desc: 'Bir web sayfasının metnini okur; add_as_source=true ise sayfayı kaynak olarak da ekler.',
      params: { url: ['string', 'http(s) ile başlayan adres'], add_as_source: ['boolean', 'Kaynak olarak eklensin mi'] }, need: ['url'], avail: () => true,
      run: async ({ url, add_as_source }, x) => {
        const u = str(url, 600).trim(); if (!/^https?:\/\//i.test(u)) return 'Geçerli bir http(s) adresi ver.';
        const nbId = d.nbId?.(), p = await H().gen.page(u, { signal: x.signal });
        if (add_as_source) { const ok = await d.addSource(p.title, `Kaynak: ${u}\n\n${p.text}`, 'Web', '', { silent: true, nbId, signal: x.signal }); x.steps.push(`${ok ? 'Kaynak eklendi' : 'Kaynak eklenemedi'}: ${str(p.title, 60)}`); } else x.steps.push(`Sayfa okundu: ${str(p.title, 60)}`);
        return `${p.title}\n\n${str(p.text, 6000)}`;
      } },
    { name: 'app_control', label: 'Jarvis', desc: 'Uygulamada iş yapar: tema, yazı boyutu, ayar/model ekranı, zamanlayıcı, not, yapılacaklara ekleme, hafızaya ekleme; defter/kaynak/not listeleme ve arama, kaynak seçimi. command: kısa Türkçe komut; birkaç iş virgülle. Ör: "koyu temaya geç, 10 dakika sonra su içmeyi hatırlat" · "süt al yapılacaklara ekle" · "hatırla: adı Ali" · "kaynakları listele". Silme, temizleme, ad değiştirme, indirme, adres açma ve defter açma sende yok; “geri al” yalnız kendi yaptığın son işi geri alır: kullanıcıya yazacağı cümleyi söyle (ör. “Hücre kaynağını sil”). Yapılamayan adımı dürüstçe söyle.',
      params: { command: ['string', 'Kısa Türkçe komut'] }, need: ['command'], avail: (c) => c.jarvis,
      run: async ({ command }, x) => {
        const r = await d.jarvis(str(command, 400));
        for (const s of r.steps || []) x.steps.push(s.ok ? s.label : `${s.label}: yapılamadı`);
        return r.text;
      } },
    { name: 'save_note', label: 'Not', desc: 'Bir metni not defterinin notlarına kaydeder.',
      params: { title: ['string', 'Not başlığı'], text: ['string', 'Not içeriği'] }, need: ['title', 'text'], avail: () => true,
      run: async ({ title, text }, x) => { await d.saveNote(str(title, 120) || 'Not', str(text, 20000)); x.steps.push(`Nota kaydedildi: ${str(title, 60)}`); return 'Not kaydedildi.'; } },
  ];
  const known = new Set(TOOLS.map((t) => t.name));
  const schema = (t) => ({ type: 'function', function: { name: t.name, description: t.desc, parameters: { type: 'object', properties: Object.fromEntries(Object.entries(t.params).map(([k, [type, description, en]]) => [k, { type, description, ...(en ? { enum: en } : {}) }])), required: t.need } } });

  /* hangi araçlar şu an kullanılabilir (yerel çevrimdışı modeller tüm araçları kullanabilir) */
  async function caps() {
    let srv = false; try { srv = !!(await H()?.server())?.ok; } catch {}
    const api = H()?.gen?.apiCaps?.() || {};
    const browserTts = typeof speechSynthesis !== 'undefined';
    /* küçük bağlamlı yerel modelde (telefon, 2048) araç listesi yeri doldurur: uygulama yönetimi anlık komutlara kalır */
    const smallLocal = d.engine?.kind !== 'openai' && (d.engine?.nctx || 0) > 0 && d.engine.nctx <= 2048;
    return { sources: d.sources().length > 0, image: true, tts: srv || !!api.tts || browserTts, music: srv, video: srv, web: srv, jarvis: typeof d.jarvis === 'function' && !smallLocal };
  }

  /* Tarayıcıda işlemciyle çalışan model (telefon; bağlam ≤ 2048 ya da ekran kartı yok): araç listesi ve ajan yönergesi hiç gönderilmez. Liste tek başına ~2.600 karakterdi;
     küçük model onu okurken kullanıcı bir dakikadan uzun bekliyordu ve araç çağırmayı zaten beceremiyordu. Görsel, ses, özet, kaynak ekleme
     gibi işler bu modelde de yazıyla çalışır: onları sohbet kutusundaki komut ayrıştırıcıları (modelsiz) yapar. */
  const isLite = () => promptProfile({ kind: d.engine?.kind, nctx: d.engine?.nctx, gpu: d.engine?.gpu }).lite;

  const sysText = (tools, native) => [
    'Sen Class’ın tek sohbet asistanısın. Kullanıcıyla Türkçe konuşursun; gerektiğinde aşağıdaki araçları kendin, sırayla kullanırsın ve her şey bu sohbette olur.',
    'Kurallar: Gerekmedikçe araç kullanma. Bir istek için gereken araçları tek tek, sırayla çağır; aynı aracı gereksiz tekrarlama. Bir mesajda en fazla ' + MAX_STEPS + ' araç adımı.',
    'Araç sonuçları (görsel, ses, video, quiz, web sonuçları…) kullanıcıya sohbette zaten gösterilir; cevabında onları kopyalama, kısaca ne yaptığını söyle.',
    'Kaynaklardan bilgi verirken parça numarasını [1] gibi yaz; kaynaklarda yoksa açıkça söyle, uydurma.',
    native ? '' : 'ARAÇ KULLANIMI: Bir araç gerekiyorsa cevabın YALNIZCA tek satır olsun: ARAÇ {"name": "araç_adı", "arguments": {…}}\nAracın sonucu sana "ARAÇ SONUCU" olarak gelir; sonra kullanıcıya cevap ver ya da gerekiyorsa başka bir araç iste.\nAraçlar:\n' +
      tools.map((t) => `- ${t.name} ${JSON.stringify(Object.fromEntries(Object.entries(t.params).map(([k, [ty, ds, en]]) => [k, en ? en.join('|') : `${ty}: ${ds}`])))} — ${t.desc}`).join('\n'),
  ].filter(Boolean).join('\n\n');

  /* ---------- model çağrısı: OpenAI uyumlu, araç çağrılarıyla (akışlı) ---------- */
  async function callNative(messages, tools, { signal, onToken, onThink, onFinish, onAct }) {
    const C = d.CFG; const base = C.api.base.replace(/\/+$/, '');
    const body = { model: C.api.model || undefined, messages, stream: true, temperature: C.temperature, max_tokens: outLimit(C.maxTokens, C.api.provider), ...(tools.length ? { tools: tools.map(schema), tool_choice: 'auto' } : {}) };
    const send = (model) => sendFit(`${base}/chat/completions|${model || ''}`, { ...body, model }, (b) => fetch(base + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(C.api.key ? { Authorization: 'Bearer ' + C.api.key } : {}) }, body: JSON.stringify(b), signal }));
    /* Class yönlendirici açıksa istek bağlı sağlayıcılar arasında yönlendirilir (yedeğe geçiş, soğuma…; app.js routedResponse) */
    const routed = d.routed?.() ? await d.routedFetch(body, { signal, tools: tools.length > 0 }) : null;
    const { res, model: used, fellBack } = routed ? { res: routed.res, model: body.model, fellBack: false } : await geminiFallback(base, body.model, send);
    if (fellBack) d.toast?.(`${body.model} bu anahtarla kullanılamıyor (HTTP 404); ${used} ile devam edildi. Kalıcı yapmak için sohbete “modeli ${used} yap” yaz.`);
    if (!res.ok) { let t = ''; try { t = await res.text(); } catch {} throw Object.assign(new Error(cloudErrorMessage(t, res.status)), { status: res.status }); }
    let raw = '', usage = null, fault = null, fin = false; const calls = [];
    /* akıl yürüten modeller: düşünce ayrı alanda (reasoning_content / reasoning) ya da <think> içinde gelir; cevaba karışmaz */
    const sp = thinkSplitter();
    const put = (o) => { if (o.think) onThink?.(o.think); if (o.text) onToken(o.text); };
    const eat = (c) => {
      const x = c?.delta || c?.message || {};
      const th = reasoningOf(x); if (th) onThink?.(th);
      if (typeof x.content === 'string' && x.content) { raw += x.content; put(sp.push(x.content)); }
      if (c?.finish_reason) onFinish?.(c.finish_reason);
      for (const tc of x.tool_calls || []) {
        let i = Number.isInteger(tc.index) ? tc.index : tc.id ? calls.findIndex((y) => y.id === tc.id) : -1; if (i < 0) i = calls.length;
        const cur = (calls[i] ||= { id: '', name: '', args: '' });
        if (tc.id) cur.id = tc.id; if (tc.function?.name) cur.name += tc.function.name;
        const a = tc.function?.arguments; if (a != null) cur.args += typeof a === 'string' ? a : JSON.stringify(a);
      }
    };
    if (typeof res.body?.getReader !== 'function' || !/event-stream/.test(res.headers.get('content-type') || '')) { const j = await res.json(); if ((fault = streamFault(j))) throw fault; if (j?.usage) usage = j.usage; eat(j.choices?.[0]); }
    else {
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', end = false;
      while (!end) {
        const { done, value } = await rd.read(); buf += dec.decode(value || new Uint8Array(), { stream: !done });
        const evs = buf.split(/\r?\n\r?\n/); buf = done ? '' : evs.pop() || '';
        if (value?.length) onAct?.(); /* sağlayıcının "hâlâ çalışıyorum" satırları (": ping") da canlılık sayılır */
        for (const ev of evs) {
          const data = ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n').trim();
          if (!data) continue; if (data === '[DONE]') { fin = end = true; break; }
          try { const j = JSON.parse(data); if ((fault = streamFault(j))) { end = true; break; } if (j.usage) usage = j.usage; eat(j.choices?.[0]); if (streamEnd(j)) fin = true; } catch {}
        }
        if (done) break;
      }
      try { rd.cancel(); } catch {}
      if (!fin && !fault) { if (calls.length || !raw) fault = dropped(); else onFinish?.('net'); } /* argümanı yarım kalan araç çalıştırılmaz */
    }
    put(sp.done());
    if (fault) throw fault;
    const text = stripThink(raw);
    if (routed) d.routeDone?.(routed, text, usage);
    return { text, calls: calls.filter((c) => c.name).map((c, k) => ({ id: c.id || `call_${Date.now()}_${k}`, name: c.name, args: parseArgs(c.args) })) };
  }
  const parseArgs = (s) => { if (s && typeof s === 'object') return s; try { return JSON.parse(s || '{}') || {}; } catch { return {}; } };

  /* ---------- metin protokolü (çevrimdışı lokal modeller ya da araç desteklemeyen sağlayıcılar) ---------- */
  function findCall(t) {
    const s = String(t || '');
    const imgTag = /\[GORSEL_URET\s*:\s*([^\]]+)\]/i.exec(s);
    if (imgTag) {
      return { name: 'generate_image', args: { prompt: imgTag[1].trim() }, before: s.slice(0, imgTag.index).trim() };
    }
    const marker = /(?:ARA[ÇC]|TOOL)\s*:?\s*(?:```(?:json)?\s*)?\{/i.exec(s);
    const fence = /```(?:json)?\s*\{/i.exec(s);
    const at = marker ? marker.index : (fence ? fence.index : -1);
    const from = at >= 0 ? s.indexOf('{', at) : s.trimStart().startsWith('{') ? s.indexOf('{') : -1;
    if (from < 0) return null;
    let dep = 0, inS = false, esc = false;
    for (let i = from; i < s.length; i++) {
      const ch = s[i];
      if (inS) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inS = false; continue; }
      if (ch === '"') inS = true; else if (ch === '{') dep++; else if (ch === '}' && --dep === 0) {
        try {
          const j = JSON.parse(s.slice(from, i + 1)); const name = j.name || j.tool || j.araç;
          if (!name || !known.has(name)) return null;
          return { name, args: parseArgs(j.arguments ?? j.args ?? j.parameters ?? {}), before: at > 0 ? s.slice(0, at).trim() : '' };
        } catch { return null; }
      }
    }
    return null;
  }
  function textFilter(onToken) {
    let full = '', pos = 0, held = '';
    const toolLine = (s) => /^\s*(?:ARA[ÇC]|TOOL)\s*[:{]/i.test(s);
    const maybeMarker = (s) => s.length <= 12 && /^\s*(?:a|ar|ara|araç|ara[cc]|t|to|too|tool|\{)\s*$/i.test(s);
    const push = (t) => {
      full += t;
      let pending = full.slice(pos + held.length);
      let nl;
      while ((nl = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, nl + 1); pending = pending.slice(nl + 1);
        if (!toolLine(line)) { if (held) onToken(held); onToken(line); }
        pos += held.length + line.length; held = '';
      }
      const rest = held + pending;
      if (toolLine(rest)) { pos += rest.length; held = ''; }
      else if (maybeMarker(rest)) held = rest;
      else { if (rest) onToken(rest); pos += rest.length; held = ''; }
    };
    const done = () => {
      if (held && !toolLine(held)) onToken(held);
      pos += held.length; held = '';
    };
    return { push, done, text: () => full };
  }
  async function callText(messages, { signal, onToken, onThink, onFinish, onAct, onProgress, lite, turnAt = -1 }) {
    if (lite) { /* araçsız düz sohbet: cevap süzülmeden akar, uzunluk kullanıcının ayarı kadar */
      let all = '';
      await d.chatStream(messages, { signal, maxTokens: d.CFG.maxTokens, onToken: (t) => { all += t; onToken(t); }, onThink, onFinish, onAct, onProgress, speed: true, turnAt });
      const text = stripThink(all); return { text, calls: [], raw: text };
    }
    const f = textFilter(onToken);
    await d.chatStream(messages, { signal, maxTokens: outLimit(d.CFG.maxTokens, d.engine?.kind === 'openai' ? d.CFG.api?.provider : ''), onToken: (t) => f.push(t), onThink, onFinish, onAct, onProgress, speed: true, turnAt });
    f.done();
    const full = stripThink(f.text()); const c = findCall(full);
    return { text: c ? c.before : full, calls: c ? [{ id: `txt_${Date.now()}`, name: c.name, args: c.args }] : [], raw: full };
  }

  /* ---------- döngü ---------- */
  const nativeOff = new Set(); /* araç çağırmayı desteklemeyen sağlayıcı + model */
  async function run(question, { messages, cites, signal, onLive }) {
    const lite = isLite();
    const c = lite ? null : await caps(); const tools = lite ? [] : TOOLS.filter((t) => t.avail(c));
    const key = `${d.CFG.api.base}|${d.CFG.api.model}`;
    /* yönlendiricide kurul / boru hattı birden çok modele sorar: araç çağrısı yazıyla (ARAÇ satırı) yapılır, yanıtlar birleştirilebilsin */
    let native = d.engine.kind === 'openai' && !nativeOff.has(key) && !d.routeMulti?.();
    const x = { cites: [...(cites || [])], steps: [], signal };
    const base = messages[0]; const sysBase = base.content;
    const msgs = [...messages]; if (!lite) msgs[0] = { ...base, content: sysText(tools, native) + '\n\n' + sysBase };
    const qAt = messages.length - 1; /* kullanıcının sorusu: araç turları arkasına eklenir; yerel modelin bağlamına sığdırırken soru atılmaz (compact.js fitMessages) */
    let live = onLive.start(), used = 0;
    for (let turn = 0; ; turn++) {
      const last = used >= MAX_STEPS;
      const onToken = (t) => { live.text = dropThinkHead(live.text + t); onLive.update(live); };
      /* düşünme ilerlemesi, bitiş nedeni ve canlılık: askAgent'in bekçisi (zaman aşımı, sayaç, dürüst boş cevap) kullanır */
      const hooks = { onThink: (t) => onLive.think?.(live, t), onFinish: (f) => onLive.finish?.(live, f), onAct: () => onLive.act?.(live), onProgress: (p) => onLive.progress?.(live, p), lite, turnAt: qAt };
      let r;
      try {
        if (native) r = await callNative(msgs, last ? [] : tools, { signal, onToken, ...hooks });
        else r = await callText(last ? [...msgs, { role: 'user', content: 'Araç sınırına ulaşıldı; artık araç kullanmadan kısaca cevap ver.' }] : msgs, { signal, onToken, ...hooks });
      } catch (e) {
        if (native && !signal?.aborted && !live.text && [400, 404, 422].includes(e.status) && !(e.routed && e.status === 404) && turn === 0 && tools.length) { /* yönlendiricide 404 = model kilidi, araç desteği değil */ nativeOff.add(key); native = false; msgs[0] = { ...base, content: sysText(tools, false) + '\n\n' + sysBase }; live.text = ''; onLive.update(live); continue; }
        throw e;
      }
      if (signal?.aborted) break;
      if (!r.calls.length || last) {
        const text = r.text || live.text;
        if (text !== live.text) { live.text = text; onLive.update(live); }
        break;
      }
      /* araç adımları: önce o ana kadarki yazı ayrı balon olarak kalır, sonuçlar altına gelir */
      live.text = r.text || ''; onLive.close(live);
      const calls = r.calls.slice(0, MAX_STEPS - used);
      if (native) msgs.push({ role: 'assistant', content: r.text || null, tool_calls: calls.map((k) => ({ id: k.id, type: 'function', function: { name: k.name, arguments: JSON.stringify(k.args) } })) });
      else msgs.push({ role: 'assistant', content: r.raw });
      for (const k of calls) {
        used++; const t = tools.find((y) => y.name === k.name);
        let out;
        if (!t) out = `Bu araç şu an yok: ${k.name}. Kullanılabilir araçlar: ${tools.map((y) => y.name).join(', ') || 'yok'}.`;
        else { try { out = await t.run(k.args || {}, x); } catch (e) { out = `Araç hatası (${t.label}): ${e.message || e}`; } }
        if (native) msgs.push({ role: 'tool', tool_call_id: k.id, content: str(out, 8000) });
        else msgs.push({ role: 'user', content: `ARAÇ SONUCU (${k.name}):\n${str(out, 6000)}\n\nŞimdi kullanıcıya Türkçe cevap ver ya da gerekiyorsa başka bir araç iste.` });
        if (signal?.aborted) break;
      }
      if (signal?.aborted) break;
      live = onLive.start();
    }
    live.cites = x.cites; if (x.steps.length) live.steps = x.steps;
    return live;
  }
  return { run, caps, tools: () => TOOLS.map((t) => t.name), findCall };
}
