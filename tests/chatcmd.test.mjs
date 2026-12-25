import test from 'node:test';
import assert from 'node:assert/strict';

import { parseSettingCommand as P, findSecret, redactSecrets, findProvider, providerName, YES_RX, NO_RX, placeAsk, jobName, agentLabel, accusative, agentKind } from '../docs/chatcmd.js';

const FAKE_GEMINI = 'AIza' + 'Sy' + 'X'.repeat(33);
const FAKE_OR = 'sk-or-v1-' + 'a1'.repeat(32);
const FAKE_OAI = 'sk-proj-' + 'Ab3_'.repeat(8);

test('yapıştırılan anahtar yakalanır, hangi servisin olduğu tanınır, metinden silinir', () => {
  assert.deepEqual(findSecret(`gemini anahtarım ${FAKE_GEMINI}`), { provider: 'gemini', value: FAKE_GEMINI });
  assert.equal(findSecret(FAKE_OR).provider, 'openrouter', 'sk-or- genel sk- kalıbına düşmemeli');
  assert.equal(findSecret(`şunu kullan ${FAKE_OAI} tamam mı`).provider, 'openai');
  assert.equal(findSecret('hf_' + 'Q'.repeat(30)).provider, 'hf');
  assert.equal(findSecret('gsk_' + 'z'.repeat(40)).provider, 'groq');
  assert.equal(findSecret('sk-ant-' + 'k'.repeat(30)).provider, 'anthropic');
  assert.equal(findSecret('skor 3-1 bitti, AIza kısa'), null, 'kısa/benzer sözcükler anahtar sayılmaz');
  assert.equal(findSecret('task-manager-v2 sürümü'), null);
  const r = redactSecrets(`a ${FAKE_GEMINI} b ${FAKE_OR}`);
  assert.ok(!r.includes('AIza') && !r.includes('sk-or'));
  assert.equal(r, 'a [gizli anahtar] b [gizli anahtar]');
  assert.deepEqual(P(`bunu kaydet ${FAKE_GEMINI}`), { op: 'secret', provider: 'gemini', value: FAKE_GEMINI }, 'uzun cümle içinde bile');
});

test('anahtar kaydet / sil: sunucunun, Hugging Face’in ya da çevrimiçi bir servisin adı tanınır (çevrimiçi olana “anahtar gerekmiyor” denir)', () => {
  for (const s of ['sunucu anahtarı kaydet', 'sunucu anahtarı', 'yerel sunucunun anahtarını değiştir', 'sunucu anahtarımı gir']) assert.deepEqual(P(s), { op: 'key', provider: 'server' }, s);
  assert.deepEqual(P('ollama anahtarı ekle'), { op: 'key', provider: 'ollama' });
  assert.deepEqual(P('hugging face token kaydet'), { op: 'key', provider: 'hf' });
  assert.deepEqual(P('gemini anahtarımı kaydet'), { op: 'key', provider: 'gemini' });
  assert.deepEqual(P('OpenRouter API anahtarı ekle'), { op: 'key', provider: 'openrouter' });
  assert.deepEqual(P('openai api key gir'), { op: 'key', provider: 'openai' });
  for (const s of ['api anahtarımı gir', 'anahtarımı güncelle.', 'api key']) assert.deepEqual(P(s), { op: 'key', provider: '' }, s);
  assert.deepEqual(P('sunucu anahtarını sil'), { op: 'forget', provider: 'server' });
  assert.deepEqual(P('gemini anahtarımı sil'), { op: 'forget', provider: 'gemini' });
  assert.deepEqual(P('anahtarı unut'), { op: 'forget', provider: '' });
  for (const s of ['evin anahtarı', 'başarının anahtarı', 'dairenin anahtarı kimde']) assert.equal(P(s), null, s);
  for (const s of ['cevap anahtarını sil', 'cevap anahtarını ekle', 'sınavın cevap anahtarını değiştir', 'ev anahtarını değiştir']) assert.equal(P(s), null, s + ': başka bir anahtar');
  for (const s of ['api anahtarı?', 'api key?', 'openai key?', 'sunucu anahtarı nerede']) assert.equal(P(s), null, s + ': soru');
});

