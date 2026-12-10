import test from 'node:test';
import assert from 'node:assert/strict';
import { searchTerms, wikiSearch, browserSearch, topicKeys, fold, relevantRows, dedupeSentences, collapseRepeats, cleanAnswer, sourceDigest, answerMessages } from '../docs/agents/webanswer.js';
import { createHarnesses } from '../docs/agents/harness.js';
import { createTools, registerCoreTools } from '../docs/agents/tools.js';

test('arama sözcükleri: komut sözcükleri atılır', () => {
  assert.equal(searchTerms('webde iklim değişikliği ara'), 'iklim değişikliği');
  assert.equal(searchTerms("internette yapay zeka haberlerini araştır"), 'yapay zeka haberlerini');
  assert.equal(searchTerms('Osmanlı mimarisi hakkında araştırma yap'), 'Osmanlı mimarisi');
  assert.equal(searchTerms("web'de kara delik nedir arar mısın"), 'kara delik nedir');
  assert.equal(searchTerms('ara: fotosentez'), 'fotosentez');
});

test('Vikipedi araması: CORS (origin=*) adresi, sıralı sonuç, kısa sayfalar atılır', async () => {
  let url = '';
  const fetch = async (u) => { url = u; return { ok: true, json: async () => ({ query: { pages: {
    2: { index: 2, title: 'Fotosentez', fullurl: 'https://tr.wikipedia.org/wiki/Fotosentez', extract: 'Fotosentez, bitkilerin ışık enerjisini kimyasal enerjiye dönüştürdüğü süreçtir. Klorofil gerekir.' },
    1: { index: 1, title: 'Klorofil', fullurl: 'https://tr.wikipedia.org/wiki/Klorofil', extract: 'Klorofil, bitkilere yeşil rengini veren ve ışığı soğuran pigmenttir.' },
    3: { index: 3, title: 'Kısa', extract: 'Kısa.' } } } }) }; };
  const r = await wikiSearch('fotosentez', { fetch });
  assert.match(url, /^https:\/\/tr\.wikipedia\.org\/w\/api\.php\?.*origin=\*.*gsrsearch=fotosentez/);
  assert.deepEqual(r.map((x) => x.title), ['Klorofil', 'Fotosentez']);
  assert.equal(r[0].via, 'Vikipedi (tr)');
});

test('tekrarlar temizlenir: aynı cümleler, yinelenen sözcükler, genel öğüt satırları', () => {
  assert.deepEqual(dedupeSentences(['Güneş bir yıldızdır ve ısı verir.', 'Güneş bir yıldızdır ve ısı verir!', 'Ay bir uydudur.']), ['Güneş bir yıldızdır ve ısı verir.', 'Ay bir uydudur.']);
  assert.equal(collapseRepeats('yapay zeka yapay zeka yapay zeka çok çok hızlı gelişiyor'), 'yapay zeka çok hızlı gelişiyor');
  const a = cleanAnswer('Fotosentez ışıkla olur [1]. Klorofil gerekir [2] [7].\nŞunları yapabilirsiniz: kitap okuyun.\nDaha fazla bilgi için kaynaklara bakın.', 2);
  assert.equal(a, 'Fotosentez ışıkla olur [1]. Klorofil gerekir [2] .');
});

test('model yokken uydurma özet yok: kaynakların ilk cümleleri, açık not', () => {
  const src = [{ title: 'A', content: 'Kara delik ışığın bile kaçamadığı bölgedir. Kütlesi çok büyüktür. Üçüncü cümle burada.' }, { title: 'B', content: 'Kara delik ışığın bile kaçamadığı bölgedir. Olay ufku sınırdır ve geri dönüş yoktur.' }];
  const d = sourceDigest('kara delik', src);
  assert.match(d, /^Bağlı bir model olmadığı için/);
  assert.match(d, /\*\*\[1\] A\*\* — Kara delik ışığın bile kaçamadığı bölgedir\. Kütlesi çok büyüktür\./);
  assert.match(d, /\*\*\[2\] B\*\* — Olay ufku sınırdır/);
  assert.equal((d.match(/kaçamadığı/g) || []).length, 1, 'aynı cümle iki kez yazılmaz');
  assert.match(answerMessages('soru', src)[0].content, /Şunları yapabilirsiniz/);
});

test('web araştırma ajanı: .md dosyası değil, sohbette kaynaklı cevap (sunucusuz, Vikipedi)', async () => {
  const bridge = { engine: { kind: 'openai' }, current: () => ({ id: 'nb', sources: [] }), toast() {},
    complete: async (msgs) => { assert.match(msgs[1].content, /\[1\] Fotosentez/); return 'Fotosentez bitkilerin ışıkla besin üretmesidir [1].\nUmarım yardımcı olur!'; } };
  const harnesses = createHarnesses({ bridge, fetchImpl: async () => { throw new Error('sunucu yok'); } });
  const tools = registerCoreTools(createTools());
  const searchFn = async () => [{ title: 'Fotosentez', url: 'https://tr.wikipedia.org/wiki/Fotosentez', snippet: 'Fotosentez…', content: 'Fotosentez, bitkilerin ışıkla besin üretmesidir.', via: 'Vikipedi (tr)' }];
  const s = await tools.run('web.search', { query: 'webde fotosentez ara', searchFn }, { bridge, harnesses, tools });
  assert.equal(s.via, 'wikipedia'); assert.equal(s.query, 'fotosentez'); assert.equal(s.filename, '');
  const a = await tools.run('web.answer', { search: s }, { bridge, harnesses, tools });
  assert.equal(a.type, 'web'); assert.equal(a.filename, '');
  assert.match(a.text, /^\*\*fotosentez\*\*\n\nFotosentez bitkilerin ışıkla besin üretmesidir \[1\]\./);
  assert.doesNotMatch(a.text, /Umarım/);
  assert.match(a.text, /Vikipedi arandı/);
  assert.equal(a.content.length, 1);
});

