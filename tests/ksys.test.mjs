/* Bilgi sistemi komutu (docs/agents/ksys.js): kaynaklardan 4 bölümlü, kaynak atıflı yapılandırılmış rapor.
   İstem kurulumu, hedef ayıklama, yapıştırılan uzun istemi tanıma ve model çıktısının denetimi (atıf/bölüm). */
import test from 'node:test';
import assert from 'node:assert/strict';

import { KSYS_SECTIONS, ksysPasted, ksysTarget, ksysPrompt, ksysMessages, ksysAudit } from '../docs/agents/ksys.js';
import { classify } from '../docs/agents/route.js';

const PASTED = `Act as a product architect and AI systems designer modernizing a NotebookLM (Gemini Notebook) workflow for [TARGET_USE_CASE / PLATFORM, e.g., Google TV/streaming sticks, Stitch UI/design workflows, or multi-source research].

Transform the raw sources in this notebook into a modern, structured knowledge system with zero fluff:
1. Executive Synthesis: Extract the core thesis, key decisions, and non-obvious insights grounded strictly in the provided sources.
2. Actionable Architecture: Break the findings into modular components, clear workflows, or implementation steps with explicit inputs, outputs, and dependencies.
3. Contradictions & Gaps: Highlight conflicting claims, missing data, or unverified assumptions across sources.
4. High-Leverage Output: Generate a crisp brief, spec, or script ready for immediate execution.

Constraints:
- Cite or anchor every major claim to the uploaded sources; do not invent facts.
- Prefer concise bullet points, tables, and clear hierarchies over long narrative paragraphs.
- Avoid hype, filler, and generic advice.`;

test('dört bölüm sabit ve sıralı', () => {
  assert.deepEqual(KSYS_SECTIONS, ['Yönetici sentezi', 'Uygulanabilir mimari', 'Çelişkiler ve boşluklar', 'Hemen uygulanacak çıktı']);
});

test('yapıştırılan uzun İngilizce istem tanınır; sıradan sorular tanınmaz', () => {
  assert.equal(ksysPasted(PASTED), true);
  assert.equal(ksysPasted('Yönetici sentezi, çelişkiler ve boşluklar bölümleriyle kaynakları yapılandır'), true);
  assert.equal(ksysPasted('fotosentez nedir?'), false);
  assert.equal(ksysPasted('bilgi sistemi çıkar'), false, 'kısa komut toolMatch ile yakalanır, yapıştırma sayılmaz');
  assert.equal(ksysPasted('executive synthesis nedir'), false, 'tek terim yetmez');
});

test('hedef: "… için", iki nokta sonrası, parantez; doldurulmamış yer tutucu boş sayılır', () => {
  assert.equal(ksysTarget('Google TV için bilgi sistemi çıkar'), 'Google TV');
  assert.equal(ksysTarget('bilgi sistemi çıkar: Stitch tasarım akışı'), 'Stitch tasarım akışı');
  assert.equal(ksysTarget('bilgi sistemi oluştur (çok kaynaklı araştırma için)'), 'çok kaynaklı araştırma');
  assert.equal(ksysTarget('bilgi sistemi çıkar'), '');
  assert.equal(ksysTarget(PASTED), '', 'köşeli parantezli yer tutucu hedef değildir');
  assert.equal(ksysTarget(PASTED.replace(/\[TARGET_USE_CASE[^\]]*\]/, 'Google TV apps')), 'Google TV apps');
  assert.ok(ksysTarget('x'.repeat(300) + ' için bilgi sistemi çıkar').length <= 80, 'hedef kısaltılır');
});

test('istem: dört başlık, atıf kuralı, uydurma yasağı, hedef', () => {
  const p = ksysPrompt('Google TV');
  for (const s of KSYS_SECTIONS) assert.match(p, new RegExp('## \\d\\. ' + s));
  assert.match(p, /\[1\]/); assert.match(p, /uydurma|yazma/i); assert.match(p, /Google TV/);
  assert.match(ksysPrompt(''), /kaynakların kendi konusu/);
});