test('servis adı: bilgisayardaki sunucuya geçilir, çevrimiçi servisin adı da tanınır; soru ve başka konu komut değildir', () => {
  assert.deepEqual(P("ollama'ya geç"), { op: 'provider', provider: 'ollama' });
  assert.deepEqual(P('ollama kullan'), { op: 'provider', provider: 'ollama' });
  assert.deepEqual(P("lm studio'ya bağlan"), { op: 'provider', provider: 'lmstudio' });
  assert.deepEqual(P('sağlayıcıyı openrouter yap'), { op: 'provider', provider: 'openrouter' });
  assert.deepEqual(P("api'yi groq yap"), { op: 'provider', provider: 'groq' });
  assert.deepEqual(P("gemini'ye geç"), { op: 'provider', provider: 'gemini' });
  assert.deepEqual(P('sağlayıcı: openai'), { op: 'provider', provider: 'openai' });
  assert.deepEqual(P('chatgpt ile devam et'), { op: 'provider', provider: 'openai' });
  assert.deepEqual(P('claude kullan'), { op: 'provider', provider: 'anthropic' });
  assert.deepEqual(P('yönlendirici kur'), { op: 'provider', provider: 'omniroute' });
  for (const [s, id] of [['google gemini kullan', 'gemini'], ['anthropic claude kullan', 'anthropic'], ['openai chatgpt kullan', 'openai'], ['chatgpt ile konuşmak istiyorum', 'openai'], ['chatgpt ile çalışalım', 'openai']]) assert.deepEqual(P(s), { op: 'provider', provider: id }, s);
  for (const s of ['gemini nedir?', 'openai kimin?', 'openai ne iş yapar', 'gemini burcu kullan', 'gpt oss kullan', 'claude monet tarzını kullan']) assert.equal(P(s), null, s);
  assert.equal(providerName("gemini'yi"), 'gemini'); assert.equal(providerName('gemini 3 pro'), 'gemini'); assert.equal(providerName("openai api'si"), 'openai'); assert.equal(providerName('bilgisayarımdaki ollama'), 'ollama');
  for (const s of ['gpt-oss', 'gemini ile gpt', 'gemini burcu', 'merhaba', '']) assert.equal(providerName(s), '', s);
});

test('sohbet modeli ve görsel modeli değiştirme', () => {
  assert.equal(P('sonraki konuya geç'), null);
  assert.equal(P('derse geç'), null);
  assert.deepEqual(P('modeli gemma3:1b yap'), { op: 'model', model: 'gemma3:1b' });
  assert.deepEqual(P('model: qwen3:4b'), { op: 'model', model: 'qwen3:4b' });
  assert.deepEqual(P('görsel modelini flux-schnell yap'), { op: 'imageModel', model: 'flux-schnell' });
  assert.equal(P('qwen modelini kullan'), null, 'yerel sunucu modeli komutu (Modeller) bozulmamalı');
});

test('ayar gösterme, ajan onayı kapatılamaz, sıcaklık, yanıt uzunluğu, kalıcı depolama', () => {
  for (const s of ['ayarlarımı göster', 'ayarlar', 'hangi modeli kullanıyorum?', 'şu anki model ne']) assert.deepEqual(P(s), { op: 'show' }, s);
  assert.equal(P('ajan onayını kapat'), null, 'ajan onayı kapatılamaz: her ajan çalışmadan önce sorulur');
  assert.equal(P('sormadan çalıştır'), null);
  assert.deepEqual(P('sıcaklığı 0,7 yap'), { op: 'temperature', value: 0.7 });
  assert.deepEqual(P('temperature 5'), { op: 'temperature', value: 2 }, 'üst sınır 2');
  assert.deepEqual(P('yanıt uzunluğunu 1200 yap'), { op: 'maxTokens', value: 1200 });
  assert.deepEqual(P('max token 99999'), { op: 'maxTokens', value: 8192 });
  assert.deepEqual(P('kalıcı depolamayı aç'), { op: 'persist' });
});

