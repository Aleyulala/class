/* Her şey sohbetten (v2.1.31): defter, kaynak, not, sohbet ve görünüm işleri yazıyla.
   "Biyoloji defterini aç", "defterin adını … yap", "defteri sil" (sohbette onay kartı), "yalnız Hücre kaynağını kullan",
   "Fotosentez kaynağını kaldır" + "geri al", "son notu sil", "sohbeti indir", "sohbette … ara", "yazıları büyüt", "tema rengini mavi yap"…
   Ağa çıkılmaz: model taklit edilir (bilgisayardaki Ollama adresi yerel cevapla doldurulur; sahte cevap yalnız testte görünür).
   Çalıştırma:  node --test tests/e2e/appcmd.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/appcmd.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, reply, tool, until, HUCRE, FOTO } from './appcmd-lib.mjs';

const model = (b, last) => (last?.role === 'tool' ? reply('Bunu ben yapamıyorum; “defteri sil” yazman gerekiyor.') : /her şeyi sil at/.test(String(last?.content)) ? tool('defteri sil') : null);

test('Defter, kaynak, not, sohbet ve görünüm işleri sohbetten yapılır', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const A = await open(t, { model }); const { page, errs, dialogs, bodies, closeDlgs, mk, cur, nbs, srcs, notes, count, lastMsg, note, say, pick } = A;
  await mk('Fizik 101'); await mk('Fizik 102'); await mk('Biyoloji');
  await page.evaluate(async ([a, b]) => { const X = window.defterApp; await X.addSource('Hücre', a, 'Metin'); await X.addSource('Fotosentez', b, 'Metin'); await X.saveNote('Mitokondri notu', 'Mitokondri enerji üretir.'); await X.saveNote('Sınav tarihi', 'Yarın sınav var.'); }, [HUCRE, FOTO]);
  await page.waitForFunction(() => /2 kaynak eklendi/.test(document.querySelector('#msgs').textContent)); /* toplu kaynak notu gecikmeli düşer: ilk komutun cevabıyla karışmasın */
  await closeDlgs(); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  assert.deepEqual(await nbs(), ['Biyoloji', 'Fizik 101', 'Fizik 102']);

  await t.test('defter listesi sohbete dokunulabilir satırlarla düşer; dokununca defter açılır', async () => {
    await say('defterlerimi göster', { wait: 'msg' });
    const m = await lastMsg();
    assert.match(m.text, /Not defterlerin \(3\)/); assert.equal(m.via, 'Jarvis');
    assert.deepEqual(m.picks.slice().sort(), ['Biyoloji', 'Fizik 101', 'Fizik 102']);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-defterler-${phone ? 'phone' : 'pc'}.png` });
    await pick('Fizik 101');
    await page.waitForFunction(() => window.defterApp.current()?.title === 'Fizik 101');
  });

  await t.test('adıyla aç: tam ad, Türkçe karaktersiz yazım, rica kipi; belirsiz ve olmayan ad sorulur', async () => {
    await say('Biyoloji defterini aç', { note: /“Biyoloji” defteri açıldı/ });
    assert.equal((await cur()).title, 'Biyoloji');
    const n = await count();
    await say('biyoloji defterine gec', { note: /zaten açık/ });
    assert.equal(await count(), n, 'gezinme komutu sohbete mesaj bırakmaz');
    await say('Fizik defterini açar mısın', { wait: 'msg' });
    let m = await lastMsg();
    assert.match(m.text, /“Fizik” adına uyan 2 not defteri var/); assert.deepEqual(m.picks.slice().sort(), ['Fizik 101', 'Fizik 102']);
    assert.equal((await cur()).title, 'Biyoloji', 'belirsiz adda defter değişmez');
    await say('Kimya defterini aç', { wait: 'msg' });
    m = await lastMsg(); assert.match(m.text, /“Kimya” adında bir not defteri bulamadım/); assert.equal(m.picks.length, 5); assert.equal(m.picks[0], 'Yeni defter: Kimya', 'o adda defter açmayı da önerir'); assert.equal(m.picks.at(-1), 'Bunu modele sor');
    await say('Fizik 102 defterini aç'); assert.equal((await cur()).title, 'Fizik 102');
    await say('son defteri aç'); assert.equal((await cur()).title, 'Biyoloji', '“son defter”: en son kullanılan başka defter');
  });

  await t.test('adlandır, geri al, sabitle', async () => {
    await say('defterin adını Biyoloji 9 yap', { wait: 'msg' });
    assert.equal((await cur()).title, 'Biyoloji 9'); assert.equal(await page.inputValue('#nbTitle'), 'Biyoloji 9');
    assert.match((await lastMsg()).text, /Defterin adı Biyoloji 9 oldu \(eskisi: “Biyoloji”\)/);
    await say('geri al', { wait: 'msg' });
    assert.equal((await cur()).title, 'Biyoloji'); assert.match((await lastMsg()).text, /Geri aldım/);
    await say('defteri sabitle', { wait: 'msg' }); assert.equal((await cur()).pinned, true);
    await say('defterin sabitlemesini kaldır', { wait: 'msg' }); assert.equal((await cur()).pinned, false);
    await say('Fizik 101 defterinin adını Fizik A yap', { wait: 'msg' });
    assert.deepEqual(await nbs(), ['Biyoloji', 'Fizik 102', 'Fizik A'], 'açık olmayan defter adıyla adlandırıldı');
  });

  await t.test('adıyla defter oluştur; aynı ad varsa yenisi açılmaz', async () => {
    await say('Kimya adında yeni defter oluştur');
    await page.waitForFunction(() => window.defterApp.current()?.title === 'Kimya');
    assert.equal(await page.locator('#srcDlg[open]').count(), 0, 'kaynak penceresi kendiliğinden açılmaz');
    assert.equal((await nbs()).length, 4);
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id));
    await page.waitForFunction(() => window.defterApp.current()?.title === 'Biyoloji');
    await say('yeni defter: kimya', { note: /zaten vardı/ });
    await page.waitForFunction(() => window.defterApp.current()?.title === 'Kimya');
    assert.equal((await nbs()).length, 4, 'aynı adla ikinci defter açılmadı');
  });

  await t.test('defter silme sohbetteki kartla sorulur: yalın "evet" silmez, "vazgeç" bırakır, "evet defteri sil" siler', async () => {
    const d0 = dialogs.length;
    await say('defteri sil', { wait: 'msg' });
    assert.equal(dialogs.length, d0, 'tarayıcının onay penceresi açılmadı');
    const card = () => page.evaluate(() => { const c = [...document.querySelectorAll('.ccStep')].at(-1); return c ? { title: c.querySelector('.ccTitle')?.textContent || '', opts: [...c.querySelectorAll('.ccOpt b')].map((b) => b.firstChild.textContent.trim()), rec: c.querySelector('.ccOpt.rec b')?.firstChild.textContent.trim() || '', warn: c.querySelector('.ccNeed')?.textContent || '' } : null; });
    let c = await card();
    assert.match(c.title, /“Kimya” not defteri silinsin mi\?/); assert.deepEqual(c.opts, ['Vazgeç', 'Evet, defteri sil']); assert.equal(c.rec, 'Vazgeç', 'önerilen seçenek vazgeçmektir');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-sil-kart-${phone ? 'phone' : 'pc'}.png` });
    await page.fill('#q', 'evet'); await page.press('#q', 'Enter'); await page.waitForFunction(() => /evet defteri sil/.test([...document.querySelectorAll('.ccStep .ccNeed')].at(-1)?.textContent || ''));
    assert.equal((await nbs()).length, 4, 'yalın “evet” defteri silmedi');
    await page.fill('#q', 'vazgeç'); await page.press('#q', 'Enter'); await page.waitForFunction(() => /Vazgeçildi; hiçbir şey silinmedi/.test(document.querySelector('#msgs').innerText));
    assert.equal((await nbs()).length, 4);
    await say('bu defteri siler misin', { wait: 'msg' });
    await page.fill('#q', 'evet defteri sil'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => !window.defterApp.current() && window.defterApp.notebooks().length === 3);
    assert.deepEqual(await nbs(), ['Biyoloji', 'Fizik 102', 'Fizik A']);
    assert.equal(dialogs.length, d0);
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id));
    await page.waitForFunction(() => window.defterApp.current()?.title === 'Biyoloji'); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  });

  await t.test('kaynaklar: listele, yalnız birini kullan, kapat, hepsini seç, ara, adlandır, kaldır + geri al, metinden ekle', async () => {
    await say('kaynaklarım neler', { wait: 'msg' });
    let m = await lastMsg(); assert.match(m.text, /Kaynaklar \(2; hepsi seçili\)/); assert.deepEqual(m.picks, ['Hücre', 'Fotosentez']);
    await say('yalnız Hücre kaynağını kullan', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => [s.title, s.on]), [['Hücre', true], ['Fotosentez', false]]);
    assert.match((await lastMsg()).text, /yalnız Hücre kullanılıyor \(diğer 1 kaynak kapalı\)/);
    await say('geri al', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.on), [true, true], 'seçim geri alındı');
    await say('fotosentez kaynagini kapat', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.on), [true, false], 'Türkçe karaktersiz yazım da olur');
    await say('tüm kaynakları seç', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.on), [true, true]);
    await say('kaynaklarda mitokondri ara', { wait: 'msg' });
    m = await lastMsg(); assert.match(m.text, /“mitokondri” 1 kaynakta geçiyor/); assert.match(m.text, /Hücre · 2 kez/); assert.deepEqual(m.picks, ['Hücre']);
    await say('Hücre kaynağının adını Hücre Biyolojisi yap', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.title), ['Hücre Biyolojisi', 'Fotosentez']);
    await say('Fotosentez kaynağını kaldır', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.title), ['Hücre Biyolojisi']); assert.match((await lastMsg()).text, /Fotosentez kaynağı kaldırıldı/);
    await say('geri al', { wait: 'msg' });
    assert.deepEqual((await srcs()).map((s) => s.title), ['Hücre Biyolojisi', 'Fotosentez'], 'kaldırılan kaynak eski yerine döndü');
    await say('tüm kaynakları sil', { wait: 'msg' });
    assert.match((await lastMsg()).text, /tek komutla silmiyorum/); assert.equal((await srcs()).length, 2, 'toplu silme yapılmaz');
    await say('kaynak ekle: Ribozomlar protein sentezinden sorumlu organellerdir ve hem serbest hem de endoplazmik retikuluma bağlı bulunur.', { wait: 'msg' });
    const all = await srcs(); assert.equal(all.length, 3); assert.equal(all[2].kind, 'Metin'); assert.match(all[2].title, /^Ribozomlar protein sentezinden/);
    /* "Kaynak eklendi" bildirimi sohbete biraz sonra düşer: gelmeden yazılan komutun cevabı son mesaj olmaz, sonraki denemeler yarışa kalır */
    await page.waitForFunction(() => [...document.querySelectorAll('.msg.c')].some((e) => /Kaynak eklendi: Ribozomlar/.test(e.textContent)), null, { timeout: 8000 });
    await say('kaynak ekle', { note: /Kaynak ekleme penceresi açıldı/ }); await page.waitForSelector('#srcDlg[open]'); await closeDlgs();
    await say('Hücre Biyolojisi kaynağını aç', { note: /“Hücre Biyolojisi” açıldı/ }); await page.waitForSelector('#citeDlg[open]');
    assert.equal(await page.textContent('#citeTitle'), 'Hücre Biyolojisi'); await closeDlgs();
  });

  await t.test('notlar: listele, son notu sil + geri al, numarayla sil, indir, yeni not penceresi, iki noktasız not al', async () => {
    await say('notlarımı göster', { wait: 'msg' });
    const m = await lastMsg(); assert.match(m.text, /Notlar \(2\): Mitokondri notu Sınav tarihi Dokununca açılır/);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('.mBd ol > li').length), 2, 'notlar numaralı listede'); assert.deepEqual(m.picks, ['Sınav tarihi', 'Mitokondri notu']);
    await say('son notu sil', { wait: 'msg' }); assert.deepEqual(await notes(), ['Mitokondri notu']);
    await say('geri al', { wait: 'msg' }); assert.deepEqual(await notes(), ['Mitokondri notu', 'Sınav tarihi']);
    await say('yapılacaklara ekle: süt al', { wait: 'msg' });
    await say('1. notu sil', { wait: 'msg' });
    assert.deepEqual(await notes(), ['Sınav tarihi'], '“1. notu sil” notu siler');
    await say('son notu sil', { wait: 'msg' });
    assert.deepEqual(await notes(), [], '“son not” Yapılacaklar aynası değil, son gerçek nottur');
    assert.equal(await page.evaluate(async () => (await window.defterApp.db.all('notes')).filter((s) => s.nbId === window.defterApp.current().id && s.todo).length), 1, 'Yapılacaklar notu duruyor');
    await say('geri al', { wait: 'msg' }); assert.deepEqual(await notes(), ['Sınav tarihi']);
    assert.equal(await page.evaluate(async () => ((await window.defterApp.db.get('todo:' + window.defterApp.current().id)) || []).length), 1, 'yapılacaklar listesine dokunulmadı');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), say('notları indir', { note: /Notlar indirildi: defter-notlar\.md \(1 not ve yapılacaklar listesi\)/ })]);
    assert.equal(dl.suggestedFilename(), 'defter-notlar.md');
    await say('yeni not', { note: /Not penceresi açıldı/ }); await page.waitForSelector('#textDlg[open]'); assert.equal(await page.textContent('#textHead'), 'Not oluştur'); await closeDlgs();
    await say('not al yarın biyoloji sınavı var', { wait: 'msg' });
    assert.deepEqual(await notes(), ['Sınav tarihi', 'yarın biyoloji sınavı var']);
    const before = (await srcs()).length;
    await say('not: Fotosentez kaynağını sil', { wait: 'msg' });
    assert.equal((await srcs()).length, before, '“not: …” içeriği komut sayılmaz'); assert.equal((await notes()).length, 3);
  });

  await t.test('sohbet: sabitle, sabitlenenler, ara, indir, düzenle, yeniden üret, sil; soru komut sayılmaz', async () => {
    const b0 = bodies.length;
    await say('fotosentez nedir', { wait: 'msg' });
    await page.waitForFunction(() => /bitkilerin ışıkla besin üretmesidir/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    assert.equal(bodies.length, b0 + 1);
    /* soru ve cevap silinip yeniden yazıldığı için mesaj sayısı değişmez: isteğin kendisi beklenir */
    await page.fill('#q', 'yeniden üret'); await page.press('#q', 'Enter');
    await until(() => bodies.length >= b0 + 2);
    await page.waitForFunction(() => /bitkilerin ışıkla besin üretmesidir/.test(document.querySelector('#msgs').innerText) && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await page.waitForTimeout(300);
    assert.equal(bodies.length, b0 + 2, '“yeniden üret” aynı soruyu yeniden gönderdi');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((m) => /fotosentez nedir/.test(m.innerText)).length), 1, 'soru sohbette bir kez duruyor');
    await say('son mesajı sabitle', { note: /Son mesaj sabitlendi/ });
    await say('sabitlenenler', { wait: 'msg' });
    assert.match((await lastMsg()).text, /Sabitlenen mesajlar \(1\): Class: Fotosentez, bitkilerin ışıkla besin üretmesidir/);
    await say('sohbette besin üretmesidir ara', { note: /“besin üretmesidir” geçen \d+ mesaj gösteriliyor/ });
    assert.equal(await page.inputValue('#chSearch'), 'besin üretmesidir');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].some((m) => m.hidden)), 'uymayan mesajlar gizlendi');
    await say('aramayı kapat', { note: /Sohbet araması kapatıldı/ }); assert.equal(await page.inputValue('#chSearch'), '');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), say('sohbeti indir', { note: /Sohbet indirildi: defter-sohbet\.md/ })]);
    assert.equal(dl.suggestedFilename(), 'defter-sohbet.md');
    await say('son mesajımı düzenle', { note: /yazı kutusunda/ }); assert.equal(await page.inputValue('#q'), 'fotosentez nedir'); await page.fill('#q', '');
    await say('son aktiviteler', { note: /Son Aktiviteler açıldı/ }); assert.equal(await page.getAttribute('#panelChat', 'data-pane'), 'act');
    await say('sohbete dön', { note: /Sohbet/ }); assert.equal(await page.getAttribute('#panelChat', 'data-pane'), 'chat');
    const n = await count();
    await say('son mesajı sil', { note: /Mesaj silindi/ }); assert.equal(await count(), n - 1);
    /* sorular ve kalıba uymayan cümleler komut değildir: modele gider */
    const b1 = bodies.length;
    await say('defter nasıl silinir', { wait: 'msg' });
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length > k, n, { timeout: 15000 });
    await page.waitForTimeout(400);
    assert.equal(bodies.length, b1 + 1, 'soru modele gitti'); assert.equal((await nbs()).length, 3);
    await say('bu bilginin kaynağını göster', { wait: 'msg' });
    await page.waitForTimeout(500);
    assert.equal(bodies.length, b1 + 2, 'adı hiçbir kaynağa uymayan “… kaynağını göster” modele sorulur');
    assert.equal(await page.locator('#citeDlg[open]').count(), 0);
  });

  await t.test('görünüm: yazı boyutu, tema, tema rengi; pencereler', async () => {
    const zoom = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-zoom') ?? '1'));
    await say('yazıları büyüt', { note: /Yazı boyutu: Büyük/ }); assert.equal(await zoom(), 1.1);
    await say('yazi boyutunu buyut', { note: /Yazı boyutu: Çok büyük/ }); assert.equal(await zoom(), 1.2);
    await say('yazıları büyüt', { note: /zaten en büyük/ }); assert.equal(await zoom(), 1.2);
    await say('yazıları küçült', { note: /Yazı boyutu: Büyük/ }); assert.equal(await zoom(), 1.1);
    await say('geri al', { wait: 'msg' }); assert.equal(await zoom(), 1.2);
    await say('yazı boyutunu sıfırla', { note: /Yazı boyutu: Normal/ }); assert.equal(await zoom(), 1);
    const theme = () => page.evaluate(() => [localStorage.getItem('defter-theme'), document.documentElement.getAttribute('data-theme')]);
    await say('temayı değiştir', { note: /Açık temaya geçtim/ }); assert.deepEqual(await theme(), ['light', 'light']);
    await say('karanlık moda al', { note: /Koyu temaya geçtim/ }); assert.deepEqual(await theme(), ['dark', 'dark']);
    await say('sistem temasını kullan', { note: /cihazın ayarını izliyor/ }); assert.deepEqual(await theme(), ['system', null]);
    await say('koyu temaya geç', { note: /Koyu temaya geçtim/ });
    const color = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-theme-color') ?? 'null'));
    await say('tema rengini mavi yap', { note: /Tema rengi: Mavi/ }); assert.equal(await color(), '#4285f4');
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ac').trim()), '#4285f4');
    await say('tema rengi', { wait: 'msg' });
    const m = await lastMsg(); assert.match(m.text, /Tema rengi · şu an: Mavi/); assert.equal(m.picks.length, 18); assert.equal(m.picks[0], 'Varsayılan (altın)');
    await A.pick('Yeşil'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('class-theme-color') ?? 'null') === '#1e8e3e', null, { timeout: 8000 });
    await say('tema rengini eflatun yap', { wait: 'msg' }); assert.match((await lastMsg()).text, /“eflatun” adında bir tema rengi yok/); assert.equal(await color(), '#1e8e3e');
    await say('tema rengini varsayılan yap', { note: /Tema rengi: Varsayılan/ }); assert.equal(await color(), '');
    await say('iletişimi aç', { note: /İletişim açıldı/ }); assert.ok(await page.locator('dialog[open]').count() >= 1, 'iletişim penceresi açık'); await closeDlgs();
    await say('arama aç', { note: /Arama açıldı/ }); assert.ok(await page.locator('dialog[open]').count() >= 1, 'arama penceresi açık'); await closeDlgs();
  });

  await t.test('birkaç iş tek cümlede: plan kartı; onay penceresi olmadan temizle + geri al', async () => {
    await say('yazıları büyüt, kaynaklarımı listele ve notlarımı göster', { wait: 'msg' });
    await page.waitForFunction(() => [...document.querySelectorAll('.jPlan')].at(-1)?.querySelectorAll('.jp-ok').length === 3, null, { timeout: 8000 });
    const rows = await page.evaluate(() => [...[...document.querySelectorAll('.jPlan')].at(-1).querySelectorAll('.jpList > li')].map((li) => li.querySelector('.jpTx > b').textContent));
    assert.deepEqual(rows, ['Yazıları büyüt', 'Kaynakları listele', 'Notları listele']);
    const d0 = dialogs.length;
    await say('yapılacakları temizle', { wait: 'msg' });
    assert.equal(dialogs.length, d0, 'tarayıcı onay penceresi yok'); assert.match((await lastMsg()).text, /Liste temizlendi \(1 madde\)\. Geri getirmek için “geri al” yaz/);
    await say('geri al', { wait: 'msg' });
    assert.equal(await page.evaluate(async () => ((await window.defterApp.db.get('todo:' + window.defterApp.current().id)) || []).length), 1, 'liste geri geldi');
    await say('hatırla: sınav haftası 12 Ocak', { wait: 'msg' });
    await say('hafızanı temizle', { wait: 'msg' });
    assert.equal(dialogs.length, d0); assert.match((await lastMsg()).text, /Hafıza temizlendi \(1 bilgi\)/);
    await say('geri al', { wait: 'msg' });
    await say('hafıza', { wait: 'msg' }); assert.match((await lastMsg()).text, /sınav haftası 12 Ocak/);
  });

  await t.test('ayarlar tek cümlede, kart açılmadan: yazı boyutu, animasyon, sürüm, yedek; hepsini sil onay ister', async () => {
    const zoom = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-zoom') || '1')), motion = () => page.evaluate(() => localStorage.getItem('class-motion') || '');
    const steps = () => page.evaluate(() => document.querySelectorAll('#msgs .ccStep').length);
    const c0 = await steps();
    await say('yazı boyutunu çok büyük yap', { note: /Yazı ve arayüz boyutu: Çok büyük/ }); assert.equal(await zoom(), 1.2);
    await say('yazı boyutu normal', { note: /Yazı ve arayüz boyutu: Normal/ }); assert.equal(await zoom(), 1);
    await say('animasyonları kapatır mısın?', { note: /Animasyonlar: Kapalı/ }); assert.match(await motion(), /off/);
    await say('animasyonları kapat', { note: /Animasyonlar: zaten Kapalı/ });
    await say('koyu temaya geç ve animasyonları aç', { note: /Animasyonlar: Açık/ }); assert.match(await motion(), /auto/, 'zincirin ikinci işi de yapılır');
    await say('sürüm kaç?', { wait: 'msg' }); assert.match((await lastMsg()).text, /Class \d+\.\d+\.\d+ · kaynaklarınla çalışan not defteri/);
    await say('ne kadar yer kaplıyorsun?', { wait: 'msg' }); assert.match((await lastMsg()).text, /Bu cihazda:/);
    const [dl] = await Promise.all([page.waitForEvent('download'), say('yedek alır mısın', { wait: 'msg' })]);
    assert.match(dl.suggestedFilename(), /^class-yedek-\d{4}-\d\d-\d\d\.json$/); await page.waitForFunction(() => /Yedek indirildi/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText));
    assert.equal(await steps(), c0, 'bu işler için kart açılmaz');
    const n = (await nbs()).length;
    await say('tüm verileri sil', { wait: 'msg' }); assert.equal(await steps(), c0 + 1, 'silme kartla sorulur');
    assert.equal((await nbs()).length, n, 'yazmakla silinmez');
    await page.fill('#q', 'vazgeç'); await page.press('#q', 'Enter');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs .ccStep').length === k, c0, { timeout: 8000 });
    assert.match((await lastMsg()).text, /^Silinmedi\.$/, 'vazgeçince kart biter'); assert.equal((await nbs()).length, n);
  });

  await t.test('tanınmayan uygulama emri modele gitmez: sorulur; istenirse modele sorulur', async () => {
    const n0 = bodies.length;
    await say('bu defteri paylaş', { wait: 'msg' });
    assert.match((await lastMsg()).text, /Bunu yazıyla henüz yapamıyorum/); assert.equal(bodies.length, n0, 'modele istek gitmedi');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-yapamam-${phone ? 'phone' : 'pc'}.png` });
    await say('2', { wait: 'msg' }); await until(() => bodies.length > n0);
    await page.waitForFunction(() => /ışıkla besin üretmesidir/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), null, { timeout: 15000 });
    assert.match(String(bodies.at(-1).messages.at(-1).content), /bu defteri paylaş/);
  });

  await t.test('saatli hatırlatma: yanlış süre kurulmaz, modele gitmez; süreli örnek kutuya gelir ve çalışır', async () => {
    const n0 = bodies.length;
    await say("yarın saat 10'da toplantıyı hatırlat", { wait: 'msg' }); const m = await lastMsg();
    assert.match(m.text, /Saatli hatırlatmayı henüz kuramıyorum/); assert.match(m.text, /Hiçbir şey kurulmadı/); assert.match(m.text, /“30 dakika sonra toplantıyı hatırlat”/); assert.equal(await page.evaluate(() => window.defterJarvis.timers()), 0, 'zamanlayıcı kurulmadı');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-saatli-${phone ? 'phone' : 'pc'}.png` });
    await page.fill('#q', 'süreyle kur'); await page.press('#q', 'Enter'); await page.waitForFunction(() => document.querySelector('#q').value === '30 dakika sonra toplantıyı hatırlat', null, { timeout: 8000 });
    await say('45 dakika sonra toplantıyı hatırlat', { wait: 'msg' }); assert.match((await lastMsg()).text, /45 dakika sonra haber vereceğim \(toplantıyı\)/); assert.equal(await page.evaluate(() => window.defterJarvis.timers()), 1);
    await say('zamanlayıcıyı iptal et', { wait: 'any' }); assert.equal(await page.evaluate(() => window.defterJarvis.timers()), 0);
    assert.match(await page.evaluate(() => window.defterApp.submitText("akşam 8'e alarm kur", { voice: true })), /Saatli hatırlatmayı henüz kuramıyorum/i, 'sesle de'); assert.equal(bodies.length, n0, 'modele istek gitmedi');
    await say('2', { wait: 'msg' }); await until(() => bodies.length > n0); assert.match(String(bodies.at(-1).messages.at(-1).content), /akşam 8'e alarm kur/); await page.waitForFunction(() => /ışıkla besin üretmesidir/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), null, { timeout: 15000 });
  });

  await t.test('sesli yol aynı işleri yapar: defter adı, ayar, sürüm, tanınmayan emir', async () => {
    const speak = (x) => page.evaluate((v) => window.defterApp.submitText(v, { voice: true }), x);
    assert.match(await speak('sürüm kaç'), /Class \d+\.\d+\.\d+/);
    assert.match(await speak('yazı boyutunu büyük yap'), /Yazı ve arayüz boyutu: Büyük/); assert.match(await speak('yazı boyutu normal'), /Normal/);
    assert.match(await speak('kaynaklarımı listele'), /kaynak/i);
    const n0 = bodies.length;
    assert.match(await speak('defteri paylaş'), /yazıyla henüz yapamıyorum/i); assert.equal(bodies.length, n0);
    await say('1', { wait: 'any' });
  });

  await t.test('model defter silemez: araç çağrısı geri çevrilir, onay kartı da açılmaz', async () => {
    const n = (await nbs()).length;
    await say('her şeyi sil at', { wait: 'msg' });
    await page.waitForFunction(() => /yazman gerekiyor/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    const toolMsg = bodies.flatMap((b) => b.messages || []).filter((x) => x.role === 'tool').at(-1);
    assert.match(String(toolMsg?.content), /Bunu sen yapamazsın/);
    assert.equal((await nbs()).length, n); assert.equal(await page.evaluate(() => [...document.querySelectorAll('.ccStep .ccTitle')].filter((x) => /silinsin mi/.test(x.textContent)).length), 0);
  });

  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