test('mesajlar: kaynaklar numaralı, atıf listesi aynı numaralarla, uzun kaynak kısaltılır', () => {
  const src = [{ title: 'A', text: 'birinci kaynak metni' }, { title: 'B', text: 'x'.repeat(5000) }];
  const r = ksysMessages(src, { target: '', cap: 2000 });
  assert.equal(r.messages[0].role, 'system'); assert.equal(r.messages[1].role, 'user');
  assert.match(r.messages[0].content, /\[1\] A\n/); assert.match(r.messages[0].content, /\[2\] B\n/);
  assert.deepEqual(r.cites.map((c) => [c.n, c.title]), [[1, 'A'], [2, 'B']]);
  assert.equal(r.cut, true); assert.ok(r.cites[1].text.length <= 1000);
  assert.equal(ksysMessages([], { cap: 2000 }).messages.length, 0, 'kaynak yoksa mesaj yok');
});

const GOOD = `## 1. Yönetici sentezi
- Bitkiler ışıkla glikoz üretir [1].
## 2. Uygulanabilir mimari
| Bileşen | Girdi | Çıktı | Bağımlılık |
|---|---|---|---|
| Işık evresi | ışık, su | ATP | klorofil [1] |
## 3. Çelişkiler ve boşluklar
- Kaynaklarda çelişki bulunamadı; solunum verimi verilmemiş [2].
## 4. Hemen uygulanacak çıktı
Kısa brif: önce ışık evresini çalış.`;

test('denetim: tam ve doğru çıktı', () => {
  const a = ksysAudit(GOOD, 2);
  assert.deepEqual(a.missing, []); assert.deepEqual(a.invalid, []); assert.deepEqual(a.uncited, []);
  assert.equal(a.cites, 3);
  assert.match(a.summary, /4\/4 bölüm/); assert.match(a.summary, /3 atıf/); assert.doesNotMatch(a.summary, /⚠/);
  assert.equal(a.text, GOOD, 'sorun yoksa metin değişmez');
});

test('denetim: olmayan kaynak numarası işaretlenir, grup atıf ayrılır, eksik bölüm ve atıfsız bölüm bildirilir', () => {
  const bad = `## 1. Yönetici sentezi
- İddia [1, 7].
## 2. Uygulanabilir mimari
- Adım bir (atıfsız).
## 4. Hemen uygulanacak çıktı
Brif.`;
  const a = ksysAudit(bad, 3);
  assert.deepEqual(a.invalid, [7]);
  assert.deepEqual(a.missing, ['Çelişkiler ve boşluklar']);
  assert.deepEqual(a.uncited, ['Uygulanabilir mimari']);
  assert.match(a.text, /\[1\]\[7 — böyle bir kaynak yok\]/);
  assert.match(a.summary, /3\/4 bölüm/); assert.match(a.summary, /⚠/); assert.match(a.summary, /doğrulanmamış/);
});

test('denetim: başlık biçimleri (kalın, numarasız, büyük harf) tanınır', () => {
  const t = `**Yönetici Sentezi**\nA [1].\n\n**Uygulanabilir Mimari**\nB [1].\n\nÇELİŞKİLER VE BOŞLUKLAR\nC [1].\n\n### Hemen Uygulanacak Çıktı\nD`;
  assert.deepEqual(ksysAudit(t, 1).missing, []);
});

test('yönlendirme: kısa komut, hedefli komut ve yapıştırılan istem bilgi sistemine gider', () => {
  assert.equal(classify('bilgi sistemi çıkar'), 'tool:sistem');
  assert.equal(classify('bilgi sistemi oluşturur musun'), 'tool:sistem');
  assert.equal(classify('Google TV için bilgi sistemi çıkar'), 'tool:sistem');
  assert.equal(classify('bilgi sistemi çıkar: Stitch tasarım akışı'), 'tool:sistem');
  assert.equal(classify(PASTED), 'tool:sistem', '400 karakterden uzun da olsa');
  assert.equal(classify('bilgi sistemi nedir'), 'chat', 'soru sohbete gider');
});