test('sıradan sorular ve ajan emirleri ayar sayılmaz', () => {
  for (const s of ['dağ resmi çiz', 'quiz hazırla', 'bu makalenin anahtar kavramları neler?', 'anahtar kelimeleri çıkar', 'Gemini nedir?', 'model nasıl eğitilir', 'GPT ile Gemini arasındaki fark ne']) assert.equal(P(s), null, s);
});

test('onay cevapları ve ajan adları', () => {
  for (const s of ['tamam', 'Evet', 'olur!', 'çağır', 'ok']) assert.ok(YES_RX.test(s), s);
  for (const s of ['hayır', 'gerek yok', 'sohbet et', 'vazgeç']) assert.ok(NO_RX.test(s), s);
  assert.ok(!YES_RX.test('tamam ama önce özetle'), 'cümle içindeki tamam onay değildir');
  assert.equal(agentLabel('Görsel ajanı'), 'Görsel ajanı');
  assert.equal(agentLabel('Quiz'), 'Quiz ajanı');
  assert.equal(agentLabel('dönüştürme'), 'Dönüştürme ajanı');
  assert.equal(accusative('Görsel ajanı'), 'Görsel ajanını');
  assert.equal(agentKind('Görsel ajanı'), 'image');
  assert.equal(agentKind('Görsel soru ajanı'), 'vision');
  assert.equal(agentKind('Seslendirme ajanı'), 'tts');
  assert.equal(agentKind('Web araştırma ajanı'), 'web');
  assert.equal(agentKind('Kaynak özeti ajanı'), 'text');
  assert.equal(agentKind('Bilgi sistemi ajanı'), 'text', 'sohbet modeliyle çalışır; “yerel sunucu gerekiyor” denmez');
  assert.equal(findProvider('LM Studio'), 'lmstudio');
});

test('bilgisayardaki sunucu sohbetten: seçim kartı, adres, model listesi, medya modelleri', () => {
  for (const s of ['sunucu seç', 'sunucuyu değiştir', 'yerel sunucuya bağlan', 'bilgisayarımdaki sunucu', 'sağlayıcı seç', 'sağlayıcıyı değiştir', 'api bağla', 'yapay zekâ seç', 'motor seç', 'api ayarları', 'sağlayıcı']) assert.deepEqual(P(s), { op: 'pick' }, s);
  for (const s of ['class sunucusuna geç', 'class sunucusunu kullan', 'class sunucusuna bağlan', 'class sunucusu']) assert.deepEqual(P(s), { op: 'own' }, s);
  for (const s of ['demo', 'demo kipi', 'demo kipini aç']) assert.deepEqual(P(s), { op: 'demo' }, s);
  for (const s of ['yerel sunucuyu kullan', 'yerel sunucuya geç', 'sunucu ayarları']) assert.deepEqual(P(s), { op: 'pick' }, s);
  assert.deepEqual(P('hangi sunucuyu kullanıyorum'), { op: 'show' });
  for (const s of ['modelleri listele', 'modelleri göster', 'hangi modeller var', 'model listesi', 'bağlantıyı test et']) assert.deepEqual(P(s), { op: 'models' }, s);
  assert.deepEqual(P('ollama adresini http://192.168.1.5:11434/v1 yap'), { op: 'base', provider: 'ollama', url: 'http://192.168.1.5:11434/v1' });
  assert.deepEqual(P('ollama adresini 192.168.1.5:11434 yap'), { op: 'base', provider: 'ollama', url: 'http://192.168.1.5:11434' }, 'http:// yazmak gerekmez');
  assert.deepEqual(P('sunucu adresi 192.168.1.20:8080'), { op: 'base', provider: '', url: 'http://192.168.1.20:8080' });
  assert.deepEqual(P('sunucu adresi: http://pc.local:8080/v1/'), { op: 'base', provider: '', url: 'http://pc.local:8080/v1' }, 'sondaki / atılır');
  assert.deepEqual(P('api adresi: https://example.com/v1/'), { op: 'base', provider: '', url: 'https://example.com/v1' }, 'adres internette olsa da komut tanınır: yerel olup olmadığına kapı karar verir (localonly.js)');
  for (const s of ['adresi ftp://x.y yap', 'okulun adresi ne', 'sunucu adresi nedir', 'ev adresi 12']) assert.equal(P(s), null, s);
  assert.deepEqual(P('ses modelini tts-1 yap'), { op: 'media', kind: 'tts', model: 'tts-1' });
  assert.deepEqual(P('yazıya dök modelini whisper-1 yap'), { op: 'media', kind: 'stt', model: 'whisper-1' });
  assert.deepEqual(P('sesi nova yap'), { op: 'media', kind: 'voice', model: 'nova' });
  assert.deepEqual(P('ikinci sesi onyx yap'), { op: 'media', kind: 'voice2', model: 'onyx' });
  assert.deepEqual(P('görsel modelini kapat'), { op: 'media', kind: 'image', model: '' });
  assert.deepEqual(P('ses modelini kapat'), { op: 'media', kind: 'tts', model: '' });
  for (const s of ['sesi kapat', 'sesi aç', 'sesli özet hazırla', 'ses kaydını yazıya dök', 'bu sesi dinle', 'sağlayıcılar arasındaki fark ne']) assert.equal(P(s), null, s);
});

