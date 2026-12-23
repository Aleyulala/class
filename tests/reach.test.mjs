/* Kaynak kanalları (scripts/search/reach.js) — agent-reach uyarlaması.
   İnternete çıkılmaz: her dış hizmet (GitHub API, Vikipedi, arXiv, HN, Reddit, Jina, Exa, DuckDuckGo) sahte yanıtla sınanır.
   Canlı sınama yalnız istenirse: CLASS_REACH_LIVE=1 (GitHub API; bu makinede vekil sunucu varsa NODE_USE_ENV_PROXY=1). */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const R = require('../scripts/search/reach.js');

const J = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', ...headers } });
const T = (v, status = 200, headers = {}) => new Response(v, { status, headers: { 'content-type': 'text/plain', ...headers } });
const LONG = (w) => Array.from({ length: 60 }, (_, i) => `${w} hakkında ${i + 1}. cümle; konuyla ilgili açıklayıcı bir bilgi içerir.`).join(' ');

/** Sahte ağ: [düzenli ifade, (url, init) => Response] listesi; her çağrı `calls` içine yazılır. */
function net(routes) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body, accept: init.headers?.Accept, auth: init.headers?.Authorization });
    for (const [rx, fn] of routes) if (rx.test(String(url))) return fn(String(url), init);
    return T('yok', 404);
  };
  return { fetch, calls, hosts: () => calls.map((c) => new URL(c.url).hostname) };
}
const assertPublic = async (u) => { const h = new URL(u).hostname; if (/^(?:127\.|10\.|192\.168\.)|^localhost$/.test(h)) throw Object.assign(new Error('Yerel ağ adresleri güvenlik nedeniyle engellendi.'), { code: 'BLOCKED_URL' }); };
const noYt = { has: async () => false, transcript: async () => { throw new Error('yok'); }, search: async () => [] };
const make = (n, extra = {}) => R.createReach({ fetch: n.fetch, assertPublic, cacheDir: null, yt: noYt, thirdParty: true,
  fetchPage: async () => { throw new Error('Sayfa açılamadı (HTTP 403).'); }, ddgSearch: async () => [], ...extra });

test('sorgu planı: site adı kanal seçer, ipuçları kanal ekler', () => {
  assert.deepEqual(R.planQuery("github'da yapay zeka ajanı"), { query: 'yapay zeka ajanı', channels: ['github'], explicit: true });
  assert.deepEqual(R.planQuery("reddit'te en iyi klavye").channels, ['reddit']);
  assert.deepEqual(R.planQuery('hacker news ve github yerel dil modeli'), { query: 'yerel dil modeli', channels: ['github', 'hackernews'], explicit: true });
  assert.deepEqual(R.planQuery('Osmanlı’da matbaa').channels, ['web', 'wikipedia']);
  assert.deepEqual(R.planQuery('python kütüphanesi pdf okuma').channels, ['web', 'wikipedia', 'github']);
  assert.deepEqual(R.planQuery('kara delik makaleleri').channels, ['web', 'wikipedia', 'arxiv']);
  assert.deepEqual(R.planQuery('transformer attention').channels, ['web', 'wikipedia', 'arxiv']);
  assert.deepEqual(R.planQuery('ışık', ['arxiv', 'yok', 'web']).channels, ['web', 'arxiv'], 'istenen kanallar, bilinmeyen atılır');
  assert.equal(R.planQuery('github').query, '', 'yalnız kanal adı: konu boş');
});

test('adres birleştirme: aynı sayfa bir kez, kanallar dönüşümlü', () => {
  assert.equal(R.normUrl('http://www.Example.com/a/?utm_source=x&b=1#k'), R.normUrl('https://example.com/a?b=1'));
  assert.equal(R.normUrl('https://tr.m.wikipedia.org/wiki/Fotosentez'), R.normUrl('https://tr.wikipedia.org/wiki/Fotosentez/'));
  const rows = R.mergeRows([[{ url: 'https://a.com/1' }, { url: 'https://a.com/2' }], [{ url: 'https://tr.m.wikipedia.org/wiki/X' }, { url: 'http://a.com/1/' }], [{ url: 'https://tr.wikipedia.org/wiki/X' }]], 10);
  assert.deepEqual(rows.map((r) => r.url), ['https://a.com/1', 'https://tr.m.wikipedia.org/wiki/X', 'https://a.com/2']);
});