/* "kaynak bul" alakasız sonuç getiriyordu: istek sözcükleri ("hakkında kaynak") aramaya karışıyor, Türkçe sözcükle İngilizce
   Vikipedi'de aranıyor ve sonuçlar konuya göre süzülmüyordu. */
test('kaynak isteği kalıpları aramaya karışmaz', () => {
  for (const [t, q] of [
    ['fotosentez hakkında kaynak bul', 'fotosentez'],
    ['bana iklim değişikliği ile ilgili kaynaklar bulur musun?', 'iklim değişikliği'],
    ['Mitoz bölünmeyle ilgili kaynak getir', 'Mitoz bölünme'],
    ['fotosentezle ilgili kaynak öner', 'fotosentez'],
    ['kara delikler için kaynak bul', 'kara delikler'],
    ['kaynak bul: Osmanlı mimarisi', 'Osmanlı mimarisi'],
    ['kaynak bul yapay zeka etiği', 'yapay zeka etiği'],
    ['Osmanlı ekonomisi kaynakları bul', 'Osmanlı ekonomisi'],
    ['lütfen kuantum bilgisayar hakkında güvenilir kaynak bulur musunuz', 'kuantum bilgisayar'],
    ['enerji kaynakları', 'enerji kaynakları'],
  ]) assert.equal(searchTerms(t), q, t);
});

test('konu sözcükleri: ekler ve yumuşama tolere edilir, dolgu sözcükleri atılır', () => {
  assert.deepEqual(topicKeys('fotosentez'), ['fotosente']);
  assert.deepEqual(topicKeys('kara delikler hakkında'), ['kara', 'deli']);
  assert.deepEqual(topicKeys('Yapay zekâ etiği nedir'), ['yapa', 'zeka', 'eti']);
  assert.deepEqual(topicKeys('ve bir bu'), []);
  assert.equal(fold('İklim DEĞİŞİKLİĞİ çığ'), 'iklim degisikligi cig');
});

test('isabet süzgeci: konu sözcükleri geçmeyen sonuç atılır, başlıkta geçen öne çıkar', () => {
  const rows = [
    { title: 'Bitki', url: 'u1', content: 'Bitkiler fotosentez yapan canlılardır; ışıkla besin üretirler.' },
    { title: 'Kaynak (kaynakça)', url: 'u2', content: 'Kaynak, bir bilginin alındığı yerdir.' },
    { title: 'Fotosentez', url: 'u3', content: 'Fotosentez, ışık enerjisinin kimyasal enerjiye dönüşmesidir.' },
    { title: 'Photosynthesis', url: 'u4', content: 'Photosynthesis is a process used by plants.' },
  ];
  assert.deepEqual(relevantRows(rows, 'fotosentez').map((r) => r.url), ['u3', 'u1']);
  /* iki sözcüklü konuda ikisi de geçmeli: yalnız "kara" geçen sayfa alakasızdır */
  const two = [
    { title: 'Karadeniz', url: 'a', content: 'Karadeniz kara ile çevrili bir iç denizdir.' },
    { title: 'Kara delik', url: 'b', content: 'Kara delik, ışığın bile kaçamadığı bölgedir.' },
    { title: 'Olay ufku', url: 'c', content: 'Bir kara deliğin sınırına olay ufku denir.' },
  ];
  assert.deepEqual(relevantRows(two, 'kara delikler').map((r) => r.url), ['b', 'c']);
  /* konu sözcüğü çıkmazsa (ör. tek harfli) süzgeç bir şey atmaz */
  assert.equal(relevantRows(rows, 'x').length, 4);
});

test('sunucusuz arama: Türkçe sözcükle İngilizce Vikipedi sonucu alakasızsa eklenmez', async () => {
  const seen = [];
  const fetch = async (u) => {
    const x = new URL(u); const lang = x.hostname.split('.')[0]; seen.push([lang, x.searchParams.get('gsrsearch')]);
    const list = lang === 'tr'
      ? [['Fotosentez', 'Fotosentez, bitkilerin ışık enerjisini kimyasal enerjiye çevirmesidir.'], ['Kaynak', 'Kaynak, bilginin alındığı yer anlamına gelen bir sözcüktür.']]
      : [['Fotosentez (album)', 'Fotosentez is a 2004 album by a Turkish band, named after photosynthesis.'], ['Source', 'A source is the origin of something, a word with many meanings.']];
    return { ok: true, json: async () => ({ query: { pages: Object.fromEntries(list.map(([t, e], i) => [i, { index: i, title: t, fullurl: `https://${lang}.wikipedia.org/wiki/${t}`, extract: e }])) } }) };
  };
  const rows = await browserSearch('fotosentez hakkında kaynak bul', { fetch });
  assert.deepEqual(seen.map(([l, q]) => [l, q]), [['tr', 'fotosentez'], ['en', 'fotosentez']]);
  assert.deepEqual(rows.map((r) => r.title), ['Fotosentez', 'Fotosentez (album)']);
});