test('"model indir" ve "model seç" listeyi açar (hiçbir şey kendiliğinden inmez); soru ve başka konu açmaz', () => {
  for (const s of ['model indir', 'Model indir.', 'model indirelim', 'bir model indir lütfen', 'yeni model yükle', 'yerel model indir', 'uygun model seç', 'model seç', 'modeli değiştir', 'model yüklemek istiyorum', 'yapay zeka modeli seç']) assert.deepEqual(P(s), { op: 'pickModel', cat: 'chat' }, s);
  for (const [s, cat] of [['görsel modeli ekle', 'image'], ['görsel modeli kur', 'image'], ['ses modeli ekle', 'audio']]) assert.deepEqual(P(s), { op: 'pickModel', cat }, s);
  for (const s of ['model indirme nasıl yapılır', 'model indir mi', 'model indirmek güvenli mi?', 'model uçak yapımı', 'araba modeli seçerken nelere bakılır']) assert.equal(P(s), null, s);
});

test('"yapay zekâ ile devam et", "ajan yapsın": işin nerede çalışacağı tanınır (cevabı app.js verir); tek söz, soru ve başka cümle sayılmaz', () => {
  for (const t of ['ajanla değil yapay zekâ ile devam et', 'Ajanla değil, yapay zeka ile devam et.', 'yapay zekâ ile devam et', 'yapay zekayla devam', 'yapay zekaya geç', 'artık çevrimiçi devam et', 'online devam', 'çevrimiçine geç', 'buluttaki modele geç']) assert.equal(placeAsk(t), 'online', t);
  for (const t of ['yapay zeka değil ajanla devam et', 'ajana geç', 'bundan sonra ajan yapsın', 'gguf ile devam et lütfen', 'yerelde devam et', 'ajan yapsın', 'yerel modele geç', 'çevrimdışı çalış']) assert.equal(placeAsk(t), 'local', t);
  for (const t of ['yapay zeka ile devam etmek ne demek?', 'ajan nedir', 'yapay zekâ nedir?', 'yapay zekâ', 'ajan', 'yerel', 'çevrimiçi', 'devam et', 'tamam', 'yapay zekâ seç', 'yerel sunucuyu aç', 'ajanla değil ajanla devam et', 'kedi değil yapay zeka ile devam et', 'yapay zeka ile devam et ve özetle', '']) assert.equal(placeAsk(t), '', t);
  assert.ok(!YES_RX.test('ajan') && !NO_RX.test('yapay zekâ'), 'onay / ret kalıplarına karışmaz');
  assert.deepEqual(P('yapay zekâ seç'), { op: 'pick' }, 'kart yokken "yapay zekâ seç" seçim kartını açar');
  assert.equal(jobName('Görsel ajanı'), 'Görsel');
  assert.equal(jobName('Kaynak özeti ajanı'), 'Kaynak özeti');
  assert.equal(jobName(''), 'Bu');
});