test('okunabilirlik: doğrulama ve giriş sayfaları kaynak sayılmaz', () => {
  assert.equal(R.readable({ title: 'Just a moment...', text: 'Checking your browser before accessing example.com' }), false);
  assert.equal(R.readable({ title: 'Giriş yap', text: 'Devam etmek için giriş yapın. E-posta Parola' }), false);
  assert.equal(R.readable({ title: 'X', text: 'Please log in to continue.' }), false);
  assert.equal(R.readable({ title: 'Fotosentez', text: 'Fotosentez' }), false);
  assert.equal(R.readable({ title: 'Fotosentez', text: LONG('Fotosentez') }), true);
  assert.equal(R.isAntiBot('Title: Attention Required! | Cloudflare\nRay ID: 1'), true);
});

test('web sayfası: Class okuyucu olmazsa Jina Reader, her deneme kayıtlı', async () => {
  const n = net([[/^https:\/\/r\.jina\.ai\//, () => T(`Title: Uzun Yazı\nURL Source: https://site.example/yazi\nPublished Time: 2026-01-02\n\nMarkdown Content:\n${LONG('Gök')}`)]]);
  const r = await make(n).read('https://site.example/yazi');
  assert.equal(r.via, 'jina'); assert.equal(r.third, true); assert.equal(r.title, 'Uzun Yazı'); assert.equal(r.published, '2026-01-02');
  assert.deepEqual(r.attempts.map((a) => [a.via, a.result]), [['class', 'ERROR'], ['jina', 'OK']]);
  assert.match(r.attempts[0].error, /HTTP 403/);
  assert.equal(n.calls[0].url, 'https://r.jina.ai/https://site.example/yazi'); assert.equal(n.calls[0].accept, 'text/plain');
});

test('web sayfası: doğrulama sayfası → Jina da takılırsa → Exa', async () => {
  const n = net([
    [/r\.jina\.ai/, () => T('Title: Just a moment...\n\nWarning: This page maybe requiring CAPTCHA\n\n## Performing security verification')],
    [/mcp\.exa\.ai/, (u, init) => { const b = JSON.parse(init.body); assert.equal(b.params.name, 'web_fetch_exa'); return T(`event: message\ndata: ${JSON.stringify({ result: { content: [{ type: 'text', text: `Title: Gerçek Başlık\nURL: https://site.example/x\nPublished: N/A\nAuthor: Ayşe\nText:\n${LONG('Ay')}` }] } })}`); }],
  ]);
  const r = await make(n, { fetchPage: async () => ({ title: 'Just a moment...', text: 'Checking your browser before accessing site.example' }) }).read('https://site.example/x');
  assert.equal(r.via, 'exa'); assert.equal(r.title, 'Gerçek Başlık'); assert.equal(r.author, 'Ayşe');
  assert.deepEqual(r.attempts.map((a) => a.result), ['BLOCKED', 'BLOCKED', 'OK']);
});

test('yedekler kapalıysa üçüncü taraflara adres gitmez; hata denenen yolları söyler', async () => {
  const n = net([]);
  await assert.rejects(make(n).read('https://site.example/y', { thirdParty: false }), (e) => {
    assert.equal(e.code, 'UNREADABLE'); assert.match(e.message, /Class okuyucu: Sayfa açılamadı \(HTTP 403\)/); assert.match(e.message, /Jina Reader \(r\.jina\.ai\): üçüncü taraf yedekler kapalı/);
    assert.deepEqual(e.attempts.map((a) => a.result), ['ERROR', 'OFF', 'OFF']); return true;
  });
  assert.equal(n.calls.length, 0);
});

test('kısa metin zayıf sayılır: daha iyisi yoksa yine de döner', async () => {
  const n = net([[/r\.jina\.ai/, () => T('hata', 500)], [/mcp\.exa\.ai/, () => T('', 429)]]);
  const r = await make(n, { fetchPage: async () => ({ title: 'Kısa', text: 'Bu sayfada yalnızca kısa bir açıklama var, devamı betikle yükleniyor ve okunamıyor.' }) }).read('https://site.example/k');
  assert.equal(r.via, 'class'); assert.equal(r.weak, true);
  assert.deepEqual(r.attempts.map((a) => a.result), ['WEAK', 'UPSTREAM', 'RATE_LIMITED']);
});

test('yerel ağ adresi okunmaz; yönlendirmeyle yerel ağa gidilmez; boyut sınırı', async () => {
  const n = net([[/r\.jina\.ai/, () => new Response(null, { status: 302, headers: { location: 'http://10.0.0.5/admin' } })], [/mcp\.exa\.ai/, () => T('x'.repeat(10), 200, { 'content-length': String(6 * 1024 * 1024) })]]);
  const rc = make(n);
  await assert.rejects(rc.read('http://127.0.0.1:8080/'), (e) => e.code === 'BLOCKED_URL');
  await assert.rejects(rc.read('https://site.example/z'), (e) => {
    assert.equal(e.attempts[1].result, 'BLOCKED_URL'); assert.match(e.attempts[1].error, /Yerel ağ/);
    assert.equal(e.attempts[2].result, 'TOO_BIG'); return true;
  });
  assert.ok(!n.calls.some((c) => c.url.includes('10.0.0.5')), 'yerel adrese istek gitmedi');
});

test('GitHub: depo + README, konu + yorumlar, ham dosya; GitHub dışı sayfalar genel okuyucuya', async () => {
  const n = net([
    [/api\.github\.com\/repos\/acme\/tool\/readme$/, (u, i) => { assert.equal(i.headers.Accept, 'application/vnd.github.raw'); return T('# Tool\n\nKurulum: npm i tool'); }],
    [/api\.github\.com\/repos\/acme\/tool$/, () => J({ full_name: 'acme/tool', html_url: 'https://github.com/acme/tool', description: 'Örnek araç', stargazers_count: 42, language: 'JavaScript', license: { spdx_id: 'MIT' }, pushed_at: '2026-11-01T00:00:00Z', topics: ['cli'], owner: { login: 'acme' } })],
    [/issues\/7\/comments/, () => J([{ user: { login: 'ali' }, body: 'Bende de oluyor.' }])],
    [/issues\/7$/, () => J({ title: 'Çöküyor', state: 'open', body: 'Açınca çöküyor.', user: { login: 'veli' }, created_at: '2026-10-10', html_url: 'https://github.com/acme/tool/issues/7' })],
    [/raw\.githubusercontent\.com\/acme\/tool\/main\/docs\/k%C4%B1lavuz\.md/, () => T('Kılavuz metni')],
  ]);
  const rc = make(n, { fetchPage: async (u) => ({ title: 'GitHub Features', text: LONG('Özellik') }) });
  const repo = await rc.read('https://github.com/acme/tool');
  assert.equal(repo.via, 'github-api'); assert.equal(repo.channel, 'github'); assert.equal(repo.title, 'acme/tool');
  assert.match(repo.text, /★ 42 · JavaScript · MIT · son güncelleme 2026-11-01/); assert.match(repo.text, /Kurulum: npm i tool/); assert.match(repo.text, /Konular: cli/);
  const issue = await rc.read('https://github.com/acme/tool/issues/7');
  assert.equal(issue.title, 'acme/tool#7: Çöküyor'); assert.match(issue.text, /Konu \(issue\) #7 · açık · @veli/); assert.match(issue.text, /@ali: Bende de oluyor\./);
  const file = await rc.read('https://github.com/acme/tool/blob/main/docs/kılavuz.md');
  assert.equal(file.text, 'Kılavuz metni');
  const feat = await rc.read('https://github.com/features/copilot');
  assert.equal(feat.via, 'class'); assert.equal(feat.attempts[0].result, 'NA');
  assert.ok(!n.calls.some((c) => c.auth), 'anahtar verilmedikçe Authorization yok');
});

test('Vikipedi, arXiv, Hacker News, Reddit okuyucuları; Reddit engellerse yedek yol', async () => {
  const n = net([
    [/tr\.wikipedia\.org\/w\/api\.php/, (u) => { assert.equal(new URL(u).searchParams.get('titles'), 'Kara delik'); return J({ query: { pages: [{ title: 'Kara delik', fullurl: 'https://tr.wikipedia.org/wiki/Kara_delik', extract: LONG('Kara delik') }] } }); }],
    [/export\.arxiv\.org\/api\/query\?id_list=2401\.01234/, () => T('<feed><entry><id>http://arxiv.org/abs/2401.01234v2</id><published>2024-01-03T00:00:00Z</published><title>Black Hole\n  Shadows</title><summary>We study shadows.</summary><author><name>A. Yılmaz</name></author><author><name>B. Kaya</name></author></entry></feed>')],
    [/hn\.algolia\.com\/api\/v1\/items\/42/, () => J({ title: 'Show HN: Araç', points: 120, author: 'pg', created_at: '2026-05-01', url: 'https://tool.example', text: '<p>Merhaba</p>', children: [{ author: 'a', text: 'Güzel &amp; hızlı', children: [{ author: 'b', text: 'Katılıyorum' }] }] })],
    [/reddit\.com\/comments\/abc123\.json/, () => J([{ data: { children: [{ data: { title: 'Hangi klavye?', subreddit: 'klavye', score: 10, author: 'x', selftext: 'Öneri lazım.', permalink: '/r/klavye/comments/abc123/hangi/' } }] } }, { data: { children: [{ kind: 't1', data: { author: 'y', body: 'Mekanik al.', replies: { data: { children: [{ kind: 't1', data: { author: 'z', body: 'Katılıyorum.' } }] } } } }] } }])],
    [/reddit\.com\/comments\/blocked\.json/, () => T('Blocked', 403)],
  ]);
  const rc = make(n, { fetchPage: async () => ({ title: 'Reddit sayfası', text: LONG('Reddit') }) });
  const w = await rc.read('https://tr.m.wikipedia.org/wiki/Kara_delik#Tarih');
  assert.equal(w.via, 'wiki-api'); assert.equal(w.label, 'Vikipedi');
  const a = await rc.read('https://arxiv.org/pdf/2401.01234v2.pdf');
  assert.equal(a.title, 'Black Hole Shadows'); assert.equal(a.url, 'https://arxiv.org/abs/2401.01234'); assert.match(a.text, /Yazarlar: A\. Yılmaz, B\. Kaya/); assert.match(a.note, /özet/);
  const h = await rc.read('https://news.ycombinator.com/item?id=42');
  assert.match(h.text, /120 puan · @pg/); assert.match(h.text, /@a: Güzel & hızlı/); assert.match(h.text, /  @b: Katılıyorum/);
  const rd = await rc.read('https://www.reddit.com/r/klavye/comments/abc123/hangi/');
  assert.equal(rd.title, 'Hangi klavye?'); assert.match(rd.text, /u\/y: Mekanik al\./); assert.match(rd.text, /  u\/z: Katılıyorum\./);
  const rb = await rc.read('https://www.reddit.com/r/klavye/comments/blocked/x/');
  assert.equal(rb.via, 'class'); assert.equal(rb.attempts[0].result, 'BLOCKED');
});

test('YouTube: yt-dlp varsa altyazı, yoksa yalnız başlık ve bunu açıkça söyler', async () => {
  const n = net([[/youtube\.com\/oembed/, () => J({ title: 'Türev Dersi', author_name: 'Hoca' })]]);
  const without = await make(n).read('https://youtu.be/abcdefghijk');
  assert.equal(without.via, 'oembed'); assert.equal(without.weak, true); assert.match(without.note, /yt-dlp gerekir/); assert.match(without.text, /Kanal: Hoca/);
  assert.equal(without.attempts[0].result, 'NEED_TOOL');
  const yt = { has: async () => true, transcript: async (u) => ({ title: 'Türev Dersi', lang: 'tr', text: `${u}\nTürev bir fonksiyonun değişim hızıdır.` }), search: async () => [] };
  const withYt = await make(n, { yt }).read('https://www.youtube.com/watch?v=abcdefghijk&t=10');
  assert.equal(withYt.via, 'yt-dlp'); assert.match(withYt.text, /watch\?v=abcdefghijk\nTürev/); assert.match(withYt.note, /altyazısı okundu \(tr\)/);
});

test('arama: web + Vikipedi + arXiv birlikte, dönüşümlü, web sonuçları okunur', async () => {
  const n = net([
    [/wikipedia\.org\/w\/api\.php/, (u) => { const lang = new URL(u).hostname.slice(0, 2); return J({ query: { pages: [{ index: 1, title: `Gravity (${lang})`, fullurl: `https://${lang}.wikipedia.org/wiki/Gravity`, extract: 'Gravity is a fundamental interaction which causes mutual attraction.' }] } }); }],
    [/export\.arxiv\.org\/api\/query\?search_query=all%3Agravity\+AND\+all%3Awaves/, () => T('<feed><entry><id>http://arxiv.org/abs/1602.03837v1</id><published>2016-02-11</published><title>Observation of Gravitational Waves</title><summary>On September 14, 2015 both detectors observed a gravity waves signal.</summary><author><name>LIGO</name></author></entry></feed>')],
  ]);
  const ddg = async (q) => [{ title: 'Gravity waves explained', url: 'https://site.example/gw', snippet: 'gravity waves' }, { title: 'Same page', url: 'http://www.site.example/gw/?utm_source=ddg', snippet: '' }, { title: 'Wiki copy', url: 'https://en.m.wikipedia.org/wiki/Gravity' }];
  const rc = make(n, { ddgSearch: ddg, fetchPage: async (u) => ({ title: 'Gravity waves explained', text: LONG('Gravity waves') }) });
  const r = await rc.search('gravity waves');
  assert.equal(r.query, 'gravity waves');
  assert.deepEqual(r.channels.map((c) => [c.name, c.ok, c.via]), [['web', true, 'ddg'], ['wikipedia', true, 'wiki-api'], ['arxiv', true, 'arxiv-api']]);
  assert.deepEqual(r.sources.map((s) => s.channel), ['web', 'wikipedia', 'arxiv', 'wikipedia'], 'dönüşümlü ve tekrarsız (ikinci web sonucu aynı sayfa, üçüncüsü Vikipedi kopyası)');
  const web = r.sources[0]; assert.equal(web.fetched, true); assert.equal(web.via, 'class'); assert.equal(web.viaLabel, 'Class okuyucu'); assert.match(web.content, /Gravity waves hakkında 1\./);
  assert.equal(r.sources[2].title, 'Observation of Gravitational Waves'); assert.match(r.sources[2].content, /Özet: On September 14/);
  assert.deepEqual(r.sources.map((s) => s.index), [1, 2, 3, 4]);
});

test('arama: DuckDuckGo boşsa Exa; yedekler kapalıysa web kanalı dürüstçe başarısız, diğerleri sürer', async () => {
  const exa = `Title: Fotosentez nedir\nURL: https://bio.example/fs\nPublished: 2025-03-01\nAuthor: N/A\nText: ${LONG('Fotosentez')}\n\nTitle: İkinci\nURL: https://bio.example/2\nText: kısa`;
  const n = net([
    [/mcp\.exa\.ai/, (u, i) => { assert.equal(JSON.parse(i.body).params.name, 'web_search_exa'); return J({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: exa }] } }); }],
    [/wikipedia\.org/, () => J({ query: { pages: [{ index: 1, title: 'Fotosentez', fullurl: 'https://tr.wikipedia.org/wiki/Fotosentez', extract: 'Fotosentez, bitkilerin ışıkla besin ürettiği süreçtir.' }] } })],
    [/arxiv/, () => T('<feed></feed>')],
  ]);
  const rc = make(n);
  const r = await rc.search('fotosentez', { fetchLimit: 0 });
  assert.equal(r.channels[0].via, 'exa'); assert.deepEqual(r.channels[0].attempts.map((a) => a.result), ['EMPTY', 'OK']);
  assert.equal(r.sources[0].title, 'Fotosentez nedir'); assert.equal(r.sources[0].via, 'exa'); assert.equal(r.sources[0].third, true);
  assert.equal(r.channels[2].ok, false, 'arXiv: sonuç yok');
  const off = await rc.search('fotosentez', { thirdParty: false, fetchLimit: 0 });
  assert.equal(off.channels[0].ok, false); assert.deepEqual(off.channels[0].attempts.map((a) => a.result), ['EMPTY', 'OFF']);
  assert.ok(off.sources.length >= 1 && off.sources.every((s) => s.channel !== 'web'));
});

test('arama: GitHub istek sınırı → site içi DuckDuckGo; yavaş kanal tüm aramayı bekletmez', async () => {
  const n = net([[/api\.github\.com\/search/, () => J({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0' })]]);
  const ddg = async (q) => (q.startsWith('site:github.com') ? [{ title: 'acme/agent', url: 'https://github.com/acme/agent', snippet: 'ajan' }, { title: 'başka', url: 'https://gitlab.com/x' }] : []);
  const r = await make(n, { ddgSearch: ddg }).search("github'da ajan", { fetchLimit: 0 });
  assert.deepEqual(r.channels.map((c) => [c.name, c.via]), [['github', 'ddg-site']]);
  assert.deepEqual(r.channels[0].attempts.map((a) => a.result), ['RATE_LIMITED', 'OK']);
  assert.deepEqual(r.sources.map((s) => s.url), ['https://github.com/acme/agent'], 'site dışı sonuç atılır');

  const slow = net([[/wikipedia/, (u, i) => new Promise((_, rej) => i.signal.addEventListener('abort', () => rej(i.signal.reason)))], [/arxiv/, () => T('<feed></feed>')]]);
  const t0 = Date.now();
  const s = await make(slow, { ddgSearch: async () => [{ title: 'Kara delik', url: 'https://a.example/k', snippet: 'kara delik' }] }).search('kara delik', { channelTimeout: 300, fetchLimit: 0 });
  assert.ok(Date.now() - t0 < 3000, 'zaman aşımıyla biter');
  const wiki = s.channels.find((c) => c.name === 'wikipedia'); assert.equal(wiki.ok, false); assert.match(wiki.error, /zaman aşımı/);
  assert.equal(s.sources[0].url, 'https://a.example/k');
});

test('önbellek: aynı arama ikinci kez ağa çıkmaz', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'reach-')); let ddgN = 0;
  try {
    const n = net([[/wikipedia/, () => J({ query: { pages: [] } })], [/arxiv/, () => T('<feed></feed>')]]);
    const rc = make(n, { cacheDir: dir, ddgSearch: async (q) => { if (!q.startsWith('site:')) ddgN++; return [{ title: 'A', url: 'https://a.example/', snippet: 's' }]; } });
    const a = await rc.search('önbellek deneme', { fetchLimit: 0 }); const b = await rc.search('önbellek deneme', { fetchLimit: 0 });
    assert.equal(a.cached, false); assert.equal(b.cached, true); assert.equal(ddgN, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('HTTP uçları: /api/reach/search, /read, /channels; hatalı istek 400', async (t) => {
  const n = net([[/r\.jina\.ai/, () => T(`Title: Okunan\n\nMarkdown Content:\n${LONG('Okunan')}`)], [/wikipedia/, () => J({ query: { pages: [] } })], [/arxiv/, () => T('<feed></feed>')]]);
  const rc = make(n, { ddgSearch: async () => [{ title: 'Sonuç', url: 'https://r.example/1', snippet: 'konu' }] });
  const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  const readJsonBody = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(JSON.parse(b || '{}'))); });
  const srv = http.createServer(async (req, res) => { if (!(await rc.handle(req, res, { json, readJsonBody }))) json(res, 404, {}); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const s = await post('/api/reach/search', { query: 'konu', fetchLimit: 1 }); assert.equal(s.status, 200);
  const sj = await s.json(); assert.equal(sj.sources[0].via, 'jina'); assert.equal(sj.sources[0].viaLabel, 'Jina Reader (r.jina.ai)');
  const rd = await (await post('/api/reach/read', { url: 'https://r.example/1' })).json(); assert.equal(rd.title, 'Okunan');
  const bad = await post('/api/reach/read', { url: 'ftp://x' }); assert.equal(bad.status, 400); assert.match((await bad.json()).error, /http\(s\)/);
  const loc = await post('/api/reach/read', { url: 'http://192.168.1.1/' }); assert.equal(loc.status, 400);
  const un = await post('/api/reach/read', { url: 'https://r2.example/', thirdParty: false }); assert.equal(un.status, 502); assert.equal((await un.json()).attempts.length, 3);
  const ch = await (await fetch(base + '/api/reach/channels')).json();
  assert.deepEqual(ch.channels.map((c) => c.name), ['web', 'wikipedia', 'github', 'arxiv', 'hackernews', 'reddit', 'youtube']);
  assert.equal(ch.ytDlp, false); assert.match(ch.channels.at(-1).note, /pip install yt-dlp/);
  assert.equal((await post('/api/reach/search', { query: '  ' })).status, 400);
});

const live = process.env.CLASS_REACH_LIVE === '1';
test('canlı: GitHub API (arama + depo okuma)', { skip: !live && 'canlı sınama istenmedi (CLASS_REACH_LIVE=1)', timeout: 60000 }, async () => {
  const rc = R.createReach({ cacheDir: null, yt: noYt, thirdParty: false, ddgSearch: async () => [] });
  const t0 = Date.now(); const s = await rc.search("github'da yt-dlp", { fetchLimit: 0, limit: 3 }); const ms = Date.now() - t0;
  assert.equal(s.channels[0].via, 'github-api', JSON.stringify(s.channels[0].attempts)); assert.ok(s.sources.length >= 1);
  assert.ok(s.sources.some((x) => /yt-dlp/i.test(x.title)));
  const t1 = Date.now(); const r = await rc.read('https://github.com/Aleyulala/class'); const ms2 = Date.now() - t1;
  assert.equal(r.via, 'github-api'); assert.match(r.text, /README|#/);
  console.log(`canlı GitHub: arama ${ms} ms (${s.sources.length} sonuç: ${s.sources.map((x) => x.title).join(', ')}), depo okuma ${ms2} ms (${r.text.length} karakter)`);
});