test('internet sözü tek başına çevrimiçi model istemek değildir', () => {
  for (const t of ['interneti kullan', 'internetten kullan']) assert.equal(placeAsk(t), '', t);
  for (const t of ['internetteki modeli kullan', 'internetteki yapay zekâyı kullan', 'internet modeli kullan']) assert.equal(placeAsk(t), 'online', t);
});

test('sohbete şerit düşüren istekler: "komutlar" / "konular" (modele gitmez), cümleler karışmaz', async () => {
  const { slideIntent } = await import('../docs/chatcmd.js');
  for (const s of ['komutlar', 'Komutlar', 'komutları göster', 'Komutları listele.', 'komut listesi', 'hangi komutlar var?', 'lütfen komutları aç'])
    assert.equal(slideIntent(s), 'cmds', s);
  for (const s of ['konular', 'Konular!', 'konuları göster', 'eski sohbetler', 'eski sohbetleri aç', 'sohbet geçmişi', 'sohbet geçmişini göster', 'geçmiş sohbetler'])
    assert.equal(slideIntent(s), 'topics', s);
  for (const s of ['konular hakkında bilgi ver', 'bu konular zor', 'komutlar nasıl çalışıyor anlat', 'zihin haritası çıkar', 'komut', '', 'konuları özetle'])
    assert.equal(slideIntent(s), null, s);
});

test('GodMode yalnız yazıyla: soru, aç/kapat, model seçimi, durum', async () => {
  const { godmodeIntent: G, godmodeTargets: T } = await import('../docs/chatcmd.js');
  assert.deepEqual(G('godmode: Türkiye’nin başkenti?'), { kind: 'ask', q: 'Türkiye’nin başkenti?' });
  assert.deepEqual(G('God Mode: iki\nsatır'), { kind: 'ask', q: 'iki\nsatır' });
  assert.deepEqual(G('tanrı modu: x'), { kind: 'ask', q: 'x' });
  assert.deepEqual(G('tüm modellere sor: 2+2 kaç?'), { kind: 'ask', q: '2+2 kaç?' });
  assert.deepEqual(G('bütün modellere sor 2+2'), { kind: 'ask', q: '2+2' });
  assert.deepEqual(G('modelleri karşılaştır: özetle'), { kind: 'ask', q: 'özetle' });
  for (const t of ['godmode aç', 'GodMode’u aç', "godmode'u başlat", 'god mode aç.']) assert.deepEqual(G(t), { kind: 'on' }, t);
  for (const t of ['godmode kapat', 'godmodeu kapat', 'GodMode’u kapat!']) assert.deepEqual(G(t), { kind: 'off' }, t);
  for (const t of ['godmode', 'godmode nedir?', 'god modu durumu', 'godmode modelleri', 'GodMode yardım']) assert.deepEqual(G(t), { kind: 'status' }, t);
  assert.deepEqual(G('godmode modelleri: ollama ve yerel'), { kind: 'set', ids: ['ollama', 'engine'], unknown: [] });
  assert.deepEqual(G('godmode modelleri: gemini, groq ve yerel'), { kind: 'set', ids: ['engine'], unknown: ['gemini', 'groq'] }, 'çevrimiçi servis katılamaz');
  assert.deepEqual(G('godmode modelleri: hepsi'), { kind: 'set', ids: [], unknown: [] });
  assert.deepEqual(T('lm studio, colibri, chatgpt, xyz'), { ids: ['lmstudio', 'colibri'], unknown: ['chatgpt', 'xyz'] });
  /* sıradan cümleler GodMode'a gitmez */
  for (const t of ['godmode nasıl bir proje?', 'merhaba godmode', 'modelleri karşılaştır', 'tüm modeller', 'mod aç']) assert.equal(G(t), null, t);
  assert.equal(agentKind('GodMode ajanı'), 'multi');
  assert.equal(agentKind('M3U kontrol ajanı'), 'm3u');
});
